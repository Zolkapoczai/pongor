import test from "node:test";
import assert from "node:assert/strict";
import { score, names, settle, leftOf, formatText, MATCHES } from "../public/js/rules.js";

// "hha" -> három pont: hazai, hazai, vendég
const live = (s, first = "h") => ({ first, points: [...s].map((w) => ({ w })) });
const set = (h, a) => {
  // a vesztes pontjai előbb jönnek felváltva, hogy a szett ne érjen véget idő előtt
  const lo = Math.min(h, a), W = h > a ? "h" : "a", L = h > a ? "a" : "h";
  return (W + L).repeat(lo) + W.repeat(Math.max(h, a) - lo);
};

test("a szett 11 pontig tart, két pont különbséggel", () => {
  assert.deepEqual(score(live(set(11, 9))).wins, { h: 1, a: 0 });
  assert.deepEqual(score(live(set(11, 10))).wins, { h: 0, a: 0 });
  assert.deepEqual(score(live(set(11, 10))).sets, [[11, 10]]);
  assert.deepEqual(score(live(set(12, 10))).wins, { h: 1, a: 0 });
  assert.deepEqual(score(live(set(14, 16))).wins, { h: 0, a: 1 });
});

test("két pontonként cserél az adogatás, 10:10-től pontonként", () => {
  const who = (s, f) => score(live(s, f)).server;
  assert.deepEqual(["", "h", "ha", "hah", "haha"].map((s) => who(s)), ["h", "h", "a", "a", "h"]);
  const deuce = "ha".repeat(10);
  assert.equal(who(deuce), "h");
  assert.equal(who(deuce + "h"), "a");
  assert.equal(who(deuce + "ha"), "h");
  assert.equal(who("", "a"), "a");
});

test("a következő szettet az kezdi, aki előbb fogadott", () => {
  assert.equal(score(live(set(11, 3))).server, "a");
  assert.equal(score(live(set(11, 3) + set(11, 3))).server, "h");
});

test("térfélcsere szettenként, a döntő szettben 5 pontnál", () => {
  assert.equal(score(live("h")).swapped, false);
  const one = score(live(set(11, 3)));
  assert.equal(one.swapped, true);
  assert.equal(one.event, "set");
  const four = set(11, 1) + set(1, 11) + set(11, 1) + set(1, 11);
  assert.equal(score(live(four + "hhhh")).swapped, false);
  const five = score(live(four + "hhhhh"));
  assert.equal(five.swapped, true);
  assert.equal(five.event, "ends");
  assert.equal(score(live(four + "hhhhhaaaaa")).event, null);
});

test("három nyert szettnél vége, utána nincs adogató", () => {
  const s = score(live(set(11, 5) + set(9, 11) + set(11, 5) + set(12, 10)));
  assert.equal(s.winner, "h");
  assert.equal(s.event, "match");
  assert.equal(s.server, null);
  assert.deepEqual(s.sets, [[11, 5], [9, 11], [11, 5], [12, 10]]);
  assert.equal(s.extra, 0);
});

test("középen javított pont után minden újraszámolódik, pont nem vész el", () => {
  const l = live(set(11, 9) + "aaa");
  assert.deepEqual(score(l).sets, [[11, 9], [0, 3]]);
  l.points[0].w = "a"; // 10:10 után jön a három vendégpont
  const s = score(l);
  assert.deepEqual(s.sets, [[10, 12], [0, 1]]);
  assert.equal(s.sets.flat().reduce((x, y) => x + y), l.points.length);
});

test("a mérkőzés vége utáni pontok nem számítanak, de látszanak", () => {
  const s = score(live(set(11, 0).repeat(3) + "aa"));
  assert.equal(s.winner, "h");
  assert.equal(s.extra, 2);
  assert.deepEqual(s.sets, [[11, 0], [11, 0], [11, 0]]);
});

test("üres napló", () => {
  const s = score({ first: "a", points: [] });
  assert.deepEqual([s.sets, s.cur, s.server, s.event], [[], [0, 0], "a", null]);
});

