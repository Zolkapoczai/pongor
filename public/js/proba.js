// Próbameccs: egy külön, kitalált nevű forduló, amit egy gomb indít. A napló nem listázza, így a tabellába és a
// kimutatásokba sem kerül be.
import { MATCHES, score } from "./rules.js";

export const TRIAL = "probameccs";
const left = "Balról kezdő", right = "Jobbról kezdő"; // a kamera térfelet lát, ezért a név is azt mondja meg

export const trialRound = () => ({
  season: "Próba", cls: "Próba", group: "Próba", no: 0, date: "", venue: "", home: "Próba A", away: "Próba B",
  hp: [left, left, left], ap: [right, right, right], dbl: { h: [left, left], a: [right, right], sets: [] },
  sg: MATCHES.slice(1).map((m) => ({ h: m.h, a: m.a, no: +m.key, sets: [] })),
  sub: null, decl: null, source: "manual", notes: "", edits: [], photoId: "", savedAt: new Date().toISOString(), unsure: [], live: {},
});

// a most futó próba mérkőzése, ha van
export function runningTrial(round, active) {
  const live = active?.round === TRIAL && round?.live?.[active.match];
  return live && !score(live).winner ? active.match : null;
}
// a következő még el nem kezdett egyes; undefined, ha mind a kilenc elfogyott
export const nextTrial = (round) => MATCHES.slice(1).find((m) => !round.live?.[m.key])?.key;
