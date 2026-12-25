# Pongo: részletes terv

Dátum: 2026-12-25. Állapot: az 1., 3. és 4. szakasz megépült, mesterséges kameraképpel kipróbálva. A 2. szakasz (mérés a teremben, igazi iPhone-nal) a próbafelvételre vár. Repó: https://github.com/Zolkapoczai/pongor (privát).

## 1. Cél

Az állványra tett iPhone figyeli az asztalt, minden labdamenet után javaslatot tesz, kié a pont, és azonnal tölti az online csapatmeccslapot (1 páros + 9 egyes). Egy ember laptopon, táblagépen vagy másik telefonon a klip alapján jóváhagyja vagy javítja. A lapot bárki megnyithatja a saját telefonján. A meccsből statisztika készül: sebesség, pattanások, labdamenetek hossza, adogatás és fogadás, ütéstípus.

**Miért:** a meccslap és a statisztika írogatás nélkül készüljön el.

**Mikor lenne kudarc, ha technikailag működik is:** ha a javítgatás több munka, mint a papír, vagy ha a gép észrevétlenül rossz eredményt ír a lapra.

## 2. Eldöntött dolgok

| Döntés | Ki döntött |
|---|---|
| Az alap a meglévő Meccslap-napló | felhasználó |
| Az állványos telefon csak kamera, senki nem áll mellette | felhasználó |
| A telefon élőben elemez és tölti az online lapot | felhasználó |
| A telefon iPhone 15 vagy újabb | felhasználó |
| A kamera képernyőjén nincs állás, a pontokat egy másik eszközön hagyja jóvá ember | felhasználó |
| A meccsek feltölthetők legyenek YouTube-ra | felhasználó |
| A kamera a terembeli mérés előtt épül meg | felhasználó |
| A szerver a felhasználó netcup VPS-én fut (2026-12-25, előtte a laptopján) | felhasználó |
| Webapp, amit a főképernyőre lehet telepíteni, nem App Store-os app | javaslat: natív iOS-apphoz Mac kell, ez Windowson is fejleszthető |
| A labdakövetés alapja a pingpong-vision (MIT), a szükséges fájlok átmásolásával | javaslat, a felhasználó a licenc ismeretében indította el |
| Saját, függőség nélküli Node-szerver, fájlokba ment | javaslat: a fotóolvasáshoz és a klipekhez úgyis kell szerver |

**Megfontolt másik utak:** laptopos elemzés meccs után (pontosabb, de nem élő, ezért csak kiegészítésnek marad), natív iPhone-app (több képkocka, de Mac és App Store-fiók kell hozzá; akkor vesszük elő, ha a mérés szerint a böngésző kevés).

## 3. Nem cél most

App Store-os kiadás, több egyesület vagy bajnokság kezelése, edzésmód, automatikus játékvezetés (adogatási hibák), időjáték (2.15), a párosban a személyenkénti adogatási sorrend kijelzése.

## 4. Szakaszok

| # | Szakasz | Mikor kész |
|---|---|---|
| 1 | **Online meccslap és élő pontozó.** A napló saját szerveren, koppintásos pontozással, minden megnyitott telefonon azonnal frissül | két böngészőben nyitva a pont mindkettőn megjelenik, a szabálymotor tesztjei zöldek |
| 2 | **Mérés a saját teremben.** A próbafelvételeken lefut a labdakövetés, és összevetjük a kézzel felírt pontlistával | van egy szám: a pontok hány százalékát találja el |
| 3 | **Kamera oldal.** Kalibrálás, élő pontdöntés, a pontok a meccslapra kerülnek, a bizonytalan pont jelölve | egy teljes egyes végigmegy, a telefonhoz nyúlás nélkül |
| 4 | **Klipek és statisztika.** Pontonkénti visszanézés, sebesség, pattanástérkép, adogatás/fogadás, ütéstípus becslés jelöléssel | a kimutatások oldalon megjelennek |
| 5 | **Kiegészítés.** Meccslap-fotó olvasása saját API-kulccsal, laptopos mélyelemzés (pörgetés) | külön döntés |

A 2. szakasz eredetileg a 3. előtti kapu volt. A felhasználó döntése szerint a kamera előbb épült meg, így a mérés már a kész kamerával is elvégezhető. Amíg nincs meg, minden kamerás pont jóváhagyásra vár, és a pontosság ismeretlen.

A 3. szakaszhoz a szervernek https-címen kell futnia, mert az iPhone csak ott enged kamerát. A felhasználó netcup VPS-én fut, Tailscale Funnel mögött (README, „Az éles szerver”). 2026-12-25-én kipróbálva a nyilvános címen: egy pont 0,05 mp alatt ér át a nézőhöz, 6,4 MB-os klip feltöltése 2,1 mp. A Cloudflare ingyenes gyorsalagútja nem használható, mert nem támogatja az élő csatornát (SSE).

