import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer } from "../server.js";

const PUBLIC = path.join(import.meta.dirname, "../public"), pages = fs.readdirSync(PUBLIC).filter((f) => f.endsWith(".html"));

test("minden oldalon ott a közös arculat és fejléc, és minden hivatkozott fájl megvan", async (t) => {
  const srv = createServer({ dir: fs.mkdtempSync(path.join(os.tmpdir(), "pongo-")), code: "teszt-kod-1234" });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const base = `http://127.0.0.1:${srv.address().port}`, wanted = new Set(["/js/report.js", "/js/analysis.js", "/kep/uto.jpg"]);
  for (const f of pages) {
    const html = fs.readFileSync(path.join(PUBLIC, f), "utf8");
    assert.match(html, /href="\/arculat\.css"/, f);
    assert.match(html, /src="\/js\/menu\.js"/, f);
    for (const [, url] of html.matchAll(/(?:src|href|poster|from)\s*=?\s*"(\/[^"#$]*)/g)) if (!url.startsWith("/_")) wanted.add(url);
  }
  for (const url of wanted) assert.equal((await fetch(base + url, { headers: { range: "bytes=0-0" } })).status < 400, true, url);
  assert.match((await fetch(base + "/arculat.css")).headers.get("content-type"), /text\/css/);
  assert.equal((await fetch(base + "/favicon.svg")).headers.get("content-type"), "image/svg+xml", "más típussal a böngésző nem rajzolja ki");
  // a Safari csak akkor játssza le a videót, ha részletekben is kérhető
  const part = await fetch(base + "/video/hero.mp4", { headers: { range: "bytes=0-99" } });
  assert.deepEqual([part.status, part.headers.get("content-type"), (await part.arrayBuffer()).byteLength], [206, "video/mp4", 100]);
});