test("játéksorrend és nevek a cserével együtt", () => {
  assert.deepEqual(MATCHES.map((m) => m.key), ["P", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
  const r = {
    hp: ["Első", "Második", "Harmadik"], ap: ["Iksz", "Ipszilon", "Zé"],
    dbl: { h: ["Első", "Második"], a: ["Iksz", "Zé"] }, sub: { team: "home", name: "Csere", match: 5 },
  };
  assert.deepEqual(names(r, "P"), { h: ["Első", "Második"], a: ["Iksz", "Zé"] });
  assert.deepEqual(names(r, "2"), { h: ["Második"], a: ["Ipszilon"] });
  assert.deepEqual(names(r, "5"), { h: ["Csere"], a: ["Iksz"] });
  assert.deepEqual(names(r, "7"), { h: ["Harmadik"], a: ["Ipszilon"] });
  const blank = { ...r, home: "Hazai SE", away: "Vendég SK", dbl: { h: ["", ""], a: ["", "Zé"] } };
  assert.deepEqual(names(blank, "P"), { h: ["Hazai SE"], a: ["Zé"] }, "kitöltetlen páros: a csapat neve");
});

test("a kamera térfelet lát, abból lesz játékos, szettcsere után fordítva", () => {
  const cam = (side, sure = false) => ({ w: "h", src: "camera", side, sure });
  const l = { first: "h", left: "a", points: [cam("left"), cam("right")] };
  settle(l);
  assert.deepEqual(l.points.map((p) => p.w), ["a", "h"]);
  const l2 = { first: "h", left: "h", points: [...live(set(11, 5)).points, cam("left")] };
  assert.equal(leftOf(l2), "a");
  settle(l2);
  assert.equal(l2.points.at(-1).w, "a");
  l2.points.splice(0, 1); // kiderül, hogy a szett még nem ért véget: a jóvá nem hagyott pont visszafordul
  settle(l2);
  assert.equal(l2.points.at(-1).w, "h");
  l2.points.at(-1).sure = true; // amit ember hagyott jóvá, azt nem írja át
  l2.points.unshift({ w: "h" });
  settle(l2);
  assert.equal(l2.points.at(-1).w, "h");
});

test("más meccsrendszer: 1, 2 és 4 nyert szett", () => {
  const as = (need, s) => score({ ...live(s), need });
  assert.equal(as(2, set(11, 5) + set(11, 5)).winner, "h");
  assert.equal(as(2, set(11, 5) + set(5, 11)).winner, null);
  assert.deepEqual([as(4, set(11, 5).repeat(3)).winner, as(4, set(11, 5).repeat(4)).winner], [null, "h"]);
  // a döntő szett mindig a lehetséges utolsó: ott 5 pontnál van térfélcsere
  assert.equal(as(2, set(11, 5) + set(5, 11) + "hhhhh").event, "ends");
  assert.equal(as(3, set(11, 5) + set(5, 11) + "hhhhh").event, null);
  assert.equal(as(4, (set(11, 5) + set(5, 11)).repeat(3) + "hhhhh").event, "ends");
  const one = as(1, "hhhhh");
  assert.deepEqual([one.event, one.swapped, as(1, set(11, 5)).winner], ["ends", true, "h"]);
});

test("21 pontos szett: 5 pontonként cserél az adogatás, 20:20-tól pontonként, a döntőben 10-nél van térfélcsere", () => {
  const as = (s, need = 2) => score({ ...live(s), need, to: 21 });
  assert.deepEqual([as(set(11, 5)).wins.h, as(set(21, 19)).wins.h, as(set(21, 20)).wins.h, as(set(22, 20)).wins.h], [0, 1, 0, 1]);
  assert.deepEqual(["hhhh", "hhhhh", "hhhhhhhhh", "hhhhhhhhhh"].map((s) => as(s).server), ["h", "a", "a", "h"]);
  assert.deepEqual(["", "h", "ha"].map((s) => as("ha".repeat(20) + s).server), ["h", "a", "h"]);
  const last = set(21, 5) + set(5, 21);
  assert.deepEqual([as(last + "h".repeat(9)).event, as(last + "h".repeat(10)).event, as(last + "h".repeat(10)).swapped], [null, "ends", true]);
});

test("a rendszer neve csak akkor látszik, ha eltér a szokásostól", () => {
  assert.deepEqual([{}, undefined, { need: 3, to: 11 }, { need: 1, to: 21 }, { need: 4 }].map(formatText), ["", "", "", "1 szett, 21 pontig", "4 nyert szett, 11 pontig"]);
});
