import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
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

async function start(t, dir = fs.mkdtempSync(path.join(os.tmpdir(), "pongo-")), pin) {
  const srv = createServer({ dir, code: CODE, pin });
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

test("rövid kód: csak belépni jó, és 20 hibás próba után egy napig nem fogadja el", async (t) => {
  const s = await start(t, undefined, "4321"), login = (code) => s.call("POST", "/api/login", { code }, {});
  const ok = await fetch(s.base + "/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: "4321" }) });
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get("set-cookie"), new RegExp(`^pongo=${CODE};`), "a sütiben a hosszú kód van");
  assert.deepEqual((await s.call("GET", "/api/me", null, { cookie: "pongo=4321" })).body, { edit: false }, "sütiként a rövid kód nem jó, ott nincs próbálkozási korlát");
  for (let i = 0; i < 20; i++) assert.equal((await login(String(1000 + i))).status, 401);
  assert.equal((await login("4321")).status, 429);
  assert.equal((await login(CODE)).status, 200, "a belépő link ilyenkor is jó");
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 25 * 3600 * 1000 });
  assert.equal((await login("4321")).status, 200, "másnap újra jó");
});

test("rövid kód nélkül csak a hosszú jó, hibás rövid kóddal nem indul el", async (t) => {
  const s = await start(t);
  for (const code of ["", "4321", null]) assert.equal((await s.call("POST", "/api/login", { code }, {})).status, 401);
  assert.throws(() => createServer({ dir: s.dir, code: CODE, pin: "12" }), /4-12 számjegy/);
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

const rid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const rally = (n, over = {}) => ({ id: rid(n), round: "r-1", match: "1", side: "left", sure: true, ago: 0, dur: 3.2, fps: 30,
  shots: [{ side: "left", t: 0, kind: "serve", stroke: "fh", speed: 21 }], bounces: [{ side: "right", t: 0.4, x: 0.8, y: 0.5 }], ...over });
async function match(t, left = "h", dir) {
  const s = await start(t, dir);
  await s.call("PUT", "/api/docs/rounds/r-1", round());
  await s.live("r-1", { op: "start", match: "1", first: "h", left });
  s.cam = (b) => s.call("POST", "/api/camera/rally", b).then((r) => r.status);
  s.m1 = async () => (await s.get("r-1")).live["1"];
  return s;
}

test("a kamera pontja jóváhagyásra vár, újraküldve sem duplázódik", async (t) => {
  const s = await match(t, "a");
  assert.deepEqual((await s.state()).active, { round: "r-1", match: "1" });
  assert.equal(await s.cam(rally(1)), 200);
  assert.equal(await s.cam(rally(1)), 200);
  let l = await s.m1();
  assert.equal(l.points.length, 1);
  assert.deepEqual([l.points[0].w, l.points[0].sure, l.points[0].rally], ["a", false, rid(1)]); // bal oldalon a vendég áll
  await s.live("r-1", { op: "fix", match: "1", n: 1, i: 0, w: "a" });
  assert.equal((await s.m1()).points[0].sure, true);
  assert.equal((await s.call("POST", "/api/camera/rally", rally(2), {})).status, 401);
  assert.equal(await s.cam(rally(3, { match: "2" })), 409);
  assert.equal(await s.cam(rally(4, { shots: [{ side: "<b>", t: 0 }] })), 400);
  assert.equal(await s.cam(rally(5, { id: "../../kod" })), 400);
});

test("a kézzel koppintott pont és a kamera labdamenete egy pont", async (t) => {
  const s = await match(t);
  await s.live("r-1", { op: "point", match: "1", n: 0, w: "a" });
  await s.cam(rally(1));
  const l = await s.m1();
  assert.equal(l.points.length, 1);
  assert.deepEqual([l.points[0].w, l.points[0].rally, l.points[0].src], ["a", rid(1), "tap"]);
});

test("ha a kamera ért be előbb, a koppintás azt a pontot dönti el, nem ad hozzá másikat", async (t) => {
  const s = await match(t), tap = (w, n) => s.live("r-1", { op: "point", match: "1", n, w }).then((r) => r.status);
  await s.cam(rally(1));
  assert.equal(await tap("a", 0), 200, "a koppintó még nem látta a kamera pontját");
  let l = await s.m1();
  assert.deepEqual(l.points.map((p) => [p.w, p.sure, p.rally]), [["a", true, rid(1)]]);
  await s.cam(rally(2, { side: null }));
  assert.equal(await tap("h", 1), 200);
  l = await s.m1();
  assert.deepEqual([l.points.map((p) => [p.w, p.rally]), l.ask.length], [[["a", rid(1)], ["h", rid(2)]], 0]);
});

test("régebbi kamerás pont után a koppintás új pont", async (t) => {
  const s = await match(t);
  await s.cam(rally(1, { ago: 20 }));
  await s.cam(rally(2, { ago: 15, side: null }));
  assert.equal((await s.live("r-1", { op: "point", match: "1", n: 1, w: "a" })).status, 200);
  const l = await s.m1();
  assert.deepEqual([l.points.map((p) => p.src), l.ask.length], [["camera", "tap"], 1]);
});

test("a kérdéses labdamenet nem számít, a válasz időrendben kerül be", async (t) => {
  const s = await match(t);
  await s.cam(rally(1, { side: null, ago: 60 }));
  await s.cam(rally(2, { ago: 30 }));
  await s.cam(rally(3, { side: null, ago: 20 }));
  let l = await s.m1();
  assert.deepEqual([l.points.length, l.ask.length], [1, 2]);
  assert.equal((await s.live("r-1", { op: "answer", match: "1", n: 1, rally: rid(1), w: "a" })).status, 200);
  assert.equal((await s.live("r-1", { op: "answer", match: "1", n: 2, rally: rid(1), w: "a" })).status, 409);
  assert.equal((await s.live("r-1", { op: "answer", match: "1", n: 2, rally: rid(3), w: null })).status, 200);
  l = await s.m1();
  assert.deepEqual(l.points.map((p) => p.rally), [rid(1), rid(2)]);
  assert.equal(l.ask.length, 0);
});

test("a forduló sorszáma, dátuma és helye üres is lehet, ha a lapon nincs kitöltve", async (t) => {
  const s = await start(t);
  assert.equal((await s.call("PUT", "/api/docs/rounds/r-1", round({ no: 0, date: "", venue: "" }))).status, 200);
  assert.equal((await s.call("PUT", "/api/docs/rounds/r-2", round({ no: -1 }))).status, 400);
});

test("a szerkesztő mentése megőrzi a kamera adatait", async (t) => {
  const s = await match(t, "a");
  await s.cam(rally(1));
  await s.cam(rally(2, { side: null }));
  const r = await s.get("r-1");
  r.venue = "Más terem";
  assert.equal((await s.call("PUT", "/api/docs/rounds/r-1", r)).status, 200);
  assert.deepEqual((await s.get("r-1")).live, r.live);
});

test("klip: feltöltés, részletekben lejátszás, csak kóddal", async (t) => {
  const s = await match(t), cookie = "pongo=" + CODE, mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypmp42"), Buffer.alloc(100, 7)]);
  await s.cam(rally(1));
  const up = (q, body, h = { cookie }) => fetch(`${s.base}/api/clips?${q}`, { method: "POST", headers: { "content-type": "video/mp4", ...h }, body }).then((r) => r.status);
  assert.equal(await up(`rally=${rid(1)}&from=1&to=4`, mp4, {}), 401);
  assert.equal(await up(`rally=${rid(9)}&from=1&to=4`, mp4), 404);
  assert.equal(await up(`rally=${rid(1)}&from=1&to=4`, Buffer.from("<html></html>")), 400);
  assert.equal(await up(`rally=${rid(1)}&from=1&to=4`, mp4), 200);
  assert.equal((await s.m1()).points[0].clip, true);
  const seen = (await s.call("GET", "/api/rallies?round=r-1&match=1")).body[rid(1)];
  assert.deepEqual(seen.clips, [{ file: `${rid(1)}-0.mp4`, from: 1, to: 4 }]);
  assert.deepEqual((await s.call("GET", "/api/rallies?round=r-1&match=1", null, {})).body[rid(1)].clips, []);
  const get = (h) => fetch(`${s.base}/_clip/${rid(1)}-0.mp4`, { headers: h });
  assert.equal((await get({})).status, 401);
  const part = await get({ cookie, range: "bytes=4-11" });
  assert.deepEqual([part.status, part.headers.get("content-range"), await part.text()], [206, "bytes 4-11/112", "ftypmp42"]);
  assert.equal((await get({ cookie, range: "bytes=500-" })).status, 416);
});

test("a klipekből meccsvideó készül", { skip: spawnSync("ffmpeg", ["-version"]).error && "nincs ffmpeg" }, async (t) => {
  // relatív adatmappával, mert a PONGO_DATA is lehet az
  const rel = path.relative(process.cwd(), fs.mkdtempSync(path.join(os.tmpdir(), "pongo-")));
  const s = await match(t, "h", rel), cookie = "pongo=" + CODE, f = path.join(s.dir, "minta.mp4");
  spawnSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=640x360:rate=30:duration=4", "-pix_fmt", "yuv420p", f]);
  assert.equal((await s.call("POST", "/api/film", { round: "r-1", match: "1" })).status, 409);
  for (const n of [1, 2]) {
    await s.cam(rally(n, { ago: 10 - n }));
    await fetch(`${s.base}/api/clips?rally=${rid(n)}&from=1.5&to=3`, { method: "POST", headers: { cookie, "content-type": "video/mp4" }, body: fs.readFileSync(f) });
  }
  await s.call("POST", "/api/film", { round: "r-1", match: "1" });
  let film;
  for (let i = 0; i < 200; i++) { film = (await s.call("GET", "/api/film?round=r-1&match=1")).body; if (film.state !== "working") break; await new Promise((r) => setTimeout(r, 100)); }
  assert.equal(film.state, "ready", film.error);
  assert.match(film.title, /^Aa – Xx 0:0/);
  assert.match(film.description, /0:00 1\. szett/);
  const v = await fetch(`${s.base}/_film/${film.file}`, { headers: { cookie } });
  fs.writeFileSync(f, Buffer.from(await v.arrayBuffer()));
  const dur = +spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).stdout;
  assert.ok(Math.abs(dur - 6.2) < 0.3, "hossz: " + dur); // 2 x (1 + 1.5 + 0.6)
});

test("fénykép, ország, klub és címer: kóddal állítható, a képe nyilvános, a meccslap fotója nem", async (t) => {
  const s = await start(t), up = async () => (await (await fetch(s.base + "/api/blobs", { method: "POST", headers: { "content-type": "image/png", cookie: s.login.headers.get("set-cookie").split(";")[0] }, body: PNG })).json()).id;
  const photo = await up(), sheet = await up(), put = (b, h) => s.call("PUT", "/api/face", b, h).then((r) => r.status);
  assert.equal(await put({ kind: "players", name: "Aa Bb", photo }, {}), 401);
  assert.equal(await put({ kind: "players", name: " Áa Bb ", photo, country: "HUN", club: "KSI", more: 1 }), 200);
  assert.equal(await put({ kind: "teams", name: "FTC", photo, club: "x" }), 200);
  assert.deepEqual((await s.state()).faces, { players: { "áa bb": { photo, country: "HUN", club: "KSI" } }, teams: { ftc: { photo } } });
  assert.equal((await fetch(`${s.base}/_kep/${photo}`)).status, 200);
  assert.equal((await fetch(`${s.base}/_kep/${sheet}`)).status, 404);
  assert.equal((await fetch(`${s.base}/_blob/${photo}`)).status, 401);
  for (const b of [{ kind: "x", name: "a" }, { kind: "players", name: " " }, { kind: "players", name: "a", photo: "../../server" }, { kind: "players", name: "__proto__", club: "x" }]) assert.equal(await put(b), 400);
  assert.equal(await put({ kind: "teams", name: "ftc" }), 200);
  assert.deepEqual((await s.state()).faces.teams, {});
});

test("egyéni meccsnél választható a szettszám és a 21 pont, csapatmeccsnél nem", async (t) => {
  const s = await start(t), put = (id, body) => s.call("PUT", "/api/docs/rounds/" + id, body).then((r) => r.status);
  assert.equal(await put("meccs-1", round({ source: "single" })), 200);
  const go = (over) => s.live("meccs-1", { op: "start", match: "1", first: "h", left: "h", ...over }).then((r) => r.status);
  for (const bad of [{ need: 0 }, { need: 5 }, { need: "3" }, { to: 15 }]) assert.equal(await go(bad), 400, JSON.stringify(bad));
  assert.equal(await go({ need: 4, to: 21 }), 200);
  const l = async () => (await s.get("meccs-1")).live["1"];
  assert.deepEqual([(await l()).need, (await l()).to], [4, 21]);
  assert.equal((await s.live("meccs-1", { op: "start", match: "1", first: "a" })).status, 200);
  assert.deepEqual([(await l()).first, (await l()).need, (await l()).to], ["a", 4, 21], "az adogató javítása nem írja felül a rendszert");
  // hét szett is elfér, a beírt szettek és a pontnapló egyezik
  const r = await s.get("meccs-1"), P = (w, n) => Array.from({ length: n }, () => ({ w, t: "2026-12-25T10:00:00.000Z" }));
  const { rev, id, ...doc } = r;
  doc.live["1"].points = ["h", "a", "h", "a", "h", "a", "h"].flatMap((w) => P(w, 21)); doc.sg.find((m) => m.no === 1).sets = ["h", "a", "h", "a", "h", "a", "h"].map((w) => (w === "h" ? [21, 0] : [0, 21]));
  assert.equal((await s.call("PUT", "/api/docs/rounds/meccs-2", doc)).status, 200);
  assert.equal((await s.get("meccs-2")).live["1"].points.length, 147);
  assert.equal(await put("r-1", round()), 200);
  assert.equal((await s.live("r-1", { op: "start", match: "1", first: "h", left: "h", need: 2 })).status, 400);
  assert.equal((await s.live("r-1", { op: "start", match: "1", first: "h", left: "h" })).status, 200);
});

test("a kamera a labda útját is elmenti", async (t) => {
  const s = await match(t), path = [[-0.2, 0.31, 0.62], [0.05, 0.4, 0.55]];
  assert.equal(await s.cam(rally(1, { path })), 200);
  const get = async (h) => (await s.call("GET", "/api/rallies?round=r-1&match=1", undefined, h)).body[rid(1)].path;
  assert.deepEqual(await get(), [], "klip nélkül nincs min megmutatni");
  const clip = Buffer.concat([Buffer.from([0, 0, 0, 8]), Buffer.from("ftypisom")]);
  await fetch(`${s.base}/api/clips?rally=${rid(1)}&from=0&to=1`, { method: "POST", headers: { "content-type": "video/mp4", cookie: s.login.headers.get("set-cookie").split(";")[0] }, body: clip });
  assert.deepEqual(await get(), path);
  assert.deepEqual(await get({}), [], "a néző nem kap felvételt");
  assert.equal(await s.cam(rally(2, { path: [[0, 5, 0]] })), 400);
  assert.equal(await s.cam(rally(3)), 200, "régi kamera, út nélkül");
});

test("a MediaPipe használati naplója ki van kapcsolva", async (t) => {
  const s = await start(t), js = await (await fetch(s.base + "/vendor/mediapipe/vision_bundle.mjs")).text();
  assert.match(js, /flush\(t,e\)\{this\.i=\[\];return void t\?\.\(\);/);
  assert.equal((await fetch(s.base + "/vendor/mediapipe/wasm/vision_wasm_internal.wasm", { method: "HEAD" })).headers.get("content-type"), "application/wasm");
});
