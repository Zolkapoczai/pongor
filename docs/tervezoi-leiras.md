# Pongo: leírás a felület megtervezéséhez

Ez a leírás egy külső tervező eszköznek vagy tervezőnek szól. Önmagában is érthető, a kód ismerete nem kell hozzá. A minták nevei és számai kitaláltak.

## 1. A feladat

Tervezd meg a Pongo nevű asztalitenisz-alkalmazás teljes felületét, magyar szövegekkel, telefonra és laptopra.

A Pongo egy állványra tett telefon kamerájával figyeli az asztalt. Felismeri a labdameneteket, és mindegyik után javaslatot tesz, kié a pont. Egy ember a másik eszközön egy koppintással jóváhagyja vagy javítja. A meccs végén mindkét játékos rövid tanácsot és részletes elemzést kap.

**Ez kötött:**

1. A színvilág citromsárga és szürke.
2. A nyitóoldalon pingpongos videó megy a háttérben, rajta hero szöveg.
3. A forma és a navigáció teljesen egyedi, nem hasonlít egy sablonra.
4. A meccs végén rövid tanács és részletes elemzés jár mindkét játékosnak.

**Ez szabad:** az elrendezés, a betűtípus, a navigáció alakja, a formák, a mozgás és a sárga meg a szürke pontos árnyalata.

## 2. Kik és hogyan használják

| Szerep | Eszköz | Mit csinál | Mire van ideje |
|---|---|---|---|
| Pontozó | telefon, táblagép vagy laptop | elindítja a meccset, jóváhagyja a pontokat | állva, egy kézzel, két labdamenet között pár másodperc |
| Kamera | telefon állványon, fekve | beállítás után magára hagyják | két-három méterről kell látszania, hogy működik-e |
| Néző | bármilyen telefon vagy laptop | belépés nélkül követi az állást | messziről is olvasható szám kell |
| Játékos | saját telefon | meccs után tanácsot és statisztikát olvas | nyugodtan, görgetve |

Két jogosultság van. **Belépés nélkül** az állás, a meccsek és a statisztika megnézhető, a labdamenetek videója és a meccslapok fotója nem. **Belépve** lehet meccset indítani, pontozni, javítani, törölni és kamerát indítani. Belépés nélkül ezek a gombok nem látszanak.

## 3. Oldalak és navigáció

Négy fő hely van, mindegyik egy koppintásra a többitől:

1. **Játék:** nyitóoldal és új meccs indítása
2. **Kamera:** ez a telefon legyen a kamera
3. **Meccsek:** a felvett meccsek listája
4. **Játékosok:** összesített statisztika játékosonként

Ezekből nyílik:

- **Élő meccs:** a Játék oldalról és a Meccsek listájából. Ugyanez az oldal mutatja a befejezett meccset is.
- **Napló:** a csapatbajnokság meccslapjai, a Meccsek oldalról és a nyitóoldal aljáról
- **Belépés:** ha valaki szerkeszteni szeretne

A navigáció legyen egyedi, de egy pillantásra lehessen tudni, hol vagyok és hová léphetek. Ne legyen rejtett menü. A kamera képe fölött ne látsszon, amíg a kamera figyel.

## 4. Képernyők

### 4.1 Játék (nyitóoldal)

**Célja:** pár másodperc alatt elindítani egy meccset, és megmutatni, mire jó az app.

Tartalom fentről lefelé:

- Háttérvideó, néma és ismétlődő. Telefonon álló, laptopon fekvő kivágás.
- Hero cím: „Te ütsz. A telefon számol.”
- Alatta: „Követi a labdát, vezeti az állást, és a végén megmondja, min érdemes dolgozni.”
- Ha épp megy meccs: jól látható link a két névvel és az állással, például „Anna – Béla 10:5”.
- Új meccs: két névmező, „Balról kezd” és „Jobbról kezd”, a már ismert nevek felkínálásával, és egy hangsúlyos „Indul” gomb. Név nélkül is indítható.
- „Így megy”, három lépés:
  1. Állítsd a telefont a háló vonalába. Állványon, két-három méterre az asztaltól.
  2. Írd be a két nevet, és indulhat. A laptopon, táblagépen vagy egy másik telefonon.
  3. Hagyd jóvá a pontokat. Minden labdamenet után kapsz egy rövid videót és egy javaslatot.
