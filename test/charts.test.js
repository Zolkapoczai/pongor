import test from "node:test";
import assert from "node:assert/strict";
import { density, line, onTable, percents, ticks } from "../public/js/charts.js";
import { timeline } from "../public/js/player.js";

test("a kerekített százalékok összege mindig 100", () => {
  assert.deepEqual(percents([1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(percents([255, 172, 37]), [55, 37, 8]);
  assert.deepEqual(percents([0, 0, 0]), [0, 0, 0]);
});

test("a tengely kerek számokból áll, és minden értéket lefed", () => {
  assert.deepEqual(ticks(33, 62), [30, 40, 50, 60, 70]);
  for (const [lo, hi] of [[0, 0], [50, 50], [0, 100], [12.4, 87.9], [71, 73]]) { const t = ticks(lo, hi); assert.ok(t.length >= 2 && t[0] <= lo && t.at(-1) >= hi, `${lo}..${hi}: ${t}`); }
  assert.ok(!line([{ v: 50, title: "<b>" }]).includes("NaN"), "egyetlen pont is rajzolható");
  assert.ok(!line([{ v: 50, title: "<b>" }]).includes("<b>"), "a felirat nem HTML");
});

test("a két játékos becsapódásai a másik térfelén, a saját szemszögükből", () => {
  const [h, a] = onTable([{ depth: 1, across: 0.2 }], [{ depth: 1, across: 0.2 }]); // mindketten az alapvonalra, balra
  assert.deepEqual([h, a], [{ x: 1, y: 0.2 }, { x: 0, y: 0.8 }]);
  assert.ok(Math.max(...density([h])) < 0.4, "egyetlen labda nem gócpont");
  assert.ok(Math.max(...density([h, h, h, h])) > 0.9);
});

test("a több darabban érkezett klip egyetlen idővonal", () => {
  const s = timeline([{ file: "a", from: 5, to: 10 }, { file: "b", from: 0, to: 3 }]);
  assert.deepEqual(s, [{ file: "a", a: 4, b: 10, at: 0 }, { file: "b", a: 0, b: 3.6, at: 6 }]);
  assert.equal(timeline([{ file: "a", from: 0.3, to: 2 }])[0].a, 0, "nem kezdődhet a felvétel előtt");
});