## 5. Az 1. szakasz felépítése

```
server.js               fájlkiszolgálás, API, élő frissítés, jogosultság
public/arculat.css      közös arculat, a szabályai: docs/arculat.md
public/index.html       nyitóoldal: főmenü, új mérkőzés, hogyan megy, példa elemzés
public/meccsek.html     felvett meccsek listája (Elemzés)
public/elemzes.html     egy mérkőzés elemzése: összegzés, labdamenetek, ütések, videó
public/js/menu.js       ikonok és közös fejléc minden oldalon
public/js/charts.js     grafikonok, public/js/player.js a labdamenet videója
public/js/analysis.js   meccselemzés és tanácsok, public/js/report.js mutatja meg
public/kep, public/video  a tervcsomag nyitóképe, és a belőle készült 6 mp-es néma videó
public/jatekosok.html   játékosok és profiljuk a felvett egyesekből
public/naplo.html       a Meccslap-napló: csapatmeccsek lapjai, tabella, kimutatások
public/elo.html         élő pontozó és pont jóváhagyás
public/kijelzo.html     teljes képernyős, lapozós eredményjelző az asztal mellé, public/js/lapozo.js a lapozó szám
public/js/rules.js      szabálymotor, a szerver és a böngésző is ezt használja
public/js/store.js      adatréteg a böngészőben (a claude.ai adatbázisa helyett)
public/belepes.html     belépés rövid kóddal vagy linkkel
test/rules.test.js
test/server.test.js
data/                   fordulók, fotók, szerkesztői kód (nem kerül verziókezelésbe)
```

Az eredeti `Meccslap-napló.html` érintetlen marad.

### Pontnapló

A mérkőzés állását nem tároljuk, hanem a pontok listájából számoljuk. Így egy korábbi rossz pont javítása után a szettek, az adogatás és a térfélcsere is magától helyreáll.

```js
round.rev  = 7                       // minden mentésnél nő
round.live = { "1": { first: "h",    // ki adogatott először: "h" hazai, "a" vendég
                      points: [{ w: "h", src: "tap" | "camera", sure: true, t: "ISO idő" }] } }
```

A kulcs a mérkőzés sorszáma, a páros kulcsa `"P"`. A `sure: false` pont beleszámít az állásba, de a lapon jelölve van.

### API

| Kérés | Kód kell | Mit csinál |
|---|---|---|
| `GET /api/events` | nem | élő csatorna: először minden adat, utána csak a változás |
| `GET /api/me` | nem | `{edit: true/false}` |
| `POST /api/login` `{code}` | | HttpOnly süti |
| `PUT`, `DELETE /api/docs/rounds/:id` | igen | forduló mentése, törlése; eltérő `rev` esetén 409 |
| `PUT /api/docs/meta/aliases` | igen | névegyesítés |
| `POST /api/rounds/:id/live` | igen | `start`, `point`, `fix`, `remove` művelet |
| `POST /api/blobs`, `GET /_blob/:id` | igen | meccslap-fotó |
| `PUT /api/face` | igen | játékos fényképe, országa, klubja, vagy csapat címere (`data/faces.json`) |
| `GET /_kep/:id` | nem | csak a profilképek és a címerek |

A `point`, `fix` és `remove` küldi, hány pontot látott a küldő (`n`). Ha közben más is írt, a válasz 409, és nem lesz dupla pont.

### Általános korlátok

- Node 24, egy külső csomaggal (`@mediapipe/tasks-vision`, a kamera oldalhoz). A meccsvideóhoz ffmpeg. Teszt: `node --test`.
- A felület nyelve magyar. A meglévő színek és betűk maradnak.
- Szabályok: MOATSZ szabálykönyv 2024, 2.11, 2.12, 2.13. Csapatmeccsen a mérkőzés 3 nyert szettig, a szett 11 pontig tart. Egyéni meccsnél választható 1, 2, 3 vagy 4 nyert szett, és 11 vagy 21 pont (`live.need`, `live.to`; ha hiányzik, 3 és 11). A 21 pontos szettnél 5 pontonként cserél az adogatás, 20:20-tól pontonként, a döntő szettben 10 pontnál van térfélcsere.
- A szerver alapból csak a saját gépen érhető el (`127.0.0.1`), kifelé külön kell megnyitni (`HOST`).
- A lap neveket tartalmaz: keresőből kizárva (`noindex`), a fotók és aláírások csak belépve láthatók. A felhasználó döntése (2026-12-25): rövid, számjegyes kód vagy belépő link; napi 20 hibás próbálkozás után a rövid kód letilt.

