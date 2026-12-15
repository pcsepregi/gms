# GMS – Technikai specifikáció

| | |
|---|---|
| Tulajdonos | Pali |
| Verzió | 1.2 (a 2026-11-28-i bővítésekkel, lásd 17., és a konténerrel, lásd 20.) |
| Dátum | 2026-11-28 (első változat: 2026-11-27) |
| Alapja | [Üzleti igény](business-requirements.md) (K-01…K-15) |
| Kapcsolódó | [User storyk](user-stories.md), [Tesztspecifikáció](test-spec.md), [Kártyaképek](images.md), [Új Pokémon](new-pokemon.md), [Binder](binder.md), [Üzemeltetés](operations.md) |
| Állapot | Megvalósítva |

---

## 1. Összefoglaló

A GMS egy **helyben futó webapp** Pali MacBookján. Egyetlen Node.js folyamat szolgálja ki a böngészős felületet és egy REST API-t, az adatok egy **SQLite** fájlban vannak. A folyamatot a macOS **launchd** indítja bejelentkezéskor és újraindítja, ha leállna. Az app csak a `127.0.0.1` címen hallgat, így más gépről nem érhető el.

```
 Böngésző (Safari/Chrome a Macen)
        │  http://127.0.0.1:4747
        ▼
 ┌──────────────────────────────────────────┐
 │ GMS szerver (Node.js, Fastify)           │
 │  ├─ statikus frontend (React build)      │
 │  ├─ REST API  /api/...                   │
 │  ├─ képgyűjtő (háttérsor)                │
 │  └─ ütemező (napi mentés)                │
 └───────┬───────────────┬──────────────────┘
         │               │
         ▼               ▼
  ~/Library/Application   ~/Library/CloudStorage/
  Support/GMS/            OneDrive-…/GMS/
  ├─ gms.sqlite           ├─ backups/gms-ÉÉÉÉ-HH-NN.sqlite
  └─ images/              └─ images/ (tükör)
```

## 2. Technológiai döntések

| Terület | Választás | Indok |
|---|---|---|
| Nyelv | TypeScript (szerver és kliens) | Egy nyelv mindenhol, típusos közös modell |
| Futtatókörnyezet | Node.js 22 LTS (Homebrew-ból) | Stabil, Macen egyszerűen telepíthető |
| Szerver | Fastify 5 | Gyors, kicsi, jó tesztelhetőség (`inject`) |
| Adatbázis | SQLite (`better-sqlite3`), WAL mód | Egy fájl, nincs külön szerver, könnyű menteni |
| Séma / migráció | Saját, sorszámozott SQL migrációs fájlok | ~5 tábla, nem kell ORM |
| Validáció | Zod (közös séma szerver és kliens között) | Egy helyen definiált mezőszabályok |
| Frontend | React 19 + Vite, React Router | Bevált, gyors fejlesztés |
| Állapot | TanStack Query (szerverállapot) | Cache, optimista frissítés a jelöléshez |
| Stílus | Saját CSS (CSS változók, CSS modulok), nincs UI keretrendszer | A "nem AI-szagú" egyedi kinézethez |
| Grafikonok | Saját, egyszerű SVG komponensek | Kevés grafikontípus kell, teljes kontroll a kinézet felett |
| Excel olvasás/írás | `exceljs` | Import és export ugyanazzal |
| Képfeldolgozás | `sharp` (WebP, átméretezés) | Kis méret, gyors betöltés |
| Tesztek | Vitest, Fastify `inject`, Playwright | Lásd [Tesztspecifikáció](test-spec.md) |
| Csomagkezelő | npm workspaces | Egyszerű, nincs plusz eszköz |

## 3. Repo felépítése

```
gms/
├─ docs/                      dokumentáció (üzleti igény, spec, storyk, tesztek, üzemeltetés)
├─ packages/
│  ├─ shared/                 közös típusok, Zod sémák, kulcsgenerálás, szűrőlogika
│  ├─ server/                 Fastify app, adatbázis, import, képgyűjtő, mentés, export
│  │  ├─ src/
│  │  ├─ migrations/          001_init.sql, 002_...sql
│  │  └─ test/
│  └─ web/                    React frontend
│     ├─ src/
│     └─ test/
├─ e2e/                       Playwright tesztek
├─ scripts/
│  ├─ install.sh              telepítés a Macre (függőségek, build, launchd)
│  ├─ update.sh               frissítés (git pull, build, újraindítás)
│  ├─ uninstall.sh
│  ├─ lib.sh                  közös függvények a fenti szkripteknek
│  ├─ smoke-install.sh        telepítési füstteszt a CI-hoz (T-INS-*)
│  └─ local.gms.server.plist.tmpl  launchd sablon
├─ fixtures/                  szintetikus teszt Excel (NEM Pali valódi fájlja)
└─ .github/workflows/ci.yml   lint, típusellenőrzés, tesztek PR-eken
```

**Fontos:** a repó nyilvános. Pali valódi Excel fájlja, az adatbázis és a letöltött képek **nem kerülnek a repóba**. A teszteléshez szintetikus, azonos szerkezetű fixture készül (`fixtures/sample-master.xlsx`).

## 4. Adatmodell

### 4.1 Táblák

```sql
-- Nyelvek: a felületen magyar név, a képkereséshez forrás-kód.
CREATE TABLE language (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,      -- importált érték, pl. 'German'
  name_hu     TEXT NOT NULL,             -- 'Német'
  short_code  TEXT NOT NULL UNIQUE,      -- 'DE' (azonosítóhoz, címkéhez)
  image_code  TEXT,                      -- képforrás nyelvkódja, pl. 'de', 'zh-tw'; NULL ha nincs
  sort_order  INTEGER NOT NULL
);

-- Nyomási változatok (variáns-szótár).
CREATE TABLE finish (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,      -- 'Reverse Holo'
  description TEXT,                      -- 'Reverse foil printing.'
  sort_order  INTEGER NOT NULL
);

CREATE TABLE card (
  id             INTEGER PRIMARY KEY,
  owned          INTEGER NOT NULL DEFAULT 0 CHECK (owned IN (0,1)),
  pokemon        TEXT NOT NULL,          -- 'Lechonk', 'Oinkologne ex', később bármi
  set_name       TEXT NOT NULL,          -- 'Scarlet & Violet'
  set_code       TEXT,                   -- 'SVI'
  card_number    TEXT NOT NULL,          -- '154/198'
  finish_id      INTEGER NOT NULL REFERENCES finish(id),
  language_id    INTEGER NOT NULL REFERENCES language(id),
  note           TEXT NOT NULL DEFAULT '',
  display_id     TEXT NOT NULL,          -- generált azonosító, lásd 4.2
  -- kép
  image_file     TEXT,                   -- relatív út az images/ mappán belül
  image_status   TEXT NOT NULL DEFAULT 'pending'
                 CHECK (image_status IN ('pending','exact','fallback','none','error')),
  image_lang_id  INTEGER REFERENCES language(id), -- fallback esetén a kép nyelve
  image_source   TEXT,                   -- honnan jött (URL)
  image_checked_at TEXT,
  -- technikai időbélyegek (a felületen nem szerkeszthetők)
  owned_changed_at TEXT,                 -- "legutóbb megszerzett" listához
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  -- természetes kulcs (üzleti igény 5. fejezet), kis-/nagybetű és szóköz normalizálva
  natural_key    TEXT NOT NULL UNIQUE
);

CREATE INDEX card_language ON card(language_id);
CREATE INDEX card_pokemon  ON card(pokemon);
CREATE INDEX card_set      ON card(set_name);

-- 002_on_the_way.sql (K-11): megrendelt, még meg nem érkezett lap.
ALTER TABLE card ADD COLUMN on_the_way INTEGER NOT NULL DEFAULT 0 CHECK (on_the_way IN (0,1));

-- 003_tcgcollector.sql (K-10): az új Pokémon felvételekor beolvasott TCGcollector lapok,
-- a később kézzel felvett sorok képkereséséhez (images/tcgcollector.ts).
CREATE TABLE tcgcollector_card (
  tc_id INTEGER PRIMARY KEY, pokemon TEXT NOT NULL, region TEXT NOT NULL,
  set_name TEXT NOT NULL, set_code TEXT, card_number TEXT NOT NULL,
  image_url TEXT, fetched_at TEXT NOT NULL
);

CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- pl. schema_version, imported_at, import_summary (JSON), last_backup_at, last_backup_status

CREATE TABLE backup_log (
  id INTEGER PRIMARY KEY, started_at TEXT NOT NULL, finished_at TEXT,
  status TEXT NOT NULL CHECK (status IN ('ok','error')), target TEXT, message TEXT
);
```

