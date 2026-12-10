// sf-courses.js: the course of a dish Strong Foodie rated (5 Dec 2026).
// dishes/{id}.course is one of these keys, or missing / '' when not set.
// The app (Rork) uses the same keys and labels.
export const COURSES = [
  ['starter', 'Starter'],
  ['main', 'Main'],
  ['dessert', 'Dessert'],
  ['side', 'Side'],
  ['drink', 'Drink'],
];
const LABEL = new Map(COURSES);
export const cleanCourse = v => (LABEL.has(v) ? v : '');
export const courseLabel = v => LABEL.get(v) || '';
// Best first; on the same score the menu order (starter, main, dessert, side, drink), then the name.
const ORDER = new Map(COURSES.map(([k], i) => [k, i]));
export function sortDishes(list) {
  return list.slice().sort((a, b) =>
    ((b.rating || 0) - (a.rating || 0)) ||
    ((ORDER.has(a.course) ? ORDER.get(a.course) : 9) - (ORDER.has(b.course) ? ORDER.get(b.course) : 9)) ||
    String(a.name || '').localeCompare(String(b.name || '')));
}
// The single best dish: only when it scores higher than every other dish of the place.
export function bestDish(list) {
  const s = sortDishes(list.filter(d => typeof d.rating === 'number' && d.rating > 0));
  if (!s.length) return null;
  if (s.length > 1 && s[1].rating >= s[0].rating) return null;
  return s[0];
}
