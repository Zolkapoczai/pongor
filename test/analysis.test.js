import test from "node:test";
import assert from "node:assert/strict";
import { analyse, setStory } from "../public/js/analysis.js";

const point = (w, rally) => ({ w, sure: true, t: "2026-12-25T10:00:00.000Z", ...(rally ? { rally } : {}) });
const live = (points) => ({ first: "h", left: "h", points });
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const shot = (side, speed = null, stroke = null, kind = "drive") => ({ side, t: 0, kind, stroke, speed });
const texts = (x) => x.advice.tips.map((t) => t.text).join(" ");

test("a meccs menete: szettenként újraindul, és a szett utolsó pontja is a saját szettjéhez tartozik", () => {
  const { flow, h, a } = analyse(live([...many(11, () => point("h")), point("a"), point("a"), point("h")]), {});
  assert.deepEqual([flow[10].set, flow[10].lead, flow[10].score], [0, 11, [11, 0]]);
  assert.deepEqual(flow.slice(11).map((f) => [f.set, f.lead]), [[1, -1], [1, -2], [1, -1]]);
  assert.deepEqual([h.run, a.run], [11, 2]);
});

test("aki utoljára ért a labdához: nyerő ütés vagy hiba, térfélcsere után is", () => {
  const rallies = { r1: { dur: 1, shots: [shot("left"), shot("right"), shot("left")], bounces: [] }, r2: { dur: 1, shots: [shot("left", null, "bh")], bounces: [] } };
  const first = analyse(live([point("h", "r1"), point("a", "r2")]), rallies);
  assert.deepEqual([first.h.winners, first.h.errors, first.h.errorsBy.bh, first.a.winners], [1, 1, 1, 0]);
  const second = analyse(live([...many(11, () => point("h")), point("a", "r1")]), rallies); // a 2. szettben a vendég áll balra
  assert.deepEqual([second.a.winners, second.h.errors], [1, 0]);
});

test("kevés adatból nincs tanács", () => {
  const r = analyse(live([point("h"), point("a"), point("a")]), {});
  assert.deepEqual([r.h.advice, r.a.advice], [{ good: [], tips: [] }, { good: [], tips: [] }]);
});

test("gyenge adogatásra és pontsorozatra tanács, számmal; az ellenfélnek dicséret", () => {
  const r = analyse(live([...many(4, () => point("h")), ...many(11, () => point("a")), ...many(4, () => point("a"))]), {});
  assert.match(texts(r.h), /Variáld az adogatást/);
  assert.match(texts(r.h), /kérj időt/);
  assert.match(r.h.advice.tips.map((t) => t.why).join(" "), /\d+ pont \d+ közül \(\d+%\)/);
  assert.equal(r.a.advice.good.length, 1);
  assert.ok(r.h.advice.tips.length <= 3);
});

test("fonák hibák: a fonák gyakorlását tanácsolja", () => {
  const rallies = {}, points = many(10, (i) => {
    rallies["r" + i] = { dur: 2, bounces: [], shots: [shot("left", null, "fh"), shot("right", null, "fh"), shot("left", null, "bh")] };
    return point("a", "r" + i);
  });
  const r = analyse(live(points), rallies);
  assert.equal(r.h.errorsBy.bh, 10);
  assert.match(texts(r.h), /fonák ütésedet gyakorold/);
});

test("kiszámítható irány és lassulás: pontosan ez a két tanács, változatos játékra egyik sem", () => {
  // felváltva nyernek, így más szabály nem szólal meg
  const play = (speed, y) => {
    const rallies = {}, points = many(16, (i) => {
      rallies["r" + i] = { dur: 2, bounces: [{ side: "left", x: 0.1, y: 0.5 }, { side: "right", x: 0.95, y: y(i) }], shots: [shot("right"), shot("left", speed(i))] };
      return point(i % 2 ? "a" : "h", "r" + i);
    });
    return analyse(live(points), rallies).h.advice.tips.map((t) => t.text).sort();
  };
  assert.deepEqual(play((i) => (i < 8 ? 50 : 30), () => 0.9), ["Oszd be az erődet, a végére lassultak az ütéseid.", "Változtasd az irányt, most kiszámítható."]);
  assert.deepEqual(play(() => 40, (i) => (i % 4 < 2 ? 0.9 : 0.1)), []);
});

test("a tanács a legkiugróbb hármat adja, a hosszú labdamenet külön számít", () => {
  const rallies = {}, L = (n, id) => { rallies[id] = { dur: 1, bounces: [], shots: many(n, (i) => shot(i % 2 ? "right" : "left")) }; return id; };
  const points = [...many(4, (i) => point("h", L(3, "s" + i))), ...many(3, (i) => point("a", L(8, "l" + i))), ...many(3, (i) => point("h", L(3, "x" + i))), ...many(3, (i) => point("a", L(8, "y" + i)))];
  const r = analyse(live(points), rallies);
  assert.deepEqual([r.h.short, r.h.shortWon, r.h.long, r.h.longWon], [7, 7, 6, 0]);
  assert.match(texts(r.h), /Támadj korábban/);
  assert.match(texts(r.a), /Ne siess/);
});

test("a szett egy mondatban: vezetés, fordítás, szoros vég, félbemaradt állás", () => {
  const n = { h: "Anna", a: "Béla" }, flow = (s) => analyse({ first: "h", points: [...s].map((w) => ({ w })) }, {}).flow.filter((f) => f.set === 0), say = (s) => setStory(flow(s), n, 11);
  assert.equal(say("h".repeat(11)), "Anna az első ponttól végig vezetett.");
  assert.equal(say("ha" + "a".repeat(10)), "1:1 után végig Béla vezetett.");
  assert.equal(say("aaah" + "h".repeat(10)), "Anna 3 pontos hátrányból fordított.");
  assert.equal(say("ha".repeat(11) + "hh"), "Szoros szett volt, 11:11 után dőlt el.");
  assert.equal(say("hha"), "Anna vezet 1 ponttal.");
  assert.equal(say("ha"), "Döntetlen az állás.");
});
