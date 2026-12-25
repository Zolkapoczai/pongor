import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createServer } from "../server.js";
import { MATCHES } from "../public/js/rules.js";

const CODE = "teszt-kod-1234";
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const round = (over = {}) => ({
  season: "2026/2027", cls: "Megye", group: "C/2", no: 1, date: "2026-12-25", venue: "Szeged", home: "Hazai SE", away: "Vendég SK",
  hp: ["Aa", "Bb", "Cc"], ap: ["Xx", "Yy", "Zz"], dbl: { h: ["Aa", "Bb"], a: ["Xx", "Yy"], sets: [] },
  sg: MATCHES.slice(1).map((m) => ({ h: m.h, a: m.a, no: +m.key, sets: [] })),
  sub: null, decl: null, source: "manual", notes: "", edits: [], photoId: "", savedAt: "2026-12-25T10:00:00Z", unsure: [], ...over,
});

async function start(t, dir = fs.mkdtempSync(path.join(os.tmpdir(), "pongo-"))) {
  const srv = createServer({ dir, code: CODE });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const close = () => new Promise((r) => { srv.close(r); srv.closeAllConnections(); });
  t.after(close);
  const login = await fetch(base + "/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: CODE }) });
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const call = async (method, p, body, headers = { cookie }) => {
    const r = await fetch(base + p, { method, headers: { "content-type": "application/json", ...headers }, body: body && JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  // az élő csatorna első üzenete a teljes állapot
  const state = async () => {
    const ctl = new AbortController(), r = await fetch(base + "/api/events", { signal: ctl.signal });
    let buf = "";
    for await (const c of r.body) { buf += Buffer.from(c).toString(); if (buf.includes("\n\n")) break; }
    ctl.abort();
    return JSON.parse(buf.match(/event: init\ndata: (.*)\n\n/)[1]);
  };
  const get = async (id) => (await state()).rounds.find((x) => x.id === id);
  const live = (id, body) => call("POST", `/api/rounds/${id}/live`, body);
  return { base, dir, close, call, state, get, live, login };
}

test("kód nélkül nem lehet írni, rossz kóddal nem lehet belépni", async (t) => {
  const s = await start(t);
  assert.equal((await s.call("PUT", "/api/docs/rounds/r-1", round(), {})).status, 401);
  assert.equal((await s.call("PUT", "/api/docs/rounds/r-1", round(), { cookie: "pongo=valami-mas-kod" })).status, 401);
  assert.equal((await s.call("POST", "/api/rounds/r-1/live", { op: "point" }, {})).status, 401);
  assert.equal((await s.call("POST", "/api/login", { code: "valami-mas-kod" })).status, 401);
  assert.deepEqual((await s.call("GET", "/api/me", null, {})).body, { edit: false });
  assert.deepEqual((await s.call("GET", "/api/me")).body, { edit: true });
  assert.match(s.login.headers.get("set-cookie"), /HttpOnly; SameSite=Strict/);
});

test("a mentett forduló újraindítás után is megvan", async (t) => {
  const s = await start(t);
  assert.equal((await s.call("PUT", "/api/docs/rounds/r-1", round())).status, 200);
  await s.call("PUT", "/api/docs/meta/aliases", { map: { "Aa": "Bb" } });
  await s.close();
  const s2 = await start(t, s.dir), st = await s2.state();
  assert.equal(st.rounds[0].home, "Hazai SE");
  assert.equal(st.rounds[0].rev, 1);
  assert.deepEqual(st.aliases, { map: { "Aa": "Bb" } });
});

test("elavult szerkesztő nem írhatja felül az új pontokat", async (t) => {
  const s = await start(t);
  await s.call("PUT", "/api/docs/rounds/r-1", round());
  const opened = await s.get("r-1");
  await s.live("r-1", { op: "start", match: "1", first: "h" });
  await s.live("r-1", { op: "point", match: "1", n: 0, w: "h" });
  assert.equal((await s.call("PUT", "/api/docs/rounds/r-1", opened)).status, 409);
  assert.equal((await s.call("PUT", "/api/docs/rounds/r-1", round())).status, 409);
  assert.equal((await s.call("DELETE", `/api/docs/rounds/r-1?rev=${opened.rev}`)).status, 409);
  assert.equal((await s.get("r-1")).live["1"].points.length, 1);
});

test("a pont a szettekbe kerül, a duplán küldött pont egyszer számít", async (t) => {
  const s = await start(t);
  await s.call("PUT", "/api/docs/rounds/r-1", round());
  assert.equal((await s.live("r-1", { op: "point", match: "P", n: 0, w: "h" })).status, 409);
  await s.live("r-1", { op: "start", match: "P", first: "a" });
  const p = { op: "point", match: "P", n: 0, w: "h", src: "camera", sure: false };
  assert.equal((await s.live("r-1", p)).status, 200);
  assert.equal((await s.live("r-1", p)).status, 409);
  let r = await s.get("r-1");
  assert.deepEqual(r.dbl.sets, [[1, 0]]);
  assert.equal(r.live.P.points[0].sure, false);
  assert.equal((await s.live("r-1", { op: "fix", match: "P", n: 1, i: 0, w: "a" })).status, 200);
  r = await s.get("r-1");
  assert.deepEqual(r.dbl.sets, [[0, 1]]);
  assert.equal(r.live.P.points[0].sure, true);
  assert.equal((await s.live("r-1", { op: "fix", match: "P", n: 1, i: 1, w: "a" })).status, 400);
  await s.live("r-1", { op: "remove", match: "P", n: 1, i: 0 });
  assert.deepEqual((await s.get("r-1")).dbl.sets, []);
});

test("a vége után nincs több pont, az első adogató utólag is cserélhető", async (t) => {
  const s = await start(t);
  await s.call("PUT", "/api/docs/rounds/r-1", round());
  await s.live("r-1", { op: "start", match: "3", first: "h" });
  for (let n = 0; n < 33; n++) assert.equal((await s.live("r-1", { op: "point", match: "3", n, w: "a" })).status, 200);
  assert.equal((await s.live("r-1", { op: "point", match: "3", n: 33, w: "a" })).status, 409);
  await s.live("r-1", { op: "start", match: "3", first: "a" });
  const r = await s.get("r-1");
  assert.equal(r.live["3"].first, "a");
  assert.equal(r.live["3"].points.length, 33);
  assert.deepEqual(r.sg.find((m) => m.no === 3).sets, [[0, 11], [0, 11], [0, 11]]);
});

test("kézzel beírt eredményre nem indul élő pontozás", async (t) => {
  const s = await start(t), r = round();
  r.sg[1].sets = [[11, 5]];
  await s.call("PUT", "/api/docs/rounds/r-1", r);
  assert.equal((await s.live("r-1", { op: "start", match: "2", first: "h" })).status, 409);
});

test("kézzel átírt szett csak a saját mérkőzése pontnaplóját dobja el", async (t) => {
  const s = await start(t);
  await s.call("PUT", "/api/docs/rounds/r-1", round());
  for (const match of ["1", "2"]) {
    await s.live("r-1", { op: "start", match, first: "h" });
    await s.live("r-1", { op: "point", match, n: 0, w: "h" });
  }
  const r = await s.get("r-1");
  r.sg[0].sets = [[11, 7]];
  assert.equal((await s.call("PUT", "/api/docs/rounds/r-1", r)).status, 200);
  assert.deepEqual(Object.keys((await s.get("r-1")).live), ["2"]);
});

test("hibás adat nem jut be", async (t) => {
  const s = await start(t), put = (id, r) => s.call("PUT", "/api/docs/rounds/" + id, r).then((x) => x.status);
  const bad = (f) => { const r = round(); f(r); return r; };
  assert.equal(await put("r-1", bad((r) => { r.sg[0].sets = [["<img src=x onerror=alert(1)>", 1]]; })), 400);
  assert.equal(await put("r-1", bad((r) => { r.sg[0].h = "<b>"; })), 400);
  assert.equal(await put("r-1", bad((r) => { r.sg[1].no = 1; })), 400);
  assert.equal(await put("r-1", bad((r) => { r.hp = ["egy"]; })), 400);
  assert.equal(await put("r-1", bad((r) => { r.photoId = "../kod"; })), 400);
  assert.equal(await put("r-1", bad((r) => { r.live = { "1": { first: "h", points: [{ w: "x" }] } }; })), 400);
  assert.equal(await put("..%2fkod", round()), 400);
  assert.equal((await s.state()).rounds.length, 0);
  assert.equal((await s.live("nincs", { op: "start", match: "1", first: "h" })).status, 404);
});

test("törlés után a forduló a kukamappában marad", async (t) => {
  const s = await start(t);
  await s.call("PUT", "/api/docs/rounds/r-1", round());
  assert.equal((await s.call("DELETE", "/api/docs/rounds/r-1")).status, 200);
  assert.equal((await s.state()).rounds.length, 0);
  assert.equal(fs.readdirSync(path.join(s.dir, "torolt")).length, 1);
});

test("fotó csak kóddal látható, és csak kép tölthető fel", async (t) => {
  const s = await start(t), cookie = "pongo=" + CODE;
  const send = (body, headers) => fetch(s.base + "/api/blobs", { method: "POST", headers: { "content-type": "image/png", ...headers }, body });
  assert.equal((await send(PNG, {})).status, 401);
  assert.equal((await send(Buffer.from("<html>"), { cookie })).status, 400);
  const { id } = await (await send(PNG, { cookie })).json();
  assert.equal((await fetch(`${s.base}/_blob/${id}`)).status, 401);
  const r = await fetch(`${s.base}/_blob/${id}`, { headers: { cookie } });
  assert.equal(r.headers.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), PNG);
});

test("a fájlkiszolgálás nem lép ki a public mappából", async (t) => {
  const s = await start(t), port = new URL(s.base).port;
  const raw = (p) => new Promise((r) => http.get({ port, host: "127.0.0.1", path: p }, (x) => { x.resume(); r(x.statusCode); }));
  assert.equal(await raw("/js/rules.js"), 200);
  for (const p of ["/../server.js", "/%2e%2e/server.js", "/..%5cserver.js", "/js", "/nincs.html"]) assert.equal(await raw(p), 404, p);
  assert.equal(await raw("/%zz"), 400);
});

test("a változás élőben megérkezik a többi nézőhöz", async (t) => {
  const s = await start(t), ctl = new AbortController();
  await s.call("PUT", "/api/docs/rounds/r-1", round());
  const r = await fetch(s.base + "/api/events", { signal: ctl.signal });
  let buf = "", sent = false;
  for await (const c of r.body) {
    buf += Buffer.from(c).toString();
    if (!sent && buf.includes("event: init")) { sent = true; await s.live("r-1", { op: "start", match: "1", first: "a" }); }
    if (buf.includes("event: doc") && buf.endsWith("\n\n")) break;
  }
  ctl.abort();
  const msg = JSON.parse(buf.match(/event: doc\ndata: (.*)\n\n/)[1]);
  assert.equal(msg.path, "rounds/r-1");
  assert.equal(msg.data.live["1"].first, "a");
});