### Amire külön figyelünk

1. Gyenge térerőnél kétszer elküldött pont: egyszer számít.
2. Régen megnyitott szerkesztő mentése élő meccs közben: nem írhatja felül az új pontokat.
3. Korábbi pont javítása, amitől a szett máskor ér véget: minden újraszámolódik, egy pont sem vész el.
4. Élő pontozás indítása olyan mérkőzésen, amelynek már van kézzel beírt eredménye: elutasítjuk.
5. Megszakadt kapcsolat: látszik a képernyőn, és visszatéréskor a teljes állás frissül.

## 6. Az 1. szakasz feladatai

### 1. feladat: szabálymotor (`public/js/rules.js`, `test/rules.test.js`)

Felület:
- `score(live) -> { sets, wins: {h, a}, cur: [h, a], server: "h"|"a"|null, swapped, winner: "h"|"a"|null, event: "set"|"ends"|"match"|null, extra }`
- `names(round, key) -> { h: string[], a: string[] }` a cserejátékossal együtt
- `MATCHES`: a 10 mérkőzés játéksorrendben

- [x] Tesztek: 11:9 lezárja a szettet, 11:10 nem, 12:10 igen; adogatás 2 pontonként cserél, 10:10-től pontonként; a 2. szettet a másik kezdi; térfélcsere szettenként és a döntő szettben 5 pontnál; 3 nyert szettnél vége; középen javított pont után újraszámol; a mérkőzés vége utáni pontok az `extra` számban látszanak
- [x] A tesztek elbuknak, megvalósítás, a tesztek zöldek

### 2. feladat: szerver (`server.js`, `test/server.test.js`)

Felület: `createServer({ dir, code }) -> http.Server`

- [x] Tesztek: kód nélkül írni 401; belépés után mentés és visszaolvasás újraindítás után is; elavult `rev` 409; hibás szett vagy azonosító 400; dupla `point` azonos `n`-nel 409 és egy pont marad; `start` kézi eredményen 409; kézzel átírt szett eldobja az adott mérkőzés pontnaplóját, a többit nem; fotó kód nélkül 401; `..` az útvonalban 404
- [x] Megvalósítás, fájlírás ideiglenes fájlon át, átnevezéssel
- [x] A tesztek zöldek

### 3. feladat: a napló átállítása (`public/index.html`, `public/js/store.js`, `public/belepes.html`)

- [x] Másolat az eredetiből, a `window.claude` helyett `window.pongo` (azonos hívások: `collection().onSnapshot`, `doc().set`, `doc().delete`, `upload`)
- [x] A szerkesztő viszi magával a `rev` és `live` mezőt; a már létező fordulót nem írja felül, hanem szerkesztésre küld
- [x] Telepíthetőség: `manifest.webmanifest`, ikonok, iPhone-os címkék
- [x] A forduló oldalán gomb az élő pontozóhoz

### 4. feladat: élő pontozó (`public/elo.html`)

- [x] Mérkőzésválasztó, első adogató kiválasztása, két nagy pontgomb, visszavonás
- [x] Kijelzés: állás, szettek, adogató, térfélcsere és szettvége üzenet, kapcsolat állapota
- [x] Pontlista: bizonytalan pont jelölve, koppintással megfordítható vagy törölhető
- [x] Kód nélkül ugyanez csak olvasható eredményjelző

### 5. feladat: kipróbálás

- [x] Két böngészőfül: az egyiken adott pont a másikon megjelenik
- [x] Egy teljes mérkőzés végigpontozva, az eredmény a naplóban és a tabellában is jó
- [x] Mobilméretben és sötét módban is használható

## 7. Kamera, jóváhagyás, meccsvideó (3. és 4. szakasz)

```
iPhone (kamera.html) --labdamenet, klip--> szerver --élő csatorna--> laptop, tablet, telefon (elo.html)
                                              ^------jóváhagyás, javítás------'
```

