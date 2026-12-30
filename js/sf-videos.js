// Strong Foodie: videos that belong to a place (30 Dec 2026).
// /videos.json is made by tools/build-pages.mjs every few hours, from three sources:
//   1. "Video van je bezoek" in the admin (reviewVideo on the place): always wins
//   2. tools/video-links.json: videos linked to a place by hand
//   3. new Shorts on the YouTube channel whose title names the place
// The website and the app read the same file: https://strongfoodie.com/videos.json
import { esc, starStr } from './sf-core.js?v=5';

// A TikTok, Instagram or YouTube link: which site, and where it plays. Other links: null.
export function videoInfo(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch (e) { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const h = u.hostname.replace(/^(www|m|vm|vt)\./, '').toLowerCase(), path = u.pathname;
  let m;
  if (h === 'tiktok.com') {
    m = path.match(/\/video\/(\d{8,25})/);
    return { site: 'TikTok', url: u.href, tall: true, embed: m ? 'https://www.tiktok.com/embed/v2/' + m[1] : '' };
  }
  if (h === 'instagram.com') {
    m = path.match(/^\/(reel|reels|p|tv)\/([A-Za-z0-9_-]{5,40})/);
    return { site: 'Instagram', url: u.href, tall: true, embed: m ? `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/embed` : '' };
  }
  if (h === 'youtube.com' || h === 'youtu.be') {
    const id = h === 'youtu.be' ? path.slice(1).split('/')[0] : (u.searchParams.get('v') || (path.match(/^\/(shorts|embed|live)\/([A-Za-z0-9_-]{6,20})/) || [])[2]);
    const ok = id && /^[A-Za-z0-9_-]{6,20}$/.test(id);
    return { site: 'YouTube', url: u.href, tall: /^\/shorts\//.test(path), embed: ok ? 'https://www.youtube-nocookie.com/embed/' + id : '' };
  }
  return null;
}

let once = null;
// Newest first. No file or no connection: an empty list, so a page never breaks on it.
export function loadVideos() {
  if (!once) once = fetch('/videos.json').then(r => r.ok ? r.json() : { videos: [] })
    .then(d => (d.videos || []).filter(v => v && v.key && videoInfo(v.video))).catch(() => []);
  return once;
}

// A card with the photo, name and score of the place. A click opens its review.
export function videoCard(v) {
  return `<a class="sfv" href="${esc(v.url)}">
    <span class="sfv-ph"><span class="sfv-em">${esc(v.emoji || '🍽️')}</span>${v.photo ? `<img src="${esc(v.photo)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<span class="sfv-play" aria-hidden="true">▶</span></span>
    <strong>${esc(v.name)}</strong><small>${v.rating ? `<span class="sfv-st" aria-label="${esc(v.rating)} out of 5">${starStr(v.rating)}</span> ` : ''}${esc(v.where || '')}</small></a>`;
}
const CSS = `.sfv-row{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x proximity;padding-bottom:6px;-webkit-overflow-scrolling:touch}
.sfv{flex:0 0 138px;scroll-snap-align:start;color:#1A1208;text-decoration:none;font-family:'DM Sans',sans-serif;line-height:1.35}
.sfv-ph{position:relative;display:flex;align-items:center;justify-content:center;aspect-ratio:9/14;border-radius:14px;overflow:hidden;background:linear-gradient(135deg,#3D2F1A,#1A1208);margin-bottom:8px;font-size:34px}
.sfv-ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sfv-play{position:absolute;left:10px;bottom:10px;width:34px;height:34px;border-radius:50%;background:#D4521A;color:#fff;font-size:13px;display:flex;align-items:center;justify-content:center;padding-left:2px}
.sfv strong{display:block;font-size:14px;overflow-wrap:anywhere}.sfv small{display:block;color:#6B5B47;font-size:12.5px}.sfv-st{color:#C8901A}
.sfv:focus-visible{outline:3px solid #D4521A;outline-offset:3px;border-radius:14px}`;
export function videoStyles() {
  if (document.getElementById('sfvCss')) return;
  const s = document.createElement('style'); s.id = 'sfvCss'; s.textContent = CSS; document.head.appendChild(s);
}
// Fills `box` (which starts hidden, with a .sfv-row inside). Nothing to show: it stays hidden.
export async function videoRow(box, max = 8) {
  if (!box) return 0;
  // Only places with a photo: an empty card in this row says nothing.
  const list = (await loadVideos()).filter(v => v.photo).slice(0, max);
  if (!list.length) return 0;
  videoStyles();
  box.querySelector('.sfv-row').innerHTML = list.map(videoCard).join('');
  box.hidden = false;
  return list.length;
}