Döntések:

- **A Pokémon és a set szabad szöveg**, nem külön tábla. Így új Pokémon (K-10) vagy új set felvétele nem igényel külön adminisztrációt; a felajánlott értékek a meglévő sorokból (`SELECT DISTINCT`) jönnek. A nyelv és a finish azért tábla, mert extra adatuk van (magyar név, képkód, leírás).
- **Új nyelv** is felvehető az űrlapon. Ekkor a magyar név megegyezik a megadottal, `image_code` üres (csak fallback kép kereshető hozzá), és később szerkeszthető.
- **Úton** (`on_the_way`): csak `owned = 0` mellett lehet 1; a `megvan`-ra állítás (`PUT /owned` és `PATCH`) egy utasításban nullázza. Az API `onTheWay` mezője `owned = 0 AND on_the_way = 1`. Az úton lévő lap a statisztikában a hiányzók része, `total.onTheWay` külön számolja.
- **Időpontok** ISO 8601 UTC szövegként tárolódnak. A felhasználó nem lát és nem ad meg dátumot (üzleti igény: nincs dátummező); az `owned_changed_at` csak a "legutóbb megszerzett" listához kell.

### 4.2 Azonosítók

- Belső azonosító: `card.id` (egész szám). Az URL-ekben és az API-ban ez szerepel.
- Megjelenített azonosító (`display_id`): `{NYELVKÓD}-{Pokémon}-{kártyaszám}-{finish}`, szóköz helyett `_`, pl. `EN-Lechonk-154/198-Reverse_Holo`. Ha két sor azonosítója egyezne (ugyanaz a szám és finish más setben), `-{setkód}` utótag kerül rá. Mezőváltozáskor újragenerálódik.
- Az Excel `Master ID` oszlopát **nem vesszük át**: 11 sorban üres, és 9 érték többször is előfordul, ezért nem alkalmas kulcsnak. Az eredeti értéket a megjegyzés sem kapja meg, mert a mezőkből bármikor újraképezhető.
- Duplikátumvizsgálat (`natural_key`): `lower(trim(pokemon)) | lower(trim(set_name)) | lower(trim(card_number)) | finish_id | language_id`. Az adatbázis `UNIQUE` megkötéssel is védi; az API ilyenkor `409`-et ad a meglévő kártya azonosítójával. A jelenlegi 376 sorban nincs ütközés (ellenőrizve).

### 4.3 Kezdeti nyelvtábla

| name (Excel) | name_hu | short_code | image_code |
|---|---|---|---|
| English | Angol | EN | en |
| French | Francia | FR | fr |
| German | Német | DE | de |
| Italian | Olasz | IT | it |
| Spanish | Spanyol | ES | es |
| Spanish (LATAM) | Spanyol (latin-amerikai) | LA | es-mx |
| Portuguese | Portugál | PT | pt |
| Japanese | Japán | JA | ja |
| Korean | Koreai | KO | ko |
| Simplified Chinese | Egyszerűsített kínai | ZHS | zh-cn |
| Traditional Chinese | Hagyományos kínai | ZHT | zh-tw |
| Thai | Thai | TH | th |
| Indonesian | Indonéz | ID | id |

A sorrend a fenti (ez a szűrőkben és a dashboardon is). Az `image_code` értékeket a képgyűjtő megvalósításakor a tényleges forráshoz kell igazítani (lásd 7.).

## 5. Adatmigráció (K-01)

Egyszeri parancs, a telepítő futtatja:

```
npm run import -- --file ~/Downloads/LECHONK_OINKOLOGNE_MASTER_DATABASE_FINAL_MASTER.xlsx
```

Lépések:

1. Ha az adatbázisban már van kártya, a parancs megáll (`--force` kapcsolóval sem töröl: előtte automatikus mentést készít, és csak üres adatbázisba tölt). Az app a master, az Excelt nem lehet "ráimportálni".
2. **VARIANT DICTIONARY** lap → `finish` tábla (név + leírás, a lap sorrendjében).
3. **MASTER SET** lap: a fejlécsort a `Have?` cella alapján keresi meg (jelenleg a 4. sor), az üres sorokat kihagyja.
4. Minden finish érték, ami a MASTER SET-ben szerepel, de a szótárban nincs (pl. `Holo`, `Promo`, `Stamped – Best Buy (Reverse Holo)`), leírás nélkül bekerül a `finish` táblába. Jelenleg 29 különböző érték van a lapon, a szótárban 16.
5. Oszlopleképezés:

| Excel | GMS | Szabály |
|---|---|---|
| Have? | owned | `YES`/`yes` (kis-/nagybetűtől függetlenül, szóköz levágva) → 1, minden más → 0 |
| Qty | – | Eldobva |
| Pokémon | pokemon | Változatlanul (`Oinkologne ex` külön értékként marad) |
| Set / Product | set_name | Változatlanul |
| Set Code | set_code | Üres → NULL |
| Card No. | card_number | Szövegként (számként tárolt cella is szöveg lesz, vezető nullákkal) |
| Printing / Finish | finish_id | Név alapján |
| Language | language_id | Név alapján a 4.3 táblából; ismeretlen név → hiba, az import megáll |
| Region | – | Eldobva |
| Status | note | `CHECK` → a megjegyzés első sora: `Ellenőrizendő.` |
| Master ID | – | Eldobva (lásd 4.2) |
| Source / Link | note | Ha van, a megjegyzés utolsó sora: `Forrás: <link>` |
| Notes | note | A megjegyzés törzse |

   A megjegyzés összeállítása: `[Ellenőrizendő.]` + `Notes` + `[Forrás: link]`, üres sorral elválasztva, a hiányzó részek kimaradnak.
6. Minden sor egy tranzakcióban kerül be; bármilyen hiba esetén semmi sem íródik.
7. **Összesítő** (konzolra és `app_meta.import_summary`-be): sorok száma, ebből megvan / hiányzik, nyelvenkénti bontás, új finish értékek listája, figyelmeztetések. Elvárt értékek a jelenlegi fájlra: **376 sor, 210 megvan** (205 `YES` + 5 `yes`), **166 hiányzik**. A felületen a Beállítások oldalon is megtekinthető.
8. Az import végén a képgyűjtő sorba állítja az összes kártyát (7. fejezet).

## 6. REST API

Minden végpont JSON-t ad és vár. Hibaformátum: `{ "error": { "code": "DUPLICATE", "message": "…magyar szöveg…", "details": {…} } }`.

