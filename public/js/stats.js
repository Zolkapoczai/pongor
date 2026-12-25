import { leftOf, score } from "./rules.js";

const other = (s) => (s === "h" ? "a" : "h");
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const blank = () => ({ points: 0, serves: 0, serveWon: 0, shots: 0, fh: 0, bh: 0, kinds: {}, speeds: [], max: null, avg: null, lands: [] });

// Egy mérkőzés statisztikája a pontnaplóból és a kamera labdameneteiből (rallies: azonosító -> labdamenet).
export function matchStats(live, rallies) {
  const out = { h: blank(), a: blank() }, seen = [];
  const counted = live.points.length - score(live).extra;
  live.points.slice(0, counted).forEach((p, i) => {
    const before = { ...live, points: live.points.slice(0, i) }, server = score(before).server, left = leftOf(before);
    const who = (side) => (side === "left" ? left : other(left));
    out[p.w].points++;
    out[server].serves++;
    if (p.w === server) out[server].serveWon++;
    const r = rallies[p.rally];
    if (!r) return;
    seen.push(r);
    for (const s of r.shots) {
      const o = out[who(s.side)];
      o.shots++;
      if (s.stroke) o[s.stroke]++;
      if (s.kind) o.kinds[s.kind] = (o.kinds[s.kind] ?? 0) + 1;
      if (s.speed != null) { o.max = Math.max(o.max ?? 0, s.speed); if (s.kind !== "serve") o.speeds.push(s.speed); }
    }
    r.bounces.forEach((b, k) => {
      if (k === 0 && who(b.side) === server) return; // az adogatás első pattanása a saját térfélen
      // az ütő játékos szemszögéből: depth 0 a háló, 1 az alapvonal; across 0 a bal keze felőli oldal
      const fromLeft = b.side === "right";
      out[other(who(b.side))].lands.push({ depth: Math.abs(b.x - 0.5) * 2, across: fromLeft ? 1 - b.y : b.y });
    });
  });
  for (const o of [out.h, out.a]) { o.avg = mean(o.speeds); o.timed = o.speeds.length; delete o.speeds; }
  return { ...out, seen: seen.length, longest: Math.max(0, ...seen.map((r) => r.shots.length)), avgShots: mean(seen.map((r) => r.shots.length)), avgDur: mean(seen.map((r) => r.dur)) };
}

/* ---------- megjelenítés: a meccs oldala és a Játékosok oldal ugyanazokat a sorokat mutatja ---------- */
export const num = (v, d = 0) => (v == null ? "–" : v.toFixed(d).replace(".", ","));
export const share = (n, of) => (of ? `${n}/${of} (${num(n / of * 100)}%)` : "–");
const kmh = (v) => (v == null ? "–" : `${num(v)} km/h`);
const KINDS = { drive: "Támadó ütés", smash: "Lecsapás", push: "Tolás", lob: "Ívelt ütés" };
// egy sor: felirat, szöveg, és ha van értelme sávnak, a sáv alapja
export const SERVE_ROW = ["Saját adogatásból nyert", (o) => share(o.serveWon, o.serves), (o) => (o.serves ? o.serveWon / o.serves : 0)];
export const CAMERA_ROWS = [["Leggyorsabb ütés, becslés", (o) => kmh(o.max), (o) => o.max], ["Átlagos sebesség, becslés", (o) => kmh(o.avg), (o) => o.avg], ["Ütések", (o) => o.shots, (o) => o.shots],
  ["Tenyeres / fonák, becslés", (o) => (o.fh + o.bh ? `${o.fh} / ${o.bh}` : "–")], ...Object.entries(KINDS).map(([k, t]) => [t + ", becslés", (o) => o.kinds[k] ?? 0, (o) => o.kinds[k] ?? 0])];
// az ellenfél térfele az ütő játékos szemszögéből, alul a háló; w: ki üt, az ellenfele színe a háttér; a label már HTML-biztos szöveg
export const landMap = (lands, label, w) => `<svg viewBox="-2 -2 157 143" role="img" aria-label="${label} becsapódásai az ellenfél térfelén"><rect width="153" height="137" fill="var(--${w === "h" ? "citrom" : "grafit"})" stroke="#fff" stroke-width="4"/><path d="M76.5 0V137" stroke="#fff" stroke-width="1.5"/><path d="M-2 138H155" stroke="var(--tinta)" stroke-width="4" stroke-dasharray="3 2"/>${lands.map((l) => `<circle cx="${(l.across * 153).toFixed(1)}" cy="${((1 - l.depth) * 137).toFixed(1)}" r="4" fill="#fff" stroke="var(--tinta)" stroke-width="1.2"/>`).join("")}</svg>`;
