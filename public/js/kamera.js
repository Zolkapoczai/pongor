// A kamera oldala: figyeli az asztalt, és minden labdamenetet elküld a szervernek. Állást nem mutat és nem dönt,
// a pontokat a másik eszközön (elo.html) hagyják jóvá.
import { combineRefines, refineCorners } from "/js/vision/calib-refine.js";
import { estimateShift, judgeAngle, judgeFraming, judgeLevel, judgePosition, judgeShake, phoneTilt } from "/js/vision/camera-guide.js";
import { TABLE_LENGTH, TABLE_WIDTH } from "/js/vision/geom.js";
import { LOW_LIGHT, StarveWatch, frameLuma, frameSig } from "/js/vision/guards.js";
import { Pipeline } from "/js/vision/pipeline.js";
import { judgePoint } from "/js/vision/point.js";
import { createPose } from "/js/vision/pose.js";
import { Segments } from "/js/segments.js";

const $ = (id) => document.getElementById(id);
const video = $("v"), svg = $("o");
const STATES = {
  watching: ["ok", "Figyelek"], slow: ["", "Figyelek, de lassú a telefon"], idle: ["", "Indíts mérkőzést a másik eszközön"], corners: ["", "Sarkok beállítása"],
  "no-table": ["bad", "Nem látom az asztalt, állítsd be a sarkokat"], unstable: ["bad", "Mozog a kép, rögzítsd a telefont"], dark: ["bad", "Túl sötét a kép"],
};
const SIDE = { near: "left", far: "right" }; // a labdakövető "near" vége nálunk a kép bal oldala
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let stream, segments, pipeline, corners, mode = "off", active = null, state = "corners";
let rally = null, frames = 0, fps = null, luma = 255, clockField = null, lastT = -Infinity, loop = 0;
const starve = new StarveWatch();
let slow = false;

pongo.onState((s) => { active = s.active; });
if (!(await pongo.me()).edit) {
  sessionStorage.setItem("pongo-next", "kamera");
  $("go").hidden = true; $("login").hidden = false;
  $("err").textContent = "A kamerához be kell lépni.";
}

/* ---------- indulás ---------- */
async function start() {
  $("err").textContent = "";
  $("go").disabled = true;
  $("go").textContent = "Betöltés, fél perc is lehet…";
  try {
    if (!navigator.mediaDevices) throw Object.assign(new Error(), { name: "Insecure" });
    stream?.getTracks().forEach((t) => t.stop());
    segments?.stop();
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } } });
    video.srcObject = stream;
    await video.play();
    while (!video.videoWidth) await sleep(50);
  } catch (e) {
    const text = { NotAllowedError: "A kamera nincs engedélyezve. Engedélyezd a böngésző beállításaiban, és próbáld újra.", NotFoundError: "Nincs használható kamera ezen az eszközön.", NotReadableError: "A kamerát egy másik app használja.", Insecure: "A kamera csak https-címen érhető el." };
    $("err").textContent = text[e.name] ?? "A kamera nem indult el: " + e.message;
    $("go").disabled = false;
    $("go").textContent = "Kamera indítása";
    show("off");
    return;
  }
  // megszakadhat (hívás, másik app, melegedés): magától újraindul, a sarkok megmaradnak
  stream.getVideoTracks()[0].addEventListener("ended", () => { if (mode !== "off") setTimeout(start, 500); });
  segments = new Segments(stream);
  navigator.wakeLock?.request("screen").catch(() => {});
  if (!pipeline) {
    // a mozgásfelismerő a tenyeres/fonákhoz és a játékosok kitakarásához kell; nélküle is megy a pontfigyelés
    const pose = await createPose().catch((e) => { console.warn("mozgásfelismerő nélkül", e); return null; });
    // az első felismerés másodpercekre megállítja az oldalt, ezért itt fut le, nem az első labdamenet alatt
    try { pose?.detect(video, 0, video.videoWidth, video.videoHeight); } catch (e) { console.warn(e); }
    pipeline = new Pipeline({ pose, onEvent });
  }
  const w = video.videoWidth, h = video.videoHeight;
  pipeline.setVideoSize(w, h);
  rally = null; clockField = null; lastT = -Infinity;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  const saved = JSON.parse(localStorage.getItem("pongo-corners") ?? "null");
  if (saved?.w === w && saved.h === h) { corners = saved.corners; placed = true; pipeline.setCalibration(corners); show("watch"); }
  else { corners = [[0.22, 0.72], [0.32, 0.52], [0.68, 0.52], [0.78, 0.72]].map(([x, y]) => ({ x: x * w, y: y * h })); placed = false; show("corners"); }
  if (h > w) $("hint").textContent = "Fordítsd a telefont fekvő helyzetbe, úgy fér be az asztal.";
  const my = ++loop; // újraindulás után a régi ciklus megáll
  const tick = (now, meta) => { if (my === loop && mode !== "off") { onFrame(now, meta); video.requestVideoFrameCallback(tick); } };
  video.requestVideoFrameCallback(tick);
}
function show(m) {
  mode = m;
  $("p-start").hidden = m !== "off"; $("p-corners").hidden = m !== "corners"; $("p-watch").hidden = m !== "watch";
  svg.toggleAttribute("hidden", m !== "corners"); $("chip").hidden = m === "off"; $("guide").hidden = m !== "corners";
  starve.reset(); relieve(false); // a mérés minden megfigyelésnél elölről indul
  prev = null; shifts = [];
  if (m === "corners") { draw(); guide(); }
}