| Metódus | Út | Leírás |
|---|---|---|
| GET | `/api/cards` | Az összes kártya (≈400 sor, egyben, lapozás nélkül; a szűrés a kliensen fut) |
| GET | `/api/cards/:id` | Egy kártya |
| POST | `/api/cards` | Új kártya. `201`, vagy `409 DUPLICATE` a meglévő `id`-vel, `400 VALIDATION` |
| PATCH | `/api/cards/:id` | Mezők módosítása (részleges). Duplikátumra `409` |
| PUT | `/api/cards/:id/owned` | `{ "owned": true }` – jelölés, idempotens; `true` az úton jelölést törli |
| PUT | `/api/cards/:id/on-the-way` | `{ "onTheWay": true }` – úton jelölés (K-11), idempotens; megvan lapra `400` |
| DELETE | `/api/cards/:id` | Törlés (a kép fájl is törlődik) |
| POST | `/api/cards/:id/image/refresh` | Kép újrakeresése (sorba állítja) |
| PUT | `/api/cards/:id/image` | Saját kép: fájl (nyers képtörzs, max. 15 MB) vagy `{ "url": "https://…" }` képlink, amit a szerver tölt le |
| GET | `/api/images/status` | Képállapot darabszámok (pontos / tartalék / nincs / hiba / folyamatban) |
| GET | `/api/images/:file` | Képfájl kiszolgálása (hosszú cache) |
| GET | `/api/lookups` | Nyelvek, finish-ek, meglévő Pokémon- és setnevek (setkóddal) az űrlap javaslataihoz |
| POST | `/api/finishes` | Új finish (névvel, opcionális leírással) |
| PATCH | `/api/finishes/:id` | Finish leírásának módosítása |
| POST | `/api/languages` | Új nyelv |
| GET | `/api/stats` | Dashboard statisztikák (8.2) |
| GET | `/api/pokedex` | Az 1025 Pokémon névlistája (angol, japán, koreai, kínai) a névkiegészítéshez |
| GET | `/api/pokemon` | Felvett Pokémonok darabszámokkal (Beállítások, törlés) |
| GET | `/api/tcgcollector/bookmarklet` | A „GMS” könyvjelző JavaScript kódja |
| POST | `/api/pokemon/preview` | `{ pokemon, data }` – a könyvjelző eredményéből előnézet, nem ír |
| POST | `/api/pokemon/import` | Felvétel indítása a háttérben (`202`); egyszerre egy, különben `409 BUSY` |
| GET | `/api/pokemon/import/status` | A futó / utolsó felvétel állapota |
| POST | `/api/pokemon/delete` | `{ pokemon, confirm: "TÖRÖLHETŐ" }` – előbb mentés, csak sikeres mentés után töröl (K-13) |
| GET | `/api/export?format=xlsx\|csv&ids=…` | Export; `ids` nélkül a teljes gyűjtemény (10.); a szöveges export kliensoldali, nincs végpontja |
| GET | `/api/backup/status` | Utolsó mentés ideje, állapota, cél mappa |
| POST | `/api/backup/run` | Azonnali mentés |
| GET | `/api/import/summary` | Az import összesítője (`app_meta.import_summary`); `404 NOT_IMPORTED`, ha még nem volt import |
| GET | `/api/health` | `{ ok, version, dbPath, appTitle }` |

Az `/api/cards` válaszában minden kártyánál ott van a `display_id`, a nyelv és a finish neve (join), valamint a kép URL-je és állapota, hogy a kliensnek ne kelljen külön feloldania.

**Érvényesítés (Zod, közös a klienssel):** pokemon, set_name, card_number kötelező, max. 100 karakter, levágott szóközökkel; set_code max. 20; note max. 5000; finish_id és language_id létező rekordra mutasson.

**Biztonság:** a szerver alapból csak `127.0.0.1`-en hallgat (a konténer kivételével, lásd 20.). DNS-rebinding ellen minden kérésnél ellenőrzi, hogy a `Host` fejléc `127.0.0.1:4747` vagy `localhost:4747`; más esetben `403`. A módosító kéréseknél az `Origin` fejléc is csak ez a kettő lehet. (Konténerben ezt a `GMS_ALLOWED_HOSTS` bővíti, lásd 20.) Nincs bejelentkezés (egy felhasználó, egy gép).

## 7. Kártyaképek (K-07)

### 7.1 Folyamat

A képgyűjtő a szerveren belüli **háttérsor**: egyszerre egy kérés fut, kérések között 1 másodperc szünet, hogy a forrásokat ne terheljük. Sorba kerül egy kártya, ha `image_status = 'pending'` (import, új kártya, a képet befolyásoló mező módosítása: Pokémon, set, kártyaszám, finish, nyelv), vagy kézi újrakeresés történik. Induláskor a függő tételek újra sorba állnak. A `error` állapotú tételeket naponta egyszer újrapróbálja (hálózati hiba esetén).

Keresési sorrend egy kártyára:

1. **Pontos találat**: ugyanaz a set + kártyaszám a kártya saját nyelvén a nyelvspecifikus forrásokból → `exact`.
2. **Forrásoldal képe**: ha a megjegyzésben van `Forrás:` link, és az oldal `og:image` képe kártyakép (képarány ≈ 0,72, legalább 400 px magas) → `exact`.
3. **Más nyelvű tartalék**: ugyanaz a lap (set + kártyaszám) angolul, majd japánul, majd bármely más elérhető nyelven → `fallback`, `image_lang_id` kitöltve. A felületen jelvény mutatja: "Kép: angol".
4. Ha semmi → `none`, egységes helykitöltő (sematikus kártyakeret a Pokémon nevével és a kártyaszámmal).

A finish pontos képe a forrásoknál ritkán érhető el (a reverse holo és a normál lap képe általában azonos). Ezért a finish nem része a képegyezésnek; a pontosság a lapon, a seten és a nyelven múlik. Ez az üzleti igény "lehető legpontosabb" szintjének felel meg.

### 7.2 Források

A forrásokat egy közös `ImageProvider` interfész mögé tesszük (`findImage(card) → { url, lang, exact } | null`), hogy cserélhetők legyenek, és a tesztekben álforrás állhasson a helyükön. Tervezett források:

| Forrás | Nyelvek | Megjegyzés |
|---|---|---|
| TCGdex API (`api.tcgdex.net`) | angol, európai, latin-amerikai, japán | Elsődleges; közvetlen lekérés `{nyelv}/cards/{set}-{szám}`, utána a Pokémon sorszáma szerinti lista |
| Pokémon TCG API (`pokemontcg.io`) | angol | Nagy felbontású angol képek |
| asia.pokemon-card.com | thai, indonéz, hagyományos kínai | Névkeresés a helyi névvel, gyűjtői szám és set jel alapján |
| pokemoncard.co.kr | koreai | A kép címe a setkódból és a számból |
| limitlesstcg.com | japán | Kezdőpaklik és promók is |
| Felvett TCGcollector lapok (`tcgcollector_card`) | a felvett régiók | Az új Pokémon felvételekor beolvasott lapok |
| A kártya `Forrás:` linkje | változó | `og:image` alapján; csak ha a kép kártyának tűnik |
| Saját kép (`PUT /api/cards/:id/image`) | bármely | Pali tölti fel; a képgyűjtő nem írja felül |

A megvalósított működés, a lefedettség és az ismert korlátok: [Kártyaképek](images.md). Egy forrás hibája csak azt a forrást hagyja ki (a többi forrást ugyanazon a nyelven még megpróbálja).

**Set-leképezés:** a forrásoknak saját set-azonosítóik vannak (pl. TCGdex `sv01`, angol setkód `SVI`, japán `SV1S`). A szerver egy karbantartható leképező táblát kap (`packages/server/src/images/set-map.ts`: setkód/setnév → forrás set-azonosító nyelvenként). Ami nincs benne, ahhoz név alapján keres. Az első megvalósítási lépés egy **felderítés (spike)**: a 31 setkódra kitölteni a táblát, és megmérni, hány kártyához lesz pontos kép. Az eredmény bekerül az üzemeltetési dokumentációba.

### 7.3 Tárolás

