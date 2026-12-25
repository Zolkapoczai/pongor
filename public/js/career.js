// Játékosonként összesített statisztika a felvett egyesekből. A páros kimarad: a kamera térfelet lát, nem azt, hogy a pár melyik tagja ütött.
import { names } from "./rules.js";
import { NAMELESS, recorded } from "./single.js";
import { advice, analyse } from "./analysis.js";

const SUMS = ["points", "serves", "serveWon", "receives", "receiveWon", "tight", "tightWon", "short", "shortWon", "long", "longWon", "winners", "errors", "shots", "fh", "bh", "timed"];
const other = (w) => (w === "h" ? "a" : "h");

// rallies: labdamenet-azonosító -> labdamenet, az összes meccsé együtt. aliases: a napló névegyesítései.
export function careers(rounds, rallies, aliases = {}) {
  const all = new Map();
  const who = (round, name, team) => {
    const n = (aliases[name] ?? name).trim().replace(/\s+/g, " ");
    // csapatmeccsnél a kitöltetlen név helyén a csapat neve áll, az nem játékos
    return NAMELESS.includes(n) || (round.source !== "single" && name === team) ? null : { id: n.toLocaleLowerCase("hu"), name: n };
  };
  for (const { round, key, s, at } of recorded(rounds)) {
    const live = round.live[key];
    if (key === "P" || !live.points.length) continue;
    const n = names(round, key), p = { h: who(round, n.h[0], round.home), a: who(round, n.a[0], round.away) }, st = analyse(live, rallies);
    if (p.h?.id === p.a?.id) continue; // két névtelen, vagy ugyanaz a név mindkét oldalon
    for (const w of ["h", "a"]) {
      if (!p[w]) continue;
      if (!all.has(p[w].id)) all.set(p[w].id, { ...p[w], won: 0, lost: 0, played: 0, max: null, speed: 0, durs: 0, seen: 0, kinds: {}, errorsBy: { fh: 0, bh: 0 }, lands: [], early: [], late: [], matches: [], ...Object.fromEntries(SUMS.map((k) => [k, 0])) });
      const o = all.get(p[w].id), m = st[w];
      if (s.winner) o[s.winner === w ? "won" : "lost"]++;
      for (const k of SUMS) o[k] += m[k];
      const total = st.h.points + st.a.points;
      o.played += total;
      o.durs += (st.avgDur ?? 0) * st.seen; o.seen += st.seen;
      o.errorsBy.fh += m.errorsBy.fh; o.errorsBy.bh += m.errorsBy.bh;
      o.speed += (m.avg ?? 0) * m.timed;
      if (m.max != null) o.max = Math.max(o.max ?? 0, m.max);
      for (const [k, v] of Object.entries(m.kinds)) o.kinds[k] = (o.kinds[k] ?? 0) + v;
      for (const k of ["lands", "early", "late"]) o[k].push(...m[k]);
      o.matches.push({ id: round.id, key, at, versus: n[other(w)][0], sets: [s.wins[w], s.wins[other(w)]], done: !!s.winner, won: s.winner === w, points: [m.points, total], clip: live.points.some((q) => q.clip), team: round.source === "single" ? "" : w === "h" ? round.home : round.away, avg: m.avg, max: m.max });
    }
  }
  return [...all.values()].map(({ speed, ...o }) => ({ ...o, avg: o.timed ? speed / o.timed : null, rally: o.seen ? o.durs / o.seen : null, team: o.matches.find((m) => m.team)?.team ?? "", advice: advice(o, { run: 0 }) }))
    .sort((x, y) => y.won - x.won || x.lost - y.lost || x.name.localeCompare(y.name, "hu"));
}

/* ---------- teljesítmény index ---------- */
// A megnyert pontok, szettek és meccsek arányának átlaga, 0-100. A félbemaradt meccs a pontjaival és a szettjeivel számít.
export function index(matches) {
  const sum = (f) => matches.reduce((a, m) => a + f(m), 0), done = matches.filter((m) => m.done);
  const rates = [[sum((m) => m.points[0]), sum((m) => m.points[1])], [sum((m) => m.sets[0]), sum((m) => m.sets[0] + m.sets[1])], [done.filter((m) => m.won).length, done.length]].filter(([, of]) => of).map(([n, of]) => n / of);
  return rates.length ? Math.round((rates.reduce((a, b) => a + b, 0) / rates.length) * 100) : null;
}
// mennyit változott az index az utolsó öt meccsel a korábbiakhoz képest; ha nincs korábbi, nincs mihez mérni
export const LAST = 5;
export const change = (matches) => (matches.length > LAST ? index(matches) - index(matches.slice(LAST)) : null);
// havonta egy pont; ha csak egy hónapból van adat, akkor meccsenként. matches: a legújabb elöl
export function trend(matches) {
  const rows = [...matches].reverse(), by = new Map();
  for (const m of rows) { const k = m.at.slice(0, 7); by.set(k, [...(by.get(k) ?? []), m]); }
  const name = (at, o) => new Date(at).toLocaleDateString("hu-HU", o).replace(/\.$/, "");
  return by.size > 1 ? [...by.values()].map((l) => ({ v: index(l), label: name(l[0].at, { month: "short" }), count: l.length }))
    : rows.map((m) => ({ v: index([m]), label: name(m.at, { month: "short", day: "numeric" }), count: 1 }));
}
