// Lapozós számok, mint a sportcsarnokok felfordítható eredményjelzőjén. A kinézetük a kijelzo.html stílusában van.
import { score } from "./rules.js";

// Mit mutasson a tábla. A meccs végén az utolsó szett állása marad kint; last: az éppen most lezárt szett.
export function board(live) {
  const s = score(live);
  return {
    nums: s.winner ? s.sets.at(-1) : s.cur, wins: [s.wins.h, s.wins.a], server: s.server, winner: s.winner, points: live.points.length,
    last: s.event === "set" ? s.sets.at(-1) : null, label: s.winner ? "Végeredmény" : s.event ? "Térfélcsere" : `${s.wins.h + s.wins.a + 1}. szett`,
  };
}
/* ---------- kétfős mód: a játékosok maguk koppintanak ---------- */
// Mit jelentsen a koppintás w oldalán (null: nem volt pont). Azt, hogy a kamera ugyanezt a pontot jelentette-e, a szerver dönti el.
export function tapOp(live, w) {
  const n = live.points.length, q = live.ask?.at(-1);
  return q ? { op: "answer", rally: q.rally, w, n } : { op: "point", w, n };
}
// A legutóbbi eldöntetlen labdamenet kérdése. Ha azóta volt már pont, az akkori állás segít felidézni.
export function question(live) {
  const q = live.ask?.at(-1);
  if (!q) return "";
  const before = live.points.filter((p) => p.t < q.t);
  return before.length === live.points.length ? "Kié a pont?" : `Kié volt a pont ${board({ ...live, points: before }).nums.join(":")} után?`;
}
// a nullára pörgés állomásai, legfeljebb hat lapozás
export const toZero = (n) => { const k = Math.min(n, 6); return Array.from({ length: k }, (_, i) => Math.round(n * (1 - (i + 1) / k))); };

const FLIP = 320; // egy lapozás, ezredmásodperc
const half = (cls, v) => { const i = document.createElement("i"); i.className = cls; i.dataset.v = v; return i; };

// Egy kártya átlapozása. Előre: a felső lap lebillen, és alul az új szám csattan a helyére. Vissza (visszavonásnál): fordítva.
function flip(card, v, back, ms) {
  const old = card.dataset.v, [top, bottom] = card.children;
  if (old === v) return;
  card.dataset.v = v;
  card.querySelectorAll(".mozog").forEach((x) => x.remove()); // gyors egymásutánban az előző lapozás azonnal véget ér
  const rest = () => { top.dataset.v = bottom.dataset.v = v; };
  if (!ms || matchMedia("(prefers-reduced-motion:reduce)").matches) return rest();
  top.dataset.v = back ? old : v; bottom.dataset.v = back ? v : old;
  const a = half(`${back ? "lent" : "fent"} mozog`, old), b = half(`${back ? "fent" : "lent"} mozog`, v), dir = back ? 1 : -1;
  card.append(a, b);
  a.animate([{ transform: "rotateX(0)", filter: "brightness(1)" }, { transform: `rotateX(${dir * 90}deg)`, filter: "brightness(.45)" }], { duration: ms / 2, easing: "ease-in", fill: "both" });
  b.animate([{ transform: `rotateX(${-dir * 90}deg)`, filter: "brightness(1.5)" }, { transform: "rotateX(0)", filter: "brightness(1)", offset: 0.72 }, { transform: `rotateX(${-dir * 9}deg)`, offset: 0.86 }, { transform: "rotateX(0)", filter: "brightness(1)" }],
    { duration: ms / 2, delay: ms / 2, easing: "ease-in", fill: "both" }).onfinish = () => { if (!b.isConnected) return; rest(); a.remove(); b.remove(); };
}

// Szám egy elembe, slots darab kártyából. A fölösleges első kártya összecsukódik, így az egyjegyű szám középen áll.
export function number(el, slots) {
  el.innerHTML = '<span class="lap nincs" data-v=""><i class="fent" data-v=""></i><i class="lent" data-v=""></i></span>'.repeat(slots);
  return (n, { back = false, ms = FLIP } = {}) => {
    const text = String(n).padStart(slots, " ");
    [...el.children].forEach((card, i) => { const v = text.at(i - slots).trim(); card.classList.toggle("nincs", !v); if (v) flip(card, v, back, ms); });
  };
}
