// That SEC Podcast site: the menu and footer every page shares, so the
// menu lives in one place. Each page has <div id="site-header"></div> at
// the top and <div id="site-footer"></div> at the bottom, and loads this
// file last.

const PICKEM_URL = "https://xliquidflames.github.io/sec-pod-picks/";
const DISCORD_URL = "https://discord.gg/XsPnGkxFSM";

// Accounts are the Pick'em's: same Supabase project, and the two sites share
// one web address, so a player signed in on one is signed in on the other.
// The key is the public one, meant to be in a web page.
const SUPABASE_URL = "https://kxkctllysuxertyjjppd.supabase.co";
const SUPABASE_KEY = "sb_publishable_DW2n3YQdAW6jEYNTP-Jm4Q_ejgFJ7nd";
const supabaseClient = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const SITE_LOGO = id => `https://a.espncdn.com/i/teamlogos/ncaa/500/${id}.png`;

// [page, name, ESPN team id, CollegeFootballData name]
const SITE_TEAMS = [
  ["team-alabama.html", "Alabama Crimson Tide", 333, "Alabama"],
  ["team-arkansas.html", "Arkansas Razorbacks", 8, "Arkansas"],
  ["team-auburn.html", "Auburn Tigers", 2, "Auburn"],
  ["team-florida.html", "Florida Gators", 57, "Florida"],
  ["team-georgia.html", "Georgia Bulldogs", 61, "Georgia"],
  ["team-kentucky.html", "Kentucky Wildcats", 96, "Kentucky"],
  ["team-lsu.html", "LSU Tigers", 99, "LSU"],
  ["team-ole-miss.html", "Ole Miss Rebels", 145, "Ole Miss"],
  ["team-mississippi-state.html", "Mississippi State Bulldogs", 344, "Mississippi State"],
  ["team-missouri.html", "Missouri Tigers", 142, "Missouri"],
  ["team-oklahoma.html", "Oklahoma Sooners", 201, "Oklahoma"],
  ["team-south-carolina.html", "South Carolina Gamecocks", 2579, "South Carolina"],
  ["team-tennessee.html", "Tennessee Volunteers", 2633, "Tennessee"],
  ["team-texas.html", "Texas Longhorns", 251, "Texas"],
  ["team-texas-am.html", "Texas A&M Aggies", 245, "Texas A&M"],
  ["team-vanderbilt.html", "Vanderbilt Commodores", 238, "Vanderbilt"]
];

// Mike's SEC Power Rankings, best first: "If they met on a neutral site
// right now, who wins?" The bar under the menu shows them in this order.
// To change it, reorder these names (the last part of each SITE_TEAMS line).
const POWER_RANKINGS = ["Georgia", "Texas", "Tennessee", "Oklahoma", "Auburn", "Alabama", "Ole Miss", "LSU",
  "Missouri", "Florida", "Kentucky", "South Carolina", "Texas A&M", "Arkansas", "Vanderbilt", "Mississippi State"];

// [page, name]
const SITE_CONTACT = [
  ["newsletter.html", "Newsletter"],
  ["affiliate-advertising.html", "Affiliate Advertising"],
  ["current-advertisers.html", "Current Advertisers"],
  ["affiliate-inquiries.html", "Affiliate Inquiries"],
  ["media-kit.html", "Media Kit"]
];

const siteEsc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

