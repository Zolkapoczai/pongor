import test from "node:test";
import assert from "node:assert/strict";
import { matchStats } from "../public/js/stats.js";

const shot = (side, kind, stroke, speed) => ({ side, t: 0, kind, stroke, speed });

test("adogatás, fogadás, ütések és becsapódások játékosonként", () => {
  const live = { first: "h", left: "h", points: [{ w: "h", rally: "r1" }, { w: "a" }, { w: "a", rally: "r2" }] };
  const rallies = {
    r1: { dur: 4, shots: [shot("left", "serve", "fh", 20), shot("right", "push", "bh", 18), shot("left", "smash", "fh", 60)],
      bounces: [{ side: "left", x: 0.2, y: 0.5 }, { side: "right", x: 0.75, y: 0 }, { side: "left", x: 0.25, y: 0 }, { side: "right", x: 1, y: 1 }] },
    r2: { dur: 2, shots: [shot("right", "serve", null, null)], bounces: [] },
  };
  const s = matchStats(live, rallies);
  assert.deepEqual([s.h.points, s.h.serves, s.h.serveWon], [1, 2, 1]);
  assert.deepEqual([s.a.points, s.a.serves, s.a.serveWon], [2, 1, 1]);
  assert.deepEqual([s.h.shots, s.h.fh, s.h.bh, s.h.kinds.smash, s.h.max, s.h.avg], [2, 2, 0, 1, 60, 60]); // az adogatás nem számít az átlagba
  assert.deepEqual([s.a.shots, s.a.bh, s.a.max], [2, 1, 18]);
  // az adogatás saját térfélen pattanó labdája nem becsapódás; a bal oldali játékos szemszögéből nézve
  assert.deepEqual(s.h.lands, [{ depth: 0.5, across: 1 }, { depth: 1, across: 0 }]);
  assert.deepEqual(s.a.lands, [{ depth: 0.5, across: 0 }]);
  assert.deepEqual([s.seen, s.longest, s.avgShots, s.avgDur], [2, 3, 2, 3]);
});

test("labdamenet nélkül is van adogatási statisztika", () => {
  const s = matchStats({ first: "a", points: [{ w: "a" }, { w: "a" }] }, {});
  assert.deepEqual([s.a.serves, s.a.serveWon, s.h.serves, s.seen, s.a.max], [2, 2, 0, 0, null]);
});