- `~/Library/Application Support/GMS/images/{card.id}-{rövid hash}.webp`, legfeljebb 734×1024 px, WebP 85% minőség (≈60–120 KB/kép, a teljes gyűjtemény kb. 50 MB).
- Rácsnézethez 320 px széles bélyegkép is készül (`…-thumb.webp`).
- A kiszolgálás `Cache-Control: max-age=31536000, immutable`, a hash miatt új kép esetén új URL.
- A képek letöltése után az app internet nélkül is teljesen működik (7.3 nem funkcionális igény).

## 8. Frontend

### 8.1 Oldalak és útvonalak

| Útvonal | Oldal |
|---|---|
| `/` | Dashboard |
| `/kartyak` | Kártyalista; a szűrők az URL-ben (`?nyelv=DE,FR&allapot=hianyzik&q=…`) |
| `/kartyak/:id` | Kártya részletei (oldalpanel a lista fölött; közvetlenül is megnyitható) |
| `/kartyak/uj` | Új kártya |
| `/binder` | Binder nézet (`?oldal=N`, szűrők az URL-ben), lásd [Binder](binder.md) |
| `/pokemon/uj` | Új Pokémon felvétele a TCGcollectorból, lásd [Új Pokémon](new-pokemon.md) |
| `/beallitasok` | Mentés állapota, kézi mentés, import összesítő, képállapot, finish-szótár, Pokémon törlése, verzió |

URL-paraméterek a kártyalistán: `q`, `pokemon`, `nyelv`, `set`, `setkod`, `finish`, `allapot` (`megvan` / `hianyzik`), `uton` (`igen`: csak az úton lévők, `nem`: a többi; a régi `uton=1` és `allapot=uton` az `igen`-nel egyezik), `kep` (`tartalek` / `nincs`), `rendezes` (`set` / `szam` / `nyelv` / `pokemon` / `modositva` / `megjelenes` / `megvan` / `uton` / `setkod` / `finish` / `megjegyzes`), `irany`.

A szűrők URL-ben tárolása miatt a dashboard bármely eleméből egy linkkel lehet a szűrt listára ugrani (K-02), és a böngésző vissza gombja is működik.

### 8.2 Dashboard (K-02)

A `/api/stats` egy lekérdezésben adja vissza:

```ts
{
  total: { owned: number, all: number },
  byLanguage: Group[], byPokemon: Group[], bySet: Group[], byFinish: Group[],
  closest: Group[],          // a nem teljes csoportok (nyelv, set), ahol a legkevesebb lap hiányzik; max. 6
  recent: CardSummary[]      // utolsó 8 "megvan"-ra állított lap, owned_changed_at szerint
}
type Group = { key: string, label: string, owned: number, all: number }
```

Elrendezés (asztali szélességen, fentről lefelé):

1. **Fő szám**: kördiagram (Pokémononként saját színű szeletek, közepén a százalék), mellette nagy tipográfiájú "210 / 376", alatta a hiányzók száma ("…hiányzik, ebből N úton") és jelmagyarázat. Nincs színátmenet, nincs animált számláló.
2. **Nyelvek**: nyelvenként egy kis kördiagram, ugyanazzal a színezéssel. Kattintásra a nyelv hiányzó lapjaira szűrt lista.
2a. **Képsáv**: legfeljebb 15 véletlen kártyakép (`components/CardStrip.tsx`, csak képes lapok; a keverés magja oldalbetöltésenként rögzül, így a háttérfrissítés nem keveri újra).
3. **Majdnem kész**: kis kártyák "Német – még 2 lap" stílusban, kattintásra a hiányzó lapok.
4. **Pokémonok** és **Nyomási változatok**: két oszlopban, kompakt sávokkal.
5. **Setek**: táblázatszerű lista, alapból a hiányzók száma szerint rendezve, összecsukható (56 set).
6. **Legutóbb megszerzett**: a lapok bélyegképei egy sorban.

A kör- és sávdiagramok saját SVG komponensek (`components/Donut.tsx`; a `conic-gradient` tiltott). Színek: Pokémononként `--series-1…3`, a többi `--series-other`, a 100%-os MS szint gyűrűje `--complete` (tompa zöld), a hiányzó rész `--chart-track` (CSS változók, világos és sötét értékkel).

### 8.3 Kártyalista (K-03, K-04, K-05)

- **Nézetek:** rács (képes kártyák, alapértelmezett) és sűrű táblázat. A választás a böngészőben megmarad (`localStorage`).
- **Hiányzó lapok** a rácsban szürkeárnyalatosak, 50%-os átlátszósággal, és "Hiányzik" címkét kapnak; a megvan lapok teljes színesek. A táblázatban az első oszlop egy jelölőnégyzet.
- **Jelölés:** a rácsban a kártyán lévő gomb, a táblázatban a jelölőnégyzet, a részletek panelen kapcsoló. Optimista frissítés: azonnal átvált, a szerverhiba esetén visszaáll és hibaüzenetet ad. 5 másodpercig "Visszavonás" lehetőség jelenik meg egy alsó értesítésben.
- **Keresés:** egy mező a lista tetején, `/` billentyűre fókuszál. Gépelés közben (60 ms késleltetéssel) szűr. A keresés a kártya összes szöveges mezőjére (Pokémon, set, setkód, kártyaszám, finish, nyelv magyarul és angolul, megjegyzés, azonosító) kiterjed. Normalizálás: kis-/nagybetű, ékezetek (`német` = `nemet`), és a kártyaszámnál a vezető nullák (`7` megtalálja a `007/SV-P`-t). Több szó esetén mindegyiknek egyeznie kell (ÉS).
- **Szűrők:** Pokémon (több választható), nyelv (több), set (kereshető lista, több), setkód (több, a kód mellett a setnév), finish (több), állapot (mind / megvan / hiányzik), „Úton” legördülő (mind / csak úton / nem úton, ÉS kapcsolat az állapottal), képállapot (csak tartalék / nincs kép, a karbantartáshoz). A szűrők **egymásra hatnak** (fazettás szűrés): egy szűrő lehetőségeit és darabszámait a többi aktív szűrő és a keresés eredményéből számoljuk, a saját értékét kihagyva; a kiválasztott érték 0 találattal is megmarad.
- **Megjelenítés:** a nyelv teljes magyar névvel (`language.name_hu`), a setkód a kártyaszám előtt; a táblázat oszlopai: megvan, úton, kép, Pokémon, set, setkód, szám, finish, nyelv, megjegyzés. Kép nélküli lapnál szürke, stilizált figura (`components/PlaceholderArt.tsx`, Pokémon név nélkül a forrásban).
- **Táblázat rendezése (S-70):** az oszlopfej gomb; az első kattintás növekvő, ugyanarra az oszlopra újra kattintva irányváltás. Ugyanaz a `rendezes`/`irany` URL-állapot, mint a Rendezés mezőé; `aria-sort` jelzi az aktív oszlopot.
- **Úton:** hiányzó lapon külön gomb / jelölőnégyzet / kapcsoló, „Úton” címke; a darabszám „… hiányzik (N úton)”. Az aktív szűrők a keresőmező alatt címkékként (chip) látszanak, egyenként és együtt is törölhetők.
- **Rendezés:** set, kártyaszám (számszerűen, a `/` előtti rész szerint), nyelv (a 4.3 sorrend szerint), Pokémon, utoljára módosítva.
- **Teljesítmény:** a teljes lista a kliensen van (≈400 sor), a szűrés és rendezés memóriában fut, egy körben < 5 ms. A rácsban a képek `loading="lazy"`-vel töltődnek; 2000 sor felett virtualizált lista kapcsol be (a jövőbeli bővítéshez).
- A találatok száma mindig látszik ("42 kártya, ebből 30 hiányzik"), mellette az **Export** gomb a szűrt listára.

### 8.4 Kártya űrlap (K-06)