document.getElementById("site-header").outerHTML = `
  <header class="topbar">
    <a class="brand" href="index.html" aria-label="That SEC Podcast home"><img src="logo.png" alt=""><span class="brand-name">That SEC Podcast</span></a>
    <button type="button" class="menu-btn" aria-label="Menu" aria-expanded="false" onclick="toggleMenu()">&#9776;</button>
    <nav class="nav" aria-label="Main">
      <ul>
        <li><a href="index.html">Home</a></li>
        <li><a href="podcasts.html">Podcasts</a></li>
        <li><a href="videos.html">Videos</a></li>
        <li class="has-sub">
          <button type="button" class="sub-toggle" aria-expanded="false" onclick="toggleSub(this)">Teams</button>
          <ul class="sub">
            ${SITE_TEAMS.map(([page, name, id]) => `<li><a href="${page}"><img src="${SITE_LOGO(id)}" alt="" loading="lazy">${siteEsc(name)}</a></li>`).join("")}
          </ul>
        </li>
        <li class="has-sub">
          <button type="button" class="sub-toggle" aria-expanded="false" onclick="toggleSub(this)">Contact</button>
          <ul class="sub">
            ${SITE_CONTACT.map(([page, name]) => `<li><a href="${page}">${siteEsc(name)}</a></li>`).join("")}
          </ul>
        </li>
        <li class="has-sub admin-menu" hidden>
          <button type="button" class="sub-toggle" aria-expanded="false" onclick="toggleSub(this)">Admin</button>
          <ul class="sub">
            <li><a href="${PICKEM_URL}hostpicks.html">Host Picks</a></li>
            <li><a href="${PICKEM_URL}admin.html">Admin Panel</a></li>
            <li><a href="graphics.html">Graphics</a></li>
          </ul>
        </li>
        <li><a class="picks-link" href="${PICKEM_URL}">Pick'em Headquarters</a></li>
        <li class="menu-signout" hidden><button type="button" class="sub-toggle" onclick="signOut()">Sign out</button></li>
      </ul>
    </nav>
    <div class="nav-sub">
      <a href="${DISCORD_URL}" class="nav-link nav-discord" target="_blank" rel="noopener noreferrer" aria-label="Join Our Discord"><img src="discord.png" alt="" class="nav-discord-icon"><span>Join Our Discord</span></a>
      <span class="account-bar" id="accountBar"></span>
    </div>
    <nav class="power-bar" aria-label="Mike's SEC Power Rankings">
      ${POWER_RANKINGS.map(name => SITE_TEAMS.find(t => t[3] === name)).filter(Boolean).map(([page, name, id], i) =>
        `<a href="${page}" title="#${i + 1} ${siteEsc(name)}"${location.pathname.endsWith(`/${page}`) ? ' class="here" aria-current="page"' : ""}><img src="${SITE_LOGO(id)}" alt="#${i + 1} ${siteEsc(name)}"></a>`).join("")}
    </nav>
  </header>
  <div class="menu-shade" onclick="toggleMenu(false)"></div>`;

const footer = document.getElementById("site-footer");
if (footer) footer.outerHTML = `<footer>&copy; ${new Date().getFullYear()} That SEC Podcast</footer>`;

// ---- Discord and the account, beside the logo on phones ----
// Discord on the left; on the right, who's signed in (with their SEC team's
// logo) or Sign in. On phones, Sign out and the admin links (Host Picks,
// Admin Panel, Graphics) are in the menu; on wide screens the admin links
// are a menu item and Sign out stays beside the name.
const sitePage = () => {
  const path = location.pathname.endsWith("/") ? `${location.pathname}index.html` : location.pathname;
  return path + location.search;
};

async function showAccount() {
  const bar = document.getElementById("accountBar");
  if (!bar || !supabaseClient) return;
  const signIn = `<a class="account-link" href="${PICKEM_URL}signin.html?next=${encodeURIComponent(sitePage())}">Sign in</a>`;
  let user = null;
  try { user = (await supabaseClient.auth.getSession()).data.session?.user || null; } catch (_) {}
  if (!user) { bar.innerHTML = signIn; askToSignIn(); return; }
  const { data: profile } = await supabaseClient.from("profiles").select("display_name, favorites").eq("user_id", user.id).maybeSingle();
  if (!profile || !profile.display_name) {
    bar.innerHTML = `<a class="account-link" href="${PICKEM_URL}signin.html?next=${encodeURIComponent(sitePage())}">Choose your name</a>`;
  } else {
    const fav = profile.favorites && profile.favorites.cfb;
    const logo = fav && fav.logo ? `<img src="${siteEsc(fav.logo)}" alt="" class="fav-logo">` : "";
    bar.innerHTML = `<a href="${PICKEM_URL}account.html" class="account-name" title="Your account">${logo}<strong>${siteEsc(profile.display_name)}</strong></a><span class="account-signout"> · <button type="button" class="account-link" onclick="signOut()">Sign out</button></span>`;
  }
  document.querySelector(".menu-signout").hidden = false;
  const { data: admin } = await supabaseClient.rpc("is_site_admin");
  if (admin === true) {
    document.querySelector(".admin-menu").hidden = false;
    siteIsAdmin = true;
    addNewsEditLinks(document);
  }
}

// ---- Sign-in pop-up, as on the Pick'em ----
// Signed-out visitors get a sign-in window on the first page they open.
// "Just looking for now" keeps it closed until the browser is closed (on
// the Pick'em too: same site, same setting). One account for both sites;
// Google, Discord and GitHub sign-ins and picking a name finish on the
// Pick'em's sign-in page, which sends them back here.
const SIGNIN_PROMPT_KEY = "signinPromptClosed";
const signInReturn = () => `${PICKEM_URL}signin.html?next=${encodeURIComponent(sitePage())}`;

