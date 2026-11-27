// That SEC Podcast site: the menu and footer every page shares, so the
// menu lives in one place. Each page has <div id="site-header"></div> at
// the top and <div id="site-footer"></div> at the bottom, and loads this
// file last.

const PICKEM_URL = "https://xliquidflames.github.io/sec-pod-picks/";
const LOGO = id => `https://a.espncdn.com/i/teamlogos/ncaa/500/${id}.png`;

// [page, name, ESPN team id]
const TEAMS = [
  ["team-alabama.html", "Alabama Crimson Tide", 333],
  ["team-arkansas.html", "Arkansas Razorbacks", 8],
  ["team-auburn.html", "Auburn Tigers", 2],
  ["team-florida.html", "Florida Gators", 57],
  ["team-georgia.html", "Georgia Bulldogs", 61],
  ["team-kentucky.html", "Kentucky Wildcats", 96],
  ["team-lsu.html", "LSU Tigers", 99],
  ["team-ole-miss.html", "Ole Miss Rebels", 145],
  ["team-mississippi-state.html", "Mississippi State Bulldogs", 344],
  ["team-missouri.html", "Missouri Tigers", 142],
  ["team-oklahoma.html", "Oklahoma Sooners", 201],
  ["team-south-carolina.html", "South Carolina Gamecocks", 2579],
  ["team-tennessee.html", "Tennessee Volunteers", 2633],
  ["team-texas.html", "Texas Longhorns", 251],
  ["team-texas-am.html", "Texas A&M Aggies", 245],
  ["team-vanderbilt.html", "Vanderbilt Commodores", 238]
];

// [page, name]
const CONTACT = [
  ["newsletter.html", "Newsletter"],
  ["affiliate-advertising.html", "Affiliate Advertising"],
  ["current-advertisers.html", "Current Advertisers"],
  ["affiliate-inquiries.html", "Affiliate Inquiries"],
  ["media-kit.html", "Media Kit"]
];

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

document.getElementById("site-header").outerHTML = `
  <header class="topbar">
    <a class="brand" href="index.html"><img src="logo.png" alt="">That SEC Podcast</a>
    <button type="button" class="menu-btn" aria-label="Menu" aria-expanded="false" onclick="toggleMenu()">&#9776;</button>
    <nav class="nav" aria-label="Main">
      <ul>
        <li><a href="index.html">Home</a></li>
        <li><a href="podcasts.html">Podcasts</a></li>
        <li><a href="videos.html">Videos</a></li>
        <li class="has-sub">
          <button type="button" class="sub-toggle" aria-expanded="false" onclick="toggleSub(this)">Teams</button>
          <ul class="sub">
            ${TEAMS.map(([page, name, id]) => `<li><a href="${page}"><img src="${LOGO(id)}" alt="" loading="lazy">${esc(name)}</a></li>`).join("")}
          </ul>
        </li>
        <li class="has-sub">
          <button type="button" class="sub-toggle" aria-expanded="false" onclick="toggleSub(this)">Contact</button>
          <ul class="sub">
            ${CONTACT.map(([page, name]) => `<li><a href="${page}">${esc(name)}</a></li>`).join("")}
          </ul>
        </li>
        <li><a class="picks-link" href="${PICKEM_URL}">Pick'em Headquarters</a></li>
      </ul>
    </nav>
  </header>
  <div class="menu-shade" onclick="toggleMenu(false)"></div>`;

const footer = document.getElementById("site-footer");
if (footer) footer.outerHTML = `<footer>&copy; ${new Date().getFullYear()} That SEC Podcast</footer>`;

// Phone menu: the &#9776; button slides the menu in; tapping outside closes it.
function toggleMenu(open) {
  const btn = document.querySelector(".menu-btn");
  const on = typeof open === "boolean" ? open : !document.body.classList.contains("menu-open");
  document.body.classList.toggle("menu-open", on);
  btn.setAttribute("aria-expanded", on);
  btn.innerHTML = on ? "&times;" : "&#9776;";
}

// Teams and Contact open their lists; opening one closes the other.
function toggleSub(btn) {
  const item = btn.parentElement, open = !item.classList.contains("open");
  document.querySelectorAll(".has-sub.open").forEach(el => {
    el.classList.remove("open");
    el.querySelector(".sub-toggle").setAttribute("aria-expanded", "false");
  });
  item.classList.toggle("open", open);
  btn.setAttribute("aria-expanded", open);
}

// On wide screens, a click anywhere else closes an open list.
document.addEventListener("click", e => {
  if (!e.target.closest(".has-sub")) document.querySelectorAll(".has-sub.open").forEach(el => el.classList.remove("open"));
});