| Fájl | Mire való |
|---|---|
| `public/js/vision/` | a pingpong-vision labdakövetője, eltérések a mappa README-jében |
| `public/js/kamera.js` | kamera, sarkok, labdamenet elküldése; gyenge térerőnél sorban áll |
| `public/js/vision/camera-guide.js` | állványsegéd: hely, méret, dőlés, remegés; csak tanácsol, nem tilt |
| `public/js/vision/guards.js` | lassulásvédelem: 10 mp-nyi 12 kép/mp alatti vagy ismétlődő kép után kis kép, ritkább testtartás-felismerés és jelzés a másik eszközön; 30 jó mp után visszaáll |
| `public/js/segments.js` | rövid klipek felvétele, legfeljebb kb. 13 mp-es darabokban |
| `public/js/elo.js` | állás és jóváhagyás klippel; a statisztika és a meccsvideó az elemzes.js-ben van |
| `public/js/stats.js` | statisztika a pontnaplóból és a labdamenetekből |
| `film.js` | meccsvideó a klipekből, ffmpeggel |

**Hogyan lesz a labdamenetből pont**

- A kamera térfelet lát, nem játékost. A mérkőzés indításakor kell megadni, ki áll a képen bal oldalon, a térfélcseréket a program követi.
- Egyértelmű labdamenet: beleszámít az állásba, de jóváhagyásra vár.
- Kérdéses labdamenet: nem számít, amíg ember meg nem mondja, kié a pont.
- Ha valaki kézzel is koppintott 5 mp-en belül, a kettő egy pont, és az emberé az igaz.
- A labdamenetek részletei a `data/rallies`, a klipek a `data/clips`, a kész videók a `data/film` mappába kerülnek. A klipek és videók csak belépve láthatók. A labdamenet a labda útját is tartalmazza (`path`: idő, x, y a kép arányában), ebből rajzolja a lejátszó az ívet.

**Meccsvideó:** csak a labdamenetek, a sarokban az állással, hozzá cím és leírás szettenkénti időpontokkal. A feltöltés kézi, a YouTube felületén. Közvetlen feltöltéshez saját Google Cloud-projekt kell, ez külön döntés.

**Kipróbálva** (mesterséges képpel: rajzolt asztal, fizikailag mozgatott labda, 28-30 kép/mp laptopon): sarokigazítás 1-3 képpontos hibával; 14 labdamenetből 11 pont lett, mind a helyes nyertessel, 1 kérdés, 2 kimaradt (ezek alatt a háttérbe került böngésző kb. 1 kép/mp-re lassult); jóváhagyás, javítás, törlés, kérdés megválaszolása; kapcsolat nélkül gyűjtött pontok utólag időrendben; leállt kamera újraindulása; meccsvideó.

**Nincs kipróbálva:** igazi iPhone, igazi terem és játékosok, tenyeres/fonák (ehhez ember kell a képre), több órás működés, melegedés.

**Ismert korlátok**

- Egy szerver egy kamerát és egy asztalt követ.
- Pörgetést nem mér. A sebesség és az ütésfajta becslés.
- Párosban a térfelet ismeri fel, a két társat nem különbözteti meg.
- A bemelegítő labdamenetet is pontnak veheti, ha a mérkőzés már el van indítva. Kétfős módban a visszavonás segít.
- A klip 5 Mbit/s: becslés szerint 400 MB egy mérkőzés, 4 GB egy teljes forduló. A régi klipeket a program nem törli.

## 8. Meccslapok és tabella

A felhasználó döntése (2026-12-25): az app a meccsrögzítésről szól, ezért a főoldalon csak az új meccs, a kamera és a felvett meccsek vannak. Egy önálló meccshez két név elég (`public/js/single.js`), a naplóba és a tabellába nem számít bele. A lapok, a tabella és a kimutatások a Napló oldalon maradnak.

- A forduló sorszáma, a dátum és a játékhely üresen hagyható, mert a papírlapokon is gyakran hiányzik. Egy csoport egy fordulójából több mérkőzés is felvihető.
- Minden bajnokságnak (szezon, osztály, csoport) külön tabellája van. A csapatszűrő a tabellára nem hat.
- Pontozás (`public/js/table.js`): győzelem 3, döntetlen 2, vereség 1 pont, holtversenynél a kiírás 7. pontja. Forrás: az ATSK Kupa 2025/2026. évi kiírása, http://csmasz.hu/szabadidos-csb-kiiras/. A 2026/2027-es kiírást nem sikerült elérni, mert a csmasz.hu 2026-12-25-én adatbázishibát adott.
- A tabella csak a betöltött lapokból számol, ezért nem a hivatalos állás.

**Hivatalos eredmények átvétele: nincs megoldva.** A bajnokság adatai a ponger.hu oldalon vannak. Az oldal robots.txt fájlja (2026-12-08) tiltja az automatikus gyűjtést és másolást, ezért az app nem tölt le onnan semmit. A csb.asztaliteniszezz.hu oldalon ez a bajnokság nem szerepel (a megyei csoport sorsolása nem nyilvános). Megoldás: engedély vagy export a pongertől, illetve az ATSK-tól.
