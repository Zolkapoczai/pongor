// Folyamatosan rövid darabokban veszi a kamera képét, és labdamenetenként csak a szükséges darabokat adja ki.
// Rövid darab kell: a Safari 26 MP4-felvevője kb. 15 mp után kimerevedett képet ír (bugs.webkit.org 315091).
const IDLE_S = 6, MAX_S = 13, PRE_S = 1.2, POST_MS = 700;
const TYPES = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
const now = () => performance.now() / 1000;

export class Segments {
  constructor(stream) {
    this.stream = stream;
    this.type = globalThis.MediaRecorder && TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    this.open = new Set(); // a futó labdamenetek listái, minden elkészült darab mindegyikbe bekerül
    this.prev = null;
    if (this.type) this.start();
  }
  start() {
    const s = { t0: now(), t1: null, chunks: [] };
    s.rec = new MediaRecorder(this.stream, { mimeType: this.type, videoBitsPerSecond: 5_000_000 });
    s.rec.onstart = () => { s.t0 = now(); };
    s.rec.ondataavailable = (e) => { if (e.data.size) s.chunks.push(e.data); };
    s.blob = new Promise((ok) => { s.rec.onstop = () => ok(new Blob(s.chunks, { type: this.type.split(";")[0] })); });
    s.rec.start();
    this.cur = s;
  }
  cut() {
    const s = this.cur;
    s.t1 = now();
    if (s.rec.state !== "inactive") s.rec.stop();
    this.prev = s;
    for (const parts of this.open) parts.push(s);
    this.start();
  }
  tick() {
    if (this.type && now() - this.cur.t0 > (this.open.size ? MAX_S : IDLE_S)) this.cut();
  }
  begin(t) {
    const parts = this.prev && t - PRE_S < this.cur.t0 ? [this.prev] : [];
    if (this.type) this.open.add(parts);
    return parts;
  }
  drop(parts) { this.open.delete(parts); }
  // [{ blob, from, to }]: a labdamenet helye az egyes darabokban, másodpercben
  async end(parts, from, to) {
    if (!this.type) return [];
    await new Promise((r) => setTimeout(r, POST_MS));
    if (this.stopped) { this.open.delete(parts); return []; }
    this.cut();
    this.open.delete(parts);
    const at = (s, t) => Math.min(Math.max(0, t - s.t0), s.t1 - s.t0);
    return Promise.all(parts.map(async (s, i) => ({ blob: await s.blob, from: i ? 0 : at(s, from), to: i === parts.length - 1 ? at(s, to) : s.t1 - s.t0 })));
  }
  stop() {
    this.stopped = true;
    if (this.type && this.cur.rec.state !== "inactive") this.cur.rec.stop();
  }
}
