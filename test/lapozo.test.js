import test from "node:test";
import assert from "node:assert/strict";
import { board, question, tapOp, toZero } from "../public/js/lapozo.js";

const live = (s, over = {}) => ({ first: "h", points: [...s].map((w) => ({ w })), ...over });
const set = "h".repeat(11), lost = "a".repeat(11);

test("a tábla az állást, a szetteket és az adogatót mutatja", () => {
  const b = board(live(set + "hha"));
  assert.deepEqual([b.nums, b.wins, b.server, b.label, b.last], [[2, 1], [1, 0], "h", "2. szett", null]);
  assert.deepEqual([board(live("")).nums, board(live("")).label], [[0, 0], "1. szett"]);
});

test("a lezárt szett végeredménye külön megvan, a tábla utána nulláról indul", () => {
  const b = board(live(lost));
  assert.deepEqual([b.last, b.nums, b.wins, b.label], [[0, 11], [0, 0], [0, 1], "Térfélcsere"]);
  assert.equal(board(live(lost + "h")).last, null, "a következő pontnál már nem");
});

test("a meccs végén az utolsó szett állása marad kint", () => {
  const b = board(live(set + set + "a".repeat(9) + set));
  assert.deepEqual([b.nums, b.wins, b.winner, b.server, b.label, b.last], [[11, 9], [3, 0], "h", null, "Végeredmény", null]);
  assert.deepEqual(board(live("h".repeat(21), { need: 1, to: 21 })).nums, [21, 0]);
});

test("a nullára pörgés mindig csökken, nullán ér véget, és rövid", () => {
  for (let n = 0; n < 40; n++) {
    const v = toZero(n);
    assert.ok(v.length <= 6 && (n === 0 ? !v.length : v.at(-1) === 0), String(n));
    assert.ok([n, ...v].every((x, i, l) => !i || x < l[i - 1]), `${n}: ${v}`);
  }
});

test("kétfős mód: a koppintás új pont, vagy válasz a legutóbbi kérdésre", () => {
  const l = live("ha");
  assert.deepEqual(tapOp(l, "a"), { op: "point", w: "a", n: 2 });
  assert.deepEqual(tapOp({ ...l, ask: [{ rally: "r1" }, { rally: "r2" }] }, null), { op: "answer", rally: "r2", w: null, n: 2 });
});

test("kétfős mód: a kérdés megmondja, melyik labdamenetről van szó", () => {
  const t = (s) => `2026-12-25T18:00:0${s}.000Z`, l = { first: "h", points: [{ w: "h", t: t(1) }, { w: "a", t: t(2) }, { w: "a", t: t(5) }] };
  assert.equal(question(l), "");
  assert.equal(question({ ...l, ask: [{ rally: "r", t: t(9) }] }), "Kié a pont?");
  assert.equal(question({ ...l, ask: [{ rally: "r", t: t(3) }] }), "Kié volt a pont 1:1 után?");
});
