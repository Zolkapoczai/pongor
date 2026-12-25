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
  for (const o of [out.h, out.a]) { o.avg = mean(o.speeds); delete o.speeds; }
  return { ...out, seen: seen.length, longest: Math.max(0, ...seen.map((r) => r.shots.length)), avgShots: mean(seen.map((r) => r.shots.length)), avgDur: mean(seen.map((r) => r.dur)) };
}
