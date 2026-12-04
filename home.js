// Home page: every episode as a grid of thumbnails that open on YouTube,
// and the live banner when the show is on. The "latest-videos" Edge
// Function reads the channel (the episode list cached an hour, the live
// check 10 minutes), so new episodes show up on their own.

const YT_CHANNEL = "UC8aQL-yFS2ZoSkUBeMfYesA";
// If the function can't be reached: one player of the channel's uploads,
// which YouTube keeps current itself.
const YT_UPLOADS_EMBED = `https://www.youtube-nocookie.com/embed/videoseries?list=UU${YT_CHANNEL.slice(2)}&rel=0&playsinline=1`;

const homeEsc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

const episodeCard = v => `
  <a class="ep-card" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}" target="_blank" rel="noopener">
    <div class="ep-thumb"><img src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg" alt="" loading="lazy"></div>
    <div class="ep-title">${homeEsc(v.title)}</div>
  </a>`;

async function loadEpisodes() {
  const grid = document.getElementById("episodeGrid");
  try {
    if (!supabaseClient) throw new Error("no Supabase");
    const { data, error } = await withTimeout(supabaseClient.functions.invoke("latest-videos", { body: { all: true } }), 12000);
    if (error || !data || !data.episodes || !data.episodes.length) throw error || new Error("no episodes");
    grid.innerHTML = data.episodes.map(episodeCard).join("");
  } catch (e) {
    console.error("episodes", e);
    grid.outerHTML = `<div class="ep-player"><iframe src="${YT_UPLOADS_EMBED}" title="Latest episodes" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
  }
}

// The live banner, from the same function's 10-minute live check.
async function loadLive() {
  if (!supabaseClient) return;
  try {
    const { data } = await withTimeout(supabaseClient.functions.invoke("latest-videos"), 8000);
    const live = data && data.live;
    const bar = document.getElementById("liveBar");
    if (!bar) return;
    bar.hidden = !live;
    if (live) document.getElementById("liveTitle").textContent = live.title;
  } catch (e) {
    console.error("latest-videos", e);
  }
}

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

loadEpisodes();
loadLive();

