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

// The standalone Signing Class page lives on the Pick'em, so it can be
// shared without pointing anyone at this site.
const SIGNING_URL = "https://xliquidflames.github.io/sec-pod-picks/recruiting.html";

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
      // A commit opens the Signing Class page with that player marked.
      slot.href = n.kind === "news" ? `#news-${n.id}`
        : n.kind === "commit" ? `${SIGNING_URL}?p=${encodeURIComponent(n.name)}` : page(n.team);
      slot.classList.add("in");
    }, 250);
    i++;
  };
  bar.hidden = false;
  show();
  if (items.length > 1) setInterval(show, TICKER_MS);
}

loadTicker(loadNews());