- „A meccs végén ezt kapod”: egy kitalált meccs tanácsai és a meccs menete, az 5. pont adataival.
- Lábléc: „Napló és tabella”, „Új csapatmeccs”, a videók forrása.

**Állapotok:** belépés nélkül az űrlap helyén „Belépés” gomb áll. Hiba: „Nem indult el”, és mellette az ok.

Az indításhoz szükséges mezők és a gomb telefonon görgetés nélkül látszódjanak.

### 4.2 Élő meccs

**Célja:** az állás messziről is olvasható, a pont egy koppintás. Ez a legfontosabb képernyő.

- Fejléc: vissza gomb, dátum. Csapatmeccsnél a két csapat neve, a csapateredmény és a 10 mérkőzés választója (P, 1–9), mindegyiken a szettállás.
- Kamera állapota egy sorban, például „Kamera: figyel, 58 kép/mp” vagy „Kamera: nincs csatlakoztatva”. Három fokozat: rendben, figyelmeztetés, hiba. Ha nincs kamera, itt van az „Ez a telefon legyen a kamera” link.
- **Eredményjelző:** két nagy mező, bennük a név, a pontszám óriási méretben, a nyert szettek száma és az, hogy ki adogat. A teljes mező koppintható, és pontot ad annak a játékosnak. A változó számnak legyen rövid, jól látható visszajelzése.
- Üzenetek: „Vége a szettnek. Térfélcsere.” és „Döntő szett, 5 pont: térfélcsere.”
- A szettek eredménye, a futó szetté is: 11:6, 4:11, 13:11, 10:5.
- **Jóváhagyás kártya,** ha van függő pont. A függő pont már benne van az állásban, a kártya mindig a legrégebbit kérdezi:
  - cím: „Jóváhagyásra vár: 3”
  - kérdés: „A gép szerint Anna pontja. Így 9:4.” Ha a gép nem biztos: „A gép szerint Anna pontja, de bizonytalan. Így 9:4.”
  - gombok: „Jó, Anna” (elsődleges), „Béla”, „Nem volt pont”, „Mind jó (3)”
  - a labdamenet rövid videója, magától induló és ismétlődő; amíg nincs meg: „A klip még töltődik.”
  - másik változat: „A gép nem tudja eldönteni. Kié a pont?”, ekkor nincs elsődleges gomb
- További műveletek, kisebb hangsúllyal: „Utolsó pont visszavonása”, „Béla adogatott először”, „Béla kezdett bal oldalon”.
- Lejjebb a meccs menete és a számok, ugyanúgy, mint a meccs végén.
- Pontlista, a legfrissebb felül: állás, kié a pont, kamera adta-e, jóváhagyásra vár-e; soronként „Másiké” és „Törlés”.

**Az eredményjelző és a jóváhagyás kártya gombjai telefonon együtt férjenek ki a képernyőre.**

**Állapotok:**

- még nem indult el (csapatmeccsnél): „Ki adogat először?”, „Ki áll a kamera képén bal oldalon?”, „Mérkőzés indítása”
- csak néző: nincs koppintható mező és gomb, alul „Csak nézed az állást. Pontozáshoz lépj be.”
- hiba: „Nem rögzítettem”, és mellette az ok
- nem található meccs: „Ez a meccs nem található, lehet, hogy törölték.”

### 4.3 A meccs vége

Ugyanaz az oldal, amikor valaki megnyerte a harmadik szettet. Az eredményjelző kisebb lesz, a tanácsok kerülnek előre.

