// Home page: the 3 newest videos, played right on the page, and the live
// banner when the show is on. The "latest-videos" Edge Function reads the
// channel (cached 10 minutes), so new episodes show up on their own.

const YT_CHANNEL = "UC8aQL-yFS2ZoSkUBeMfYesA";
// If the function can't be reached: one player of the channel's uploads,
// which YouTube keeps current itself.
const YT_UPLOADS_EMBED = `https://www.youtube-nocookie.com/embed/videoseries?list=UU${YT_CHANNEL.slice(2)}&rel=0&playsinline=1`;

const homeEsc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function videoWhen(v) {
  if (v.live === "live") return `<span class="vid-live">&#9679; Live now</span>`;
  const opts = { timeZone: "America/New_York" };
  if (v.live === "upcoming" && v.starts) {
    const d = new Date(v.starts);
    return `<span class="vid-soon">Starts ${d.toLocaleString("en-US", { ...opts, weekday: "short", hour: "numeric", minute: "2-digit" })} ET</span>`;
  }
  const d = new Date(v.starts || v.published);
  return isNaN(d) ? "" : d.toLocaleDateString("en-US", { ...opts, month: "short", day: "numeric", year: "numeric" });
}

// A thumbnail with a play button; tapping it swaps in YouTube's player, so the
// page loads fast and YouTube isn't loaded until someone presses play.
function videoCard(v, featured) {
  return `
    <article class="vid${featured ? " vid-featured" : ""}">
      <button type="button" class="vid-frame" data-id="${homeEsc(v.id)}" aria-label="Play ${homeEsc(v.title)}">
        <img src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg" alt="" loading="${featured ? "eager" : "lazy"}">
        <span class="vid-play" aria-hidden="true"></span>
      </button>
      <h3 class="vid-title"><a href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}" target="_blank" rel="noopener">${homeEsc(v.title)}</a></h3>
      <div class="vid-when">${videoWhen(v)}</div>
    </article>`;
}

function playVideo(btn) {
  const frame = document.createElement("iframe");
  frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(btn.dataset.id)}?autoplay=1&rel=0&playsinline=1`;
  frame.title = btn.getAttribute("aria-label").replace(/^Play /, "");
  frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  frame.allowFullscreen = true;
  const box = document.createElement("div");
  box.className = "vid-frame";
  box.appendChild(frame);
  btn.replaceWith(box);
}

function showLive(live) {
  const bar = document.getElementById("liveBar");
  if (!bar) return;
  bar.hidden = !live;
  if (live) document.getElementById("liveTitle").textContent = live.title;
}

async function loadVideos() {
  const box = document.getElementById("latestVideos");
  const fallback = () => {
    box.innerHTML = `<div class="vid vid-featured"><div class="vid-frame"><iframe src="${YT_UPLOADS_EMBED}" title="Latest videos" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div></div>`;
  };
  if (!supabaseClient) return fallback();
  try {
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 8000));
    const { data, error } = await Promise.race([timeout, supabaseClient.functions.invoke("latest-videos")]);
    if (error || !data || !data.videos || !data.videos.length) throw error || new Error("no videos");
    box.innerHTML = data.videos.map((v, i) => videoCard(v, i === 0)).join("");
    showLive(data.live);
  } catch (e) {
    console.error("latest-videos", e);
    fallback();
  }
}

document.addEventListener("click", e => {
  const btn = e.target.closest("button.vid-frame");
  if (btn) playVideo(btn);
});

// Share: the phone's share sheet, or copy the link.
async function shareShow(btn) {
  const url = location.href.split(/[?#]/)[0];
  const share = { title: "That SEC Podcast", text: "Every SEC football team, every week. Watch live or listen anywhere.", url };
  try {
    if (navigator.share) { await navigator.share(share); return; }
    await navigator.clipboard.writeText(url);
    btn.textContent = "Link copied!";
  } catch (_) { /* closed the share sheet */ }
}

async function copyFeed(btn) {
  try {
    await navigator.clipboard.writeText(btn.dataset.feed);
    btn.querySelector("span").textContent = "Feed link copied!";
  } catch (_) {
    btn.querySelector("span").textContent = btn.dataset.feed;
  }
}

loadVideos();

// ---- News: Mike's posts (site_news, from the admin page) ----
// Timing rules are in site.js (NEWS_FRESH_HOURS and the rest). The bar
// shows posts first, then big commits and portal moves (last 10 days).
const TICKER_MS = 5000;

async function loadNews() {
  if (!supabaseClient) return [];
  try {
    const { data, error } = await supabaseClient.from("site_news")
      .select(NEWS_FIELDS).order("created_at", { ascending: false }).limit(30);
    if (error) throw error;
    const box = document.getElementById("newsSection");
    if (box && data.length) {
      box.querySelector(".news-list").outerHTML = `<div class="news-wrap">${newsListHtml(data)}</div>`;
      box.hidden = false;
      addNewsEditLinks(box);
    }
    return data;
  } catch (e) {
    console.error("site_news", e);
    return [];
  }
}

function tickerText(n) {
  if (n.kind === "news") return homeEsc(n.headline);
  // Commits and portal moves keep the red Breaking label.
  const stars = `${n.stars}&#9733;`;
  const who = `${stars} ${homeEsc(n.pos)} ${homeEsc(n.name)}`;
  if (n.kind === "commit") return `<b>Commit</b> ${who} picks ${homeEsc(n.team)}`;
  if (n.kind === "entered") return `<b>Portal</b> ${who} leaves ${homeEsc(n.from)}`;
  return `<b>Portal</b> ${who}: ${homeEsc(n.from)} &rarr; ${homeEsc(n.to)}`;
}

