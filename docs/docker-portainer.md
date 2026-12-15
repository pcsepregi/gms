# GMS futtatása Dockerben (NAS, Portainer)

Ez az útmutató azt írja le, hogyan fut a GMS konténerben a NAS-on, Portainerből. A Mac-es telepítés ([Telepítés a Macre](install-mac.md)) ettől független marad; a kettő egyszerre is működhet, de **az adatok csak az egyikben éljenek aktívan** (lásd a 4. részt).

## 1. Mit kapsz

- Egy többlépcsős `Dockerfile` (build + karcsú futtató kép), `linux/amd64` és `linux/arm64` architektúrán is működik, így a NAS processzorától függetlenül jó.
- A konténer **nem root** felhasználóval (`node`, uid 1000) fut, van `HEALTHCHECK`-je (`/api/health`), és a Portainerben "healthy" állapotot mutat.
- Az adatok **nincsenek az imageben**: az adatbázis és a képek a `/data` volume-ban, a napi mentések a `/backup` volume-ban élnek. Az image frissítése nem érinti őket.
- `docker-compose.yml`: Portainer stackként beilleszthető.

## 2. Környezeti változók

| Változó | Alapérték a konténerben | Jelentés |
|---|---|---|
| `GMS_HOST` | `0.0.0.0` | Kötési cím. A konténerben `0.0.0.0` kell, különben a publikált port nem érhető el. Csak `127.0.0.1` vagy `0.0.0.0` lehet; a `config.json` nem nyithatja meg a szervert. |
| `GMS_PORT` | `4747` | A konténeren belüli port. A NAS-on kívülről a compose `ports:` sora dönti el (`GMS_PUBLISH_PORT`). |
| `GMS_DATA_DIR` | `/data` | Adatbázis (`gms.sqlite`), képek, `config.json`. |
| `GMS_BACKUP_DIR` | `/backup` | A napi mentés célmappája (a Mac-en ez a OneDrive `GMS` mappa). Felülírja a `config.json` `backupDir` értékét. |
| `GMS_ALLOWED_HOSTS` | üres | Vesszővel elválasztott címek, amelyeken a böngészőből eléred az appot (`nas.local:4747,192.168.1.20:4747`). Egy elem `név:port` (pontos egyezés) vagy csak `név` (bármely port). A `127.0.0.1` és `localhost` mindig engedett. Üresen minden `Host` fejléc elfogadott, ezért érdemes kitölteni. |
| `TZ` | `Europe/Budapest` | Időzóna. A „naponta egyszer” mentés a helyi napváltáshoz igazodik. |

## 3. Biztonság: csak a belső hálózaton

**Az alkalmazásban nincs bejelentkezés.** Aki eléri a portot, az olvashatja és módosíthatja a gyűjteményt. Ezért:

- A NAS tűzfalán / routerén **ne legyen port-továbbítás** a 4747-es portra az internet felé, és ne tedd ki felhős reverse proxyra (Cloudflare tunnel, DDNS stb.) védelem nélkül.
- Ha csak a NAS saját címén akarod elérhetővé tenni, a compose-ban add meg a címet: `"192.168.1.20:4747:4747"` (a `GMS_PUBLISH_PORT` helyett írd át a `ports:` sort).
- Töltsd ki a `GMS_ALLOWED_HOSTS` értékét a böngészőben használt címekkel. A szerver a DNS-rebinding ellen akkor minden más `Host` fejlécre `403`-at ad.
- Ha később reverse proxy (pl. a NAS saját proxya) mögé kerül, a proxy címét és hitelesítését ott kell megoldani (pl. jelszó vagy VPN), és a `GMS_ALLOWED_HOSTS`-ba az ott használt névnek kell kerülnie.

## 4. Az image forrása: két út

### A) ghcr.io image (ajánlott)

A `.github/workflows/docker.yml` minden `main`-re kerüléskor lefordítja és publikálja az imaget a `ghcr.io/pcsepregi/gms` címre (`latest`, `sha-<rövid>` és `v*` címke), amd64 + arm64 változatban. A PR-eken csak build és füstteszt fut.

Egyszeri teendő (a GitHub oldalán, Pali): az első sikeres publikálás után a GitHubon a profil **Packages** → `gms` → **Package settings** → **Change visibility → Public**. Így a NAS bejelentkezés nélkül tudja letölteni. (Ha privátan hagyod, a Portainerben a Registries alatt adj meg `ghcr.io` regisztrációt a GitHub felhasználóneveddel és egy `read:packages` jogú tokennel.)

Portainerben: **Stacks → Add stack → Web editor**, másold be a repó `docker-compose.yml` tartalmát, a `build: .` sort töröld, az **Environment variables** résznél add meg:

```
GMS_ALLOWED_HOSTS=nas.local:4747,192.168.1.20:4747
```

(a NAS valós nevével/IP-jével). **Deploy the stack.** Frissítés: a stack oldalán **Pull and redeploy** (a `latest` imaget húzza le); az adatok a volume-ban maradnak.

### B) Build közvetlenül a NAS-on a repóból

Ha nem akarsz registryt: **Stacks → Add stack → Repository**, Repository URL: `https://github.com/pcsepregi/gms`, reference `refs/heads/main`, compose path `docker-compose.yml`. A `build: .` sor ilyenkor a NAS-on építi az imaget (egy perc nagyságrend, több száz MB letöltéssel). Frissítés: **Pull and redeploy** és a **Re-build image** kapcsoló. Ehhez az `image:` sor a helyi build nevét kapja, az útmutató A) része nem kell.

