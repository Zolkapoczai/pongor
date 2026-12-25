import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MATCHES, score } from "./public/js/rules.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png" };
const KEYS = MATCHES.map((m) => m.key);
const ID = /^[a-z0-9][a-z0-9-]{0,119}$/;
const BLOB = /^[a-f0-9]{32}$/;

class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const need = (ok, msg) => { if (!ok) throw new Fail(400, msg); };

/* ---------- ellenőrzés: csak ismert mező, ismert típussal kerül fájlba ---------- */
const int = (v, lo, hi, what) => { need(Number.isInteger(v) && v >= lo && v <= hi, `Hibás szám: ${what}.`); return v; };
const str = (v, what, max = 200) => { need(typeof v === "string" && v.length <= max, `Hibás szöveg: ${what}.`); return v; };
const list = (v, what, len, max = len) => { need(Array.isArray(v) && v.length >= len && v.length <= max, `Hibás lista: ${what}.`); return v; };
const one = (v, opts, what) => { need(opts.includes(v), `Hibás érték: ${what}.`); return v; };
const pair = (v) => list(v, "szett", 2).map((x) => int(x, 0, 99, "szett"));
const setsOf = (v) => list(v, "szettek", 0, 5).map(pair);

function cleanLive(v) {
  const out = {};
  for (const [k, l] of Object.entries(v ?? {})) {
    one(k, KEYS, "mérkőzés");
    out[k] = { first: one(l?.first, ["h", "a"], "első adogató"), points: list(l.points, "pontok", 0, 999).map(cleanPoint) };
  }
  return out;
}
const cleanPoint = (p) => ({ w: one(p?.w, ["h", "a"], "pont"), src: one(p.src ?? "tap", ["tap", "camera"], "forrás"), sure: p.sure !== false, t: str(p.t ?? new Date().toISOString(), "idő", 40) });

function cleanRound(r) {
  need(r && typeof r === "object" && !Array.isArray(r), "Hiányzó adat.");
  const o = {};
  for (const k of ["season", "cls", "group", "date", "venue", "home", "away"]) o[k] = str(r[k], k);
  o.no = int(r.no, 1, 999, "forduló");
  o.hp = list(r.hp, "hazai játékosok", 3).map((n) => str(n, "játékos"));
  o.ap = list(r.ap, "vendég játékosok", 3).map((n) => str(n, "játékos"));
  o.dbl = { h: list(r.dbl?.h, "páros", 2).map((n) => str(n, "játékos")), a: list(r.dbl.a, "páros", 2).map((n) => str(n, "játékos")), sets: setsOf(r.dbl.sets) };
  o.sg = list(r.sg, "egyesek", 9).map((m) => ({ h: one(m?.h, ["A", "B", "C"], "sor"), a: one(m.a, ["X", "Y", "Z"], "oszlop"), no: int(m.no, 1, 9, "mérkőzés"), sets: setsOf(m.sets) }));
  need(new Set(o.sg.map((m) => m.no)).size === 9, "Egy mérkőzés kétszer szerepel.");
  o.sub = r.sub ? { team: one(r.sub.team, ["home", "away"], "csere"), name: str(r.sub.name, "csere"), match: int(r.sub.match, 0, 9, "csere") } : null;
  o.decl = r.decl ? { h: int(r.decl.h, 0, 10, "végeredmény"), a: int(r.decl.a, 0, 10, "végeredmény") } : null;
  o.source = one(r.source, ["photo", "manual"], "forrás");
  o.notes = str(r.notes ?? "", "megjegyzés", 1000);
  o.edits = list(r.edits ?? [], "javítások", 0, 500).map((e) => str(e, "javítás"));
  o.photoId = r.photoId ? (need(BLOB.test(r.photoId), "Hibás fotó."), r.photoId) : "";
  o.savedAt = str(r.savedAt, "idő", 40);
  o.unsure = list(r.unsure ?? [], "bizonytalan", 0, 50).map((u) => ({ m: one(u?.m, KEYS, "mérkőzés"), i: int(u.i, 0, 4, "szett"), v: pair(u.v), note: str(u.note ?? "", "megjegyzés") }));
  o.live = cleanLive(r.live);
  return o;
}

const holder = (r, key) => (key === "P" ? r.dbl : r.sg.find((m) => m.no === +key));

