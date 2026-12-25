import test from "node:test";
import assert from "node:assert/strict";
import { standings } from "../public/js/table.js";

// hazai, vendég, mérkőzések, szettek, labdamenetek
const g = (home, away, h, a, sh = h * 3, sa = a * 3, ph = sh * 11, pa = sa * 11) => ({ home, away, h, a, sh, sa, ph, pa });
const order = (list) => standings(list).map((t) => t.n);

test("győzelem 3, döntetlen 2, vereség 1 pont", () => {
  const t = standings([g("A", "B", 6, 4), g("B", "C", 5, 5)]);
  assert.deepEqual(t.map((x) => [x.n, x.g, x.w, x.d, x.l, x.pts]), [["A", 1, 1, 0, 0, 3], ["B", 2, 0, 1, 1, 3], ["C", 1, 0, 1, 0, 2]]);
});

test("két azonos pontszámú csapatnál az egymás elleni eredmény dönt, nem az összesített arány", () => {
  // A és B is 4 pontos, B összesített aránya jobb, de A verte meg B-t
  assert.deepEqual(order([g("A", "B", 6, 4), g("C", "A", 6, 4), g("B", "D", 10, 0), g("C", "D", 6, 4)]).slice(0, 3), ["C", "A", "B"]);
});

test("egymás elleni döntetlennél a szett-, aztán a labdamenet-különbség dönt", () => {
  assert.deepEqual(order([g("A", "B", 5, 5, 17, 20)]), ["B", "A"]);
  assert.deepEqual(order([g("A", "B", 5, 5, 18, 18, 300, 310)]), ["B", "A"]);
});

test("három azonos pontszámú csapatnál az összes mérkőzés aránya dönt", () => {
  assert.deepEqual(order([g("A", "B", 6, 4), g("B", "C", 9, 1), g("C", "A", 6, 4)]), ["B", "A", "C"]);
});

test("ha nem játszottak még egymással, az összesített arány dönt", () => {
  assert.deepEqual(order([g("A", "X", 6, 4), g("B", "Y", 10, 0)]).slice(0, 2), ["B", "A"]);
});
