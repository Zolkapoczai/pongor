# Pongo

Asztalitenisz csapatmeccslap. Az állványra tett iPhone figyeli az asztalt, egy másik eszközön ember hagyja jóvá a pontokat, a labdamenetekből statisztika és meccsvideó készül. A terv és az állapot: [docs/terv.md](docs/terv.md).

## Indítás

Node 24 kell hozzá, a meccsvideóhoz ffmpeg is.

```
npm install
npm start
```

Ezután: http://localhost:8080. Szerkeszteni belépés után lehet, addig csak nézni.

## Az éles szerver

A https://pongo.tail6a19e1.ts.net cím 2026-12-25 óta egy netcup VPS-ről megy, a laptopnak nem kell bekapcsolva lennie. Aki ismeri a címet, belépés nélkül is látja a neveket és az eredményeket; a meccslapok fotóihoz, a klipekhez és a szerkesztéshez be kell lépni. A profilban beállított fénykép és a csapatcímer nyilvános, ezért csak a játékos beleegyezésével tölts fel képet.

**Kitétel** (Git Bash, az `origin/main` kerül ki; ha nem indul el, visszaáll az előző változat):

```
bash deploy/kitesz.sh -i <ssh-kulcs> <felhasználó@szerver>
```

**Hol mi van a szerveren**

| Hely | Mi van ott |
|---|---|
| `/var/lib/pongo/data` | fordulók, fotók, klipek, belépőkód. Ezt kell menteni |
| `/opt/pongo` | a program utolsó három változata, a Node és a Tailscale |
| `pongo`, `pongo-tailscale` | a két szolgáltatás, induláskor maguktól elindulnak |

Napló: `sudo journalctl -u pongo -n 50`. Újraindítás: `sudo systemctl restart pongo`.

- A gépen más rendszer is fut (k3s). A Pongo ezért külön felhasználó alatt, korlátozott memóriával megy, és annak a belső hálózatát nem éri el.
- Az iPhone kamerájához https-cím kell, ezt a [Tailscale Funnel](https://tailscale.com/kb/1223/funnel) adja. Bejövő portot nem kell nyitni.
- A Tailscale-kulcs lejár (most 2027-06-23). A Tailscale oldalán a `pongo` gépnél a „Disable key expiry” ezt kikapcsolja, különben a cím a lejáratkor leáll.
- A klipeket a program nem törli, egy teljes forduló becslés szerint 4 GB.

**Új szerverre:** a `deploy` mappa három fájlja (`telepit.sh` és a két `.service`) egy mappába, `sudo bash telepit.sh`, kitétel, a `data` tartalma a `/var/lib/pongo/data` mappába (a `pongo` felhasználó tulajdonában), végül:

```
ts() { sudo -u pongo /opt/pongo/tailscale/tailscale --socket=/run/pongo-tailscale/tailscaled.sock "$@"; }
ts up --hostname=pongo --accept-dns=false
ts funnel --bg 8080
```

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

## Eredményjelző az asztal mellé

A `/kijelzo.html` egy tabletre vagy fekvő telefonra való, messziről olvasható tábla. Belépés nélkül nézhető, és mindig az éppen élő meccset mutatja. Az élő pontozás és a nyitóoldal alján az „Eredményjelző” gomb nyitja. Érintésre előjön a felső sáv a vissza és a teljes képernyő gombbal. iPhone-on a böngésző kerete csak akkor tűnik el, ha az app a kezdőképernyőről indul.

**Kétfős mód**, ha nincs, aki pontozzon: belépve a felső sáv „Kétfős mód” gombja kapcsolja, és az eszköz megjegyzi.

- Aki nyerte a pontot, a saját neve alá koppint. A tábla nem cserél térfelet, a név és a szín számít.
- Ha a kamera nem tudja eldönteni a labdamenetet, a tábla megkérdezi, kié a pont. Addig nem számít bele az állásba.
- Ha a kamera már megadta a pontot, a 8 másodpercen belüli koppintás azt erősíti meg vagy javítja, nem ad hozzá újat. Ez az élő pontozásra is igaz.
- Minden pontnál hang szól, a két játékosé más magasságú. A felső sáv a tábla közepére koppintva jön elő.

## Tesztek

```
npm test
```

Kitalált adatokkal kipróbálni: `node --env-file=test/teszt.env server.js`, majd http://localhost:8099.