1. **„Anna nyert”**, alatta: „Ezt vidd magaddal a következő meccsre.”
2. **Tanácsok játékosonként:** legfeljebb egy dicséret és legfeljebb három tanács. Mindegyik egy rövid mondat, alatta kisebben a szám, amiből jön. Kevés adatnál: „Ennyi pontból még nem lehet tanácsot adni.”
3. **A meccs menete:** szettenként egy ábra arról, ki mennyivel vezetett pontról pontra.
4. **Számokban:** a két játékos egymás mellett, soronként számmal és összehasonlító sávval. A sorok az 5. pontban vannak.
5. **Hová ment a labda:** játékosonként egy fél asztal felülnézetből, rajta a becsapódások.
6. **Meccsvideó YouTube-ra,** csak belépve: „Meccsvideó készítése”, majd folyamatjelző („Készül: 12/72 rész”), végül „Videó letöltése”, „YouTube megnyitása”, másolható cím és leírás, és a figyelmeztetés: „Feltöltés előtt kérd el a játékosok hozzájárulását.”

A kamera nélkül vezetett meccsnél nincs sebesség, ütés és becsapódás. Ilyenkor ezek a részek kimaradnak, és egy mondat megmondja, miért.

### 4.4 Meccsek

- Lista, a legfrissebb felül. Egy elem: két név, szettarány, időpont, a szettek eredménye.
- Jelölések: „Most megy”, „félbemaradt”, „3 pont vár jóváhagyásra”.
- Belépve törlés, megerősítéssel.
- Gombok: „Napló és tabella”, „Új csapatmeccs”.
- Üres állapot: „Még nincs felvett meccs. Indíts egyet a Játék oldalon.”

### 4.5 Játékosok

- Lista: név, győzelem és vereség, például „2 győzelem, 1 vereség”.
- Kinyitva: ugyanazok a számok összesítve, a becsapódások egy fél asztalon, és a meccsei (ellenfél, dátum, szett, átlagos és legnagyobb sebesség).
- Megjegyzés: „Név szerint összesít, ezért mindig ugyanúgy írd be a nevet.”
- Üres állapot: „Még nincs névvel felvett meccs.”

### 4.6 Kamera

Teljes képernyős kamerakép, fekvő telefonon. Négy állapota van:

1. **Indítás:** rövid tennivalók és a „Kamera indítása” gomb.
   - Állvány a háló vonalában, 2–3 m-re az asztaltól, 1,5–2 m magasan, fekvő helyzetben.
   - Az egész asztal és mindkét játékos látsszon.
   - Töltő és internet legyen, a hívások kikapcsolva.
   - Indítás után a gomb szövege: „Betöltés, fél perc is lehet…”
2. **Sarkok beállítása:** a képen négy húzható pont az asztallap sarkaira, „Kész, figyelj” gomb, és öt apró állapotjelző, amely segít beállítani az állványt: Hely, Méret, Lefelé nézés, Vízszint, Remegés. Példa: „Méret: kicsi az asztal, menj közelebb”.
3. **Figyel:** csak a kép, egy jól látható állapot és egy visszafogott „Sarkok” gomb. **Állást itt nem mutatunk.**
4. **Hiba:** „Nem látom az asztalt, állítsd be a sarkokat”, „Mozog a kép, rögzítsd a telefont”, „Túl sötét a kép”, „A kamera nincs engedélyezve”.

A „Figyelek”, az „Indíts mérkőzést a másik eszközön” és a hiba három méterről is megkülönböztethető legyen, nem csak színnel.

### 4.7 Napló

A csapatbajnokság meccslapjai. Sűrűbb, táblázatos oldal, laptopra is. Három nézet és egy részletes oldal:

- **Összesítő:** szűrők (szezon, csoport, csapat, forduló-tól, forduló-ig), négy összesítő szám, fordulók kártyái, tabella, forma oszlopdiagramon, játékosok táblázata.
- **Kimutatások:** csapatmutatók, mérkőzések kimenetele, szettek szorossága, a legszorosabb mérkőzések, szettenkénti átlag, pontnyerési arány játékosonként, ellenfelek, kiemelések.
- **Új forduló, három lépésben:** alapadatok (szezon, osztály, csoport, forduló, dátum, helyszín, két csapat, csapatonként három játékos, csere), a papír meccslap fotója vagy kézi bevitel, végül ellenőrzés a fotó mellett, szerkeszthető táblázatban.
- **Egy forduló:** nagy csapateredmény, a páros, és a 9 egyes 3×3-as rácsban (hazai A, B, C és vendég X, Y, Z) vagy játéksorrendben. Gombok: „Élő pontozás”, „Kamera”, „Szerkesztés”, „Törlés”.

### 4.8 Belépés

Egyetlen kódmező és a „Belépés” gomb. Szöveg: „Írd be a kódot, vagy illeszd be a belépő linket. Nézni belépés nélkül is lehet.” Nincs regisztráció, e-mail-cím és elfelejtett jelszó.

## 5. Mintaadatok

Minden képernyőn ezt a kitalált meccset használd, hogy a számok egyezzenek. Anna és Béla, Anna nyert 3:1-re. Szettek: 11:6, 4:11, 13:11, 11:5.

**Tanácsok**

| Játékos | Fajta | Szöveg | Miből jön |
|---|---|---|---|
| Anna | dicséret | Jól adogatsz. | Adogatásból 23 pont 36 közül (64%). |
| Anna | tanács | A fonák ütésedet gyakorold, ott megy el a legtöbb pont. | 28 hibából 25 fonák. |
| Anna | tanács | Támadj korábban, a rövid labdamenet neked kedvez. | Rövid labdamenetből 71%, hosszúból 35% a tiéd. |
| Béla | tanács | A tenyeres ütésedet gyakorold, ott megy el a legtöbb pont. | 13 hibából 13 tenyeres. |
| Béla | tanács | Ne siess, a hosszú labdamenet neked kedvez. | Rövid labdamenetből 29%, hosszúból 65% a tiéd. |
| Béla | tanács | Tegyél vissza eggyel több labdát, mielőtt támadsz. | 5 nyerő ütés, 13 hiba. |

**Számokban**

| Sor | Anna | Béla |
|---|---|---|
| Megnyert pont | 39 | 33 |
| Saját adogatásból nyert | 23/36 (64%) | 20/36 (56%) |
| Fogadásból nyert | 16/36 (44%) | 13/36 (36%) |
| Leghosszabb pontsorozat | 4 | 4 |
| 9:9 után nyert | 4/6 (67%) | 2/6 (33%) |
| Rövid labdamenet, legfeljebb 4 ütés | 27/38 (71%) | 11/38 (29%) |
| Hosszú labdamenet, 5 ütéstől | 12/34 (35%) | 22/34 (65%) |
| Nyerő ütés, becslés | 26 | 5 |
| Hiba, becslés | 28 | 13 |
| Leggyorsabb ütés, becslés | 52 km/h | 52 km/h |
| Átlagos sebesség, becslés | 43 km/h | 43 km/h |
| Ütések | 175 | 153 |
| Tenyeres / fonák, becslés | 84 / 91 | 114 / 39 |

Az igazi meccsnél négy további sor lehet: támadó ütés, lecsapás, tolás és ívelt ütés, mind becslés.

**Az élő meccs képernyőjén** a negyedik szett megy: Anna 10, Béla 5, a nyert szettek 2:1, Anna adogat. Három pont vár jóváhagyásra (9:4, 9:5, 10:5), a kártya a 9:4-et kérdezi.

**A meccs menete, 1. szett:** 1:0, 2:0, 2:1, 3:1, 4:1, 4:2, 4:3, 5:3, 6:3, 7:3, 7:4, 8:4, 9:4, 9:5, 9:6, 10:6, 11:6.

**Hosszú nevek próbája:** „Kovácsné Szentgyörgyi Erzsébet” és „Ő”. Párosnál két név van egy oldalon: „Minta Anna / Minta Béla”.