async function loadTicker(newsLoad) {
  const bar = document.getElementById("newsTicker");
  if (!bar || !supabaseClient) return;
  const [news, recruiting] = await Promise.all([
    newsLoad,
    supabaseClient.functions.invoke("recruiting", { body: { ticker: true } })
      .then(({ data, error }) => (!error && data && Array.isArray(data.ticker) ? data.ticker : []))
      .catch(() => [])
  ]);
  const fresh = news.filter(n => newsHours(n) < NEWS_BAR_HOURS)
    .map(n => ({ kind: "news", id: n.id, headline: n.headline, breaking: newsHours(n) < NEWS_FRESH_HOURS }));
  const items = [...fresh, ...recruiting];
  if (!items.length) return;
  const page = name => (SITE_TEAMS.find(t => t[3] === name) || [])[0] || "#";
  const slot = bar.querySelector(".ticker-item");
  const label = bar.querySelector(".ticker-label");
  let i = 0;
  const show = () => {
    const n = items[i % items.length];
    slot.classList.remove("in");
    setTimeout(() => {
      slot.innerHTML = tickerText(n);
      const old = n.kind === "news" && !n.breaking;
      label.innerHTML = old ? "News" : "&#128680; Breaking";
      label.classList.toggle("ticker-label-old", old);
      slot.href = n.kind === "news" ? `#news-${n.id}` : page(n.team);
      // A commit opens the whole SEC class, with that player marked.
      slot.onclick = n.kind === "commit" ? e => { e.preventDefault(); openSigning(n.name); } : null;
      slot.classList.add("in");
    }, 250);
    i++;
  };
  bar.hidden = false;
  show();
  if (items.length > 1) setInterval(show, TICKER_MS);
}

// ---- Signing Class: every SEC commit in one sortable list ----
// Opened from a commit in the ticker. Data from the "recruiting" Edge
// Function ({ all: true }), which reads its own 6-hour cache.
let signingData = null;
const SIGN_SORTS = {
  stars: (a, b) => b.stars - a.stars || b.rating - a.rating,
  team: (a, b) => a.team.localeCompare(b.team) || SIGN_SORTS.stars(a, b),
  name: (a, b) => lastName(a.name).localeCompare(lastName(b.name)) || a.name.localeCompare(b.name),
  pos: (a, b) => a.pos.localeCompare(b.pos) || SIGN_SORTS.stars(a, b)
};
// "Mark Matthews Jr." sorts under Matthews.
function lastName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(w => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w));
  return (parts[parts.length - 1] || "").toLowerCase();
}

