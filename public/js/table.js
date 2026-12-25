// Tabella az ATSK Kupa szabadidős csapatbajnokság 2025/2026. évi kiírása szerint (6. és 7. pont,
// http://csmasz.hu/szabadidos-csb-kiiras/): győzelem 3, döntetlen 2, vereség 1 pont. Két azonos pontszámú csapatnál az
// egymás elleni eredmény dönt (győzelem, játszma-, poénkülönbség), többnél az összes mérkőzés aránya, aztán az egymás elleni.
// shortcut: a ki nem állást (0 pont, 10:0) nem ismeri, mert a meccslapon nincs rá mező; akkor kell, ha előfordul.
const add = (list) => {
  const T = new Map();
  for (const m of list) {
    for (const [n, mp, mo, sw, sl, pw, pl] of [[m.home, m.h, m.a, m.sh, m.sa, m.ph, m.pa], [m.away, m.a, m.h, m.sa, m.sh, m.pa, m.ph]]) {
      const t = T.get(n) ?? { n, g: 0, w: 0, d: 0, l: 0, mp: 0, mo: 0, sw: 0, sl: 0, pw: 0, pl: 0, pts: 0 };
      T.set(n, t);
      t.g++; t.mp += mp; t.mo += mo; t.sw += sw; t.sl += sl; t.pw += pw; t.pl += pl;
      if (mp > mo) { t.w++; t.pts += 3; } else if (mp < mo) { t.l++; t.pts += 1; } else { t.d++; t.pts += 2; }
    }
  }
  return T;
};

export function standings(list) {
  const all = [...add(list).values()], out = [];
  const total = (x, y) => y.mp - y.mo - (x.mp - x.mo);
  for (const pts of [...new Set(all.map((t) => t.pts))].sort((a, b) => b - a)) {
    const tied = all.filter((t) => t.pts === pts), names = new Set(tied.map((t) => t.n));
    const own = add(list.filter((m) => names.has(m.home) && names.has(m.away)));
    const direct = (x, y) => {
      const a = own.get(x.n), b = own.get(y.n);
      return a && b ? b.pts - a.pts || b.sw - b.sl - (a.sw - a.sl) || b.pw - b.pl - (a.pw - a.pl) : 0;
    };
    out.push(...tied.sort((x, y) => (tied.length === 2 ? direct(x, y) || total(x, y) : total(x, y) || direct(x, y)) || y.sw - y.sl - (x.sw - x.sl) || x.n.localeCompare(y.n, "hu")));
  }
  return out;
}