## 6. Szabályok

**Játék.** Egy szett 11 pontig megy, két pont különbséggel, ezért 13:11 is lehet. Három nyert szett a győzelem, így legfeljebb öt szett van.

**Becslés.** Amit a kamera számol (sebesség, ütésfajta, nyerő ütés, hiba), az becslés, és így is kell kiírni.

**Szín és játékos.** A két játékost minden képernyőn ugyanaz a két jelölés különböztesse meg, színnel és névvel vagy formával együtt.

**Olvashatóság**

- Sárga szöveg világos háttéren tilos. Sárga felületen sötét a szöveg.
- A szöveg kontrasztja legalább 4,5:1.
- A koppintható elemek legalább 44×44 képpontosak, az élő meccs gombjai nagyobbak.
- A betűtípusban az „ő” és az „ű” vastagon is jól különbözzön az „ó”-tól és az „ú”-tól.
- A számjegyek egyforma szélesek, hogy az állás ne ugráljon.

**Mozgás.** A videó csak a nyitóoldalon megy. Ha valaki a rendszerében kikapcsolta a mozgást, minden áll, és a videó helyén kép van.

**Hangnem.** Tegező, rövid, tárgyszerű. A gomb azt mondja, ami történik. Szakszó és felkiáltójel nem kell.

**Kerüld:** lekerekített, árnyékos kártyák egyforma rácsát; fekete hátteret egyetlen neon színnel; díszítő színátmenetet; nagybetűs címkét minden cím fölött; minden szakasznál beúszó animációt.

## 7. Mit kérek eredményül

1. Két-három eltérő irány a nyitóoldalra és az élő meccsre, telefonméretben. Egyet kiválasztok, a többi képernyő abból készül.
2. A kiválasztott irányban minden képernyő a 4. pont állapotaival, 390 képpont szélesen, a nyitóoldal, az élő meccs és a napló 1280 képponton is. A Kamera fekvő telefonon, 844×390 képponton.
3. Színek, betűk, térközök és elemek (gomb, mező, eredményjelző, jóváhagyás kártya, tanács, táblázat, ábrák, navigáció) egy lapon, névvel és értékkel.
4. A navigáció és a pontszerzés mozgásának rövid leírása.

**Technikai keret:** böngészőben futó, telefonra telepíthető webalkalmazás, sima HTML, CSS és JavaScript, keretrendszer nélkül. Ha kódot adsz, ilyet adj. A felület 320 képponttól nem lóghat ki. Csak világos megjelenés kell, a kamera képernyője lehet sötét.

## 8. Rövid parancs, ha az eszköz csak keveset fogad

> Tervezd meg a Pongo nevű magyar asztalitenisz-app felületét telefonra (390 képpont) és laptopra (1280 képpont). Egy állványra tett telefon figyeli az asztalt, javaslatot tesz a pontokra, egy ember a másik eszközön egy koppintással jóváhagyja, a végén mindkét játékos rövid tanácsot és részletes statisztikát kap. A színvilág citromsárga és szürke. A forma és a navigáció teljesen egyedi legyen, ne kártyás sablon. Négy fő hely: Játék, Kamera, Meccsek, Játékosok. Első képernyő: nyitóoldal pingpongos háttérvideóval, „Te ütsz. A telefon számol.” címmel, két névmezővel („Balról kezd”, „Jobbról kezd”) és „Indul” gombbal. Második képernyő: élő meccs, két óriási, koppintható pontszámmal (Anna 10, Béla 5), a nyert szettekkel (2:1), az adogató jelzésével és egy jóváhagyás kártyával: „Jóváhagyásra vár: 3. A gép szerint Anna pontja. Így 9:4.”, gombok: „Jó, Anna”, „Béla”, „Nem volt pont”. Állva, egy kézzel, pár másodperc alatt használják. Sárga szöveg világos háttéren tilos, a gombok legalább 44 képpontosak.
