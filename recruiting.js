// Signing Class page: every SEC commit in one sortable list. Data from the
// "recruiting" Edge Function ({ all: true }), which reads its own 6-hour
// cache. The view lives in the link, so a shared link opens the same view:
//   recruiting.html?team=Georgia&sort=name&p=Mark%20Matthews
// team: one team; sort: stars, name, pos or team (add &desc=1 to flip);
// p: a player to mark (the ticker on the home page sets it).

const SIGN_SORTS = {
  stars: (a, b) => b.stars - a.stars || b.rating - a.rating,
  team: (a, b) => a.team.localeCompare(b.team) || SIGN_SORTS.stars(a, b),
  name: (a, b) => lastName(a.name).localeCompare(lastName(b.name)) || a.name.localeCompare(b.name),
  pos: (a, b) => a.pos.localeCompare(b.pos) || SIGN_SORTS.stars(a, b)
};
const signEsc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// "Mark Matthews Jr." sorts under Matthews.
function lastName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(w => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w));
  return (parts[parts.length - 1] || "").toLowerCase();
}

async function loadSigning() {
  const box = document.getElementById("signing");
  try {
    const { data, error } = await supabaseClient.functions.invoke("recruiting", { body: { all: true } });
    if (error || !data || !Array.isArray(data.recruits)) throw error || new Error("No list");
    renderSigning(box, data);
  } catch (e) {
    console.error("recruiting", e);
    box.innerHTML = `<p class="rc-note">Couldn't load the list right now.</p>`;
  }
}

function renderSigning(box, { recruits, ranks, classYear, updated }) {
  const q = new URLSearchParams(location.search);
  const mark = q.get("p") || "";
  let team = recruits.some(r => r.team === q.get("team")) ? q.get("team") : "";
  let sortBy = SIGN_SORTS[q.get("sort")] ? q.get("sort") : "stars";
  let desc = q.get("desc") === "1";

  const teamOf = name => SITE_TEAMS.find(t => t[3] === name) || [];
  const stars = n => n ? `<span class="rc-stars s${n}">${"&#9733;".repeat(n)}</span>` : `<span class="rc-stars">NR</span>`;
  const row = r => {
    const [page, , id] = teamOf(r.team);
    const from = [r.school, [r.city, r.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
    return `
      <li class="rc-row${mark && r.name === mark ? " sg-mark" : ""}">
        ${stars(r.stars)}
        <span class="rc-main"><strong>${signEsc(r.name)}</strong><span>${signEsc(from)}</span></span>
        <span class="rc-pos">${signEsc(r.pos)}</span>
        <a class="sg-team" href="${page || "#"}" title="${signEsc(r.team)}">${id ? `<img src="${SITE_LOGO(id)}" alt="">` : ""}<span>${signEsc(r.team)}</span></a>
      </li>`;
  };
  const counts = list => [5, 4, 3].map(n => [n, list.filter(r => r.stars === n).length]).filter(([, c]) => c)
    .map(([n, c]) => `<span class="rc-count"><span class="rc-stars s${n}">${n}&#9733;</span> ${c}</span>`).join("");
  const teamsWith = [...new Set(recruits.map(r => r.team))]
    .sort((a, b) => (ranks[a] ?? 999) - (ranks[b] ?? 999) || a.localeCompare(b));
  const asOf = updated ? new Date(updated).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";

  box.innerHTML = `
    <div class="sg-top">
      <h1>${classYear} SEC Signing Class</h1>
      <button type="button" class="sg-share">Share</button>
    </div>
    <select class="sg-filter" aria-label="Team">
      <option value="">All 16 teams</option>
      ${teamsWith.map(t => `<option value="${signEsc(t)}"${t === team ? " selected" : ""}>${signEsc(t)}${ranks[t] ? ` (#${ranks[t]} nationally)` : ""}</option>`).join("")}
    </select>
    <div class="rc-summary sg-summary"></div>
    <div class="ro-head sg-head">
      <button type="button" class="ro-sort sg-h-stars" data-sort="stars">Stars</button>
      <button type="button" class="ro-sort sg-h-name" data-sort="name">Name</button>
      <button type="button" class="ro-sort rc-pos" data-sort="pos">Pos</button>
      <button type="button" class="ro-sort sg-h-team" data-sort="team">Team</button>
    </div>
    <ul class="rc-list sg-list"></ul>
    <p class="rc-note sg-source">Commits and signees from CollegeFootballData.com${asOf ? `, updated ${asOf}` : ""}. Refreshed every few hours.</p>`;

  // Keep the view in the address, so Share sends what's on screen.
  const link = () => {
    const p = new URLSearchParams();
    if (team) p.set("team", team);
    if (sortBy !== "stars") p.set("sort", sortBy);
    if (desc) p.set("desc", "1");
    if (mark) p.set("p", mark);
    return location.pathname + (p.toString() ? `?${p}` : "");
  };
  const draw = () => {
    let list = recruits.filter(r => !team || r.team === team).sort(SIGN_SORTS[sortBy]);
    if (desc) list.reverse();
    box.querySelector(".sg-summary").innerHTML = `${list.length} commit${list.length === 1 ? "" : "s"} ${counts(list)}`;
    box.querySelector(".sg-list").innerHTML = list.map(row).join("") || `<li class="rc-note">No commits yet.</li>`;
    box.querySelectorAll(".sg-head .ro-sort").forEach(b => {
      const on = b.dataset.sort === sortBy;
      b.classList.toggle("active", on);
      b.innerHTML = b.textContent.replace(/ [▴▾]$/, "") + (on ? (desc ? " &#9662;" : " &#9652;") : "");
    });
    history.replaceState(null, "", link());
    document.title = `${team ? `${team} ` : "SEC "}Signing Class - That SEC Podcast`;
  };
  box.querySelector(".sg-head").addEventListener("click", e => {
    const b = e.target.closest(".ro-sort");
    if (!b) return;
    if (b.dataset.sort === sortBy) desc = !desc;
    else { sortBy = b.dataset.sort; desc = false; }
    draw();
  });
  box.querySelector(".sg-filter").addEventListener("change", e => { team = e.target.value; draw(); });
  box.querySelector(".sg-share").addEventListener("click", async e => {
    const btn = e.currentTarget;
    const url = location.href;
    const title = `${classYear} ${team || "SEC"} Signing Class`;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      btn.textContent = "Link copied!";
      setTimeout(() => { btn.textContent = "Share"; }, 2000);
    } catch (_) { /* closed the share sheet */ }
  });
  // The sort row sticks just under the site's sticky top bar.
  const bar = document.querySelector(".topbar");
  const pin = () => box.style.setProperty("--sg-top", `${bar ? bar.offsetHeight : 0}px`);
  pin();
  addEventListener("resize", pin);
  draw();
  const hit = box.querySelector(".sg-mark");
  if (hit) hit.scrollIntoView({ block: "center" });
}

loadSigning();