/* ---------- sarkok ---------- */
function draw() {
  $("poly").setAttribute("points", sorted(corners).map((c) => `${c.x},${c.y}`).join(" "));
  corners.forEach((c, i) => {
    let el = svg.querySelector(`[data-i="${i}"]`);
    if (!el) { el = document.createElementNS(svg.namespaceURI, "circle"); el.dataset.i = i; svg.append(el); }
    el.setAttribute("cx", c.x); el.setAttribute("cy", c.y); el.setAttribute("r", video.videoWidth * 0.022);
  });
}
// bármilyen sorrendben húzta: bal elöl, bal hátul, jobb hátul, jobb elöl
function sorted(c) {
  const s = [...c].sort((a, b) => a.x - b.x), front = (p) => p.sort((a, b) => b.y - a.y);
  const [lf, lb] = front(s.slice(0, 2)), [rf, rb] = front(s.slice(2));
  return [lf, lb, rb, rf];
}
let drag = null;
const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
svg.addEventListener("pointerdown", (e) => {
  const p = point(e), d = corners.map((c) => Math.hypot(c.x - p.x, c.y - p.y)), i = d.indexOf(Math.min(...d));
  placed = true;
  drag = { i, dx: corners[i].x - p.x, dy: corners[i].y - p.y }; // nem ugrik az ujj alá, így látszik a sarok
  svg.setPointerCapture(e.pointerId);
});
svg.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const p = point(e);
  corners[drag.i] = { x: Math.min(Math.max(0, p.x + drag.dx), video.videoWidth), y: Math.min(Math.max(0, p.y + drag.dy), video.videoHeight) };
  draw();
});
for (const t of ["pointerup", "pointercancel"]) svg.addEventListener(t, () => { drag = null; });

$("ok").addEventListener("click", async () => {
  $("ok").disabled = true;
  $("hint").textContent = "Az asztal fehér vonalához igazítom…";
  const w = video.videoWidth, h = video.videoHeight, c = Object.assign(document.createElement("canvas"), { width: w, height: h }), ctx = c.getContext("2d", { willReadFrequently: true });
  const base = sorted(corners), runs = [];
  for (let i = 0; i < 8; i++) { ctx.drawImage(video, 0, 0, w, h); runs.push(refineCorners(ctx.getImageData(0, 0, w, h).data, w, h, base)); await sleep(90); }
  const r = combineRefines(runs, base);
  corners = r.ok ? r.corners : base;
  placed = true;
  if (r.code !== "shake" && pipeline.setCalibration(corners)) {
    localStorage.setItem("pongo-corners", JSON.stringify({ w, h, corners }));
    $("hint").textContent = "Húzd a négy pontot az asztallap sarkaira.";
    show("watch");
  } else {
    $("hint").textContent = r.code === "shake" ? "Mozog a kép. Rögzítsd a telefont, és próbáld újra." : "Ez a négy pont nem ad ki asztalt. Igazítsd meg őket.";
    draw();
  }
  $("ok").disabled = false;
});
$("again").addEventListener("click", () => show("corners"));

