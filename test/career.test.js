import test from "node:test";
import assert from "node:assert/strict";
import { careers, change, index, trend } from "../public/js/career.js";
import { singleRound } from "../public/js/single.js";

const shot = (side, speed, kind = "drive") => ({ side, t: 0, kind, stroke: "fh", speed });
const pts = (w, n, day, rally) => Array.from({ length: n }, (_, i) => ({ w, sure: true, t: `2026-12-${day}T10:00:00.000Z`, ...(i === 0 && rally ? { rally } : {}) }));
const match = (id, left, right, points) => ({ ...singleRound(left, right), id, live: { 1: { first: "h", left: "h", points, ask: [] } } });
const rallies = {
  r1: { dur: 2, shots: [shot("left", 40), shot("left", 20), shot("right", 90)], bounces: [] },
  r2: { dur: 2, shots: [shot("left", 25), shot("right", 60)], bounces: [] },
};

test("két meccs összege játékosonként, bármelyik oldalon kezdett", () => {
  const [anna, bela, ...rest] = careers([
    match("a", "Anna", "Béla", pts("h", 33, 10, "r1")), // Anna 3:0
    match("b", "béla ", " Anna", pts("a", 5, 12, "r2")), // félbemaradt, Anna a jobb oldalon
  ], rallies);
  assert.equal(rest.length, 0, "a szóköz és a kisbetű nem csinál új játékost");
  assert.deepEqual([anna.won, anna.lost, anna.points, anna.played], [1, 0, 38, 38]);
  assert.deepEqual([bela.won, bela.lost, bela.points, bela.played], [0, 1, 0, 38]);
  assert.deepEqual([anna.shots, anna.max, anna.avg], [3, 60, 40]); // 40, 20, 60: ütésenként átlagol, nem meccsenként
  assert.deepEqual([bela.shots, bela.max, bela.kinds.drive], [2, 90, 2]);
  assert.deepEqual(anna.matches.map((m) => [m.id, m.sets, m.done, m.avg]), [["b", [0, 0], false, 60], ["a", [3, 0], true, 30]], "a legújabb elöl");
});

test("névegyesítés igen, név nélküli játékos és páros nem", () => {
  const team = { ...match("c", "x", "y", []), source: "manual", home: "Próba SE", away: "Teszt SK", hp: ["Anna", "", ""], ap: ["Cili", "", ""], dbl: { h: ["Anna", "Dóra"], a: ["Cili", "Edit"], sets: [] } };
  team.live = { P: { first: "h", left: "h", points: pts("h", 4, 11) }, 1: { first: "h", left: "h", points: pts("a", 3, 11) }, 2: { first: "h", left: "h", points: pts("h", 2, 11) } };
  const list = careers([match("a", "Annus", "", pts("h", 2, 10)), match("b", "", "", pts("h", 2, 10)), team], {}, { Annus: "Anna" });
  assert.deepEqual(list.map((p) => [p.name, p.matches.length, p.points]), [["Anna", 2, 2], ["Cili", 1, 3]]);
});

test("kamera nélkül a sebesség ismeretlen, nem nulla", () => {
  const [p] = careers([match("a", "Anna", "Béla", pts("h", 2, 10))], {});
  assert.deepEqual([p.avg, p.max, p.shots], [null, null, 0]);
});

test("teljesítmény index, változás és trend", () => {
  const m = (at, won, points, sets, done = true) => ({ at: at + "T10:00:00.000Z", won, done, points, sets });
  assert.equal(index([m("2026-12-10", true, [30, 60], [3, 1])]), 75); // pont 50%, szett 75%, meccs 100%
  assert.equal(index([m("2026-12-10", false, [6, 10], [0, 0], false)]), 60, "félbemaradt meccsnél csak a pont számít");
  assert.equal(index([]), null);
  const win = m("2026-12-10", true, [33, 33], [3, 0]), loss = m("2026-10-10", false, [0, 33], [0, 3]);
  assert.equal(change([win, win, win, win, win]), null, "öt meccsnél még nincs mihez mérni");
  assert.equal(change([win, win, win, win, win, loss]), 83); // 83 az összes, 0 az utolsó öt nélkül
  assert.deepEqual(trend([win, win, loss]).map((t) => [t.v, t.count]), [[0, 1], [100, 2]], "havonta egy pont, a régi elöl");
  assert.equal(trend([win, { ...win }]).length, 2, "egyetlen hónapnál meccsenként egy");
});