function askToSignIn() {
  if (document.getElementById("signinPromptOverlay")) return;
  try { if (sessionStorage.getItem(SIGNIN_PROMPT_KEY)) return; } catch (_) {}
  const overlay = document.createElement("div");
  overlay.id = "signinPromptOverlay";
  overlay.className = "sp-overlay";
  overlay.innerHTML = `
    <div class="sp-modal" role="dialog" aria-modal="true" aria-labelledby="spTitle">
      <div class="sp-head">
        <div class="sp-title" id="spTitle">Sign in</div>
        <button type="button" class="sp-close" onclick="closeSignInPrompt()" aria-label="Close">&times;</button>
      </div>
      <div class="sp-body">
        <p class="sp-text">Play the Pick'em, keep your season record, and show up on the leaderboard. One account for both sites. Sign in once and this device remembers you.</p>
        <button type="button" class="sp-provider" onclick="promptProvider('google')">Continue with Google</button>
        <button type="button" class="sp-provider" onclick="promptProvider('discord')">Continue with Discord</button>
        <button type="button" class="sp-provider" onclick="promptProvider('github')">Continue with GitHub</button>
        <div class="sp-divider"><span>or use email</span></div>
        <input type="email" class="sp-field" id="spEmail" placeholder="Email" autocomplete="email" />
        <input type="password" class="sp-field" id="spPassword" placeholder="Password" autocomplete="current-password" />
        <div class="sp-buttons">
          <button type="button" class="sp-submit" onclick="promptEmailSignIn()">Sign In</button>
          <button type="button" class="sp-provider" onclick="promptCreateAccount()">Create Account</button>
        </div>
        <button type="button" class="sp-link" onclick="promptForgot()">Forgot password?</button>
        <div id="spStatus" class="sp-status"></div>
        <button type="button" class="sp-later" onclick="closeSignInPrompt()">Just looking for now</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}

function closeSignInPrompt() {
  try { sessionStorage.setItem(SIGNIN_PROMPT_KEY, "1"); } catch (_) {}
  const overlay = document.getElementById("signinPromptOverlay");
  if (overlay) overlay.remove();
}

function promptStatus(color, text) {
  const el = document.getElementById("spStatus");
  if (el) { el.style.color = color; el.textContent = text; }
}

function promptCreds() {
  const email = document.getElementById("spEmail").value.trim();
  const password = document.getElementById("spPassword").value;
  if (!email || !password) { promptStatus("#f87171", "Enter your email and a password."); return null; }
  return { email, password };
}

async function promptProvider(provider) {
  promptStatus("var(--text-muted)", "Opening sign-in...");
  const { error } = await supabaseClient.auth.signInWithOAuth({ provider, options: { redirectTo: signInReturn() } });
  if (error) promptStatus("#f87171", error.message);
}

async function promptEmailSignIn() {
  const creds = promptCreds();
  if (!creds) return;
  promptStatus("var(--text-muted)", "Signing in...");
  const { data, error } = await supabaseClient.auth.signInWithPassword(creds);
  if (error) {
    return promptStatus("#f87171", /confirm/i.test(error.message) ? "Confirm your email first. The link is in your inbox."
      : /invalid/i.test(error.message) ? "That email and password don't match." : error.message);
  }
  // Signed in: with a name, this page again; without one, the sign-in page to pick it.
  const { data: profile } = await supabaseClient.from("profiles").select("display_name").eq("user_id", data.user.id).maybeSingle();
  if (profile && profile.display_name) location.reload();
  else location.href = signInReturn();
}

async function promptCreateAccount() {
  const creds = promptCreds();
  if (!creds) return;
  if (creds.password.length < 8) return promptStatus("#f87171", "Passwords need at least 8 characters.");
  promptStatus("var(--text-muted)", "Creating your account...");
  const { data, error } = await supabaseClient.auth.signUp({ ...creds, options: { emailRedirectTo: signInReturn() } });
  if (error) return promptStatus("#f87171", error.message);
  if (data.session) { location.href = signInReturn(); return; }
  promptStatus("#4ade80", `Almost done. Open the link we sent to ${creds.email} to finish signing up.`);
}

async function promptForgot() {
  const email = document.getElementById("spEmail").value.trim();
  if (!email) return promptStatus("#f87171", "Type your email above first.");
  const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: signInReturn() });
  if (error) return promptStatus("#f87171", error.message);
  promptStatus("#4ade80", `If ${email} has an account, a reset link is on its way.`);
}

async function signOut() {
  try { await supabaseClient.auth.signOut(); } catch (_) {}
  location.reload();
}

showAccount();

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

// The browser tab and bookmark icon, and the icon a phone uses when the
// site is added to its home screen: square versions of logo.png.
(function siteIcons() {
  let icon = document.querySelector('link[rel="icon"]');
  if (!icon) { icon = document.createElement("link"); icon.rel = "icon"; document.head.appendChild(icon); }
  icon.type = "image/png";
  icon.href = "icon.png";
  const touch = document.createElement("link");
  touch.rel = "apple-touch-icon";
  touch.href = "apple-touch-icon.png";
  document.head.appendChild(touch);
})();

// Team pages: recruiting and the transfer portal (team.js).
const siteTeam = SITE_TEAMS.find(([page]) => location.pathname.endsWith(`/${page}`));
if (siteTeam) {
  const script = document.createElement("script");
  script.src = "team.js";
  document.body.appendChild(script);
}

// ---- News posts (site_news): one card, for the home page and team pages ----
// Admins get an Edit link on each card, to the form on the admin page.
let siteIsAdmin = false;
// A post is "Breaking" (red) for 6 hours, then "News" (gray). It's in the
// home page's rotating bar for 48 hours, and in the News lists for 10
// days; after that it moves to Archived News, closed until tapped.
const NEWS_FRESH_HOURS = 6;
const NEWS_BAR_HOURS = 48;
const NEWS_RECENT_DAYS = 10;
const NEWS_FIELDS = "id, created_at, headline, details, teams, youtube_url, x_url, facebook_url, other_url";
const newsHours = n => (Date.now() - Date.parse(n.created_at)) / 3600000;

// The News list: recent posts, then the rest under Archived News.
function newsListHtml(posts) {
  const recent = posts.filter(n => newsHours(n) < NEWS_RECENT_DAYS * 24);
  const old = posts.filter(n => newsHours(n) >= NEWS_RECENT_DAYS * 24);
  return `${recent.length ? `<div class="news-list">${recent.map(newsCardHtml).join("")}</div>` : ""}
    ${old.length ? `<details class="news-archive"${recent.length ? "" : " open"}>
      <summary>Archived News <span>${old.length}</span></summary>
      <div class="news-list">${old.map(newsCardHtml).join("")}</div>
    </details>` : ""}`;
}
function addNewsEditLinks(root) {
  if (!siteIsAdmin) return;
  root.querySelectorAll(".news-card").forEach(card => {
    if (card.querySelector(".news-edit")) return;
    const id = card.id.replace("news-", "");
    card.querySelector(".news-meta").insertAdjacentHTML("beforeend",
      `<a class="news-edit" href="${PICKEM_URL}admin.html?edit=${encodeURIComponent(id)}#news">Edit</a>`);
  });
}

function newsAgo(iso) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 60) return mins <= 1 ? "Just now" : `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function newsCardHtml(n) {
  const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const safe = u => (/^https:\/\//i.test(u || "") ? esc(u) : "");
  const teams = (n.teams || []).map(name => SITE_TEAMS.find(t => t[3] === name)).filter(Boolean);
  const link = (url, cls, label) => safe(url) ? `<a class="pill ${cls}" href="${safe(url)}" target="_blank" rel="noopener">${label}</a>` : "";
  // "Breaking" for the first 6 hours, then just "News".
  const fresh = newsHours(n) < NEWS_FRESH_HOURS;
  const icon = name => `<img src="https://cdn.jsdelivr.net/npm/simple-icons@11/icons/${name}.svg" alt="">`;
  return `
    <article class="news-card" id="news-${Number(n.id)}">
      <div class="news-meta">
        ${fresh ? `<span class="news-tag">Breaking</span>` : `<span class="news-tag news-tag-old">News</span>`}
        <span>${esc(newsAgo(n.created_at))}</span>
        ${teams.map(([page, name, id]) => `<a class="news-team" href="${page}" title="${esc(name)}"><img src="https://a.espncdn.com/i/teamlogos/ncaa/500/${id}.png" alt="${esc(name)}"></a>`).join("")}
      </div>
      <h3 class="news-headline">${esc(n.headline)}</h3>
      ${n.details ? `<p class="news-details">${esc(n.details)}</p>` : ""}
      <div class="link-row news-links">
        ${link(n.youtube_url, "pill-youtube", `${icon("youtube")}Watch the show`)}
        ${link(n.x_url, "pill-x", `${icon("x")}On X`)}
        ${link(n.facebook_url, "pill-facebook", `${icon("facebook")}On Facebook`)}
        ${link(n.other_url, "", "Read more &rarr;")}
      </div>
    </article>`;
}