## 5. Mappák és mentések a NAS-on

Alapból két Docker volume (`gms-data`, `gms-backup`) tartja az adatokat. Ha a mentést és az adatot a NAS egy megosztott mappájában szeretnéd (hogy a NAS saját mentése is elvigye), a compose-ban a volume helyett bind mountot adj meg, pl.:

```yaml
    volumes:
      - /volume1/docker/gms/data:/data
      - /volume1/docker/gms/backup:/backup
```

(vagy a `GMS_BACKUP_PATH=/volume1/docker/gms/backup` környezeti változóval a mentési mappát). A mappák tulajdonosa a konténerben az uid **1000** legyen (`chown 1000:1000`), különben az app nem tud írni. A mentések felépítése és megőrzése változatlan: [Üzemeltetés](operations.md), 3. fejezet. A NAS-os mentés a OneDrive helyett ide kerül; ha kell, a NAS felhős szinkronja (pl. OneDrive/Hyper Backup) vigye tovább a `backup` mappát.

## 6. Adatmigráció a Mac-ről a NAS-ra

Az app az „igazság forrása”; két helyen ne fusson egyszerre ugyanaz az adat. Egyszeri költözés:

1. **Mac:** állítsd le a szervert (`launchctl bootout gui/$(id -u)/local.gms.server`), hogy ne legyen közben írás.
2. **Mac:** készíts konzisztens másolatot: `cd ~/Applications/gms && npm run ops -- snapshot --label nas`. Ez a `~/Library/Application Support/GMS/gms.sqlite.nas-<időbélyeg>` fájlt hozza létre. (Vagy használd a OneDrive `GMS/backups/` legutolsó `gms-ÉÉÉÉ-HH-NN.sqlite` mentését, a képek tükre pedig a `GMS/images/` mappában van.)
3. **NAS:** indítsd el a stacket egyszer üresen (létrejön a `/data`), majd **állítsd le** a konténert (Portainer → Containers → `gms` → Stop).
4. **Másolás:** a snapshot fájlt `gms.sqlite` néven tedd a `/data` volume-ba, a képeket (`Application Support/GMS/images/` tartalmát) pedig a `/data/images/` alá. A fájlok tulajdonosa legyen uid 1000. Bind mount esetén ez egyszerű másolás a NAS mappájába; named volume esetén például:

   ```sh
   docker run --rm -v gms_gms-data:/data -v "$PWD":/src alpine sh -c \
     'cp /src/gms.sqlite /data/gms.sqlite && rm -f /data/gms.sqlite-wal /data/gms.sqlite-shm && cp -r /src/images/. /data/images/ && chown -R 1000:1000 /data'
   ```

   (a volume neve a stack nevétől függ, `docker volume ls`).
5. **NAS:** indítsd el a konténert. Indításkor a szerver szükség esetén migrál az adatbázison (előtte másolatot készít). Ellenőrizd a Beállítások oldalon a kártyaszámot és a Mentés állapotát (a „Mentés most” gombbal).
6. **Mac:** ha a NAS-os példány lesz a végleges, a Mac-es LaunchAgentet kapcsold ki (`scripts/uninstall.sh`; az adatok megmaradnak), hogy ne kerüljön két eltérő adatbázis.

Fordítva (NAS → Mac) ugyanez a másolás. Visszaállítás a NAS-os mentésből: állítsd le a konténert, másold a kiválasztott `/backup/backups/gms-ÉÉÉÉ-HH-NN.sqlite` fájlt `gms.sqlite` néven a `/data` mappába (a `-wal` és `-shm` fájlokat töröld), és indítsd újra.

## 7. Hibaelhárítás

| Tünet | Ok / megoldás |
|---|---|
| A böngészőben „A kérés nem engedélyezett címről érkezett” (403) | A használt cím nincs a `GMS_ALLOWED_HOSTS`-ban. Add hozzá a pontos nevet és portot. |
| Nem érhető el a port | A compose `ports:` sora és a NAS tűzfala; a konténer állapota „healthy”-e (Portainer → Containers). |
| „Permission denied” a naplóban `/data`-ra vagy `/backup`-ra | A mappa tulajdonosa nem uid 1000 (bind mountnál). |
| A mentés nem fut | A fejléc figyelmeztető sávja és a Beállítások mutatja az okát; a `/backup` írható-e. |
| A képkeresés „keresése…” állapotban marad, vagy hibával áll meg | A konténer kimenő hálózata (DNS, IPv6) nem működik. A szerver IPv4-et próbál először; a naplóban a `képkeresés hiba` sor most az igazi okot is mutatja (pl. `EAI_AGAIN`, `ENETUNREACH`, `ETIMEDOUT`). Szűrés: Portainer → Containers → gms → Logs, keresés: `képkeresés`. Gyors próba: böngészőben a `/api/images/diagnostics` cím (DNS, HTTPS, képmappa írhatósága) megmutatja, mi akad el. |
| Kép nincs / lassú az első indítás | Az új példány a hiányzó képeket a háttérben letölti; a konténernek ehhez kimenő internet kell. |

## 8. Ellenőrzés

Ezek a CI-ban és a fejlesztéskor lefutottak: az image felépül, a konténer elindul és `healthy`, nem root, idegen `Host` fejlécre `403`, a megadott `GMS_ALLOWED_HOSTS` címre `200`, újraindítás után az adatok megmaradnak. **Nem ellenőrzött** (csak a NAS-on látszik): a tényleges NAS architektúra és Portainer verzió, a bind mount jogosultságai, a ghcr.io csomag publikus láthatósága.