- Mezők: Pokémon, set, setkód, kártyaszám, finish, nyelv, megvan, megjegyzés.
- Pokémon, set, finish, nyelv: kombinált mező (gépelhető, a meglévő értékeket felajánlja, új érték is megadható). Set választásakor a setkód automatikusan kitöltődik, ha az adott sethez egyértelmű.
- Duplikátum: gépelés közben a kliens jelzi ("Ez a kártya már szerepel: …", linkkel), a mentést a szerver is ellenőrzi.
- Törlés: a részletek panelen, megerősítő ablakkal ("Biztosan törlöd? A kártya és a képe törlődik."). Hard delete; a visszaállítás a napi mentésből lehetséges.
- Mentés után az új kártyára a képkeresés automatikusan elindul; a kép helyén "Kép keresése…" állapot látszik, majd a lista automatikusan frissül (a kliens 3 másodpercenként lekérdezi az adott kártyát, amíg `pending`).

### 8.5 Megjelenés (7.2 nem funkcionális igény)

- **Betűtípus:** a Mac rendszerbetűje (`-apple-system`, SF Pro), a számokhoz `font-variant-numeric: tabular-nums`. Nincs külső betöltés.
- **Színek:** semleges, meleg szürke alapok, egyetlen kiemelőszín (tompa, földes narancs, a Lechonk színvilágához igazodva). Minden szín CSS változó, két témával (`light`, `dark`).
- **Téma:** alapból `prefers-color-scheme` szerint; a fejlécben háromállású kapcsoló (Rendszer / Világos / Sötét), `localStorage`-ben tárolva.
- **Tiltólista** (a review során ellenőrizzük): színátmenetes háttér, üveghatás, neon árnyék, emoji a felületen, csillogó/forgó kártya-animáció, "✨" jellegű díszítés, túl lekerekített buborékok.
- **Szerkezet:** sűrű, tipográfiára épülő elrendezés, vékony elválasztók, 4 px-es térköz-rács, 6 px sarokkerekítés. Animáció csak állapotváltásnál (≤150 ms).
- **Akadálymentesség:** billentyűzettel teljesen kezelhető, látható fókusz, kontraszt legalább WCAG AA mindkét témában.
- **Böngésző-ikon és fülcím:** saját rajzú, Ultra Ball stílusú ikon (`packages/web/public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`); a fülcím a `/api/health` `appTitle` értéke.
- A felület minden szövege magyar; a szövegek egy helyen (`packages/web/src/i18n/hu.ts`) vannak, de többnyelvűség nincs tervezve.

## 9. Futtatás a Macen (7.1 nem funkcionális igény)

### 9.1 Mappák

| Mi | Hol |
|---|---|
| Programkód | `~/Applications/gms` (a repó klónja) |
| Adatbázis | `~/Library/Application Support/GMS/gms.sqlite` |
| Képek | `~/Library/Application Support/GMS/images/` |
| Napló | `~/Library/Logs/GMS/gms.log` (naponta forgatva, 14 nap) |
| Beállítások | `~/Library/Application Support/GMS/config.json` (port, OneDrive mappa) |

### 9.2 Automatikus indítás

LaunchAgent: `~/Library/LaunchAgents/local.gms.server.plist`

- `RunAtLoad = true` (bejelentkezéskor indul), `KeepAlive = true` (leállás esetén a launchd újraindítja), `ThrottleInterval = 10`.
- `ProgramArguments`: a Homebrew Node teljes útja + `packages/server/dist/main.js`.
- `EnvironmentVariables`: `GMS_DATA_DIR` (adatmappa), `GMS_LOG_DIR` (a szerver ide írja a naponta forgatott naplót), `NODE_ENV=production`, és egy minimális `PATH` a Node mappájával.
- A plistet a `scripts/local.gms.server.plist.tmpl` sablonból a `npm run ops -- launch-agent` tölti ki (XML-escape-pel), a telepítő `plutil -lint`-tel ellenőrzi.
- A szerver a `127.0.0.1:4747` címen hallgat. Ha a port foglalt, a naplóba ír és kilép (a launchd 10 másodperc múlva újrapróbálja).
- A böngésző könyvjelzője: `http://127.0.0.1:4747`. A telepítő Safari-könyvjelzőt nem állít, de a végén megnyitja az oldalt.

### 9.3 Telepítés és frissítés

- `scripts/install.sh`: ellenőrzi / telepíti a Homebrew Node 22-t, `npm ci`, `npm run build`, létrehozza a mappákat, megkérdezi a OneDrive GMS mappát (alapérték az automatikusan megtalált `~/Library/CloudStorage/OneDrive-*/GMS`), lefuttatja az importot, telepíti és betölti a LaunchAgentet (`launchctl bootstrap gui/$UID …`), végül megnyitja a böngészőt.
- `scripts/update.sh`: `git pull` (main ág), `npm ci`, `npm run build`, adatbázis-migrációk, újraindítás (`launchctl kickstart -k gui/$UID/local.gms.server`). Frissítés előtt automatikus mentés.
- **Migrációk:** induláskor a szerver lefuttatja a még nem futott `migrations/*.sql` fájlokat egy tranzakcióban, előtte helyi másolatot készít az adatbázisról (`gms.sqlite.pre-migration-<verzió>`).

A telepítést és frissítést a projekt végzi a Macen (Remote Control munkamenetben), Palinak nem kell parancsot futtatnia.

## 10. Export (K-08)

- **Formátum:** XLSX (alapértelmezett) és CSV (UTF-8 BOM-mal, `;` elválasztóval, hogy a magyar Excel helyesen nyissa meg).
- **Oszlopok:** Megvan (`Igen`/`Nem`), Pokémon, Set, Set kód, Kártyaszám, Nyomási változat, Nyelv (magyarul), Megjegyzés, Azonosító.
- **Teljes export:** a Beállításokból és a lista Export gombjáról szűrés nélkül.
- **Szűrt export:** a kliens a látható kártyák azonosítóit küldi (`ids` paraméter, POST-tal ha hosszú), a szerver a megadott rendezéssel írja ki. Ez a "hiánylista egy kereskedőnek" eset.
- Fájlnév: `GMS-export-ÉÉÉÉ-HH-NN.xlsx`, szűrt esetben `GMS-hianylista-nemet-ÉÉÉÉ-HH-NN.xlsx` jellegű, a szűrőkből képezve.
- Az XLSX első sora rögzített fejléc, automatikus szűrővel, mint az eredeti Excelben.
- **Szöveges export (S-69):** a kliens állítja elő a böngészőben, szerver nélkül (`shared/src/text-export.ts`, `formatCardsText`). A bemenet a lista látható kártyái a látható sorrendben, a szűrők felirata ugyanaz, mint a szűrőcímkéké. Fejléc (dátum, darabszámok, szűrők), üres sor, majd soronként egy kártya ` | ` elválasztóval, kitöltés nélkül, a megjegyzés nélkül. „Másolás szövegként”: `navigator.clipboard.writeText`; „TXT”: `Blob` letöltés, fájlnév `GMS-<szűrők>-ÉÉÉÉ-HH-NN.txt` (`textFileName`).

## 11. Napi mentés OneDrive-ra (K-09)

- **Ütemezés:** a szerver óránként ellenőrzi, volt-e már aznap (helyi idő szerint) sikeres mentés. Ha nem, ment. Így akkor is lesz napi mentés, ha a Mac éjjel alszik vagy ki van kapcsolva. Induláskor is ellenőriz.
- **Tartalom:**
  - `GMS/backups/gms-ÉÉÉÉ-HH-NN.sqlite`: az adatbázis konzisztens másolata (SQLite online backup API, futás közben is biztonságos),
  - `GMS/backups/gms-ÉÉÉÉ-HH-NN.xlsx`: ember által olvasható export (ha minden más elveszne, ebből is helyreállítható),
  - `GMS/images/`: a képmappa tükre (csak az új vagy változott fájlok másolódnak, a törölt képek törlődnek).