/* ---------- élő pontozás ---------- */
function applyLive(r, b) {
  one(b.match, KEYS, "mérkőzés");
  const target = holder(r, b.match), l = r.live[b.match];
  if (b.op === "start") {
    one(b.first, ["h", "a"], "első adogató");
    if (l) l.first = b.first; // utólag is javítható, a pontok maradnak
    else {
      if (target.sets.length) throw new Fail(409, "Ehhez a mérkőzéshez már van kézzel beírt eredmény.");
      r.live[b.match] = { first: b.first, points: [] };
    }
    return;
  }
  one(b.op, ["point", "fix", "remove"], "művelet");
  if (!l) throw new Fail(409, "Ez a mérkőzés még nem indult el.");
  if (b.n !== l.points.length) throw new Fail(409, "Közben más is rögzített pontot. Nézd meg az állást.");
  if (b.op === "point") {
    if (score(l).winner) throw new Fail(409, "A mérkőzés már véget ért.");
    need(l.points.length < 999, "Túl sok pont.");
    l.points.push(cleanPoint({ w: b.w, src: b.src, sure: b.sure }));
  } else {
    const i = int(b.i, 0, l.points.length - 1, "pont");
    if (b.op === "remove") l.points.splice(i, 1);
    else Object.assign(l.points[i], { w: one(b.w, ["h", "a"], "pont"), sure: true });
  }
  target.sets = score(l).sets;
}

/* ---------- szerver ---------- */
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const imageType = (b) => (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? "image/jpeg"
  : b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "image/png"
  : /^GIF8[79]a/.test(b.toString("latin1", 0, 6)) ? "image/gif"
  : b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" ? "image/webp" : null);

export function createServer({ dir, code }) {
  if (!/^[A-Za-z0-9-]{10,64}$/.test(code ?? "")) throw new Error("A szerkesztői kód 10-64 betű, szám vagy kötőjel legyen.");
  const at = (...p) => path.join(dir, ...p);
  for (const d of ["rounds", "blobs", "torolt"]) fs.mkdirSync(at(d), { recursive: true });
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { throw new Error(`Nem olvasható adatfájl: ${f} (${e.message})`); } };
  const write = (f, data) => { fs.writeFileSync(f + ".tmp", data); fs.renameSync(f + ".tmp", f); }; // félbeszakadt írás nem rontja el a régit
  const rounds = new Map(fs.readdirSync(at("rounds")).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), read(at("rounds", f))]));
  let aliases = fs.existsSync(at("aliases.json")) ? read(at("aliases.json")) : { map: {} };

  const viewers = new Set();
  const event = (name, data) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const tell = (p, data) => { for (const v of viewers) v.write(event("doc", { path: p, data })); };
  const beat = setInterval(() => { for (const v of viewers) v.write(event("beat", 1)); }, 25000);

  const codeHash = sha(code);
  const okCode = (c) => crypto.timingSafeEqual(sha(c), codeHash);
  const canEdit = (req) => okCode(/(?:^|;\s*)pongo=([^;]*)/.exec(req.headers.cookie ?? "")?.[1] ?? "");
  const guard = (req) => { if (!canEdit(req)) throw new Fail(401, "Ehhez szerkesztői kód kell."); };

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
      res.write(event("init", { rounds: [...rounds].map(([id, r]) => ({ ...r, id })), aliases }));
      viewers.add(res);
      res.on("close", () => viewers.delete(res));
      return null;
    }
    if (route === "POST /api/login") {
      const c = (await json(req)).code;
      if (!okCode(c)) throw new Fail(401, "Hibás kód.");
      const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
      res.setHeader("set-cookie", `pongo=${code}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Strict${secure}`);
      return { edit: true };
    }
    guard(req); // innentől minden írás és minden fotó kódhoz kötött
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
      const r = structuredClone(old);
      applyLive(r, b);
      return save(m[1], r, old.rev + 1);
    }
    throw new Fail(404, "Nincs ilyen cím.");
  }

  function file(req, res, url) {
    let p;
    try { p = decodeURIComponent(url.pathname); } catch { throw new Fail(400, "Hibás cím."); }
    const full = path.join(PUBLIC, p === "/" ? "index.html" : p), type = TYPES[path.extname(full)];
    if (!full.startsWith(PUBLIC + path.sep) || !type || !fs.existsSync(full)) throw new Fail(404, "Nincs ilyen oldal.");
    res.writeHead(200, { "content-type": type, "cache-control": "no-cache" }).end(req.method === "HEAD" ? undefined : fs.readFileSync(full));
  }

  const server = http.createServer(async (req, res) => {
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("x-robots-tag", "noindex");
    res.setHeader("x-frame-options", "DENY");
    res.setHeader("referrer-policy", "same-origin");
    try {
      const url = new URL(req.url, "http://pongo");
      if (/^\/(api|_blob)\//.test(url.pathname)) {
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
  const host = process.env.HOST ?? "127.0.0.1", port = +(process.env.PORT ?? 8080);
  createServer({ dir, code }).listen(port, host, () => {
    console.log(`Pongo: http://localhost:${port}`);
    console.log(`Szerkesztői kód: ${process.env.PONGO_KOD ? "a PONGO_KOD változóban" : file}`);
  });
}
