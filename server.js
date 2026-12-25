import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filmInfo, makeFilm } from "./film.js";
import { format, MATCHES, NEEDS, POINTS, score, settle } from "./public/js/rules.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".wasm": "application/wasm", ".task": "application/octet-stream",
  ".mp4": "video/mp4", ".webm": "video/webm", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".css": "text/css; charset=utf-8" };
const KEYS = MATCHES.map((m) => m.key);
const ID = /^[a-z0-9][a-z0-9-]{0,119}$/;
const BLOB = /^[a-f0-9]{32}$/;
const RALLY = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

// A MediaPipe (kamera oldal) a saját csomagjából jön. A használati naplóját kikapcsoljuk, hogy a telefon ne küldjön adatot a Google-nek.
const MEDIAPIPE = path.join(ROOT, "node_modules/@mediapipe/tasks-vision");
const LOGGER = 'flush(t,e){if(this.error)e?.("net-send-failed")';
let bundle = null;
function mediapipe() {
  if (bundle) return bundle;
  const src = fs.readFileSync(path.join(MEDIAPIPE, "vision_bundle.mjs"), "utf8");
  if (!src.includes(LOGGER)) throw new Error("A MediaPipe naplózója megváltozott, a kikapcsolását frissíteni kell (server.js, LOGGER).");
  return (bundle = src.replace(LOGGER, LOGGER.replace("{", "{this.i=[];return void t?.();")));
}

class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const need = (ok, msg) => { if (!ok) throw new Fail(400, msg); };

/* ---------- ellenőrzés: csak ismert mező, ismert típussal kerül fájlba ---------- */
const int = (v, lo, hi, what) => { need(Number.isInteger(v) && v >= lo && v <= hi, `Hibás szám: ${what}.`); return v; };
const str = (v, what, max = 200) => { need(typeof v === "string" && v.length <= max, `Hibás szöveg: ${what}.`); return v; };
const list = (v, what, len, max = len) => { need(Array.isArray(v) && v.length >= len && v.length <= max, `Hibás lista: ${what}.`); return v; };
const one = (v, opts, what) => { need(opts.includes(v), `Hibás érték: ${what}.`); return v; };
const pair = (v) => list(v, "szett", 2).map((x) => int(x, 0, 99, "szett"));
const setsOf = (v, max = 5) => list(v, "szettek", 0, max).map(pair);
const cleanFormat = (l, single) => { const { need: n, to } = format(l); one(n, single ? NEEDS : [3], "nyert szett"); one(to, single ? POINTS : [11], "szett hossza"); return { need: n, to }; };