/* ---------- állványsegéd: csak tanácsol, semmit nem tilt meg ---------- */
let placed = false, tilt = null, prev = null, shifts = [];
const small = document.createElement("canvas"), smallCtx = small.getContext("2d", { willReadFrequently: true });
const onTilt = (e) => { tilt = phoneTilt(e.beta, e.gamma, screen.orientation?.angle ?? 0); };
async function askTilt() { // az iPhone csak gombnyomásra engedi; ha nincs engedély, a két szög kimarad
  const api = window.DeviceOrientationEvent;
  if (api?.requestPermission && await api.requestPermission().catch(() => "denied") !== "granted") return;
  addEventListener("deviceorientation", onTilt);
}
function measureShake() {
  const w = 160, h = Math.round((w * video.videoHeight) / video.videoWidth), now = performance.now();
  if (small.width !== w || small.height !== h) { small.width = w; small.height = h; prev = null; }
  smallCtx.drawImage(video, 0, 0, w, h);
  const rgba = smallCtx.getImageData(0, 0, w, h).data, grey = new Uint8Array(w * h);
  for (let i = 0; i < grey.length; i++) grey[i] = (rgba[i * 4] + rgba[i * 4 + 1] + rgba[i * 4 + 2]) / 3;
  const shift = prev && estimateShift(prev, grey, w, h);
  if (shift !== null) shifts.push({ at: now, px: (shift * 960) / w });
  shifts = shifts.filter((s) => now - s.at <= 1000);
  prev = grey;
}
function guide() {
  const w = video.videoWidth, h = video.videoHeight, quad = placed ? sorted(corners) : null;
  const checks = [judgePosition(quad, w, h), judgeFraming(quad, w, h), judgeAngle(tilt), judgeLevel(tilt), judgeShake(shifts.map((s) => s.px))];
  $("guide").replaceChildren(...checks.map(({ ok, text }) => Object.assign(document.createElement("li"), { className: ok === null ? "" : ok ? "ok" : "bad", textContent: text })));
}

/* ---------- lassulásvédelem ---------- */
// ha a telefon nem bírja, kicsi lesz a kép, és ritkábban fut a testtartás-felismerés: a pont fontosabb, mint a tenyeres/fonák
function relieve(on) {
  slow = on;
  document.body.classList.toggle("small", on);
}
function watchSpeed(rgba) {
  const change = starve.tick(performance.now(), !!rgba, rgba ? frameSig(rgba) : 0);
  if (change) { relieve(change.action !== "full"); console.warn("lassulásvédelem", change); }
}

/* ---------- képkockák ---------- */
// A képkocka saját ideje kell, nem a feldolgozásé, különben a labda íve szétesik. A mező az első képnél eldől.
function frameTime(now, meta) {
  clockField ??= meta.captureTime > 0 ? "captureTime" : meta.presentationTime > 0 ? "presentationTime" : "tick";
  lastT = Math.max((meta[clockField] > 0 ? meta[clockField] : now) / 1000, lastT + 1e-4);
  return lastT;
}
function onFrame(now, meta) {
  try {
    if (mode === "watch") {
      pipeline.process(video, frameTime(now, meta));
      // a követő utólag is pótol pontokat, ezért a nyomvonal új végét másoljuk, nem csak az utolsó képet
      if (rally) { const last = rally.path.at(-1)?.t ?? -Infinity; rally.path.push(...pipeline.trail.filter((p) => p.t > last)); }
      watchSpeed(pipeline.lastRgba);
      pipeline.poseEvery = slow ? 8 : Math.min(8, Math.max(1, Math.round(pipeline.perf.poseMs / 15)));
      frames++;
    } else if (mode === "corners") measureShake();
    segments.tick();
  } catch (e) { console.error(e); }
}

