# Pongo

Asztalitenisz csapatmeccslap. Az állványra tett iPhone figyeli az asztalt, egy másik eszközön ember hagyja jóvá a pontokat, a labdamenetekből statisztika és meccsvideó készül. A terv és az állapot: [docs/terv.md](docs/terv.md).

## Indítás

Node 24 kell hozzá, a meccsvideóhoz ffmpeg is.

```
npm install
npm start
```

Ezután: http://localhost:8080. Szerkeszteni belépés után lehet, addig csak nézni.

## Elérés az internetről

Az iPhone kamerájához https-cím kell, ezt a laptopon a [Tailscale Funnel](https://tailscale.com/kb/1223/funnel) adja. Egyszer kell bekapcsolni, újraindítás után is megmarad:

```
tailscale funnel --bg 8080
```

A címet a `tailscale funnel status` írja ki, kikapcsolás: `tailscale funnel reset`. Az app csak addig érhető el, amíg a szerver fut, és a laptop nem alszik el. Aki ismeri a címet, belépés nélkül is látja a neveket és az eredményeket; a meccslapok fotóihoz, a klipekhez és a szerkesztéshez be kell lépni. A profilban beállított fénykép és a csapatcímer nyilvános, ezért csak a játékos beleegyezésével tölts fel képet.

## Belépés

**Rövid kód:** írj 4-12 számjegyet a `data/pin.txt` fájlba, és indítsd újra a szervert. 20 hibás próbálkozás után egy napig (vagy a szerver újraindításáig) nem fogadja el, mert a cím az interneten van.

**Belépő link:** kódbeírás nélkül léptet be, és a rövid kód letiltása alatt is jó. Ez a vágólapra teszi:

```powershell
Set-Clipboard ("https://pongo.tail6a19e1.ts.net/belepes.html#" + (Get-Content "data\kod.txt" -Raw).Trim())
```

Aki egyszer belépett, azon az eszközön egy évig szerkeszthet. A link mindenkinek ugyanaz, ezért csak annak küldd el, aki szerkeszthet. Visszavonás: töröld a `data/kod.txt` fájlt, és indítsd újra a szervert; ekkor minden régi link és belépés érvénytelen.

## Meccs közben

1. A másik eszközön a főoldalon „Játék”, a két név, a meccs hossza (1, 2, 3 vagy 4 nyert szett, 11 vagy 21 pontos szettek), „Indul”. Az első adogató és a térfél az élő oldalon a fogaskerék alatt átállítható. (Csapatmeccs: „Új csapatmeccs”, a forduló mentése, „Élő pontozás”, mérkőzés, „Mérkőzés indítása”.)
2. Az állványos telefonon: belépés, a főoldal alján „Kamera”, „Kamera indítása”, a négy pont az asztal sarkaira. A felső sor szól, ha a telefon rossz helyen, ferdén vagy remegve áll. Végül „Kész, figyelj”. Az iPhone csak https-címen enged kamerát.
3. A másik eszközön jóváhagyod a pontokat a klip alapján. Ha a következő mérkőzést elindítod, a kamera magától átáll rá.
4. A végén „Részletes elemzés”, a „Videó” fülön „Meccsvideó készítése”, letöltés, feltöltés a YouTube-ra.

| Változó | Alapérték | Mire való |
|---|---|---|
| `PORT` | `8080` | port |
| `HOST` | `127.0.0.1` | `0.0.0.0` esetén a helyi hálózatról is elérhető |
| `PONGO_DATA` | `data` | fordulók, fotók, kód helye; ezt a mappát kell menteni |
| `FFMPEG`, `PONGO_FONT` | magától megkeresi | az ffmpeg és az eredményjelző betűtípusának helye |
| `PONGO_KOD` | nincs | szerkesztői kód a fájl helyett, 10-64 betű, szám vagy kötőjel |

## Tesztek

```
npm test
```

Kitalált adatokkal kipróbálni: `node --env-file=test/teszt.env server.js`, majd http://localhost:8099.
