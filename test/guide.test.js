import test from "node:test";
import assert from "node:assert/strict";
import { estimateShift, judgeAngle, judgeFraming, judgeLevel, judgePosition, judgeShake, phoneTilt } from "../public/js/vision/camera-guide.js";
import { LOW_LIGHT, STARVE, StarveWatch, frameLuma, frameSig } from "../public/js/vision/guards.js";

// sarkok sorrendje, mint a kamera.js sorted(): bal elöl, bal hátul, jobb hátul, jobb elöl
const side = [{ x: 200, y: 280 }, { x: 200, y: 220 }, { x: 800, y: 220 }, { x: 800, y: 280 }];

test("állványsegéd: hely és méret a sarkokból", () => {
  assert.equal(judgePosition(side, 960, 540).ok, true);
  assert.equal(judgeFraming(side, 960, 540).ok, true);
  const end = [{ x: 280, y: 500 }, { x: 330, y: 200 }, { x: 470, y: 200 }, { x: 520, y: 500 }]; // az asztal vége mögül
  assert.equal(judgePosition([end[0], end[3], end[2], end[1]], 960, 540).ok, false);
  assert.match(judgeFraming(side.map((p) => ({ x: p.x / 2, y: p.y / 2 })), 960, 540).text, /menj közelebb/);
  assert.match(judgeFraming(side.map((p, i) => (i ? p : { ...p, x: 10 })), 960, 540).text, /menj hátrébb/);
  assert.equal(judgeFraming(null, 960, 540).ok, null);
});

test("a telefon dőlése a szenzor szögeiből, mindkét fekvő helyzetben", () => {
  const near = (t, pitch, roll) => { assert.ok(Math.abs(t.pitch - pitch) < 0.01, `pitch ${t.pitch}`); assert.ok(Math.abs(t.roll - roll) < 0.01, `roll ${t.roll}`); };
  near(phoneTilt(0, -90, 90), 0, 0);
  near(phoneTilt(0, -75, 90), 15, 0);
  near(phoneTilt(0, 75, 270), 15, 0);
  near(phoneTilt(75, 0, 0), 15, 0);
  assert.ok(Math.abs(Math.abs(phoneTilt(6, -90, 90).roll) - 6) < 0.01);
  assert.equal(phoneTilt(null, null, 0), null);
});

test("dőlés: 10-25 fok lefelé és 3 fokon belüli vízszint a jó, szenzor nélkül nincs ítélet", () => {
  assert.equal(judgeAngle({ pitch: 15, roll: 0 }).ok, true);
  assert.match(judgeAngle({ pitch: 2, roll: 0 }).text, /döntsd lejjebb/);
  assert.match(judgeAngle({ pitch: 40, roll: 0 }).text, /döntsd feljebb/);
  assert.equal(judgeLevel({ pitch: 15, roll: -1 }).ok, true);
  assert.match(judgeLevel({ pitch: 15, roll: -6 }).text, /ferdén áll, 6°/);
  assert.equal(judgeLevel(null).ok, null);
  assert.equal(judgeAngle(null).ok, null);
});

test("remegés: az elmozdulás képpontban, és mikor szól", () => {
  const w = 160, h = 90;
  const grey = (shift) => Uint8Array.from({ length: w * h }, (_, i) => { const x = (i % w) - shift, y = Math.floor(i / w); return x < 0 ? 0 : (x * 37 + y * 53 + x * y * 7) % 251; });
  assert.ok(estimateShift(grey(0), grey(0), w, h) < 0.05);
  assert.ok(Math.abs(estimateShift(grey(0), grey(3), w, h) - 3) < 0.5);
  assert.equal(estimateShift(new Uint8Array(w * h), new Uint8Array(w * h), w, h), null);
  assert.equal(judgeShake([0, 0.1, 0.2, 0.1, 0, 0.2, 0.1, 0, 0, 8]).ok, true);
  assert.equal(judgeShake(Array(30).fill(3)).ok, false);
  assert.equal(judgeShake([]).ok, null);
});

test("lassulásvédelem: két rossz 5 mp után kapcsol, 30 jó mp után vissza, másodszorra úgy marad", () => {
  const w = new StarveWatch(), actions = [];
  let t = 0, n = 0;
  const windows = (count, fps, repeat = 1) => {
    for (let i = 0; i < count; i++) for (const end = t + STARVE.windowMs + 1000 / fps; t <= end; t += 1000 / fps) { const c = w.tick(t, true, Math.floor(++n / repeat)); if (c) actions.push(c.action); }
  };
  windows(2, 30); windows(1, 8); windows(1, 30);
  assert.deepEqual(actions, [], "egy rossz szakasz még nem elég");
  windows(2, 8);
  assert.deepEqual(actions, ["compact"]);
  windows(7, 30);
  assert.deepEqual(actions, ["compact", "full"]);
  windows(3, 30, 4); // ugyanaz a kép négyszer: hiába gyors a ciklus
  assert.deepEqual(actions, ["compact", "full", "stay"]);
  windows(10, 30);
  assert.equal(actions.length, 3);
});

test("ha egy kép sem érkezik, az is lassulás", () => {
  const w = new StarveWatch(), actions = [];
  for (let t = 0; t <= 30000; t += 1000) { const c = w.tick(t, false, 0); if (c) actions.push(c.action); }
  assert.deepEqual(actions, ["compact"]);
});

test("képujjlenyomat és fényerő: a fekete sáv nem számít sötétnek", () => {
  const frame = (fill) => { const d = new Uint8ClampedArray(40 * 40 * 4); for (let i = 0; i < 1600; i++) d.set([...fill(i), 255], i * 4); return d; };
  const a = frame((i) => [i % 251, (i * 7) % 253, 40]);
  assert.equal(frameSig(a), frameSig(a.slice()));
  assert.notEqual(frameSig(a), frameSig(frame((i) => [(i + 1) % 251, (i * 7) % 253, 40])));
  assert.ok(frameLuma(frame((i) => (i % 40 < 10 ? [0, 0, 0] : [90, 90, 90]))) > LOW_LIGHT.luma);
  assert.ok(frameLuma(frame(() => [18, 20, 22])) < LOW_LIGHT.luma);
});
