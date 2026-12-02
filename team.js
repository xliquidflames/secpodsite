// Team pages: the schedule (with the Team Schedule graphic), the roster,
// the recruiting class and transfer portal moves. Schedule and roster come
// straight from ESPN; recruiting from the "recruiting" Edge Function
// (CollegeFootballData.com, refreshed every few hours). site.js loads this on
// the 16 team pages.

const TEAM_ID = siteTeam[2];
// The football season: July through June, named for the year it starts.
const TEAM_SEASON = (() => { const d = new Date(); return d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; })();
const ESPN_TEAM = [
  "https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams/",
  "https://site.web.api.espn.com/apis/site/v2/sports/football/college-football/teams/"
];

const STAR = "&#9733;";
const teamEsc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const starsHtml = n => n ? `<span class="rc-stars s${n}">${STAR.repeat(n)}</span>` : `<span class="rc-stars">NR</span>`;

function recruitRow(r) {
  const from = [r.school, [r.city, r.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
  return `
    <li class="rc-row">
      ${starsHtml(r.stars)}
      <span class="rc-main"><strong>${teamEsc(r.name)}</strong><span>${teamEsc(from)}</span></span>
      <span class="rc-pos">${teamEsc(r.pos)}</span>
      <span class="rc-rank">${r.ranking ? `#${teamEsc(r.ranking)}` : ""}</span>
    </li>`;
}

function portalRow(p, dir) {
  const other = dir === "in" ? p.from : p.to;
  const where = dir === "in" ? `from ${other}` : other ? `to ${other}` : "Undecided";
  return `
    <li class="rc-row">
      ${starsHtml(p.stars)}
      <span class="rc-main"><strong>${teamEsc(p.name)}</strong><span>${teamEsc(where)}</span></span>
      <span class="rc-pos">${teamEsc(p.pos)}</span>
    </li>`;
}

function countStars(list) {
  const c = { 5: 0, 4: 0, 3: 0 };
  list.forEach(r => { if (c[r.stars] !== undefined) c[r.stars]++; });
  return [5, 4, 3].filter(n => c[n]).map(n => `<span class="rc-count"><span class="rc-stars s${n}">${n}${STAR}</span> ${c[n]}</span>`).join("");
}

async function loadTeamRecruiting(box) {
  box.innerHTML = `<section class="rc-card"><p class="rc-note">Loading recruiting and the portal...</p></section>`;
  if (!supabaseClient) return;

  let data;
  try {
    const res = await supabaseClient.functions.invoke("recruiting", { body: { team: siteTeam[3] } });
    if (res.error || !res.data || res.data.error) throw res.error || new Error(res.data && res.data.error);
    data = res.data;
  } catch (e) {
    console.error("recruiting", e);
    box.innerHTML = `<section class="rc-card"><p class="rc-note">Couldn't load recruiting right now.</p></section>`;
    return;
  }

  const updated = new Date(data.updated).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const rank = data.rank ? `<span class="rc-badge">#${teamEsc(data.rank)} nationally</span>` : "";
  const portalLabel = data.portalYear === data.classYear ? `${data.portalYear} Transfer Portal` : `Transfer Portal: last cycle (${data.portalYear})`;
  const list = (rows, empty) => rows.length ? `<ol class="rc-list">${rows.join("")}</ol>` : `<p class="rc-note">${empty}</p>`;

  box.innerHTML = `
    <section class="rc-card">
      <div class="rc-head"><h2>${teamEsc(data.classYear)} Recruiting Class</h2>${rank}</div>
      <div class="rc-summary">${data.recruits.length} commits ${countStars(data.recruits)}</div>
      ${list(data.recruits.map(recruitRow), "No commits yet.")}
    </section>
    <section class="rc-card">
      <div class="rc-head"><h2>${teamEsc(portalLabel)}</h2></div>
      <div class="rc-cols">
        <div>
          <h3>In <span>${data.portalIn.length}</span></h3>
          ${list(data.portalIn.map(p => portalRow(p, "in")), "No one yet.")}
        </div>
        <div>
          <h3>Out <span>${data.portalOut.length}</span></h3>
          ${list(data.portalOut.map(p => portalRow(p, "out")), "No one yet.")}
        </div>
      </div>
    </section>
    <p class="rc-source">From <a href="https://collegefootballdata.com" target="_blank" rel="noopener">CollegeFootballData.com</a>, updated every few hours. Last checked ${teamEsc(updated)}.</p>`;
}

// ---- ESPN ----
async function espnTeam(path) {
  for (const base of ESPN_TEAM) {
    try {
      const res = await fetch(base + TEAM_ID + path);
      if (res.ok) return await res.json();
    } catch (e) {}
  }
  return null;
}

// ---- Schedule: the graphic, then every game with its result or kickoff ----
const scheduleWhen = (comp, timeValid) => {
  const d = new Date(comp.date);
  const opts = { timeZone: "America/New_York" };
  const day = d.toLocaleDateString("en-US", { ...opts, weekday: "short", month: "short", day: "numeric" });
  return timeValid === false ? `${day} · TBD` : `${day} · ${d.toLocaleTimeString("en-US", { ...opts, hour: "numeric", minute: "2-digit" })}`;
};

function scheduleRow(ev) {
  const comp = (ev.competitions || [])[0] || {};
  const us = (comp.competitors || []).find(c => String(c.team && c.team.id) === String(TEAM_ID));
  const them = (comp.competitors || []).find(c => c !== us);
  if (!us || !them) return "";
  const type = (comp.status && comp.status.type) || {};
  const score = c => parseInt((c.score && (c.score.displayValue ?? c.score.value)) ?? c.score, 10);
  const t = them.team || {};
  const logo = (t.logos && t.logos[0] && t.logos[0].href) || (t.id ? `https://a.espncdn.com/i/teamlogos/ncaa/500/${t.id}.png` : "");
  const rank = them.curatedRank && them.curatedRank.current <= 25 ? `<span class="sc-rank">${them.curatedRank.current}</span> ` : "";
  const where = comp.neutralSite ? "vs" : us.homeAway === "home" ? "vs" : "@";
  const tv = ((comp.broadcasts || [])[0] || {}).media;
  const note = ((comp.notes || [])[0] || {}).headline || "";
  let result;
  if (type.completed) {
    const ours = score(us), theirs = score(them), won = us.winner === true || ours > theirs;
    result = `<span class="sc-result ${won ? "win" : "loss"}">${won ? "W" : "L"} ${Math.max(ours, theirs)}-${Math.min(ours, theirs)}</span>`;
  } else if (type.state === "in") {
    result = `<span class="sc-result live">${score(us)}-${score(them)} · ${teamEsc(type.shortDetail || "Live")}</span>`;
  } else {
    result = `<span class="sc-when">${teamEsc(scheduleWhen(comp, comp.timeValid))}${tv && tv.shortName ? ` · ${teamEsc(tv.shortName)}` : ""}</span>`;
  }
  return `
    <li class="rc-row sc-row">
      <span class="sc-where">${where}</span>
      ${logo ? `<img src="${teamEsc(logo)}" alt="" loading="lazy">` : `<span class="sc-nologo"></span>`}
      <span class="rc-main sc-main"><strong>${rank}${teamEsc(t.shortDisplayName || t.displayName || "TBD")}</strong>${note ? `<span>${teamEsc(note)}</span>` : ""}</span>
      ${result}
    </li>`;
}

async function loadTeamSchedule(box) {
  box.innerHTML = `<p class="rc-note">Loading the schedule...</p>`;
  const [regular, post] = await Promise.all([
    espnTeam(`/schedule?season=${TEAM_SEASON}`),
    espnTeam(`/schedule?season=${TEAM_SEASON}&seasontype=3`)
  ]);
  const events = [...((regular && regular.events) || []), ...((post && post.events) || [])]
    .filter((ev, i, all) => all.findIndex(e => e.id === ev.id) === i)
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  if (!events.length) {
    box.innerHTML = `<div class="rc-head"><h2>${TEAM_SEASON} Schedule</h2></div><p class="rc-note">Couldn't load the schedule right now.</p>`;
    return;
  }
  const record = regular && regular.team && regular.team.recordSummary;
  box.innerHTML = `
    <div class="rc-head"><h2>${TEAM_SEASON} Schedule</h2>${record ? `<span class="rc-badge">${teamEsc(record)}</span>` : ""}</div>
    <canvas class="sc-graphic" width="1920" height="1080" hidden></canvas>
    <ol class="rc-list sc-list">${events.map(scheduleRow).join("")}</ol>`;
  const canvas = box.querySelector(".sc-graphic");
  if (typeof drawTeamScheduleGraphic === "function") {
    const drawn = await drawTeamScheduleGraphic(canvas, TEAM_ID, { events }).catch(() => false);
    if (drawn) canvas.hidden = false;
  }
}

// ---- Roster: offense, defense and special teams ----
const ROSTER_GROUPS = { offense: "Offense", defense: "Defense", specialTeam: "Special Teams", specialteam: "Special Teams" };

function rosterRow(p) {
  const pos = (p.position && p.position.abbreviation) || "";
  const year = (p.experience && (p.experience.abbreviation || p.experience.displayValue)) || "";
  const size = [p.displayHeight, p.displayWeight].filter(Boolean).join(", ");
  const shot = p.headshot && p.headshot.href;
  return `
    <li class="rc-row ro-row">
      <span class="ro-num">${p.jersey ? `#${teamEsc(p.jersey)}` : ""}</span>
      ${shot ? `<img class="ro-shot" src="${teamEsc(shot)}" alt="" loading="lazy">` : `<span class="ro-shot"></span>`}
      <span class="rc-main"><strong>${teamEsc(p.fullName || p.displayName || "")}</strong><span>${teamEsc([year, size].filter(Boolean).join(" · "))}</span></span>
      <span class="rc-pos">${teamEsc(pos)}</span>
    </li>`;
}

// Sort keys for the column headers: number, last name, position.
const ROSTER_SORTS = {
  num: p => { const n = parseInt(p.jersey, 10); return isNaN(n) ? 999 : n; },
  name: p => `${p.lastName || (p.fullName || "").split(" ").slice(-1)[0] || ""} ${p.firstName || p.fullName || ""}`.toLowerCase(),
  pos: p => ((p.position && p.position.abbreviation) || "~").toUpperCase()
};

async function loadTeamRoster(box) {
  box.innerHTML = `<p class="rc-note">Loading the roster...</p>`;
  const data = await espnTeam("/roster");
  const groups = ((data && data.athletes) || []).filter(g => g.items && g.items.length);
  if (!groups.length) {
    box.innerHTML = `<div class="rc-head"><h2>Roster</h2></div><p class="rc-note">Couldn't load the roster right now.</p>`;
    return;
  }
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  // One sort for every tab; tapping the same column again flips it.
  let sortBy = "num", desc = false;
  const sorted = items => {
    const key = ROSTER_SORTS[sortBy];
    const tie = ROSTER_SORTS.num;
    return [...items].sort((a, b) => {
      const x = key(a), y = key(b);
      const c = x < y ? -1 : x > y ? 1 : tie(a) - tie(b);
      return desc ? -c : c;
    });
  };
  const header = () => {
    const col = (key, label, cls) => `<button type="button" class="ro-sort ${cls}${sortBy === key ? " active" : ""}" data-sort="${key}">${label}${sortBy === key ? (desc ? " &#9662;" : " &#9652;") : ""}</button>`;
    return `<div class="ro-head">${col("num", "#", "ro-num")}${col("name", "Player", "ro-h-name")}${col("pos", "Pos", "rc-pos")}</div>`;
  };
  const draw = () => {
    box.querySelector(".ro-head").outerHTML = header();
    box.querySelectorAll(".ro-list").forEach(l => { l.innerHTML = sorted(groups[l.dataset.i].items).map(rosterRow).join(""); });
  };
  box.innerHTML = `
    <div class="rc-head"><h2>Roster</h2><span class="rc-badge">${total} players</span></div>
    <div class="ro-tabs">${groups.map((g, i) => `<button type="button" class="ro-tab${i ? "" : " active"}" data-i="${i}">${teamEsc(ROSTER_GROUPS[g.position] || g.position)} <span>${g.items.length}</span></button>`).join("")}</div>
    ${header()}
    ${groups.map((g, i) => `<ol class="rc-list ro-list" data-i="${i}"${i ? " hidden" : ""}></ol>`).join("")}`;
  draw();
  box.addEventListener("click", e => {
    const tab = e.target.closest(".ro-tab");
    if (tab) {
      box.querySelectorAll(".ro-tab").forEach(b => b.classList.toggle("active", b === tab));
      box.querySelectorAll(".ro-list").forEach(l => { l.hidden = l.dataset.i !== tab.dataset.i; });
      return;
    }
    const sort = e.target.closest(".ro-sort");
    if (!sort) return;
    if (sort.dataset.sort === sortBy) desc = !desc;
    else { sortBy = sort.dataset.sort; desc = false; }
    draw();
  });
}

