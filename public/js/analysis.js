// Meccselemzés: tények a pontnaplóból és a kamera labdameneteiből, és ezekből rövid tanácsok.
// A küszöbök ökölszabályok, nem mért határok: igazi meccsek alapján érdemes finomítani őket.
import { format, leftOf, score } from "./rules.js";
import { matchStats } from "./stats.js";

const LONG = 5; // ennyi ütéstől hosszú egy labdamenet
const other = (w) => (w === "h" ? "a" : "h");
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const pct = (n, of) => Math.round((n / of) * 100);
const side = () => ({ receives: 0, receiveWon: 0, run: 0, tight: 0, tightWon: 0, short: 0, shortWon: 0, long: 0, longWon: 0, winners: 0, errors: 0, errorsBy: { fh: 0, bh: 0 }, early: [], late: [], wonFor: [] });

// Egy mondat egy szettről. pts: a szett pontjai a flow-ból, n: a két név.
export function setStory(pts, n, to) {
  const { lead, score: end } = pts.at(-1), sign = Math.sign(lead), who = n[lead > 0 ? "h" : "a"];
  if (!lead) return "Döntetlen az állás.";
  if (Math.max(...end) < to || Math.abs(lead) < 2) return `${who} vezet ${Math.abs(lead)} ponttal.`;
  const behind = Math.max(...pts.map((f) => -sign * f.lead)), tie = pts.findLast((f) => !f.lead)?.score[0];
  if (behind >= 3) return `${who} ${behind} pontos hátrányból fordított.`;
  if (!tie) return `${who} az első ponttól végig vezetett.`;
  return tie >= to - 1 ? `Szoros szett volt, ${tie}:${tie} után dőlt el.` : `${tie}:${tie} után végig ${who} vezetett.`;
}

export function analyse(live, rallies) {
  const stats = matchStats(live, rallies), out = { h: side(), a: side() }, flow = [], run = { h: 0, a: 0 };
  const counted = live.points.length - score(live).extra, { to } = format(live);
  live.points.slice(0, counted).forEach((p, i) => {
    const before = { ...live, points: live.points.slice(0, i) }, s = score(before), left = leftOf(before), w = p.w, l = other(w), after = score({ ...live, points: live.points.slice(0, i + 1) });
    const set = s.wins.h + s.wins.a, now = after.event === "set" || after.event === "match" ? after.sets[set] : after.cur;
    flow.push({ set, lead: now[0] - now[1], score: now, w, rally: p.rally });
    const receiver = other(s.server);
    out[receiver].receives++;
    if (w === receiver) out[receiver].receiveWon++;
    run[w]++; run[l] = 0;
    out[w].run = Math.max(out[w].run, run[w]);
    if (Math.min(...s.cur) >= to - 2) { out.h.tight++; out.a.tight++; out[w].tightWon++; }
    const r = rallies[p.rally], last = r?.shots.at(-1);
    if (!last) return;
    const kind = r.shots.length >= LONG ? "long" : "short";
    out.h[kind]++; out.a[kind]++; out[w][kind + "Won"]++;
    out[w].wonFor.push(r.dur); // a megnyert labdamenetek hossza
    // aki utoljára ért a labdához és övé a pont, az nyerő ütés, ha az ellenfélé, az hiba
    const hitter = last.side === "left" ? left : other(left);
    if (hitter === w) out[w].winners++;
    else { out[hitter].errors++; if (last.stroke) out[hitter].errorsBy[last.stroke]++; }
    for (const x of r.shots) if (x.speed != null && x.kind !== "serve") out[x.side === "left" ? left : other(left)][i < counted / 2 ? "early" : "late"].push(x.speed);
  });
  for (const w of ["h", "a"]) {
    Object.assign(out[w], stats[w]);
    out[w].advice = advice(out[w], out[other(w)]);
  }
  return { ...out, to, flow, seen: stats.seen, longest: stats.longest, avgShots: stats.avgShots, avgDur: stats.avgDur };
}

