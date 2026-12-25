# Pongo arculat: a tervezési parancs

Ezt a parancsot a felhasználó kérésére írtam magamnak 2026-12-25-én, az átalakítás előtt. Új képernyőnél ez az irányadó.

## A feladat

> Te vagy a Pongo vezető tervezője. Tervezd újra az egész alkalmazást úgy, hogy senki ne tévessze össze mással. A Pongo egy telefonnal figyeli az asztalitenisz-meccset, vezeti az állást, és a végén elmondja, min érdemes dolgozni. A használója a terem mellett áll, egy kézzel nyomkod, és két labdamenet között fél másodperce van ránézni.
>
> Kötött: a színvilág citromsárga és szürke. A nyitóoldalon pingpongos videó megy a háttérben, rajta hero szöveg. A navigáció és a forma teljesen egyedi. A meccs végén részletes elemzés és rövid tanács jár mindkét játékosnak.

## Az alapötlet: két térfél

Minden képernyő egy asztal. A közepén háló, a bal térfél szürke, a jobb citromsárga. **A szín nem díszítés, hanem játékos:** akit elsőnek írtak be (egyesnél ő kezd a bal oldalon), mindenhol szürke, az ellenfele mindenhol citromsárga. Az állásnál, a grafikonon, a becsapódásoknál és a tanácsoknál is.

**Egyetlen kerek dolog van: a labda.** A labda mindig azt jelenti, ami most történik, vagy amit most meg kell nyomni: hol jársz a menüben, ki adogat, merre indul a meccs, hová pattant az ütés. Minden más szögletes, mint az asztal.

## Színek

| Név | Érték | Szerep |
|---|---|---|
| Citrom | `#FAE51A` | jobb térfél, felület és nem apró kiemelés |
| Citromhéj | `#FFF7B0` | halvány citrom háttér |
| Grafit | `#3A3D3F` | bal térfél, szöveg a citromon |
| Tinta | `#232627` | szöveg |
| Beton | `#D8DADA` | az oldal háttere |
| Vonal | `#FFFFFF` | az asztal vonalai, a labda, világos felület |

Hibánál és törlésnél egy tompa piros van (`#A82A1F`), máshol nincs negyedik szín. Citrom szöveg világos háttéren tilos, mert nem olvasható.

## Betű

Egyetlen család, az **Archivo**, mert a szélessége is változtatható.

- Címek és állás: vastag és széles. A pontnál a szám kinyúlik, mint a labda az ütőn.
- Minden más: normál szélesség, egyforma széles számjegyekkel.

Eredetileg az Anybody volt a címbetű, de vastagon az „ő” ott „ó”-nak látszik, ezért kiesett.

Csupa nagybetűs címke, számozott díszcímke és nyíl a gombok végén nincs.

## Navigáció: az asztal a menü

A képernyő alján egy felülnézeti asztal fekszik. A háló és a középvonal négy mezőre osztja, a négy mező a négy hely: Játék, Kamera, Meccsek, Játékosok. A labda azon a mezőn áll, ahol vagy. Ha másik mezőre lépsz, átível oda. Egy koppintás bárhová, nincs hamburger menü.

```
+-----------+-----------+
|  Játék  o |  Meccsek  |
+-----------+-----------+
|  Kamera   | Játékosok |
+-----------+-----------+
   szürke   ^   citrom
           háló
```

## Oldalak

1. **Játék (nyitóoldal).** Két videó néz egymással szembe a háló két oldalán, a bal szürkében, a jobb citromban. Rajtuk a hero szöveg, alatta a két névmező a saját térfelén, a hálón a labda az indítógomb. Lejjebb röviden, hogyan megy és mit kapsz a végén.
2. **Élő állás.** Két hatalmas térfél, a számra koppintva jár a pont.
3. **Meccs vége.** Ki nyert, három rövid tanács játékosonként, utána a részletes elemzés: a meccs menete, adogatás és fogadás, rövid és hosszú labdamenet, nyerő ütés és hiba, sebesség, becsapódás.
4. **Meccsek, Játékosok, Napló, Belépés, Kamera.** Ugyanez a nyelv, kevesebb hanggal.

## Szabályok az elemzéshez

- Tanács csak elég adatból születik, és mindig mellette áll a szám, amiből jön. Ha nincs elég adat, ezt mondja.
- Rövid, kedves, konkrét: mit csinálj másképp a következő meccsen.
- Amit a kamera becsül, az becslésként jelenik meg.

## Minőség

- 320 képponttól széles laptopig nem lóg ki semmi, a gombok legalább 44 képpont magasak.
- Látható fókusz, billentyűzettel is végigjárható, a szöveg kontrasztja legalább 4,5:1.
- Aki a rendszerében kikapcsolta a mozgást, annak áll a videó és a labda. Adattakarékos módban a videó nem töltődik le.
- A videó néma, rövid és kicsi, és csak a nyitóoldalon van. A meccs közbeni oldalak nem lehetnek tőle lassabbak.

## Amit kerülök

Lekerekített, árnyékos kártyarács. Fekete háttér egyetlen neon színnel. Színátmenet dísznek. Nagybetűs címke minden cím fölött. Egy szó kiszínezve a címben. Beúszó animáció minden szakasznál.