function cleanLive(v, single) {
  const out = {};
  for (const [k, l] of Object.entries(v ?? {})) {
    one(k, KEYS, "mérkőzés");
    out[k] = {
      first: one(l?.first, ["h", "a"], "első adogató"), left: one(l.left ?? "h", ["h", "a"], "bal térfél"), ...cleanFormat(l, single), points: list(l.points, "pontok", 0, 999).map(cleanPoint),
      ask: list(l.ask ?? [], "kérdések", 0, 999).map((q) => ({ rally: rallyId(q?.rally), t: str(q.t, "idő", 40), ...(q.clip ? { clip: true } : {}) })),
    };
  }
  return out;
}
const rallyId = (v) => { need(typeof v === "string" && RALLY.test(v), "Hibás labdamenet-azonosító."); return v; };
const cleanPoint = (p) => ({
  w: one(p?.w, ["h", "a"], "pont"), src: one(p.src ?? "tap", ["tap", "camera"], "forrás"), sure: p.sure !== false, t: str(p.t ?? new Date().toISOString(), "idő", 40),
  ...(p.side ? { side: one(p.side, SIDES, "térfél") } : {}), ...(p.rally ? { rally: rallyId(p.rally) } : {}), ...(p.weak ? { weak: true } : {}), ...(p.clip ? { clip: true } : {}),
});
const SIDES = ["left", "right"];
const num = (v, lo, hi, what) => { need(typeof v === "number" && v >= lo && v <= hi, `Hibás szám: ${what}.`); return Math.round(v * 1000) / 1000; };
const opt = (v, f) => (v == null ? null : f(v));
const cleanRally = (r) => ({
  id: rallyId(r?.id), dur: num(r.dur, 0, 600, "hossz"), fps: opt(r.fps, (v) => num(v, 0, 1000, "képkocka")), clips: [],
  shots: list(r.shots, "ütések", 0, 400).map((s) => ({ side: one(s?.side, SIDES, "térfél"), t: num(s.t, -5, 600, "idő"), kind: opt(s.kind, (v) => one(v, ["serve", "smash", "lob", "drive", "push"], "ütés")),
    stroke: opt(s.stroke, (v) => one(v, ["fh", "bh"], "ütés")), speed: opt(s.speed, (v) => num(v, 0, 250, "sebesség")) })),
  bounces: list(r.bounces, "pattanások", 0, 400).map((b) => ({ side: one(b?.side, SIDES, "térfél"), t: num(b.t, -5, 600, "idő"), x: num(b.x, -1, 2, "hely"), y: num(b.y, -1, 2, "hely") })),
  path: list(r.path ?? [], "labdaút", 0, 3000).map((q) => list(q, "labdaút", 3).map((v, i) => num(v, i ? -1 : -5, i ? 2 : 600, "labdaút"))), // [mp, x, y], a hely a kép arányában
});
// játékosnál fénykép, ország és klub, csapatnál címer; ami üres, az törlődik
const cleanFace = (kind, b) => Object.fromEntries(Object.entries({
  photo: b.photo ? (need(BLOB.test(b.photo), "Hibás fotó."), b.photo) : "", ...(kind === "players" ? { country: str(b.country ?? "", "ország", 3), club: str(b.club ?? "", "klub", 40).trim() } : {}),
}).filter(([, v]) => v));

function cleanRound(r) {
  need(r && typeof r === "object" && !Array.isArray(r), "Hiányzó adat.");
  const o = {}, single = r.source === "single";
  for (const k of ["season", "cls", "group", "date", "venue", "home", "away"]) o[k] = str(r[k], k);
  o.no = int(r.no, 0, 999, "forduló"); // 0: a lapon nincs kitöltve
  o.hp = list(r.hp, "hazai játékosok", 3).map((n) => str(n, "játékos"));
  o.ap = list(r.ap, "vendég játékosok", 3).map((n) => str(n, "játékos"));
  o.dbl = { h: list(r.dbl?.h, "páros", 2).map((n) => str(n, "játékos")), a: list(r.dbl.a, "páros", 2).map((n) => str(n, "játékos")), sets: setsOf(r.dbl.sets) };
  o.sg = list(r.sg, "egyesek", 9).map((m) => ({ h: one(m?.h, ["A", "B", "C"], "sor"), a: one(m.a, ["X", "Y", "Z"], "oszlop"), no: int(m.no, 1, 9, "mérkőzés"), sets: setsOf(m.sets, single ? 7 : 5) }));
  need(new Set(o.sg.map((m) => m.no)).size === 9, "Egy mérkőzés kétszer szerepel.");
  o.sub = r.sub ? { team: one(r.sub.team, ["home", "away"], "csere"), name: str(r.sub.name, "csere"), match: int(r.sub.match, 0, 9, "csere") } : null;
  o.decl = r.decl ? { h: int(r.decl.h, 0, 10, "végeredmény"), a: int(r.decl.a, 0, 10, "végeredmény") } : null;
  o.source = one(r.source, ["photo", "manual", "single"], "forrás");
  o.notes = str(r.notes ?? "", "megjegyzés", 1000);
  o.edits = list(r.edits ?? [], "javítások", 0, 500).map((e) => str(e, "javítás"));
  o.photoId = r.photoId ? (need(BLOB.test(r.photoId), "Hibás fotó."), r.photoId) : "";
  o.savedAt = str(r.savedAt, "idő", 40);
  o.unsure = list(r.unsure ?? [], "bizonytalan", 0, 50).map((u) => ({ m: one(u?.m, KEYS, "mérkőzés"), i: int(u.i, 0, 4, "szett"), v: pair(u.v), note: str(u.note ?? "", "megjegyzés") }));
  o.live = cleanLive(r.live, single);
  return o;
}

