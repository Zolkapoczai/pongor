# Pongo

Asztalitenisz csapatmeccslap, élő pontozással. A cél: az állványra tett iPhone kamerája töltse a lapot. A terv és az állapot: [docs/terv.md](docs/terv.md).

## Indítás

Node 24 kell hozzá, külső csomag nem.

```
npm start
```

Ezután: http://localhost:8080. A szerkesztői kód az első indításkor jön létre a `data/kod.txt` fájlban. Kód nélkül csak nézni lehet.

| Változó | Alapérték | Mire való |
|---|---|---|
| `PORT` | `8080` | port |
| `HOST` | `127.0.0.1` | `0.0.0.0` esetén a helyi hálózatról is elérhető |
| `PONGO_DATA` | `data` | fordulók, fotók, kód helye; ezt a mappát kell menteni |
| `PONGO_KOD` | nincs | szerkesztői kód a fájl helyett, 10-64 betű, szám vagy kötőjel |

## Tesztek

```
npm test
```

Kitalált adatokkal kipróbálni: `node --env-file=test/teszt.env server.js`, majd http://localhost:8099.