- **Megőrzés:** az utolsó 30 napi mentés, azon túl havonta 1 (a hónap első mentése) 12 hónapig. A régebbieket az app törli.
- **Hibakezelés:** ha a OneDrive mappa nem érhető el vagy a másolás hibás, `backup_log`-ba és naplóba ír, és a felület fejlécében figyelmeztető sáv jelenik meg ("Az utolsó sikeres mentés: 3 napja. Részletek"), amíg egy mentés nem sikerül. 26 óránál régebbi utolsó sikeres mentés is figyelmeztetést ad.
- **Ellenőrzés:** mentés után a másolatot megnyitja és `PRAGMA integrity_check`-et futtat, valamint egyezteti a kártyák számát.
- **Visszaállítás:** `npm run restore -- --date ÉÉÉÉ-HH-NN` (vagy fájlútvonal): leállítja a szervert, a jelenlegi adatbázist félreteszi (`gms.sqlite.before-restore-<időbélyeg>`), bemásolja a mentést és a képeket, újraindít. A lépések a `docs/operations.md`-ben lesznek leírva.
- **macOS jogosultság:** a launchd alatt futó Node-nak hozzá kell férnie a `~/Library/CloudStorage` mappához. Ha a macOS rákérdez, egyszer engedélyezni kell; a telepítő ezt egy próbamentéssel ellenőrzi, és szól, ha nem sikerül.

## 12. Naplózás és hibakezelés

- Strukturált napló (Fastify beépített `pino`), info szinten: indulás, import, képgyűjtés eredménye, mentés, hibák. Kártyaadat (megjegyzés) nem kerül a naplóba.
- A kliens minden hibát magyar nyelvű, rövid értesítésben mutat; a technikai részletek a naplóba kerülnek.
- Nem kezelt kivétel esetén a folyamat kilép, a launchd újraindítja.

## 13. Bővíthetőség (K-10)

- A kódban sehol nincs a Pokémon nevére írt szabály: a dashboard csoportjai, a szűrők és a javaslatok mind az adatokból képződnek.
- Új Pokémon felvétele: egyenként új kártyával, vagy egyben a TCGcollector listájából (`/pokemon/uj`, `packages/server/src/tcgcollector/`: `parse.ts` a könyvjelző szövegét és a lapoldalt olvassa, `plan.ts` a sorokat és a variáns-leképezést (`VARIANT_ALIASES`) állítja össze, `job.ts` a háttérfeladat). A névlista: `packages/server/resources/pokedex.json` (1025 Pokémon, PokeAPI), a képgyűjtő ebből ismeri a sorszámot és a helyi neveket. Részletek: [Új Pokémon felvétele és törlése](new-pokemon.md).
- Pokémon törlése (`pokemon.ts`, `deletePokemon`): `TÖRÖLHETŐ` megerősítés, előtte kizárólagos mentés (`runBackupExclusive`); ha a mentés hibás, nem töröl.
- Tömeges adatjavítás: `npm run ops -- rename` (`renames.ts`), lásd [Üzemeltetés](operations.md).
- Az alkalmazás neve és a fejléc szövege ("Lechonk & Oinkologne gyűjtemény") a `config.json`-ban módosítható.

## 14. Minőségbiztosítás és szállítás

- Minden változás PR-ben kerül a `main`-re; a CI (GitHub Actions, macOS és Ubuntu) lefuttatja a lintet (ESLint), a típusellenőrzést, az egység- és API-teszteket és a Playwright teszteket.
- Részletek: [Tesztspecifikáció](test-spec.md).
- Dokumentáció a megvalósítással együtt: `docs/operations.md` (frissítés, mentés, visszaállítás, adatjavítás, hibaelhárítás), `docs/install-mac.md` (telepítés), és a funkciók leírásai: `docs/images.md`, `docs/new-pokemon.md`, `docs/binder.md`. Minden új funkció PR-je a követelményt, a user storyt, ezt a specifikációt és a tesztspecifikációt is frissíti.

## 15. Megvalósítási sorrend

| # | Mérföldkő | Tartalom | Storyk |
|---|---|---|---|
| M1 | Alapok | Repó váz, CI, adatbázis, migrációk, import, API alap | S-01, S-02 |
| M2 | Lista | Kártyalista, keresés, szűrés, jelölés, téma | S-10…S-16, S-20, S-62 |
| M3 | Szerkesztés | Új / szerkesztés / törlés, duplikátum, új Pokémon, finish-szótár | S-21…S-24, S-63, S-64 |
| M4 | Dashboard | Statisztikák, ugrás szűrt listára | S-30…S-33 |
| M5 | Képek | Felderítés, képgyűjtő, tartalék, helykitöltő | S-40…S-43 |
| M6 | Export és mentés | Export, napi mentés, visszaállítás | S-50…S-55 |
| M7 | Telepítés | install/update, launchd, éles import Pali Macjén, dokumentáció | S-60, S-61 |

Minden mérföldkő egy vagy több PR.

## 16. Kockázatok és nyitott kérdések

| Kockázat | Hatás | Kezelés |
|---|---|---|
| A képforrások nem fedik le a ritka kiadásokat (thai, indonéz, stampelt, kínai) | Sok tartalék kép | Elfogadott (üzleti igény 8.); a felderítés számszerűsíti; a forrásoldal `og:image` segíthet |
| Egy képforrás API megváltozik vagy megszűnik | Új kártyákhoz nincs kép | Cserélhető provider interfész; a meglévő képek helyben vannak |
| A OneDrive mappához a launchd folyamat nem fér hozzá | Nincs mentés | Telepítéskori próbamentés, felületi figyelmeztetés |
| Node / Homebrew frissítés eltöri a natív modult (`better-sqlite3`, `sharp`) | Az app nem indul | `update.sh` újrafordít (`npm rebuild`); a Node fő verziója rögzítve (`node@22`) |
| A felhasználó véletlenül töröl egy kártyát | Adatvesztés | Megerősítés; napi mentés; az export is tartalmazza |

Nyitott kérdés Pali felé nincs; minden döntés az üzleti igényből levezethető. Ha a képgyűjtés felderítése azt mutatja, hogy fizetős forrás kellene a jobb lefedettséghez, azt külön kérdezzük.

## 17. Bővítések az első kiadás után (2026-11-28)