const holder = (r, key) => (key === "P" ? r.dbl : r.sg.find((m) => m.no === +key));

/* ---------- élő pontozás ---------- */
function applyLive(r, b) {
  one(b.match, KEYS, "mérkőzés");
  const target = holder(r, b.match), l = r.live[b.match];
  if (b.op === "start") {
    const first = one(b.first ?? l?.first, ["h", "a"], "első adogató"), left = one(b.left ?? l?.left ?? "h", ["h", "a"], "bal térfél");
    const form = cleanFormat({ need: b.need ?? l?.need, to: b.to ?? l?.to }, r.source === "single");
    if (l) Object.assign(l, { first, left, ...form }); // utólag is javítható, a pontok maradnak
    else {
      if (target.sets.length) throw new Fail(409, "Ehhez a mérkőzéshez már van kézzel beírt eredmény.");
      r.live[b.match] = { first, left, ...form, points: [], ask: [] };
    }
    refresh(r, b.match);
    return;
  }
  one(b.op, ["point", "fix", "remove", "answer", "approve"], "művelet");
  if (!l) throw new Fail(409, "Ez a mérkőzés még nem indult el.");
  const answer = (x, w) => { l.ask.splice(l.ask.indexOf(x), 1); if (w != null) insert(l, cleanPoint({ w, src: "camera", rally: x.rally, t: x.t, clip: x.clip })); };
  if (b.op === "point" && b.src !== "camera") { // a kamera már jelentette ezt a labdamenetet: a koppintás eldönti vagy javítja, nem lesz belőle két pont
    const near = (x) => Math.abs(Date.now() - Date.parse(x.t)) < TAP_S * 1000, q = l.ask.findLast(near), p = l.points.findLast((x) => x.src === "camera" && near(x));
    if (q || p) {
      const w = one(b.w, ["h", "a"], "pont");
      if (q && !(p?.t > q.t)) answer(q, w); else Object.assign(p, { w, sure: true });
      return refresh(r, b.match);
    }
  }
  if (b.n !== l.points.length) throw new Fail(409, "Közben más is rögzített pontot. Nézd meg az állást.");
  if (b.op === "point") {
    if (score(l).winner) throw new Fail(409, "A mérkőzés már véget ért.");
    need(l.points.length < 999, "Túl sok pont.");
    l.points.push(cleanPoint({ w: b.w, src: b.src, sure: b.sure }));
  } else if (b.op === "approve") l.points.forEach((p) => { p.sure = true; });
  else if (b.op === "answer") { // kérdéses labdamenet: valakié a pont, vagy nem volt pont (w: null)
    const q = l.ask.find((x) => x.rally === b.rally);
    if (!q) throw new Fail(409, "Erre már válaszolt valaki.");
    answer(q, b.w);
  } else {
    const i = int(b.i, 0, l.points.length - 1, "pont");
    if (b.op === "remove") l.points.splice(i, 1);
    else Object.assign(l.points[i], { w: one(b.w, ["h", "a"], "pont"), sure: true });
  }
  refresh(r, b.match);
}
// időrendben kerül a helyére: a kamera pontja gyenge térerőnél később is megérkezhet
const insert = (l, p) => { const i = l.points.findIndex((q) => q.t > p.t); l.points.splice(i < 0 ? l.points.length : i, 0, p); };
function refresh(r, key) { settle(r.live[key]); holder(r, key).sets = score(r.live[key]).sets; }