// ---- Next season: SEC opponents now, dates as ESPN gets them ----
// The SEC set every team's 2026-29 conference opponents and sites in
// September 2025; dates come out about a year ahead. Until ESPN lists the
// season, the card shows this list. Once ESPN has games, those show (with
// dates, and times when set), and any SEC game ESPN doesn't have yet stays
// listed as "date TBD".
// [home, away]; "@Tampa" marks a neutral site.
const NEXT_SEC_OPPONENTS = {
  2027: {
    "Alabama": [["Florida", "Mississippi State", "Missouri", "Tennessee", "Texas"], ["Arkansas", "Auburn", "Ole Miss", "Oklahoma"]],
    "Arkansas": [["Alabama", "Kentucky", "Ole Miss", "Texas"], ["Florida", "LSU", "Mississippi State", "Missouri", "Oklahoma"]],
    "Auburn": [["Alabama", "Georgia", "Oklahoma", "South Carolina", "Texas A&M"], ["Kentucky", "Missouri", "Texas", "Vanderbilt"]],
    "Florida": [["Arkansas", "Georgia@Tampa", "Kentucky", "LSU", "Texas A&M"], ["Alabama", "Mississippi State", "South Carolina", "Tennessee"]],
    "Georgia": [["LSU", "Mississippi State", "South Carolina", "Tennessee"], ["Auburn", "Florida@Tampa", "Kentucky", "Texas A&M", "Texas"]],
    "Kentucky": [["Auburn", "Georgia", "Mississippi State", "South Carolina", "Tennessee"], ["Arkansas", "Florida", "Ole Miss", "Texas"]],
    "LSU": [["Arkansas", "Missouri", "Oklahoma", "Ole Miss", "Vanderbilt"], ["Florida", "Georgia", "South Carolina", "Texas A&M"]],
    "Mississippi State": [["Arkansas", "Florida", "Ole Miss", "Texas A&M"], ["Alabama", "Georgia", "Kentucky", "Tennessee", "Vanderbilt"]],
    "Missouri": [["Arkansas", "Auburn", "Tennessee", "Vanderbilt"], ["Alabama", "LSU", "Oklahoma", "South Carolina", "Texas A&M"]],
    "Oklahoma": [["Alabama", "Arkansas", "Missouri", "Tennessee"], ["Auburn", "LSU", "Ole Miss", "Texas@Dallas", "Vanderbilt"]],
    "Ole Miss": [["Alabama", "Kentucky", "Oklahoma", "South Carolina"], ["Arkansas", "LSU", "Mississippi State", "Tennessee", "Texas A&M"]],
    "South Carolina": [["Florida", "LSU", "Missouri", "Texas"], ["Auburn", "Georgia", "Kentucky", "Ole Miss", "Vanderbilt"]],
    "Tennessee": [["Florida", "Mississippi State", "Ole Miss", "Vanderbilt"], ["Alabama", "Georgia", "Kentucky", "Missouri", "Oklahoma"]],
    "Texas": [["Auburn", "Georgia", "Kentucky", "Oklahoma@Dallas", "Texas A&M"], ["Alabama", "Arkansas", "South Carolina", "Vanderbilt"]],
    "Texas A&M": [["Georgia", "LSU", "Missouri", "Ole Miss", "Vanderbilt"], ["Auburn", "Florida", "Mississippi State", "Texas"]],
    "Vanderbilt": [["Auburn", "Mississippi State", "Oklahoma", "South Carolina", "Texas"], ["LSU", "Missouri", "Tennessee", "Texas A&M"]]
  }
};

