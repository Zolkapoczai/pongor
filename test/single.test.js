import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { filmInfo } from "../film.js";
import { createServer } from "../server.js";
import { recorded, singleId, singleRound } from "../public/js/single.js";

const now = new Date(2026, 11, 25, 18, 5);
const points = (n, t = "2026-12-25T17:10:00.000Z") => Array(n).fill({ w: "h", src: "tap", sure: true, t });

test("önálló meccs: a szerver elfogadja, elindul, törléskor a kamera elengedi", async (t) => {
  const code = "teszt-kod-1234", srv = createServer({ dir: fs.mkdtempSync(path.join(os.tmpdir(), "pongo-")), code });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const base = `http://127.0.0.1:${srv.address().port}`, id = singleId(now);
  const send = async (method, p, body) => (await fetch(base + p, { method, headers: { "content-type": "application/json", cookie: "pongo=" + code }, body: body && JSON.stringify(body) })).status;
  const state = async () => { const { value } = await (await fetch(base + "/api/events")).body.getReader().read(); return JSON.parse(Buffer.from(value).toString().match(/data: (.*)\n\n/)[1]); };
  assert.equal(await send("PUT", "/api/docs/rounds/" + id, singleRound("Anna", "Béla", now)), 200);
  assert.equal(await send("POST", `/api/rounds/${id}/live`, { op: "start", match: "1", first: "h", left: "h" }), 200);
  const s = await state();
  assert.deepEqual(s.active, { round: id, match: "1" });
  assert.deepEqual([s.rounds[0].source, s.rounds[0].home, s.rounds[0].date], ["single", "Anna", "2026-12-25"]);
  assert.equal(await send("DELETE", "/api/docs/rounds/" + id), 200);
  assert.equal((await state()).active, null, "törölt meccset ne figyeljen tovább a kamera");
});

test("név nélkül a kezdő térfél a név", () => {
  const r = singleRound(" ", "", now);
  assert.deepEqual([r.home, r.away], ["Balról kezdő", "Jobbról kezdő"]);
});

test("felvett meccsek: csapatmeccs mérkőzései is, a legújabb elöl, a függő pontok számával", () => {
  const live = (n, t) => ({ first: "h", left: "h", points: points(n, t), ask: [] });
  const list = recorded([
    { id: "a", savedAt: "2026-12-01T10:00:00.000Z", live: { P: live(33, "2026-12-01T11:00:00.000Z"), 2: live(3, "2026-12-01T12:00:00.000Z") } },
    { id: "b", savedAt: "2026-12-20T10:00:00.000Z", live: { 1: { ...live(0), ask: [{ rally: "x", t: "" }] } } },
    { id: "c", savedAt: "2026-12-24T10:00:00.000Z", live: {} },
  ]);
  assert.deepEqual(list.map((x) => [x.round.id, x.key, x.s.winner, x.waiting]), [["b", "1", null, 1], ["a", "2", null, 0], ["a", "P", "h", 0]]);
});

test("a meccsvideó címe önálló meccsnél csak a két név", () => {
  const r = { ...singleRound("Anna", "Béla", now), live: { 1: { first: "h", left: "h", points: points(33) } } }, info = filmInfo(r, "1", {});
  assert.equal(info.title, "Anna – Béla 3:0 | asztalitenisz");
  assert.match(info.description, /^2026-12-25\nSzettek: 11:0, 11:0, 11:0/);
});