const TAP_S = 8; // ennyin belül a kézzel koppintott pont és a kamera labdamenete ugyanaz; ökölszabály, a kétfős módban oda kell lépni a tablethez
function addRally(r, b, rally) {
  const l = r.live[b.match], t = new Date(Date.now() - num(b.ago ?? 0, 0, 86400, "késés") * 1000).toISOString();
  if (score(l).winner && !l.points.some((p) => p.sure === false)) throw new Fail(409, "A mérkőzés már véget ért.");
  const tap = l.points.findLast((p) => p.src === "tap" && !p.rally && Math.abs(Date.parse(p.t) - Date.parse(t)) < TAP_S * 1000);
  if (tap) tap.rally = rally.id;
  else if (b.side == null) l.ask.push({ rally: rally.id, t });
  else insert(l, cleanPoint({ w: "h", src: "camera", sure: false, side: b.side, weak: !b.sure, rally: rally.id, t }));
  refresh(r, b.match);
}

/* ---------- szerver ---------- */
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const imageType = (b) => (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? "image/jpeg"
  : b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "image/png"
  : /^GIF8[79]a/.test(b.toString("latin1", 0, 6)) ? "image/gif"
  : b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" ? "image/webp" : null);

export function createServer({ dir, code, pin = "" }) {
  if (pin && !/^\d{4,12}$/.test(pin)) throw new Error("A rövid belépőkód (pin.txt) 4-12 számjegy legyen.");
  if (!/^[A-Za-z0-9-]{10,64}$/.test(code ?? "")) throw new Error("A szerkesztői kód 10-64 betű, szám vagy kötőjel legyen.");
  const at = (...p) => path.join(dir, ...p);
  for (const d of ["rounds", "blobs", "torolt", "rallies", "clips", "film"]) fs.mkdirSync(at(d), { recursive: true });
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { throw new Error(`Nem olvasható adatfájl: ${f} (${e.message})`); } };
  const write = (f, data) => { fs.writeFileSync(f + ".tmp", data); fs.renameSync(f + ".tmp", f); }; // félbeszakadt írás nem rontja el a régit
  const rounds = new Map(fs.readdirSync(at("rounds")).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), read(at("rounds", f))]));
  let aliases = fs.existsSync(at("aliases.json")) ? read(at("aliases.json")) : { map: {} };

  const faces = fs.existsSync(at("faces.json")) ? read(at("faces.json")) : { players: {}, teams: {} };

  // shortcut: egy szerver egy kamerát és egy asztalt követ; két asztalhoz az active asztalonként kell
  let active = fs.existsSync(at("active.json")) ? read(at("active.json")) : null, camera = null;
  const follow = (a) => { active = a; write(at("active.json"), JSON.stringify(a)); tell("active", a); };
  const rallyFile = (id) => at("rallies", id + ".json");
  const films = new Map();

  const viewers = new Set();
  const event = (name, data) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const tell = (p, data) => { for (const v of viewers) v.write(event("doc", { path: p, data })); };
  const beat = setInterval(() => { for (const v of viewers) v.write(event("beat", 1)); }, 25000);

  const codeHash = sha(code);
  const okCode = (c) => crypto.timingSafeEqual(sha(c), codeHash);
  // A rövid kódot csak a belépés fogadja el, korlátozott próbálkozással; a sütibe mindig a hosszú kerül.
  // shortcut: a számláló közös, így egy próbálgató a többieket is kizárja; nekik a belépő link akkor is jó
  let wrong = 0, since = 0;
  const okPin = (c) => {
    if (!pin) return false;
    if (Date.now() - since > 24 * 3600 * 1000) { wrong = 0; since = Date.now(); }
    if (wrong >= 20) throw new Fail(429, "Túl sok hibás próbálkozás. Nyisd meg a belépő linket, vagy próbáld holnap.");
    if (crypto.timingSafeEqual(sha(c), sha(pin))) return true;
    wrong++;
    return false;
  };
  const canEdit = (req) => okCode(/(?:^|;\s*)pongo=([^;]*)/.exec(req.headers.cookie ?? "")?.[1] ?? "");
  const guard = (req) => { if (!canEdit(req)) throw new Fail(401, "Ehhez be kell lépni."); };

  async function body(req, max) {
    const parts = []; let size = 0;
    for await (const c of req) { if ((size += c.length) > max) throw new Fail(413, "Túl nagy adat."); parts.push(c); }
    return Buffer.concat(parts);
  }
  async function json(req) {
    need(/^application\/json/.test(req.headers["content-type"] ?? ""), "JSON adat kell.");
    try { return JSON.parse(await body(req, 512 * 1024)); } catch (e) { if (e instanceof Fail) throw e; throw new Fail(400, "Hibás JSON."); }
  }
  function save(id, r, rev) {
    r.rev = rev;
    write(at("rounds", id + ".json"), JSON.stringify(r));
    rounds.set(id, r);
    tell("rounds/" + id, r);
    return { rev };
  }

  async function api(req, res, url) {
    const route = req.method + " " + url.pathname;
    let m;
    if (route === "GET /api/me") return { edit: canEdit(req) };
    if (route === "GET /api/events") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", "x-accel-buffering": "no" });
      res.write(event("init", { rounds: [...rounds].map(([id, r]) => ({ ...r, id })), aliases, faces, active, camera: camera && Date.now() - camera.at < 15000 ? camera : null }));
      viewers.add(res);
      res.on("close", () => viewers.delete(res));
      return null;
    }
    if (route === "POST /api/login") {
      const c = (await json(req)).code;
      if (!okCode(c) && !okPin(c)) throw new Fail(401, "Hibás kód.");
      const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
      res.setHeader("set-cookie", `pongo=${code}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Strict${secure}`);
      return { edit: true };
    }
    if (route === "GET /api/rallies") {
      const live = rounds.get(url.searchParams.get("round"))?.live?.[url.searchParams.get("match")], edit = canEdit(req), out = {};
      // egyszerre olvas, és közben a többi kérést is kiszolgálja; az ív csak a videón látszik, klip nélkül nem kell elküldeni
      await Promise.all([...(live?.points ?? []), ...(live?.ask ?? [])].filter((p) => p.rally).map(async ({ rally }) => {
        const text = await fs.promises.readFile(rallyFile(rally), "utf8").catch((e) => { if (e.code !== "ENOENT") throw e; });
        if (!text) return;
        const r = JSON.parse(text), clips = edit ? r.clips : [];
        out[rally] = { ...r, clips, path: clips.length ? r.path : [] };
      }));
      return out;
    }
    // a profilkép és a címer nyilvános, minden más feltöltött kép (meccslap) csak belépve látható
    if ((m = /^GET \/_kep\/([^/]+)$/.exec(route))) {
      if (!Object.values(faces).some((k) => Object.values(k).some((f) => f.photo === m[1])) || !fs.existsSync(at("blobs", m[1]))) throw new Fail(404, "Nincs ilyen kép.");
      const b = fs.readFileSync(at("blobs", m[1]));
      res.writeHead(200, { "content-type": imageType(b), "cache-control": "public, max-age=86400" }).end(b);
      return null;
    }
    guard(req); // innentől minden írás, fotó és videó kódhoz kötött
    if (route === "POST /api/active") {
      const b = await json(req);
      need(b.round === null || rounds.get(b.round)?.live?.[b.match], "Ez a mérkőzés még nem indult el.");
      follow(b.round === null ? null : { round: b.round, match: b.match });
      return {};
    }
    if (route === "POST /api/camera/hello") {
      const b = await json(req);
      camera = { state: str(b.state, "állapot", 40), fps: opt(b.fps, (v) => num(v, 0, 1000, "képkocka")), at: Date.now() };
      tell("camera", camera);
      return {};
    }
    if (route === "POST /api/camera/rally") {
      const b = await json(req), rally = cleanRally(b), old = rounds.get(b.round);
      if (fs.existsSync(rallyFile(rally.id))) return {}; // újraküldött labdamenet
      one(b.match, KEYS, "mérkőzés");
      if (b.side != null) one(b.side, SIDES, "térfél");
      if (!old?.live?.[b.match]) throw new Fail(409, "Ez a mérkőzés nem fut.");
      const r = structuredClone(old);
      addRally(r, b, rally);
      write(rallyFile(rally.id), JSON.stringify({ ...rally, round: b.round, match: b.match }));
      return save(b.round, r, old.rev + 1);
    }
    if (route === "POST /api/clips") {
      const q = url.searchParams, id = rallyId(q.get("rally"));
      if (!fs.existsSync(rallyFile(id))) throw new Fail(404, "Nincs ilyen labdamenet.");
      const from = num(+q.get("from"), 0, 600, "kezdet"), to = num(+q.get("to"), 0, 600, "vége"), b = await body(req, 80 * 1024 * 1024);
      const ext = b.toString("latin1", 4, 8) === "ftyp" ? ".mp4" : b.readUInt32BE(0) === 0x1a45dfa3 ? ".webm" : null;
      need(ext, "Csak MP4 vagy WebM klip tölthető fel.");
      const rally = read(rallyFile(id)), name = `${id}-${rally.clips.length}${ext}`;
      need(rally.clips.length < 50, "Túl sok klip.");
      write(at("clips", name), b);
      rally.clips.push({ file: name, from, to });
      write(rallyFile(id), JSON.stringify(rally));
      const old = rounds.get(rally.round), r = old && structuredClone(old), l = r?.live?.[rally.match];
      const hit = l && [...l.points, ...l.ask].find((p) => p.rally === id);
      if (hit && !hit.clip) { hit.clip = true; save(rally.round, r, old.rev + 1); }
      return {};
    }
    if ((m = /^GET \/_(clip|film)\/([a-z0-9-]+\.(?:mp4|webm))$/i.exec(route))) {
      const f = at(m[1] === "clip" ? "clips" : "film", m[2]);
      if (!fs.existsSync(f)) throw new Fail(404, "Nincs ilyen videó.");
      video(req, res, f, m[1] === "film");
      return null;
    }
    if (route === "GET /api/film" || route === "POST /api/film") {
      const { round: id, match: key } = route.startsWith("GET") ? Object.fromEntries(url.searchParams) : await json(req);
      const r = rounds.get(id), name = `${id}-${key}`;
      if (!r?.live?.[key]) throw new Fail(404, "Nincs ilyen mérkőzés.");
      if (route.startsWith("GET")) return films.get(name) ?? (fs.existsSync(at("film", name + ".json")) ? read(at("film", name + ".json")) : { state: "none" });
      if (films.get(name)?.state === "working") return films.get(name);
      const rallies = Object.fromEntries(r.live[key].points.filter((p) => p.rally && fs.existsSync(rallyFile(p.rally))).map((p) => [p.rally, read(rallyFile(p.rally))]));
      const plan = filmInfo(r, key, rallies);
      if (!plan.parts.length) throw new Fail(409, "Ehhez a mérkőzéshez még nincs klip.");
      const job = { state: "working", done: 0, total: plan.parts.length };
      films.set(name, job);
      makeFilm(plan, { clips: at("clips"), out: at("film", name + ".mp4"), step: (n) => { job.done = n; } }).then(() => {
        const info = { state: "ready", file: name + ".mp4", title: plan.title, description: plan.description, at: new Date().toISOString() };
        write(at("film", name + ".json"), JSON.stringify(info));
        films.set(name, info);
      }, (e) => { console.error(e); films.set(name, { state: "failed", error: e.code === "ENOENT" ? "A szerveren nincs ffmpeg." : "A videó készítése nem sikerült." }); });
      return job;
    }
    if ((m = /^GET \/_blob\/([^/]+)$/.exec(route))) {
      if (!BLOB.test(m[1]) || !fs.existsSync(at("blobs", m[1]))) throw new Fail(404, "Nincs ilyen fotó.");
      const b = fs.readFileSync(at("blobs", m[1]));
      res.writeHead(200, { "content-type": imageType(b), "cache-control": "private, max-age=31536000, immutable" }).end(b);
      return null;
    }
    if (route === "POST /api/blobs") {
      const b = await body(req, 15 * 1024 * 1024);
      need(imageType(b), "Csak JPG, PNG, WebP vagy GIF tölthető fel.");
      const id = crypto.randomBytes(16).toString("hex");
      write(at("blobs", id), b);
      return { id };
    }
    if (route === "PUT /api/face") {
      const b = await json(req), kind = one(b.kind, ["players", "teams"], "típus"), key = str(b.name, "név", 200).trim().toLocaleLowerCase("hu"), f = cleanFace(kind, b);
      need(key && key !== "__proto__", "Hiányzó név.");
      need(Object.hasOwn(faces[kind], key) || Object.keys(faces[kind]).length < 2000, "Túl sok kép.");
      if (Object.keys(f).length) faces[kind][key] = f; else delete faces[kind][key];
      write(at("faces.json"), JSON.stringify(faces));
      tell("meta/faces", faces);
      return {};
    }
    if (route === "PUT /api/docs/meta/aliases") {
      const map = Object.entries((await json(req)).map ?? {});
      need(map.length <= 500, "Túl sok szabály.");
      aliases = { map: Object.fromEntries(map.map(([k, v]) => [str(k, "név"), str(v, "név")])) };
      write(at("aliases.json"), JSON.stringify(aliases));
      tell("meta/aliases", aliases);
      return {};
    }
    if ((m = /^(PUT|DELETE) \/api\/docs\/rounds\/([^/]+)$/.exec(route))) {
      const id = m[2];
      need(ID.test(id), "Hibás azonosító.");
      if (m[1] === "DELETE") {
        const old = rounds.get(id), rev = url.searchParams.get("rev");
        if (!old) throw new Fail(404, "Nincs ilyen forduló.");
        if (rev !== null && +rev !== old.rev) throw new Fail(409, "Közben módosult a forduló.");
        fs.renameSync(at("rounds", id + ".json"), at("torolt", `${id}-${Date.now()}.json`));
        rounds.delete(id);
        if (active?.round === id) follow(null); // különben a kamera egy törölt mérkőzésnek küldené a pontokat
        tell("rounds/" + id, null);
        return {};
      }
      const input = await json(req), r = cleanRound(input), old = rounds.get(id);
      if (old && input.rev !== old.rev) throw new Fail(409, "Közben módosult a forduló. Nyisd meg újra a szerkesztést.");
      // ahol a kézi javítás eltér a pontnaplótól, ott a kézi javítás az érvényes
      for (const k of Object.keys(r.live)) if (JSON.stringify(score(r.live[k]).sets) !== JSON.stringify(holder(r, k).sets)) delete r.live[k];
      return save(id, r, (old?.rev ?? 0) + 1);
    }
    if ((m = /^POST \/api\/rounds\/([^/]+)\/live$/.exec(route))) {
      const b = await json(req), old = rounds.get(m[1]);
      if (!old) throw new Fail(404, "Nincs ilyen forduló.");
      const r = structuredClone(old), fresh = b.op === "start" && !old.live?.[b.match];
      r.live ??= {};
      applyLive(r, b);
      const out = save(m[1], r, old.rev + 1);
      if (fresh) follow({ round: m[1], match: b.match }); // a kamera az utoljára indított mérkőzést követi
      return out;
    }
    throw new Fail(404, "Nincs ilyen cím.");
  }

  // a Safari csak részletekben kérhető videót játszik le
  function video(req, res, f, download) {
    const size = fs.statSync(f).size, r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
    let from = 0, to = size - 1;
    if (r && (r[1] || r[2])) {
      if (r[1]) { from = +r[1]; if (r[2]) to = Math.min(to, +r[2]); } else from = Math.max(0, size - +r[2]);
      if (from > to) { res.writeHead(416, { "content-range": `bytes */${size}` }).end(); return; }
    }
    res.writeHead(r ? 206 : 200, {
      "content-type": TYPES[path.extname(f)], "content-length": to - from + 1, "accept-ranges": "bytes", "cache-control": download ? "no-store" : "private, max-age=86400",
      ...(r ? { "content-range": `bytes ${from}-${to}/${size}` } : {}), ...(download ? { "content-disposition": `attachment; filename="${path.basename(f)}"` } : {}),
    });
    fs.createReadStream(f, { start: from, end: to }).on("error", () => res.destroy()).pipe(res);
  }

  function file(req, res, url) {
    let p;
    try { p = decodeURIComponent(url.pathname); } catch { throw new Fail(400, "Hibás cím."); }
    if (p === "/vendor/mediapipe/vision_bundle.mjs") { res.writeHead(200, { "content-type": TYPES[".mjs"], "cache-control": "no-cache" }).end(mediapipe()); return; }
    const w = /^\/vendor\/mediapipe\/wasm\/(\w+\.(?:js|wasm))$/.exec(p);
    const full = w ? path.join(MEDIAPIPE, "wasm", w[1]) : path.join(PUBLIC, p === "/" ? "index.html" : p), type = TYPES[path.extname(full)];
    if (!(w || full.startsWith(PUBLIC + path.sep)) || !type || !fs.existsSync(full)) throw new Fail(404, "Nincs ilyen oldal.");
    if (type.startsWith("video/")) { video(req, res, full); return; }
    res.writeHead(200, { "content-type": type, "cache-control": /\.(wasm|task)$/.test(full) ? "public, max-age=604800" : "no-cache" }).end(req.method === "HEAD" ? undefined : fs.readFileSync(full));
  }

  const server = http.createServer(async (req, res) => {
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("x-robots-tag", "noindex");
    res.setHeader("x-frame-options", "DENY");
    res.setHeader("referrer-policy", "same-origin");
    try {
      const url = new URL(req.url, "http://pongo");
      if (/^\/(api|_blob|_kep|_clip|_film)\//.test(url.pathname)) {
        const out = await api(req, res, url);
        if (out) res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(out));
      } else if (req.method === "GET" || req.method === "HEAD") file(req, res, url);
      else throw new Fail(405, "Nem támogatott kérés.");
    } catch (e) {
      if (!e.status) console.error(e);
      if (res.headersSent) return res.destroy();
      res.writeHead(e.status ?? 500, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify({ error: e.status ? e.message : "Szerverhiba, a mentés nem sikerült." }));
    }
  });
  server.on("close", () => clearInterval(beat));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.env.PONGO_DATA ?? path.join(ROOT, "data"), file = path.join(dir, "kod.txt");
  fs.mkdirSync(dir, { recursive: true });
  if (!process.env.PONGO_KOD && !fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(9).toString("hex"));
  const code = process.env.PONGO_KOD ?? fs.readFileSync(file, "utf8").trim();
  const pinFile = path.join(dir, "pin.txt"), pin = fs.existsSync(pinFile) ? fs.readFileSync(pinFile, "utf8").trim() : "";
  const host = process.env.HOST ?? "127.0.0.1", port = +(process.env.PORT ?? 8080);
  createServer({ dir, code, pin }).listen(port, host, () => {
    console.log(`Pongo: http://localhost:${port}`);
    console.log(`Szerkesztői kód: ${process.env.PONGO_KOD ? "a PONGO_KOD változóban" : file}`);
  });
}