| PR | Tartalom | Követelmény / story | Részletek |
|---|---|---|---|
| #11 | A mentés nem hagy `-wal`/`-shm` ideiglenes fájlt a OneDrive mappában | K-09 | 11. |
| #12 | Teljes nyelvnevek, szürke helyettesítő figura, kördiagramok | K-02, K-03, K-07 / S-10, S-34, S-42 | 8.2, 8.3 |
| #13 | Setkód szűrő, megjelenítés és oszlop; 15 képes sáv; `ops rename` (Oinkologne ex → Oinkologne, angol setnevek) | K-03, K-04, K-15 / S-17, S-34, S-66 | 8.3, [Üzemeltetés](operations.md) |
| #14, #16, #17 | Közvetlen setkódos TCGdex keresés, ázsiai / koreai / Limitless forrás, forrásonkénti hibakezelés, `ops images-retry` | K-07 / S-44 | 7.2, [Kártyaképek](images.md) |
| #15 | Saját kártyakép (feltöltés, link, vágólap) | K-07 / S-45 | 6., 7.2 |
| #18 | Ultra Ball stílusú böngésző-ikon, fülcím | K-14 / S-68 | 8.5 |
| #19 | Egymásra ható szűrők | K-04 / S-18 | 8.3 |
| #20 | Úton állapot (`on_the_way`) | K-11 / S-25 | 4.1, 6., 8.3 |
| #21 | Új Pokémon a TCGcollectorból, Pokémon törlése | K-10, K-13 / S-63, S-65 | 13., [Új Pokémon](new-pokemon.md) |
| #22 | Binder nézet (`packages/shared/src/binder.ts`, `release-dates.ts`) | K-12 / S-67 | [Binder](binder.md) |
| #23 | Binder: a Pokémon-választó külön bindert épít | K-12 / S-67 | [Binder](binder.md) |
| #29 | Fejléc: `Logo` komponens (SVG, `currentColor` + `--accent`), „GMS @ Pallr v<verzió>” a `/api/health` verziójából (`hu.brand`), „GMS Áttekintés” / „GMS Kártyák” menü | K-16 / S-71 | 8.5 |
| #26 | Szűrt lista szöveges exportja: vágólapra másolás és TXT | K-08 / S-69 | 10. |
| #31 | MS (Masterset): külön `ms_card`/`ms_set` tábla, `/api/ms/…`, set felvétele és törlése, MS menü és oldalak | K-17 / S-72…S-76 | 18., [MS](masterset.md) |
| ms-szintek | MS szintek: `finish.ms_grand`, `shared/ms-tiers.ts`, szint szűrő és áttekintés | K-18 / S-77 | 19. |
| #27, #28 | Önálló „Úton” szűrő (`uton=igen/nem`, legördülő); táblázatfej szerinti rendezés; a szöveges exportban nincs megjegyzés | K-04, K-11 / S-25, S-69, S-70 | 8.3, 10. |

## 18. MS (Masterset) (K-17)

Az MS a GMS-től különálló gyűjtemény ugyanabban az SQLite adatbázisban és ugyanabban az appban. Részletek: [MS (Masterset)](masterset.md).

- **Adatmodell** (`004_masterset.sql`): `ms_card` a `card` táblával azonos oszlopokkal (a nyelv mindig az angol rekord), `ms_set` (`tc_id`, `name`, `code`, `imported_at`) a felvett setekhez. A `finish` és a `language` közös. Az MS lapjai soha nem a `card` táblában vannak, így egy lekérdezés sem keveri őket.
- **Gyűjtemény-absztrakció** (`server/src/collection.ts`): `GMS` és `MS` leíró (tábla, képfájl-előtag, természetes kulcs előtag). A `cards.ts`, `editing.ts`, `images/manual.ts` függvényei opcionális `col` paramétert kapnak (alapértelmezés: GMS), így a GMS viselkedése változatlan. Az MS természetes kulcsa `ms|` előtagot kap; a képfájlnév `ms<azonosító>-<hash>.webp` (az `IMAGE_FILE_RE` ezt is elfogadja), hogy a két tábla azonosítói ne ütközzenek.
- **API:** a kártya-végpontok az `/api/ms/…` előtaggal is léteznek (`cards`, `cards/:id`, `owned`, `on-the-way`, `image`, `image/refresh`, `stats`, `lookups`, `images/status`, `export`), ugyanazzal a válaszalakkal. Továbbá: `GET /api/ms/sets`, `GET /api/ms/bookmarklet`, `POST /api/ms/sets/preview`, `POST /api/ms/sets/import` (202, `409 BUSY` / `409 EXISTS`), `GET /api/ms/sets/import/status`, `POST /api/ms/sets/delete` (`{ id, confirm }`).
- **Set felvétele** (`masterset.ts`, `tcgcollector/parse.ts`): a set-könyvjelző (`SET_BOOKMARKLET_SOURCE`) a set-oldal `appState`-jéből és a rács elemeiből készít JSON-t (`gms: "tcgcollector-set"`); `buildSetPlan` lap × variáns sorokat tervez (csak `Intl` régió; a variánsnevek a `VARIANT_ALIASES` szerint a meglévő nyomási változatokra képződnek, egyébként új nyomási változat; a `cardIdToCardCollectionCardDtoMap` angol (`cardLanguageId` 1) bejegyzéseiből `owned` variánslista készül, ezek a sorok `owned = 1`-gyel, `owned_changed_at` nélkül kerülnek be), `SetImportJob` háttérben letölti a lapok oldalait és képeit, és egy tranzakcióban ment. A set-oldal egy oldal (nincs lapozás), a TCGcollector `allCardVariants` módjában minden variáns szerepel.
- **Törlés:** `deleteSet` mentés után törli a set lapjait, képeit és sorát (sikertelen mentésnél semmit).
- **Frontend:** `CollectionProvider` (`web/src/collection.tsx`) adja az API-előtagot és útvonalat; a lekérdezések kulcsa az MS-nél `[…, 'ms']`, így a gyorsítótárak külön vannak. Az oldalak (`HomePage`, `CardsPage`, `CardForm`, `CardDetails`, rács, táblázat) a környezetből választanak: az MS-ben nincs nyelv és nyelv szűrő, a „Pokémon” „Kártya neve”. Útvonalak: `/ms`, `/ms/kartyak[/uj|/:id]`, `/ms/setek`.
- **Mentés:** a SQLite másolat mindkét gyűjteményt tartalmazza; az XLSX mellett `gms-ms-<dátum>.xlsx` készül az MS-ről; a megőrzés mindkettőre vonatkozik.
- **Nem része:** Binder az MS-hez, a GMS Binder és Beállítások az MS-t nem érinti.

- **Szinkron (K-21 / S-80):** `previewSetSync`, `planSetSync`, `removeGoneRows` (`masterset.ts`). A beillesztett set-adatot a meglévő `parseSetPayload` + `buildSetPlan` dolgozza fel (új kód nincs a tervezésben); a `SetPlan.incomingKeys` a beérkező adat összes természetes kulcsa. Új sor = a terv sora (a kulcs még nincs az `ms_card`-ban); eltűnt sor = az `ms_card` azon sora a setből, amelynek megjegyzése TCGcollector-forrásra mutat (`…tcgcollector.com/cards/…`), és a kulcsa nincs az `incomingKeys`-ben (kézzel felvett sor sosem „eltűnt”). A set azonosítását a `ms_set.tc_id` végzi (a beillesztett `setId`-nak egyeznie kell, különben 400). A `SetImportJob` ugyanazt a futást használja (`plan.syncSet`): nem hoz létre `ms_set` sort, csak az új sorok lapjait tölti le, a logóhoz csak akkor nyúl, ha a setnek még nincs; az állapotban `sync: true`. Meglévő sort nem módosít (`INSERT OR IGNORE`).
- **Szinkron API:** `POST /api/ms/sets/:id/sync/preview` (`{ data }` → `SetSyncPreview`), `POST /api/ms/sets/:id/sync` (202, `400` ha nincs új sor, `409 BUSY`), `POST /api/ms/sets/:id/sync/remove` (`{ data, confirm: true }`; megerősítés nélkül 400; a törlendő sorokat a szerver a beillesztett adatból újra számolja, mentés után töröl, sikertelen mentésnél semmit; `409 BUSY` futó felvétel vagy mentés alatt). A `GET /api/ms/sets` elemei `tcUrl` mezőt is kapnak.
- **Szinkron frontend:** `web/src/components/MsSync.tsx` (`MsSyncBlock` a Beállításokban); a könyvjelzőt és az állapotlekérdezést az Új set oldal kódja adja (`BookmarkletLink`, `useMsImportStatus`).

## 19. MS szintek (K-18)

Az MS lapjai Base, Master vagy Grand Master szintűek; részletek: [MS (Masterset)](masterset.md).

