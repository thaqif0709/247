// Which night is being played, and what the player has done on the nights before it.
// A night is chosen on the start screen (or with ?night=3 in the address); the page is loaded
// afresh for each night, so nothing has to be reset by hand. What carries over (the furthest
// night reached, and the choices the endings depend on) is kept in localStorage.

const KEY = '247.save';
function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
const save = { night: 1, reached: 1, flags: {}, ...read() };
function write() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} }

const query = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const clampNight = (n) => Math.min(5, Math.max(1, Math.round(+n) || 1));

export const NIGHT = clampNight(query.get('night') ?? save.night);
if (query.has('night')) { save.night = NIGHT; write(); }

// Choices that the endings turn on. ?flags=stopped,answered sets them from the address (for testing).
for (const f of (query.get('flags') || '').split(',').filter(Boolean)) save.flags[f] = true;
export const FLAGS = save.flags;
export function setFlag(key, value = true) { save.flags[key] = value; write(); }
export const reached = () => Math.max(save.reached, NIGHT);

// The night is over: the next one is unlocked and becomes the one to play.
export function completeNight() {
  save.reached = Math.max(save.reached, Math.min(5, NIGHT + 1));
  save.night = Math.min(5, NIGHT + 1);
  write();
}
export function goToNight(n, extra = '') {
  save.night = clampNight(n); write();
  // (a relay or a testing switch given in the address stays in it)
  const q = new URLSearchParams(location.search), keep = ['relay', 'stub'].filter((k) => q.has(k)).map((k) => `&${k}${q.get(k) ? '=' + encodeURIComponent(q.get(k)) : ''}`).join('');
  location.href = location.pathname + `?night=${save.night}${extra}${keep}`;
}
// Back to the first night with nothing remembered (after an ending).
export function resetSave() { save.night = 1; save.flags = {}; for (const k of Object.keys(FLAGS)) delete FLAGS[k]; write(); }

// What each night is like. `start` is the dashboard clock at the start, in minutes after
// midnight; `rain` 0..1.4 scales how much is falling; `fog` is the density of the dark.
export const NIGHTS = {
  1: { title: 'The Route', start: 72, rain: 1, fog: 0.024, traffic: true },
  2: { title: 'Wrong Addresses', start: 48, rain: 0.7, fog: 0.03, traffic: true },
  3: { title: 'The Hitchhiker', start: 139, rain: 1.4, fog: 0.027, traffic: true },
  4: { title: 'The Loop', start: 121, rain: 0.45, fog: 0.04, traffic: false },
  5: { title: 'The Last Delivery', start: 136, rain: 0, fog: 0.019, traffic: false },
};
export const TONIGHT = NIGHTS[NIGHT];
