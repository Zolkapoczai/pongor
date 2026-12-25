// Játékosonként összesített statisztika a felvett egyesekből. A páros kimarad: a kamera térfelet lát, nem azt, hogy a pár melyik tagja ütött.
import { names } from "./rules.js";
import { NAMELESS, recorded } from "./single.js";
import { matchStats } from "./stats.js";

const SUMS = ["points", "serves", "serveWon", "shots", "fh", "bh", "timed"];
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
    const n = names(round, key), p = { h: who(round, n.h[0], round.home), a: who(round, n.a[0], round.away) }, st = matchStats(live, rallies);
    if (p.h?.id === p.a?.id) continue; // két névtelen, vagy ugyanaz a név mindkét oldalon
    for (const w of ["h", "a"]) {
      if (!p[w]) continue;
      if (!all.has(p[w].id)) all.set(p[w].id, { ...p[w], won: 0, lost: 0, played: 0, max: null, speed: 0, kinds: {}, lands: [], matches: [], ...Object.fromEntries(SUMS.map((k) => [k, 0])) });
      const o = all.get(p[w].id), m = st[w];
      if (s.winner) o[s.winner === w ? "won" : "lost"]++;
      for (const k of SUMS) o[k] += m[k];
      o.played += st.h.points + st.a.points;
      o.speed += (m.avg ?? 0) * m.timed;
      if (m.max != null) o.max = Math.max(o.max ?? 0, m.max);
      for (const [k, v] of Object.entries(m.kinds)) o.kinds[k] = (o.kinds[k] ?? 0) + v;
      o.lands.push(...m.lands);
      o.matches.push({ id: round.id, key, at, versus: n[other(w)][0], sets: [s.wins[w], s.wins[other(w)]], done: !!s.winner, avg: m.avg, max: m.max });
    }
  }
  return [...all.values()].map(({ speed, ...o }) => ({ ...o, avg: o.timed ? speed / o.timed : null }))
    .sort((x, y) => y.won - x.won || x.lost - y.lost || x.name.localeCompare(y.name, "hu"));
}