- **Adatmodell** (`005_ms_tiers.sql`): `finish.ms_grand` (0/1, alapértelmezés 1). A migráció a meglévő változatokra beállítja az alapértelmezést, és egy `AFTER INSERT` trigger (`finish_ms_grand_default`) az újonnan létrejövő változatokra is (import, kézi felvétel): `Normal`, `Non-holo`, `Normal Holo`, `Holo` és minden `reverse holo` nevű (kivéve a `stamp` nevűeket) → 0 (Base/Master), a többi → 1 (csak Grand Master). A szabály a `shared/ms-tiers.ts` `defaultMsGrand` függvényében is megvan (teszt veti össze).
- **Szint a sorra nem tárolódik**, hanem számolódik (`msTier`): ha a sor nyomási változata `msGrand` → `grand`; különben a kártyaszám `n/összes` alakú és n ≤ összes → `base`; minden más (secret rare, `n/összes` fölött, vagy promó, ahol nincs `/`) → `master`. Így a Beállítás módosítása azonnal érvényes, migráció nélkül.
- **Promó set** (`isPromo` a `ms-tiers.ts`-ben, a `release-dates.ts` `isPromoSet`-jére épül): `msTier` mindig `master`; a `SetTierStat.promo` jelzőjű setet a felület egyetlen „Master set” gyűrűvel rajzolja; a Szint szűrő rejtett, ha nincs nem-promó lap.
- **Egyetlen master set**: `isSingleMaster` (`ms-tiers.ts`) igaz a promó setekre és a `30C` kódú kollekcióra; `msTier` náluk mindig `master`, a `SetTierStat.singleMaster` jelzőjű setet a felület egyetlen gyűrűvel rajzolja. A kiegészítő logók kód szerint a `HomePage.tsx` `SET_EXTRA_LOGOS` táblájában vannak.
- **Érák és sorrend** (`shared/src/eras.ts`): `eraOfSetCode` (kód → éra), `msSetDisplayName` (a promó „Promo” elé az éra neve), `compareSetOrder` (legújabb éra, azon belül legfrissebb set elöl, promó az éra végén; dátum: `releaseDate`). `computeStats` ebben a sorrendben adja a `bySetTier` elemeit, rajtuk `era` és `setCode`. A szerver felvételkor az `ms_set.name`-et és az `ms_card.set_name`-et a kiegészített névvel tárolja, induláskor a `renameMsPromoSets` (idempotens) a meglévőket is javítja; a természetes kulcs nem változik. Az Áttekintés érák szerint csoportosít.
- **Szűrő** (`card-query.ts`): `CardQuery.tier` (`all|base|master|grand|masterExtra|grandExtra`), URL: `szint=base|master|grand|master-extra|grand-extra`. A `master` kumulatív (Base is), a `grand` mindent tartalmaz, az `…Extra` változatok csak a szint saját többletét.
- **Statisztika** (`stats.ts`): `Stats.tiers` (összes) és `Stats.bySetTier` (setenként) három, kumulatív haladással (`base ⊆ master ⊆ grand`). A GMS statisztikában is megvannak, de a felület csak az MS-ben mutatja.
- **Set-logó** (`006_ms_set_logo.sql`: `ms_set.logo_file`): `parseSetLogo` (a set-oldal `og:image`, csak `static.tcgcollector.com`), `storeSetLogo` (átlátszó WebP, max. 480 px, `msset<tc_id>-<hash>.webp`, az `IMAGE_FILE_RE` ezt is kiszolgálja), a set-könyvjelző payloadja opcionális `logo` mezőt kap (`og:image`, csak `static.tcgcollector.com`), a felvétel végén ezt tölti le a szerver (`storeLogoFromUrl`); ennek hiányában vagy hibájánál `refreshSetLogo` a set-oldalról, legfeljebb 4 próbával 4 s szünettel (a Cloudflare köztes oldalt ad időnként); hiba nem állítja meg a felvételt; `POST /api/ms/sets/logos` a logó nélküli setek pótlására, amit az Áttekintés egyszer kér meg, ha van logó nélküli set; `SetSummary.logoUrl` és `SetTierStat.logoUrl` adja az URL-t; a set törlése törli a logót.
- **API:** `Finish.msGrand` a lookupokban és a kártyák `finish` mezőjében; `PATCH /api/finishes/:id` `{ description?, msGrand? }` (mind opcionális).
- **Frontend:** `TierSelect` szűrő (csak MS), „Szint” oszlop és részletsor, „Szintek” blokk az MS Áttekintésen (`SetTiers`: setenként három `Donut`, a főkör alatt; a főkör jelmagyarázata az MS-ben a „Megvan” színt is mutatja), „MS szint” oszlop a Beállítások nyomási változat listájában.

## 20. Futtatás Docker konténerben (K-19, S-78)

Részletes üzemeltetési útmutató: [GMS futtatása Dockerben](docker-portainer.md).

- **Image** (`Dockerfile`): a `build` lépés `node:22-bookworm` (tartalmazza a `python3`, `make`, `g++` eszközöket a `better-sqlite3` forráskódból fordításához; a `sharp` az architektúrához illő előre fordított csomagot kapja), `npm ci`, `npm run build`, `npm prune --omit=dev`. A `runtime` lépés `node:22-bookworm-slim`, csak a megépített `/app`-ot másolja át. Nem root felhasználó (`node`, uid 1000), `HEALTHCHECK` a `/api/health`-re. A többarchitektúrás (amd64, arm64) build a `docker.yml` workflow-ban fut (QEMU + buildx).
- **Adat nincs az imageben:** a `.dockerignore` kizárja az `*.sqlite`, `*.xlsx`, `data` és a `.git` tartalmát; az adat a `/data` (`GMS_DATA_DIR`), a mentés a `/backup` (`GMS_BACKUP_DIR`) volume-on van.
- **Konfiguráció (`packages/server/src/config.ts`):** `GMS_HOST` (`127.0.0.1` alapérték, vagy `0.0.0.0`; más érték `ConfigError`), `GMS_ALLOWED_HOSTS` (vesszős lista, `név` vagy `név:port`), `GMS_BACKUP_DIR` (felülírja a `config.json` `backupDir`-jét), `TZ`. A `config.json` `host` mezője továbbra sem nyithatja meg a szervert (S-61/EF1). Loopback kötésnél a Host-ellenőrzés szigorú marad; `0.0.0.0` kötésnél üres lista mellett minden `Host` engedett.
- **Host- és Origin-ellenőrzés:** `isHostAllowed` (`app.ts`): a loopback címek mindig, a lista elemei pontos `név:port` vagy portnélküli `név` egyezéssel. Az `Origin` `http` és `https` sémával is elfogadott, ha a gazdarésze engedett (reverse proxy mögött `https`).
- **CI:** `.github/workflows/docker.yml`: PR-en build és füstteszt (egészséges, nem root, `200` az engedélyezett, `403` idegen `Host`-ra); `main`-re és `v*` címkére amd64 + arm64 image a `ghcr.io/pcsepregi/gms` címre.
- **Nem része:** bejelentkezés (a hozzáférés védelme a hálózat feladata), automatikus adatmigráció a Mac-ről (kézi, egyszeri lépések az útmutatóban).

## 21. Mobil nézet (K-20, S-79)

Részletek: [mobile-view.md](mobile-view.md). Egy töréspont (720 px, a CSS és a `useIsMobile()` hook is ezt használja). Új komponensek: `FilterSheet` (a szűrők tartója; asztali nézeten átlátszó, telefonon alsó lap), `CardList` (sorlista a táblázat helyett telefonon), alsó tabsáv (`BottomTabs` az `App.tsx`-ben) és a GMS | MS váltó a fejlécben. A „Továbbiak” lap a meglévő `toolbar-end` elemeit használja újra, telefonon alsó lapként. A részletek panel telefonon teljes képernyős, a Binder rács 3 oszlopos. A szerver és az adatbázis nem változott; a `viewport-fit=cover` és a `env(safe-area-inset-*)` kezeli az iPhone biztonsági sávjait.