function nextOpponentRow(entry, home) {
  const [name, site] = entry.split("@");
  const team = SITE_TEAMS.find(t => t[3] === name);
  const where = site ? "vs" : home ? "vs" : "@";
  return `
    <li class="rc-row sc-row">
      <span class="sc-where">${where}</span>
      ${team ? `<img src="https://a.espncdn.com/i/teamlogos/ncaa/500/${team[2]}.png" alt="" loading="lazy">` : `<span class="sc-nologo"></span>`}
      <span class="rc-main sc-main"><strong>${team ? `<a href="${team[0]}">${teamEsc(name)}</a>` : teamEsc(name)}</strong>${site ? `<span>in ${teamEsc(site)}</span>` : ""}</span>
      <span class="sc-when">Date TBD</span>
    </li>`;
}

async function loadNextSeason(box) {
  const year = TEAM_SEASON + 1;
  const list = NEXT_SEC_OPPONENTS[year] && NEXT_SEC_OPPONENTS[year][siteTeam[3]];
  const espn = await espnTeam(`/schedule?season=${year}`);
  const events = ((espn && espn.events) || []).filter(ev => (ev.season || {}).year === undefined || ev.season.year === year)
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  if (!list && !events.length) return;

  // SEC games ESPN doesn't list yet.
  const listed = new Set(events.flatMap(ev => ((ev.competitions || [])[0] || {}).competitors || [])
    .map(c => String((c.team && c.team.id) || "")));
  const missing = list ? [...list[0].map(e => [e, true]), ...list[1].map(e => [e, false])]
    .filter(([e]) => { const t = SITE_TEAMS.find(x => x[3] === e.split("@")[0]); return !t || !listed.has(String(t[2])); }) : [];

  const homes = missing.filter(([e, h]) => h && !e.includes("@")), aways = missing.filter(([e, h]) => !h && !e.includes("@")), neutral = missing.filter(([e]) => e.includes("@"));
  const group = (label, rows) => rows.length ? `<h3 class="sc-sub">${label} <span>${rows.length}</span></h3><ol class="rc-list sc-list">${rows.map(([e, h]) => nextOpponentRow(e, h)).join("")}</ol>` : "";
  box.innerHTML = `
    <div class="rc-head"><h2>${year} Schedule</h2>${events.length ? "" : `<span class="rc-badge">SEC opponents</span>`}</div>
    ${events.length ? `<ol class="rc-list sc-list">${events.map(scheduleRow).join("")}</ol>` : ""}
    ${missing.length ? `${events.length ? `<h3 class="sc-sub">More SEC games, dates TBD</h3>` : ""}${group("Home", homes)}${group("Away", aways)}${group("Neutral site", neutral)}` : ""}
    <p class="rc-source">${events.length ? "Dates from ESPN as they're announced." : "Dates come out about a year ahead. They'll show here when ESPN has them."}</p>`;
  box.hidden = false;
}

