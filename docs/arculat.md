# Pongo arculat

Új képernyőnél ez az irányadó. A forrása a felhasználó által 2026-12-25-én jóváhagyott tervcsomag: hat referenciakép és a hozzájuk tartozó leírás. A csomag a projekt `design/` mappájában van a felhasználó gépén, nincs verziókezelve. Ha ez a leírás és egy referenciakép eltér, a kép dönt.

Ez az irány leváltja a korábbi világos, „két térfél” arculatot.

## Irány

Sötét, prémium asztalitenisz-elemző felület: grafit felületek, vékony szegélyek, tömör panelek, nagy sportos számok, egyetlen élénk márkaszín.

**A bal oldali játékos mindenhol sárga, a jobb oldali mindenhol fehér.** Az állásnál, a táblázatban, a grafikonon, a becsapódásoknál és a tanácsoknál is. Csapatnál a saját csapat sárga, az ellenfél fehér.

A sárga ezen kívül csak azt jelenti: ezt nyomd meg, vagy itt vagy.

## Színek

Az értékek a [public/arculat.css](../public/arculat.css) elején vannak, `--pongo-*` néven.

| Név | Érték | Szerep |
|---|---|---|
| `bg`, `bg-deep` | `#080D11`, `#030608` | az oldal és a nyitókép háttere |
| `surface`, `-2`, `-3` | `#11181D`, `#151D22`, `#20282E` | panel, mező, gomb |
| `border`, `border-strong`, `keret` | `#2B363D`, `#56616A`, `#5C666D` | panel, kiemelés, a képernyő kerete |
| `yellow`, `yellow-hot` | `#F7ED00`, `#FFF200` | márkaszín, elsődleges gomb, bal játékos |
| `white` | `#F5F6F5` | szöveg, jobb játékos |
| `muted` | `#A8B0B5` | másodlagos szöveg |
| `success`, `danger`, `warning` | `#72E36A`, `#FF625A`, `#F6B94B` | állapot, mindig ikonnal vagy szöveggel együtt |

A fonák ütés lila (`#C3A1DC`), a nem látott szürke (`#858C91`) a kördiagramon. Más szín csak a hőtérképen, a sebességmérő végén, a zászlókon és a feltöltött címereken van.

## Betű

**Source Sans 3**, mert a referenciaképek betűje és a talpas egyese ezzel egyezik. A `PONGO` felirat **Montserrat** Black Italic. Minden szám egyforma széles, hogy pontadásnál ne ugráljon.

## Keret és méret

Laptopon minden oldal egy vékony szegélyű, középre tett keretben van, a képek arányában (62 egység széles). **1rem a referenciakép 16 képpontja.** A `html` betűmérete az ablak magasságához igazodik, ezért a kép teljes tartalma egy képernyőre fér, és minden arány megmarad. Új elem méretét így a képről lehet lemérni: képpont / 16 = rem.

760 képpont alatt nincs keret, a méret fix, és a hasábok egymás alá kerülnek. Érinthető elem legkisebb mérete képpontban van megadva (`max(44px, …rem)`), hogy kicsi ablakban se menjen alá.

## Közös elemek

- **Fejléc:** vissza, jel, `PONGO`, utána a képernyő saját elemei. A `.fejlec` elemet a [menu.js](../public/js/menu.js) tölti ki, a `data-back` a vissza gomb célja.
- **Alkalmazásikon:** fehér alapon a sárga ütő, csak a széle sötétszürke (`#3A4248`). A [favicon.svg](../public/favicon.svg) a böngészőfülé, a két `icon-*.png` ugyanez telefonra, kisebb ütővel, hogy a kerek kivágás se vágjon bele.
- **Ikonok:** vonalas SVG a `menu.js` elején. Emoji nincs.
- **Fülek:** `.ful`, az aktív sárga. A fül a cím része (`#…/video`), ezért elküldhető és a böngésző vissza gombja is működik.
- **Lista:** `.lista`, laptopon táblázat, telefonon tömör sor.
- **Grafikonok:** [charts.js](../public/js/charts.js), minden értékhez tartozik szöveg is.
- **Nyitókép labdája:** sima. A 01-es referencián látható két fekete pötty a felhasználó kérésére lekerült (2026-12-25).
- **Labdamenet videója:** [player.js](../public/js/player.js). A labda sárga íve a kamera által követett útból készül, az utolsó ütéstől látszik.
- **Játékosjel, zászló, klub:** a játékos profiljában a fényképre kattintva állítható be. Fénykép nélkül a név kezdőbetűi látszanak, ország nélkül nincs zászló. Nem következtetünk rá, mindkettőt ember adja meg.
- **Címer:** a napló sorának `•••` menüjében tölthető fel. Nélküle semleges pajzs látszik a csapat rövidítésével.

## Képernyők

| Oldal | Referencia |
|---|---|
| `index.html`: nyitókép, trapéz alakú asztal mint főmenü, új mérkőzés | 01 |
| `elo.html`: élő pontozás | 02 |
| `elo.html#…/jovahagyas`: pont jóváhagyás | 03 |
| `elemzes.html`: mérkőzés elemzése négy füllel | 04 |
| `jatekosok.html#…`: játékosprofil öt füllel | 05 |
| `naplo.html`: csapatmeccs napló négy füllel | 06 |
| `kijelzo.html`: teljes képernyős, lapozós eredményjelző | nincs, a felhasználó 2026-12-25-i kérése |

A `meccsek.html`, a `kamera.html`, a `belepes.html` és a többi nézet ugyanezekből az elemekből áll.

A főmenü négy mezője összetartozó asztal: hátrafelé szűkül, középen háló van. Ötödik mezőt nem kap, a kamera ezért a nyitóoldal alján, az új mérkőzés ablakában és az élő meccs beállításaiban érhető el.

## Szabályok

- Tanács csak elég adatból születik, és mellette áll a szám, amiből jön. Ha nincs elég adat, ezt mondja.
- Amit a kamera becsül, arról minden érintett képernyőn ott áll, hogy becslés: a képekhez igazodva egy mondatban a panelek alatt, nem minden címben.
- Ami a referenciaképen nem szerepel, de kell a működéshez (mérkőzésválasztó, függő pontok, pontlista), a képen látható rész alá kerül.
- Nincs mintaadat az éles oldalon. Ami hiányzik, annak a helyén ez olvasható, nem kitalált szám. Kivétel a nyitóoldal példa elemzése, ahol ez ki van írva.
- 320 képponttól 1536-ig semmi nem lóg ki, minden érinthető elem legalább 44 képpont, a szöveg kontrasztja legalább 4,5:1.
- Aki kikapcsolta a mozgást, annak a nyitókép áll, és az eredményjelző lapozás nélkül vált. Adattakarékos módban a videó nem töltődik le.

## Kerülendő

Fehér, irodai kinézet. Egyforma kártyák rácsa. Nagyon lekerekített, árnyékos dobozok. Színátmenet dísznek. Idegen stockfotó. Más márkaszín.
