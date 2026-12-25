// Adatréteg a böngészőben: élő csatornán kapja a fordulókat, és a szerver API-n át ment.
(() => {
  const subs = new Set();
  let state = null, es, seen = 0;

  const bar = document.createElement("div");
  bar.setAttribute("role", "status");
  bar.textContent = "Nincs kapcsolat a szerverrel, az állás nem frissül. Újrapróbálkozom…";
  bar.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:60;padding:10px 16px calc(10px + env(safe-area-inset-bottom,0px));background:#a8362f;color:#fff;font:500 14px system-ui;text-align:center";
  bar.hidden = true;
  addEventListener("DOMContentLoaded", () => document.body.append(bar));

  const emit = () => subs.forEach((f) => f(state));
  function connect() {
    es?.close();
    es = new EventSource("/api/events");
    seen = Date.now();
    const on = (name, f) => es.addEventListener(name, (e) => { seen = Date.now(); bar.hidden = true; f(JSON.parse(e.data)); });
    on("init", (d) => { state = d; emit(); });
    on("doc", ({ path, data }) => {
      if (path === "meta/aliases") state.aliases = data;
      else if (path === "meta/faces") state.faces = data;
      else if (path === "active" || path === "camera") state[path] = data;
      else {
        const id = path.slice("rounds/".length);
        state.rounds = state.rounds.filter((r) => r.id !== id);
        if (data) state.rounds.push({ ...data, id });
      }
      emit();
    });
    on("beat", () => {});
    es.onerror = () => { bar.hidden = false; };
  }
  // A telefon alvás után halott kapcsolatot is nyitottnak mutathat, ezért a szerver jeleit figyeljük.
  const check = () => { if (es.readyState === 2 || Date.now() - seen > 60000) connect(); };
  setInterval(check, 5000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  connect();

  async function send(method, url, body, type = "application/json") {
    let r;
    try { r = await fetch(url, { method, headers: body ? { "content-type": type } : {}, body: type === "application/json" && body ? JSON.stringify(body) : body }); }
    catch { throw Object.assign(new Error(), { code: "nincs kapcsolat a szerverrel" }); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error), { code: (d.error ?? "szerverhiba").replace(/\.$/, ""), status: r.status });
    return d;
  }
  const onState = (f) => { subs.add(f); if (state) f(state); return () => subs.delete(f); };

  // Ugyanaz a felület, mint amit a napló eredetileg a claude.ai-on használt.
  const db = {
    collection: () => ({ onSnapshot: (f) => onState((s) => f({ docs: s.rounds.map((r) => ({ id: r.id, data: () => r })), metadata: { fromCache: false } })) }),
    doc: (path) => ({
      onSnapshot: (f) => onState((s) => f({ exists: true, data: () => s.aliases })),
      set: (data) => send("PUT", "/api/docs/" + path, data),
      delete: (rev) => send("DELETE", "/api/docs/" + path + (rev === undefined ? "" : "?rev=" + rev)),
    }),
  };
  // fénykép, ország, klub egy játékoshoz (players) vagy címer egy csapathoz (teams), név szerint; a napló névegyesítését is követi
  const face = (kind, name) => { const n = String(name ?? "").trim(); return state?.faces?.[kind]?.[((kind === "players" && state.aliases?.map?.[n]) || n).toLocaleLowerCase("hu")]; };
  const me = () => send("GET", "/api/me").catch(() => ({ edit: false }));
  window.pongo = {
    onState, me, send, face,
    login: (code) => send("POST", "/api/login", { code }),
    live: (id, body) => send("POST", `/api/rounds/${id}/live`, body),
    async use(name) {
      if (name === "db") return db;
      if (name === "user") { const { edit } = await me(); return { canEdit: () => edit }; }
      if (name === "assets") return { upload: (file) => send("POST", "/api/blobs", file, file.type) };
      return null; // a fotóból olvasás még nincs bekötve, a napló ilyenkor kézi bevitelt kínál
    },
  };
})();
