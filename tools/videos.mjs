// Which video belongs to which place. Used by build-pages.mjs; see js/sf-videos.js.
import { fold } from '../js/sf-core.js';
export const CHANNEL = 'UCGEZNGvbtAL4kzcUXru2cKQ';

const unxml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
export function parseFeed(xml) {
  return [...String(xml).matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    title: unxml((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '').trim(),
    video: unxml((e.match(/<link rel="alternate" href="([^"]+)"/) || [])[1] || ''),
    date: ((e.match(/<published>([^<]+)/) || [])[1] || '').slice(0, 10),
  })).filter(v => v.title && /^https:\/\/www\.youtube\.com\/shorts\/[A-Za-z0-9_-]+$/.test(v.video));
}

const words = s => ' ' + fold(s).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
// The place a title is about. The whole name must be in the title. With more than one
// match the longest name wins; still a tie (two dishes of one restaurant): none, so a
// video never ends up on the wrong review. The name before ":" counts as well.
// Short everyday names ("Hoya", "Rogue") also need the town, destination or country.
export function placeOfTitle(title, places) {
  const t = words(title);
  let best = [], size = 0;
  for (const p of places) {
    const full = words(p.name), base = words(String(p.name).split(':')[0]);
    const hit = [full, base].filter(n => n.trim().length > 2 && t.includes(n)).sort((a, b) => b.length - a.length)[0];
    if (!hit) continue;
    if (hit.trim().split(' ').length === 1 && ![p.town, p.destination, p.country].some(w => w && t.includes(words(w)))) continue;
    if (hit.length > size) { best = [p]; size = hit.length; } else if (hit.length === size) best.push(p);
  }
  return best.length === 1 ? best[0] : null;
}

// One video per place: the admin first, then by hand, then the newest Short, then what was found before
// (the YouTube feed only has the last 15 videos, so older finds are kept).
export function joinVideos({ entries, byHand, feed, before }) {
  const own = entries.filter(e => !e.place.member);
  const keyOf = p => `${p.coll}/${p.id}`;
  const byKey = new Map(own.map(e => [keyOf(e.place), e]));
  const out = new Map();
  const add = (key, video, date, source) => { if (byKey.has(key) && video && !out.has(key)) out.set(key, { key, video, date: date || '', source }); };
  own.forEach(e => {
    const v = typeof e.raw.reviewVideo === 'string' ? e.raw.reviewVideo.trim() : '';
    if (v) add(keyOf(e.place), v, e.raw.updatedAt instanceof Date ? e.raw.updatedAt.toISOString().slice(0, 10) : '', 'admin');
  });
  byHand.forEach(l => add(l.key, l.video, l.date, 'hand'));
  feed.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach(v => {
    const p = placeOfTitle(v.title, own.map(e => e.place));
    if (p) add(keyOf(p), v.video, v.date, 'youtube');
  });
  before.filter(v => v.source === 'youtube').forEach(v => add(v.key, v.video, v.date, 'youtube'));
  return [...out.values()].sort((a, b) => b.date.localeCompare(a.date));
}
