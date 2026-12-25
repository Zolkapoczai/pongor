// Egy mérkőzés klipjeiből meccsvideó: csak a labdamenetek, a sarokban az állással.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { names, score } from "./public/js/rules.js";

const PRE = 1, POST = 0.6; // ennyi látszik a labdamenet előtt és után (mp)
const FONTS = [process.env.PONGO_FONT, "C:/Windows/Fonts/segoeuib.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"];
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function filmInfo(round, key, rallies) {
  const live = round.live[key], end = score(live), n = names(round, key), h = n.h.join(" / "), a = n.a.join(" / ");
  const parts = [], chapters = [];
  let at = 0, lastSet = -1;
  live.points.slice(0, live.points.length - end.extra).forEach((p, i) => {
    const clips = rallies[p.rally]?.clips ?? [];
    if (!clips.length) return;
    const s = score({ first: live.first, points: live.points.slice(0, i) }), set = s.wins.h + s.wins.a;
    if (set !== lastSet) { chapters.push(`${clock(at)} ${set + 1}. szett`); lastSet = set; }
    clips.forEach((c, k) => {
      const from = k ? c.from : Math.max(0, c.from - PRE), to = k === clips.length - 1 ? c.to + POST : c.to;
      if (to - from < 0.2) return;
      parts.push({ file: c.file, from, to, h, a, cur: s.cur, wins: [s.wins.h, s.wins.a], server: s.server });
      at += to - from;
    });
  });
  return {
    parts,
    title: `${h} – ${a} ${end.wins.h}:${end.wins.a} | asztalitenisz${round.source === "single" ? "" : `, ${round.home} – ${round.away}`}`.slice(0, 100),
    description: [...(round.source === "single" ? [round.date] : [`${round.home} – ${round.away}, ${round.no ? round.no + ". forduló, " : ""}${key === "P" ? "páros" : key + ". mérkőzés"}`, `${round.season}, ${round.cls} ${round.group}`.trim()]),
      `Szettek: ${end.sets.map((x) => x.join(":")).join(", ")}`, "", ...chapters].join("\n"),
  };
}

const run = (args, cwd) => new Promise((ok, bad) => {
  const p = spawn(process.env.FFMPEG ?? "ffmpeg", ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", ...args], { cwd, stdio: ["ignore", "ignore", "pipe"] });
  let err = "";
  p.stderr.on("data", (d) => { err = (err + d).slice(-2000); });
  p.on("error", bad);
  p.on("close", (c) => (c === 0 ? ok() : bad(new Error("ffmpeg: " + err))));
});

export async function makeFilm({ parts }, { clips, out, step = () => {} }) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pongo-film-"));
  try {
    const font = FONTS.find((f) => f && fs.existsSync(f));
    if (!font) throw new Error("Nincs betűtípus az eredményjelzőhöz, add meg a PONGO_FONT változóban.");
    fs.copyFileSync(font, path.join(tmp, "font.ttf"));
    for (const [i, p] of parts.entries()) {
      const text = (name, value, x, y, color) => { // fájlból olvassa a szöveget, így a nevekben bármilyen jel lehet
        fs.writeFileSync(path.join(tmp, name), String(value));
        return `drawtext=fontfile=font.ttf:textfile=${name}:expansion=none:fontsize=26:fontcolor=${color}:x=${x}:y=${y}`;
      };
      const row = (w, k, y) => [text(`n${k}.txt`, p[w].length > 30 ? p[w].slice(0, 29) + "…" : p[w], 58, y, "white"), text(`s${k}.txt`, p.wins[k], 492, y, "0xb5cbdb"), text(`p${k}.txt`, p.cur[k], 534, y, "white"),
        ...(p.server === w ? [`drawbox=x=40:y=${y + 8}:w=10:h=10:color=0xf08a24:t=fill`] : [])];
      const vf = ["scale=1280:720:force_original_aspect_ratio=decrease", "pad=1280:720:(ow-iw)/2:(oh-ih)/2", "setsar=1", "fps=60",
        "drawbox=x=30:y=606:w=550:h=88:color=0x0b3b5c@0.88:t=fill", ...row("h", 0, 614), ...row("a", 1, 654)].join(",");
      await run(["-i", path.resolve(clips, p.file), "-ss", String(p.from), "-to", String(p.to), "-vf", vf, "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", `${i}.mp4`], tmp);
      step(i + 1);
    }
    fs.writeFileSync(path.join(tmp, "list.txt"), parts.map((_, i) => `file '${i}.mp4'`).join("\n"));
    await run(["-f", "concat", "-safe", "0", "-i", "list.txt", "-c", "copy", "-movflags", "+faststart", "film.mp4"], tmp);
    fs.copyFileSync(path.join(tmp, "film.mp4"), out);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
