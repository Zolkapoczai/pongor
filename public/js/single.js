// Önálló meccs: két név, egy mérkőzés. Ugyanolyan fordulóként tárolódik, mint a csapatmeccs, csak az 1. mérkőzése él,
// és a napló nem számolja bele a tabellába és a kimutatásokba (source: "single").
import { MATCHES, score } from "./rules.js";

// a kamera térfelet lát, ezért név nélkül is azt mondja meg, ki kicsoda
export const NAMELESS = ["Balról kezdő", "Jobbról kezdő"];
const two = (n) => String(n).padStart(2, "0");

export const singleId = (now = new Date()) => "meccs-" + now.toISOString().replace(/\D/g, "");
export function singleRound(left, right, now = new Date()) {
  const h = left.trim() || NAMELESS[0], a = right.trim() || NAMELESS[1];
  return {
    season: "", cls: "", group: "", no: 0, date: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`, venue: "", home: h, away: a,
    hp: [h, h, h], ap: [a, a, a], dbl: { h: [h, ""], a: [a, ""], sets: [] },
    sg: MATCHES.slice(1).map((m) => ({ h: m.h, a: m.a, no: +m.key, sets: [] })),
    sub: null, decl: null, source: "single", notes: "", edits: [], photoId: "", savedAt: now.toISOString(), unsure: [], live: {},
  };
}

// minden élőben felvett mérkőzés, a csapatmeccseké is, a legújabb elöl
export const recorded = (rounds) => rounds.flatMap((round) => Object.entries(round.live ?? {}).map(([key, live]) => ({
  round, key, s: score(live), at: live.points[0]?.t ?? round.savedAt, waiting: live.points.filter((p) => !p.sure).length + (live.ask?.length ?? 0),
}))).sort((x, y) => y.at.localeCompare(x.at));
