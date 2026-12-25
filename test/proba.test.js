import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer } from "../server.js";
import { TRIAL, nextTrial, runningTrial, trialRound } from "../public/js/proba.js";

test("próbameccs: a szerver elfogadja, elindul, és a kamera ezt követi", async (t) => {
  const code = "teszt-kod-1234", srv = createServer({ dir: fs.mkdtempSync(path.join(os.tmpdir(), "pongo-")), code });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const send = async (method, p, body) => (await fetch(`http://127.0.0.1:${srv.address().port}${p}`, { method, headers: { "content-type": "application/json", cookie: "pongo=" + code }, body: JSON.stringify(body) })).status;
  assert.equal(await send("PUT", "/api/docs/rounds/" + TRIAL, trialRound()), 200);
  assert.equal(await send("POST", `/api/rounds/${TRIAL}/live`, { op: "start", match: nextTrial(trialRound()), first: "h", left: "h" }), 200);
  const r = await fetch(`http://127.0.0.1:${srv.address().port}/api/events`), { value } = await r.body.getReader().read();
  const s = JSON.parse(Buffer.from(value).toString().match(/data: (.*)\n\n/)[1]);
  assert.deepEqual(s.active, { round: TRIAL, match: "1" });
  assert.equal(runningTrial(s.rounds[0], s.active), "1");
  assert.equal(nextTrial(s.rounds[0]), "2");
});

test("próbameccs: befejezett vagy másik mérkőzésnél nincs futó próba, és a kilencedik után elfogy", () => {
  const point = { w: "h", src: "hand", sure: true, t: 0 }, live = (n) => ({ first: "h", left: "h", points: Array(n).fill(point) });
  const active = { round: TRIAL, match: "1" };
  assert.equal(runningTrial({ live: { 1: live(32) } }, active), "1");
  assert.equal(runningTrial({ live: { 1: live(33) } }, active), null);
  assert.equal(runningTrial({ live: { 1: live(3) } }, { round: "masik", match: "1" }), null);
  assert.equal(runningTrial(undefined, null), null);
  assert.equal(nextTrial({ live: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => [k, live(33)])) }), undefined);
});