// ---- News: Mike's posts tagged with this team (recent, then archived) ----
async function loadTeamNews(box) {
  if (!supabaseClient) return;
  try {
    const { data, error } = await supabaseClient.from("site_news")
      .select(NEWS_FIELDS).contains("teams", [siteTeam[3]])
      .order("created_at", { ascending: false }).limit(20);
    if (error || !data.length) return;
    box.innerHTML = `<div class="rc-head"><h2>News</h2></div>${newsListHtml(data)}`;
    box.hidden = false;
    addNewsEditLinks(box);
  } catch (e) {}
}

// ---- The page: news, schedule, roster, then recruiting and the portal ----
(function buildTeamPage() {
  const head = document.querySelector(".page-head");
  if (!head) return;
  const wrap = document.createElement("div");
  wrap.className = "rc";
  wrap.innerHTML = `<section class="rc-card" id="teamNews" hidden></section><section class="rc-card" id="teamSchedule"></section><section class="rc-card" id="teamNext" hidden></section><section class="rc-card" id="teamRoster"></section><div class="rc" id="teamRecruiting"></div>`;
  head.after(wrap);
  // The graphic's fonts (Anton, Archivo Black), as on the graphics page.
  const fonts = document.createElement("link");
  fonts.rel = "stylesheet";
  fonts.href = "https://fonts.googleapis.com/css2?family=Anton&family=Archivo+Black&display=swap";
  document.head.appendChild(fonts);
  const graphic = document.createElement("script");
  graphic.src = "schedule-graphic.js";
  graphic.onload = graphic.onerror = () => loadTeamSchedule(document.getElementById("teamSchedule"));
  document.body.appendChild(graphic);
  loadTeamNews(document.getElementById("teamNews"));
  loadNextSeason(document.getElementById("teamNext"));
  loadTeamRoster(document.getElementById("teamRoster"));
  loadTeamRecruiting(document.getElementById("teamRecruiting"));
})();