/* ---------- labdamenet ---------- */
function onEvent(e) {
  if (e.type === "rallyStart") rally = { start: e.t, shots: [], path: [], parts: segments.begin(e.t) };
  else if (e.type === "shot" && rally) rally.shots.push(e.shot); // a sebesség és a fajta később kerül bele ugyanebbe az objektumba
  else if (e.type === "rallyEnd" && rally) { const r = rally; rally = null; finish(r, e); }
}
function finish(r, e) {
  const j = judgePoint({ shots: e.shotList, bounces: e.bounces, durationS: e.durationS });
  if (!j || !active || e.why === "stop") return segments.drop(r.parts); // nincs futó mérkőzés, vagy nem is pattant a labda
  const rel = (t) => Math.round((t - r.start) * 1000) / 1000, clamp = (v) => Math.min(2, Math.max(-1, v));
  const data = {
    id: crypto.randomUUID(), ...active, dur: Math.max(0, rel(e.t)), fps, sure: j.sure, side: j.ask ? null : SIDE[j.winner],
    shots: r.shots.sort((a, b) => a.t - b.t).map((s) => ({ side: SIDE[s.side], t: rel(s.t), kind: s.kind, stroke: s.stroke, speed: s.speedKmh })),
    bounces: e.bounces.map((b) => ({ side: SIDE[b.side], t: rel(b.t), x: clamp(b.tx / TABLE_LENGTH), y: clamp(b.ty / TABLE_WIDTH) })),
    path: r.path.slice(0, 3000).map((p) => [rel(p.t), clamp(p.x / video.videoWidth), clamp(p.y / video.videoHeight)]),
  };
  rallies.add({ data, end: performance.now() / 1000, clips: segments.end(r.parts, r.start, e.t) });
}

/* ---------- küldés: gyenge térerőnél sorban áll, és újrapróbálja ---------- */
function sender(send, max) {
  const q = [];
  let busy = false;
  async function pump() {
    if (busy) return;
    busy = true;
    while (q.length) {
      try { await send(q[0]); q.shift(); }
      catch (e) { if (e.status >= 400 && e.status < 500) { console.warn("elutasítva:", e.code); q.shift(); } else await sleep(3000); }
    }
    busy = false;
  }
  return { add(x) { q.push(x); if (q.length > max) q.splice(1, 1); pump(); } };
}
// a pont megy elöl, a klip külön sorban utána, hogy a videó ne tartsa fel az állást
const clips = sender(({ id, blob, from, to }) => pongo.send("POST", `/api/clips?rally=${id}&from=${from.toFixed(3)}&to=${to.toFixed(3)}`, blob, blob.type), 40);
const rallies = sender(async ({ data, end, clips: parts }) => {
  await pongo.send("POST", "/api/camera/rally", { ...data, ago: Math.max(0, performance.now() / 1000 - end) });
  parts.then((p) => p.forEach((c) => c.blob.size && clips.add({ id: data.id, ...c })));
}, 200);

/* ---------- állapot a telefonon és a másik eszközön ---------- */
setInterval(() => {
  if (mode === "off") return;
  fps = mode === "watch" ? frames : null; frames = 0;
  if (mode === "watch") watchSpeed(null); // ha egy kép sem jön, az a legrosszabb lassulás
  if (mode === "corners") guide();
  if (pipeline?.lastRgba) luma = frameLuma(pipeline.lastRgba);
  const t = pipeline?.tracking;
  state = mode === "corners" ? "corners" : luma < LOW_LIGHT.luma ? "dark" : t === "no-table" || t === "unstable" ? t : active ? (slow ? "slow" : "watching") : "idle";
  $("chip").className = STATES[state][0]; $("chip-t").textContent = STATES[state][1];
}, 1000);
setInterval(() => { if (mode !== "off") pongo.send("POST", "/api/camera/hello", { state, fps }).catch(() => {}); }, 5000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden || mode === "off") return;
  starve.reset(); relieve(false); // a háttérben töltött idő nem lassulás
  navigator.wakeLock?.request("screen").catch(() => {});
  if (stream.getVideoTracks()[0].readyState !== "live") start();
});
$("go").addEventListener("click", async () => { $("go").disabled = true; await askTilt(); start(); });