async function openSigning(mark) {
  let box = document.getElementById("signingModal");
  if (!box) {
    box = document.createElement("div");
    box.id = "signingModal";
    box.className = "sg-modal";
    box.addEventListener("click", e => { if (e.target === box || e.target.closest(".sg-close")) closeSigning(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeSigning(); });
    document.body.appendChild(box);
  }
  box.innerHTML = `<div class="sg-panel"><button type="button" class="sg-close" aria-label="Close">&times;</button><p class="rc-note">Loading the SEC class...</p></div>`;
  box.hidden = false;
  document.body.style.overflow = "hidden";
  try {
    if (!signingData) {
      const { data, error } = await supabaseClient.functions.invoke("recruiting", { body: { all: true } });
      if (error || !data || !Array.isArray(data.recruits)) throw error || new Error("No list");
      signingData = data;
    }
  } catch (e) {
    console.error("recruiting", e);
    box.querySelector(".rc-note").textContent = "Couldn't load the list right now.";
    return;
  }
  renderSigning(box, mark);
}

function closeSigning() {
  const box = document.getElementById("signingModal");
  if (!box || box.hidden) return;
  box.hidden = true;
  document.body.style.overflow = "";
}

function renderSigning(box, mark) {
  const { recruits, ranks, classYear } = signingData;
  let sortBy = "stars", desc = false, team = "";
  const teamOf = name => SITE_TEAMS.find(t => t[3] === name) || [];
  const stars = n => n ? `<span class="rc-stars s${n}">${"&#9733;".repeat(n)}</span>` : `<span class="rc-stars">NR</span>`;
  const row = r => {
    const [page, , id] = teamOf(r.team);
    const from = [r.school, [r.city, r.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
    return `
      <li class="rc-row${r.name === mark ? " sg-mark" : ""}">
        ${stars(r.stars)}
        <span class="rc-main"><strong>${homeEsc(r.name)}</strong><span>${homeEsc(from)}</span></span>
        <span class="rc-pos">${homeEsc(r.pos)}</span>
        <a class="sg-team" href="${page || "#"}" title="${homeEsc(r.team)}">${id ? `<img src="${SITE_LOGO(id)}" alt="">` : ""}<span>${homeEsc(r.team)}</span></a>
      </li>`;
  };
  const counts = list => [5, 4, 3].map(n => [n, list.filter(r => r.stars === n).length]).filter(([, c]) => c)
    .map(([n, c]) => `<span class="rc-count"><span class="rc-stars s${n}">${n}&#9733;</span> ${c}</span>`).join("");
  const teamsWith = [...new Set(recruits.map(r => r.team))].sort((a, b) => (ranks[a] ?? 999) - (ranks[b] ?? 999) || a.localeCompare(b));

  box.innerHTML = `
    <div class="sg-panel" role="dialog" aria-label="SEC signing class">
      <button type="button" class="sg-close" aria-label="Close">&times;</button>
      <h2>${classYear} SEC Signing Class</h2>
      <select class="sg-filter" aria-label="Team">
        <option value="">All 16 teams</option>
        ${teamsWith.map(t => `<option value="${homeEsc(t)}">${homeEsc(t)}${ranks[t] ? ` (#${ranks[t]} nationally)` : ""}</option>`).join("")}
      </select>
      <div class="rc-summary sg-summary"></div>
      <div class="ro-head sg-head">
        <button type="button" class="ro-sort sg-h-stars" data-sort="stars">Stars</button>
        <button type="button" class="ro-sort sg-h-name" data-sort="name">Name</button>
        <button type="button" class="ro-sort rc-pos" data-sort="pos">Pos</button>
        <button type="button" class="ro-sort sg-h-team" data-sort="team">Team</button>
      </div>
      <ul class="rc-list sg-list"></ul>
    </div>`;

  const draw = () => {
    let list = recruits.filter(r => !team || r.team === team).sort(SIGN_SORTS[sortBy]);
    if (desc) list.reverse();
    box.querySelector(".sg-summary").innerHTML = `${list.length} commit${list.length === 1 ? "" : "s"} ${counts(list)}`;
    box.querySelector(".sg-list").innerHTML = list.map(row).join("") || `<li class="rc-note">No commits yet.</li>`;
    box.querySelectorAll(".sg-head .ro-sort").forEach(b => {
      const on = b.dataset.sort === sortBy;
      b.classList.toggle("active", on);
      b.innerHTML = b.textContent.replace(/ [\u25B4\u25BE]$/, "") + (on ? (desc ? " &#9662;" : " &#9652;") : "");
    });
  };
  box.querySelector(".sg-head").addEventListener("click", e => {
    const b = e.target.closest(".ro-sort");
    if (!b) return;
    if (b.dataset.sort === sortBy) desc = !desc;
    else { sortBy = b.dataset.sort; desc = false; }
    draw();
  });
  box.querySelector(".sg-filter").addEventListener("change", e => { team = e.target.value; draw(); });
  draw();
  const hit = box.querySelector(".sg-mark");
  if (hit) hit.scrollIntoView({ block: "center" });
}

loadTicker(loadNews());
