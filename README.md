# Pongo

Asztalitenisz csapatmeccslap. Az állványra tett iPhone figyeli az asztalt, egy másik eszközön ember hagyja jóvá a pontokat, a labdamenetekből statisztika és meccsvideó készül. A terv és az állapot: [docs/terv.md](docs/terv.md).

## Indítás

Node 24 kell hozzá, a meccsvideóhoz ffmpeg is.

```
npm install
npm start
```

Ezután: http://localhost:8080. A szerkesztői kód az első indításkor jön létre a `data/kod.txt` fájlban. Kód nélkül csak nézni lehet.

## Meccs közben

1. A másik eszközön: forduló, „Élő pontozás”, mérkőzés, első adogató, ki áll a képen bal oldalon, „Mérkőzés indítása”.
2. Az állványos telefonon: `/kamera.html`, belépés kóddal, „Kamera indítása”, a négy pont az asztal sarkaira, „Kész, figyelj”. Az iPhone csak https-címen enged kamerát.
3. A másik eszközön jóváhagyod a pontokat a klip alapján. Ha a következő mérkőzést elindítod, a kamera magától átáll rá.
4. A végén „Meccsvideó készítése”, letöltés, feltöltés a YouTube-ra.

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