// Minden szabálynak van legkisebb mintája: kevés adatból nem mond semmit. gap: mennyire kiugró, eszerint rangsorolunk.
// Egy meccsre és egy játékos összesített adataira is ez fut, utóbbinál foe.run 0.
export function advice(me, foe) {
  const tips = [], good = [];
  const rate = (list, n, of, min, low, high, weak, strong, why) => {
    if (of < min) return;
    const r = n / of;
    if (r <= low) tips.push({ text: weak, why, gap: low - r + 0.05 });
    else if (r >= high && strong) good.push({ text: strong, why, gap: r - high + 0.05 });
  };
  rate(tips, me.serveWon, me.serves, 8, 0.44, 0.6, "Variáld az adogatást, most könnyen olvasható.", "Jól adogatsz.", `Adogatásból ${me.serveWon} pont ${me.serves} közül (${pct(me.serveWon, me.serves)}%).`);
  rate(tips, me.receiveWon, me.receives, 8, 0.4, 0.55, "Fogadásnál elég biztosan és röviden visszatenni, ne azonnal támadj.", "Erős a fogadásod.", `Fogadásból ${me.receiveWon} pont ${me.receives} közül (${pct(me.receiveWon, me.receives)}%).`);
  rate(tips, me.tightWon, me.tight, 4, 0.35, 0.65, "Szoros állásnál a legbiztosabb ütésedet játszd.", "Szoros állásnál nyugodt maradsz.", `A szettek végén, szoros állásnál ${me.tightWon} pont ${me.tight} közül.`);
  const ended = me.winners + me.errors;
  rate(tips, me.winners, ended, 8, 0.38, 0.6, "Tegyél vissza eggyel több labdát, mielőtt támadsz.", "Jól választod meg, mikor támadj.", `${me.winners} nyerő ütés, ${me.errors} hiba.`);

  const err = me.errorsBy, known = err.fh + err.bh, used = me.fh + me.bh;
  for (const [k, name] of [["fh", "tenyeres"], ["bh", "fonák"]]) {
    if (known < 6 || !used) continue;
    const share = err[k] / known;
    if (share >= 0.65 && share - me[k] / used >= 0.1) tips.push({ text: `A ${name} ütésedet gyakorold, ott megy el a legtöbb pont.`, why: `${known} hibából ${err[k]} ${name}.`, gap: share - 0.55 });
  }
  if (me.short >= 6 && me.long >= 6) {
    const s = me.shortWon / me.short, l = me.longWon / me.long, why = `Rövid labdamenetből ${pct(me.shortWon, me.short)}%, hosszúból ${pct(me.longWon, me.long)}% a tiéd.`;
    if (s - l >= 0.2) tips.push({ text: "Támadj korábban, a rövid labdamenet neked kedvez.", why, gap: s - l - 0.1 });
    if (l - s >= 0.2) tips.push({ text: "Ne siess, a hosszú labdamenet neked kedvez.", why, gap: l - s - 0.1 });
  }
  if (me.lands.length >= 10) {
    const n = me.lands.length, deep = me.lands.filter((x) => x.depth >= 0.6).length, right = me.lands.filter((x) => x.across > 0.5).length, most = Math.max(right, n - right);
    rate(tips, deep, n, 10, 0.3, 2, "Üss mélyebbre, az asztal vége felé.", "", `${n} ütésből ${deep} ment a hátsó részre.`);
    if (most / n >= 0.72) tips.push({ text: "Változtasd az irányt, most kiszámítható.", why: `${n} ütésből ${most} ment ${right > n - right ? "jobbra" : "balra"}, a te szemedből nézve.`, gap: most / n - 0.65 });
  }
  const from = mean(me.early), to = mean(me.late);
  if (me.early.length >= 6 && me.late.length >= 6 && to / from <= 0.85) tips.push({ text: "Oszd be az erődet, a végére lassultak az ütéseid.", why: `Az átlag ${Math.round(from)} km/h-ról ${Math.round(to)} km/h-ra esett, becslés.`, gap: 1 - to / from });
  if (foe.run >= 6) tips.push({ text: "Ha zsinórban megy el a pont, kérj időt.", why: `Volt, hogy ${foe.run} pont ment el egymás után.`, gap: (foe.run - 4) / 20 });

  const top = (list, n) => list.sort((x, y) => y.gap - x.gap).slice(0, n).map(({ text, why }) => ({ text, why }));
  return { good: top(good, 1), tips: top(tips, 3) };
}
