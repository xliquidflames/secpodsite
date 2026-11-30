// Team pages: the recruiting class and transfer portal moves, from the
// "recruiting" Edge Function (CollegeFootballData.com, refreshed every few
// hours). site.js loads this on the 16 team pages.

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

async function loadTeamRecruiting() {
  const head = document.querySelector(".page-head");
  if (!head || !supabaseClient) return;
  const box = document.createElement("div");
  box.className = "rc";
  box.innerHTML = `<section class="rc-card"><p class="rc-note">Loading recruiting and the portal...</p></section>`;
  head.after(box);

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

loadTeamRecruiting();
