# GMS – Tesztspecifikáció

| | |
|---|---|
| Tulajdonos | Pali |
| Verzió | 1.1 (a 2026-11-28-i bővítésekkel, 4.11) |
| Dátum | 2026-11-28 (első változat: 2026-11-27) |
| Alapja | [Üzleti igény](business-requirements.md), [Technikai specifikáció](technical-spec.md), [User storyk](user-stories.md) |
| Állapot | Megvalósítva, a tesztek a CI-ben futnak |

---

## 1. Cél és elvek

- Minden user story minden elfogadási feltételét legalább egy teszt lefedi. A tesztek nevében szerepel a story azonosítója (pl. `S-12/EF3: ékezet nélküli keresés`), így a lefedettség kereshető.
- Ami automatizálható, az automatizált, és minden PR-en lefut. Kézi teszt csak ott van, ahol a valódi Mac környezet kell (launchd, OneDrive, valódi Excel, kinézet).
- A tesztek **soha nem használják Pali valódi adatait** (a repó nyilvános). Szintetikus fixture-ök vannak, a valódi Excel csak a Macen, az éles importnál (ET-01) kerül elő.
- A tesztek nem érnek el külső hálózatot: a képforrásokat álszolgáltató (fake provider) és rögzített válaszok helyettesítik.
- Hibát először egy elbukó teszttel reprodukálunk, utána javítunk.

## 2. Tesztszintek

| Szint | Eszköz | Mit vizsgál | Hol fut |
|---|---|---|---|
| Egység (U) | Vitest | Tiszta függvények: kulcsgenerálás, normalizálás, szűrés, rendezés, importleképezés, statisztika, mentési megőrzés | CI, minden PR |
| API / integráció (A) | Vitest + Fastify `inject`, ideiglenes SQLite fájl | Végpontok, adatbázis-megkötések, migrációk, import teljes folyamata, export fájlok, mentés ideiglenes mappába | CI, minden PR |
| Komponens (C) | Vitest + Testing Library (jsdom) | Űrlap-érvényesítés, szűrőcímkék, optimista jelölés, téma kapcsoló | CI, minden PR |
| Végponttól végpontig (E) | Playwright (Chromium és WebKit) | Valódi szerver + build, felhasználói folyamatok böngészőben | CI, minden PR |
| Vizuális / akadálymentesség (V) | Playwright képernyőképek + `@axe-core/playwright` | Világos és sötét mód, kontraszt, billentyűzetes kezelés | CI, minden PR; a képernyőképek változása review-t igényel |
| Teljesítmény (P) | Vitest bench, Playwright időmérés | Keresés/szűrés ideje 400 és 5000 kártyánál | CI, minden PR |
| Telepítési (I) | `scripts/smoke-install.sh` ideiglenes HOME-mal és fixture-rel | install.sh, update.sh, uninstall.sh; macOS-en valódi LaunchAgenttel | CI, minden PR (Ubuntu: LaunchAgent nélkül, macOS: LaunchAgenttel) |
| Telepítési / éles (ET) | Kézi ellenőrzőlista a Macen | launchd, OneDrive, valódi import, képgyűjtés lefedettsége | Telepítéskor és minden frissítéskor (Remote Control munkamenetben) |

**Lefedettségi cél:** a `packages/shared` és a `packages/server` sorlefedettsége legalább 90%, a `packages/web` legalább 70%. A CI elbukik, ha ez alá esik.

## 3. Tesztadatok

| Fixture | Tartalom |
|---|---|
| `fixtures/sample-master.xlsx` | Az eredetivel azonos lapok és fejlécek (a fejléc a 4. sorban), kb. 40 szintetikus sor. Tartalmaz: `YES`, `yes`, `NO`, üres sorokat, `CHECK` státuszt, forráslinket és anélküli sort, vezető nullás kártyaszámot (`007/SV-P`), szótárban nem szereplő finish-t, üres Master ID-t, ismétlődő Master ID-t, mind a 13 nyelvet, `Oinkologne ex` Pokémont. |
| `fixtures/bad-language.xlsx` | Egy ismeretlen nyelvű sor (`Klingon`) a 7. sorban. |
| `fixtures/duplicate-key.xlsx` | Két sor ugyanazzal a természetes kulccsal, eltérő kis-/nagybetűvel. |
| `fixtures/no-header.xlsx` | MASTER SET lap `Have?` fejléc nélkül. |
| Adatbázis-gyár (`test/factory.ts`) | Kártyák programból generálva, tetszőleges számban (teljesítményteszthez 5000). |
| Kép-álszolgáltató | Beállítható válaszok: pontos kép, csak angol kép, nincs kép, hálózati hiba, lassú válasz, nem kártya arányú kép. |
| Rögzített óra | Az ütemező és a mentés tesztjeihez a Vitest `vi.useFakeTimers` és egy injektálható `now()`. |

## 4. Tesztesetek

Jelölés: azonosító · szint · leírás · elvárt eredmény. A story oszlop mutatja, melyik elfogadási feltételt fedi.

### 4.1 Adatmigráció (S-01, S-02)

| ID | Szint | Story | Eset | Elvárt eredmény |
|---|---|---|---|---|
| T-IMP-01 | A | S-01/EF1 | Import a `sample-master.xlsx`-ből | A kártyák száma = a nem üres adatsorok száma |
| T-IMP-02 | U | S-01/EF2 | `YES`, `yes`, ` Yes `, `NO`, üres, `N/A` leképezése | Az első három `owned=1`, a többi `0` |
| T-IMP-03 | U | S-01/EF3 | `007/SV-P` és számként tárolt kártyaszám cella | Szövegként, vezető nullákkal kerül be |
| T-IMP-04 | U | S-01/EF4 | Megjegyzés összeállítása: CHECK + Notes + link, csak Notes, csak link, egyik sem | Formátum: `Ellenőrizendő.` / Notes / `Forrás: <link>`, üres sorral elválasztva, hiányzó rész kimarad, üres esetben `''` |
| T-IMP-05 | A | S-01/EF5 | Importált kártya API válasza | Nincs benne qty, region, status, master_id mező |
| T-IMP-06 | A | S-01/EF6 | Szótár + szótárban hiányzó finish | Minden szótárelem leírással, a hiányzó leírás nélkül, a szótár sorrendjében |
| T-IMP-07 | A | S-01/EF7 | Import nem üres adatbázisba (`--force`-szal is) | Nem változik semmi, hibaüzenet, kilépési kód ≠ 0 |
| T-IMP-08 | A | S-01/EF8 | `bad-language.xlsx` | 0 kártya kerül be, a hiba megnevezi a 7. sort és a `Klingon` értéket |
| T-IMP-09 | A | S-01/EF8 | `duplicate-key.xlsx` | 0 kártya kerül be, a hiba megnevezi mindkét sort |
| T-IMP-10 | A | S-01 | `no-header.xlsx` | Érthető hiba: nem található a fejléc |
| T-IMP-11 | A | S-02/EF1 | Import összesítő | Sorok, megvan, hiányzik, nyelvenkénti bontás és új finish-ek helyesek; `app_meta.import_summary`-ben is ott van |
| T-IMP-12 | E | S-02/EF3 | Beállítások oldal import után | Az összesítő látszik |
| T-IMP-13 | A | S-40/EF1 | Import vége | Minden kártya `image_status = 'pending'` és a képsorban van |

### 4.2 Lista, keresés, szűrés, rendezés (S-10 … S-16)

| ID | Szint | Story | Eset | Elvárt eredmény |
|---|---|---|---|---|
| T-LST-01 | E | S-10/EF1 | Lista megnyitása 40 kártyával | 40 kártya, mindegyiken név, set, szám, finish, nyelv |
| T-LST-02 | E | S-10/EF2 | Megvan és hiányzó kártya | A hiányzón "Hiányzik" címke és `data-owned="false"`; vizuális teszt mindkét állapotra |
| T-LST-03 | P | S-10/EF3 | 400 kártya görgetése | Nincs 50 ms-nál hosszabb fő szál blokk (Playwright `longtask` mérés) |
| T-LST-04 | E | S-10/EF4 | Kártyára kattintás | Részletek panel nyílik, URL `/kartyak/:id` |
| T-LST-05 | E | S-11 | Nézetváltás, újratöltés | Táblázat a megadott oszlopokkal; újratöltés után is táblázat |
| T-SRC-01 | U | S-12/EF2 | Keresés minden mezőre (Pokémon, set, setkód, szám, finish, magyar és angol nyelvnév, megjegyzés, azonosító) | Mindegyik mezőre talál |
| T-SRC-02 | U | S-12/EF3 | `NEMET`, `német`, `nemet` | Ugyanaz az eredmény |
| T-SRC-03 | U | S-12/EF3 | `7` és `007` | Megtalálja a `007/SV-P` lapot |
| T-SRC-04 | U | S-12/EF4 | `német reverse 154` | Csak a mindhárom szónak megfelelő lapok |
| T-SRC-05 | E | S-12/EF1 | Gépelés | Az utolsó leütés után legfeljebb 150 ms-on belül frissül a lista |
| T-SRC-06 | E | S-12/EF5 | `/` és `Esc` | `/` fókuszba hozza a mezőt, `Esc` törli |
| T-SRC-07 | E | S-12/EF6 | Találat nélküli keresés | Üres állapot üzenet, "Szűrők törlése" gomb működik |
| T-FLT-01 | U | S-13/EF2 | Nyelv: DE+FR, finish: Reverse Holo, állapot: hiányzik | (DE vagy FR) és Reverse Holo és hiányzik |
| T-FLT-02 | U | S-13/EF3 | Szűrő + keresés együtt | A két feltétel metszete |
| T-FLT-03 | E | S-13/EF4 | Szűrés után | "N kártya, ebből M hiányzik" helyes |
| T-FLT-04 | C | S-14/EF1-3 | Szűrőcímkék | Minden aktív szűrő címke; x egyet töröl; "Összes törlése" mindent, a keresést is |
| T-SRT-01 | U | S-15/EF2 | `10/021`, `9/021`, `009/023`, `1601/05`, `007/SV-P` | Számszerű sorrend a `/` előtti rész szerint, azonos számnál a teljes szöveg szerint |
| T-SRT-02 | U | S-15/EF3 | Nyelv szerinti rendezés | A technikai spec 4.3 sorrendje |
| T-SRT-03 | U | S-15/EF1 | Minden rendezési mező, mindkét irány | Helyes, stabil sorrend |
| T-URL-01 | E | S-16/EF1-2 | Szűrés, URL másolása új lapra | Ugyanaz a szűrt lista |
| T-URL-02 | E | S-16/EF3 | Két szűrési lépés, majd Vissza | Az előző állapot |

### 4.3 Jelölés (S-20)

| ID | Szint | Story | Eset | Elvárt eredmény |
|---|---|---|---|---|
| T-OWN-01 | E | S-20/EF1 | Jelölés a rácsból, a táblázatból és a panelről | Mindhárom helyen átvált |
| T-OWN-02 | E | S-20/EF2 | Jelölés, majd újratöltés | Az állapot megmaradt |
| T-OWN-03 | E | S-20/EF3 | Jelölés, majd "Visszavonás" 5 mp-en belül | Az eredeti állapot, az adatbázisban is |
| T-OWN-04 | C | S-20/EF4 | Szerver 500-at ad | Az állapot visszaáll, hibaüzenet |
| T-OWN-05 | A | S-20 | `PUT /owned` kétszer ugyanazzal az értékkel | Idempotens; `owned_changed_at` csak valódi változáskor frissül |
| T-OWN-06 | E | S-20/EF5 | Jelölés, majd dashboard | A számok eggyel változtak |

### 4.4 Kártyák kezelése (S-21 … S-24, S-63, S-64)

| ID | Szint | Story | Eset | Elvárt eredmény |
|---|---|---|---|---|
| T-CRD-01 | E | S-21/EF1,5,6 | Új kártya kitöltése és mentése | Megjelenik a listában "nincs meg" állapotban, képállapota `pending` |
| T-CRD-02 | C | S-21/EF2 | Kötelező mezők üresen | A mentés gomb tiltott, mezőnként magyar hibaüzenet |
| T-CRD-03 | A | S-21/EF2 | `POST /api/cards` hiányzó/túl hosszú mezővel | `400 VALIDATION`, mezőnkénti részletek |
| T-CRD-04 | C | S-21/EF3 | Kombinált mezők | Felajánlja a meglévő értékeket; új érték is elfogadott |
| T-CRD-05 | C | S-21/EF4 | Ismert set választása | A setkód kitöltődik; több kódú setnél nem |
| T-CRD-06 | A | S-21 | Új nyelv és új finish beküldése | Létrejönnek, `image_code` üres |
| T-DUP-01 | U | S-22/EF2 | Természetes kulcs: `Lechonk ` vs `lechonk`, `SVI` set kis-/nagybetűvel | Azonos kulcs |
| T-DUP-02 | C | S-22/EF1 | Létező kártya adatainak begépelése | Figyelmeztetés, link a meglévőre |
| T-DUP-03 | A | S-22/EF3 | POST és PATCH duplikátummal | `409 DUPLICATE`, a meglévő `id`-vel; az adatbázis nem változik |
| T-DUP-04 | A | S-22 | Adatbázis-szintű `UNIQUE` megkötés közvetlen beszúrással | Hiba, nincs kettős sor |
| T-EDT-01 | E | S-23/EF1,4 | Minden mező szerkesztése | A lista azonnal mutatja |
| T-EDT-02 | C | S-23/EF2 | Megjegyzés 5000 / 5001 karakter, link a szövegben | 5000 menthető, 5001 nem; a link kattintható, `rel="noopener"` |
| T-EDT-03 | A | S-23/EF3 | Kártyaszám módosítása | `display_id` frissül, `image_status = 'pending'`; megjegyzés módosításakor nem |
| T-EDT-04 | U | S-23 | `display_id` generálás, ütközés esetén setkód utótag | `EN-Lechonk-154/198-Reverse_Holo`, ütközésnél `…-SVI` |
| T-DEL-01 | E | S-24/EF1-2 | Törlés megerősítéssel | A kártya eltűnik, a dashboard száma csökken |
| T-DEL-02 | E | S-24/EF3 | Törlés, Mégse | Nincs változás |
| T-DEL-03 | A | S-24 | `DELETE` | A sor és a képfájlok (normál és bélyegkép) törlődnek; nem létező `id`-re `404` |
| T-EXT-01 | E | S-63/EF1-2 | Új kártya `Pikachu` Pokémonnal | Megjelenik a Pokémon szűrőben és a dashboard bontásban |
| T-EXT-02 | U | S-63/EF3 | Statikus ellenőrzés: `Lechonk`/`Oinkologne` szöveg a forráskódban | Csak tesztekben, fixture-ökben és a `config.json` alapértékében fordul elő (CI szkript) |
| T-FIN-01 | E | S-64/EF1-3 | Finish leírás szerkesztése a Beállításokban | A kártya panelen az új leírás látszik |

### 4.5 Dashboard (S-30 … S-33)

| ID | Szint | Story | Eset | Elvárt eredmény |
|---|---|---|---|---|
| T-DSH-01 | A | S-30/EF3, S-31/EF1 | `/api/stats` ismert fixture-ön | Minden csoport `owned/all` értéke egyezik egy független, egyszerű számolással (tesztben újraszámolva) |
| T-DSH-02 | E | S-30/EF1-2 | Nyitóoldal | A dashboard, "megvan / összes · %" helyes |
| T-DSH-03 | U | S-31/EF2 | Setek rendezése | Hiányzók száma szerint csökkenő, egyenlőségnél név szerint |
| T-DSH-04 | U | S-32/EF1-2 | Majdnem kész: 100%-os, 0 kártyás és több hiányzós csoportok | Csak nem teljes, nem üres csoportok, max. 6, a legkevesebb hiányzóval kezdve |
| T-DSH-05 | A | S-32/EF3-4 | 10 jelölés különböző időpontokban, import utáni állapot | Az utolsó 8, legfrissebb elöl; importált "megvan" nincs benne |
| T-DSH-06 | E | S-33/EF1 | Kattintás a "Német" sávra | `/kartyak?nyelv=DE&allapot=hianyzik`, a lista ennek megfelelő |
| T-DSH-07 | E | S-33/EF2-3 | "Majdnem kész" elem, legutóbbi lap | Szűrt lista, illetve kártyapanel |
| T-DSH-08 | E | S-31/EF3 | Új kártya után a dashboard | Az összes és az érintett csoport eggyel nőtt |

### 4.6 Képek (S-40 … S-43)

| ID | Szint | Story | Eset | Elvárt eredmény |
|---|---|---|---|---|
| T-IMG-01 | A | S-40/EF2 | Álszolgáltató: van saját nyelvű kép | `exact`, a fájl WebP, legfeljebb 734×1024, bélyegkép is van |
| T-IMG-02 | A | S-42/EF1 | Csak angol kép van | `fallback`, `image_lang_id` = angol |
| T-IMG-03 | A | S-42/EF3 | Sehol nincs kép | `none` |
| T-IMG-04 | A | S-41/EF3 | Hálózati hiba | `error`, a napi újrapróbálásnál újra sorba kerül |
| T-IMG-05 | U | S-40 | `og:image` ellenőrzés: kártya arányú, túl kicsi, fekvő kép | Csak a kártya arányú, legalább 400 px magas fogadható el |
| T-IMG-06 | A | S-40/EF1 | 50 tétel a sorban, közben API kérések | Egyszerre egy letöltés, legalább 1 mp szünet; az API válaszideje nem nő érdemben (< 50 ms) |
| T-IMG-07 | A | S-40 | Szerver újraindítása függő tételekkel | A függő tételek újra sorba kerülnek |
| T-IMG-08 | A | S-40/EF3 | Kép kiszolgálása | `Cache-Control: immutable`; útvonal-bejárás (`../`) elutasítva `400`-zal |
| T-IMG-09 | E | S-41/EF1-2 | Új kártya, az álszolgáltató 2 mp múlva válaszol | "Kép keresése…", majd újratöltés nélkül megjelenik a kép |
| T-IMG-10 | E | S-42/EF2-4 | Tartalék és kép nélküli kártya | "Kép: angol" jelvény; helykitöltő a névvel és számmal; a képállapot-szűrő működik |
| T-IMG-11 | E | S-43 | "Kép újrakeresése" | Új állapot és kép a panelen |
| T-IMG-12 | E | S-40/EF4 | Beállítások | Képállapot darabszámok helyesek |
| T-IMG-13 | E | S-40/EF3 | Hálózat letiltva (Playwright `offline`) a képek letöltése után | Minden kép megjelenik |

### 4.7 Export (S-50, S-51)

| ID | Szint | Story | Eset | Elvárt eredmény |
|---|---|---|---|---|
| T-EXP-01 | A | S-50/EF1-2 | Teljes XLSX export | Minden kártya, a megadott oszlopokkal és sorrendben, `Igen`/`Nem`, magyar nyelvnevek; rögzített fejléc és automatikus szűrő |
| T-EXP-02 | A | S-50/EF3 | CSV export ékezetes és `;`, `"`, sortörés tartalmú megjegyzéssel | UTF-8 BOM, `;` elválasztó, helyes idézés; visszaolvasva azonos adatok |
| T-EXP-03 | A | S-50/EF4, S-51/EF2 | Fájlnevek | `GMS-export-ÉÉÉÉ-HH-NN.xlsx`; szűrtnél a szűrőkből képzett név, csak biztonságos karakterekkel |
| T-EXP-04 | E | S-51/EF1 | Szűrt lista exportja | A letöltött fájl pontosan a látható kártyákat tartalmazza, a látható sorrendben |
| T-EXP-05 | A | S-51 | 400 azonosító POST-tal | Működik (nincs URL-hossz korlát) |
| T-EXP-06 | A | – | Képlet-befecskendezés: `=HYPERLINK(...)` kezdetű megjegyzés | A cella szövegként íródik ki, nem képletként |

### 4.8 Mentés és visszaállítás (S-52 … S-55)

| ID | Szint | Story | Eset | Elvárt eredmény |
|---|---|---|---|---|
| T-BAK-01 | A | S-52/EF2 | Mentés ideiglenes célmappába | `backups/gms-ÉÉÉÉ-HH-NN.sqlite` és `.xlsx` létrejön, `images/` tükör; az SQLite másolat `integrity_check` = ok, kártyaszám egyezik |
| T-BAK-02 | U | S-52/EF1 | Ütemező: rögzített óra, aznap még nincs mentés / már van / éjfélen átnyúló alvás | Csak akkor ment, ha aznap (helyi idő) még nem volt sikeres mentés; ébredés után pótol |
| T-BAK-03 | U | S-52/EF3 | Megőrzés: 400 napnyi mentés listája | Az utolsó 30 nap + 12 havi (a hónap első mentése) marad, a többi törlendő |
| T-BAK-04 | A | S-52/EF2 | Képtükör: új, módosított és törölt kép | Csak az új és módosult másolódik, a törölt a tükörből is törlődik |
| T-BAK-05 | A | S-52/EF4 | Mentés közbeni írások | A mentés konzisztens, az írások nem buknak el |
| T-BAK-06 | A | S-53/EF2 | Célmappa nem létezik / nem írható | `backup_log` hiba, `/api/backup/status` hibás állapot |
| T-BAK-07 | E | S-53/EF1-2 | Hibás állapot és 27 órás utolsó mentés | Figyelmeztető sáv a fejlécben; sikeres mentés után eltűnik |
| T-BAK-08 | A | S-54/EF1-3 | Mentés, módosítás, visszaállítás a mentésből | Az adatok a mentés állapotát mutatják; a félretett `before-restore` fájl a módosított állapotot tartalmazza |
| T-BAK-09 | E | S-55 | "Mentés most" | Sikerüzenet, az utolsó mentés ideje frissül |
| T-MIG-01 | A | – | Migrációk üres adatbázison és egy korábbi verziós adatbázison | A séma a várt; az adatok megmaradnak; a `pre-migration` másolat létrejön |
| T-MIG-02 | A | – | Hibás migráció | Visszagörgetés, az adatbázis változatlan, a szerver hibával kilép |

### 4.9 Futtatás, biztonság, megjelenés (S-60 … S-62)

| ID | Szint | Story | Eset | Elvárt eredmény |
|---|---|---|---|---|
| T-SEC-01 | A | S-61/EF1 | A szerver kötési címe | Csak `127.0.0.1` (a konfigurációban más cím megadása hibát ad) |
| T-SEC-02 | A | S-61/EF2 | `Host: evil.example:4747` | `403` |
| T-SEC-03 | A | S-61 | Módosító kérés idegen `Origin`-nel | `403` |
| T-SEC-04 | E | S-23 | `<script>` és HTML a megjegyzésben és a setnévben | Szövegként jelenik meg, nem fut le |
| T-UI-01 | E | S-62/EF1 | Playwright `colorScheme: dark` és `light` | A megfelelő téma; rendszerváltáskor automatikusan vált |
| T-UI-02 | E | S-62/EF2 | Kapcsoló Sötétre, újratöltés | Sötét marad |
| T-UI-03 | V | S-62/EF3 | axe ellenőrzés dashboardon, listán, űrlapon mindkét témában | Nincs `serious` vagy `critical` hiba, a kontraszt AA |
| T-UI-04 | V | S-62/EF4 | Stílus-tiltólista: a lefordított CSS-ben `linear-gradient`, `radial-gradient`, `backdrop-filter`; a felület szövegében emoji | Nem fordul elő (CI szkript) |
| T-UI-05 | V | S-62 | Képernyőképek: dashboard, rács, táblázat, panel, űrlap × világos/sötét | Változás esetén a PR-ben jóváhagyandó |
| T-UI-06 | E | 7.2 | Billentyűzetes bejárás: fő folyamatok egér nélkül (keresés, szűrés, jelölés, új kártya) | Elvégezhető, a fókusz mindig látható |
| T-UI-07 | U | 7.2 | Minden felületi szöveg a `hu.ts`-ből jön | A komponensekben nincs beégetett felhasználói szöveg (ESLint szabály) |

#### Telepítés és automatikus indítás (S-60, S-61; M7)

| ID | Szint | Story | Eset | Elvárt eredmény |
|---|---|---|---|---|
| T-INS-01 | I | S-60 | `install.sh --yes --excel <fixture> --backup-dir <mappa>` | Import 43 kártya, a `config.json`-ban a `backupDir` |
| T-INS-02 | I | S-60, K-01 | Ismételt `install.sh` | A kártyák száma nem változik, az import kimarad |
| T-INS-03 | I | S-60/EF1 | Telepítés LaunchAgenttel (macOS) | A plist érvényes (`plutil -lint`), be van töltve, a health 30 mp-en belül ok, a próbamentés és a napló elkészül |
| T-INS-04 | I | S-60 | Szerver indítása `GMS_LOG_DIR`-rel | `/api/health` ok, a `gms.log` létrejön |
| T-INS-05 | I | S-61 | A futó LaunchAgent szerver | Csak `127.0.0.1:4747`-en hallgat (`lsof`), idegen `Host` fejléc: `403` |
| T-INS-06 | I | S-60/EF2 | A szerverfolyamat `kill`-je | 30 mp-en belül új folyamat válaszol |
| T-INS-07 | I | S-60 | `update.sh --no-pull --skip-build` | Helyi másolat (`gms.sqlite.pre-update-*`), a kártyák száma változatlan, a szerver fut |
| T-INS-08 | I | S-60 | `uninstall.sh` | A szerver leáll, a plist törlődik, az adatbázis megmarad |
| T-INS-10 | U | S-60 | LaunchAgent plist kitöltése | Címke, Node út, `main.js`, adat- és naplómappa; `RunAtLoad`, `KeepAlive`, `ThrottleInterval = 10`; XML-escape; relatív út hiba |
| T-INS-11 | U | 9.1 | Naponta forgatott napló | Napváltáskor `gms-ÉÉÉÉ-HH-NN.log`, 14 napnál régebbi törlődik, indításkor a régi `gms.log` elforgatódik |
| T-INS-12 | A | S-60 | `npm run health` | Futó szervernél összesítő (kártyák, képek, mentés, figyelmeztetések), nem futónál 1-es kód |
| T-INS-13 | A | S-60 | `npm run ops -- config / card-count / snapshot / launch-agent` | A `config.json` többi mezője megmarad; helyes kártyaszám; online másolat; plist fájlba |
| T-INS-14 | A | K-01 | `import --if-empty` nem üres adatbázison | 0-s kód, nincs változás |

### 4.10 Teljesítmény

| ID | Szint | Eset | Elvárt eredmény |
|---|---|---|---|
| T-PRF-01 | P | Szűrés + keresés + rendezés 400 kártyán | < 5 ms (medián, Vitest bench) |
| T-PRF-02 | P | Ugyanez 5000 kártyán | < 30 ms |
| T-PRF-03 | P | `/api/cards` és `/api/stats` 400 kártyánál | < 50 ms |
| T-PRF-04 | E | Első betöltés a dashboardig (helyi szerver) | < 1 s |
| T-PRF-05 | E | Jelölés kattintástól a látható változásig | < 100 ms |

### 4.11 Bővítések az első kiadás után (S-17, S-18, S-25, S-34, S-44, S-45, S-63 … S-71)

A tesztek a megadott fájlban, a leírt néven vannak (a régebbi tesztekkel ellentétben nem mindegyik nevében szerepel a T- azonosító; a „Hol” oszlop alapján kereshetők).

| ID | Szint | Story | Eset | Elvárt eredmény | Hol |
|---|---|---|---|---|---|
| T-SET-01 | U | S-17/EF3 | Setkód szűrő több kóddal és kód nélküli lappal | VAGY kapcsolat, a kód nélküli lapok külön értéken | `shared/test/card-query.test.ts` |
| T-SET-02 | C | S-17/EF1-4 | Setkód szűrő a felületen | A kód mellett a setnév, címke, URL `setkod=`; a kód a kártyán a szám előtt | `web/test/cards.test.tsx` |
| T-SET-03 | C | S-11/EF2, S-17/EF2 | Táblázat oszlopai | Úton és Setkód oszlop, nyelv teljes névvel | `web/test/cards.test.tsx` (S-11) |
| T-FAC-01 | C | S-18/EF1-2 | Egymásra ható szűrők | A lehetőségek a többi szűrőhöz igazodnak, a kiválasztott érték megmarad | `web/test/cards.test.tsx` |
| T-OTW-01 | A | S-25/EF1,4,5 | `PUT /on-the-way`, majd `PUT /owned` | Idempotens; a statisztika és az export látja; a megvan törli; megvan lapra 400 | `server/test/owned.test.ts` |
| T-OTW-02 | A | S-25/EF4 | Szerkesztésből megvanra állított lap | Elveszti az úton jelölést, egyébként megmarad | `server/test/owned.test.ts` |
| T-OTW-03 | U | S-25/EF2-3 | Háromállású úton szűrő (`onTheWay`: mind / csak / nem, `uton=igen/nem`) | Az úton lévők a hiányzók része; a „csak úton” csak őket, a „nem úton” az összes többit adja, az állapotszűrővel ÉS kapcsolatban; a régi `allapot=uton` és `uton=1` „csak úton” | `shared/test/card-query.test.ts` |
| T-OTW-04 | C | S-25/EF1-3 | Jelölés rácsról, panelről, táblázatból | A megvan törli, az Úton szűrő és a darabszám követi; megvan lapnál a panelen nincs kapcsoló | `web/test/cards.test.tsx` |
| T-OTW-05 | E | S-25 | Jelölés a rácson, Úton szűrő, visszavonás | Működik böngészőben | `e2e/cards.spec.ts` |
| T-OTW-06 | A | S-25/EF5 | Migrációk üres adatbázison | A `002_on_the_way` és `003_tcgcollector` is lefut (a meglévő adatbázis migrációját és a `pre-migration` másolatot a T-MIG-01 fedi) | `server/test/migrate.test.ts` |
| T-OTW-07 | C | S-25/EF2 | Áttekintő úton lévő lapokkal | „… hiányzik, ebből N úton” | `web/test/app.test.tsx` |
| T-DON-01 | C | S-34/EF1-2 | Áttekintő | Megvan / összes, százalék, bontások; a sávok a hiányzó lapokra vezetnek | `web/test/app.test.tsx` |
| T-STR-01 | U | S-34/EF3 | Képsáv választása | Csak képes kártyák, legfeljebb 15, ismétlés nélkül; ugyanarra a magra ugyanaz, másikra más; kevés képnél annyi, amennyi van | `web/test/card-strip.test.ts` |
| T-PLH-01 | C | S-42/EF3 | Kép nélküli kártya | Szürke figura; nagy nézetben a névvel és a számmal | `web/test/images.test.tsx` |
| T-SRC2-01 | A | S-44/EF1 | TCGdex közvetlen keresés setkód + szám alapján | Kis-/nagybetű mindegy; kép nélküli lapnál tartalék nyelv; ha nincs lap, a sorszám szerinti lista | `server/test/images.test.ts`, `image-sources.test.ts` |
| T-SRC2-02 | A | S-44/EF1 | Ázsiai, koreai és Limitless forrás álszerverrel | Helyi névvel keres, szám és set alapján választ; a koreai és Limitless kép címe a setkódból és a számból | `server/test/image-sources.test.ts` |
| T-SRC2-03 | A | S-44/EF2 | Egy forrás hibát ad | A következő forrás ugyanazon a nyelven még fut | `server/test/images.test.ts` |
| T-MIMG-01 | A | S-45/EF1,3 | Feltöltött fájl | Pontos kép a kártya nyelvén, a régi fájl törlődik | `server/test/manual-image.test.ts` |
| T-MIMG-02 | A | S-45/EF2 | Képlink; hibás link, letöltési hiba, nem kép | A szerver letölti; egyébként érthető hiba | `server/test/manual-image.test.ts` |
| T-MIMG-03 | A | S-45 | Ismeretlen kártya, idegen Origin | 404, illetve elutasítva | `server/test/manual-image.test.ts` |
| T-MIMG-04 | C | S-45/EF1 | Saját kép a panelen | Link mentése, hibaüzenet, fájl feltöltése | `web/test/images.test.tsx` |
| T-PKM-01 | U | S-63/EF4 | Beépített névlista | 1025 Pokémon, angol és ázsiai nevekkel | `server/test/pokemon.test.ts` |
| T-PKM-02 | U | S-63/EF6 | Könyvjelző szövege és lapoldal feldolgozása | Régió, variánsok, név, set, szám, setkód, legnagyobb kép; hibás vagy idegen szövegre hiba; a könyvjelző érvényes JavaScript | `server/test/pokemon.test.ts` |
| T-PKM-03 | U | S-63/EF8-9 | Felvételi terv | Nemzetközi lap → 6 nyelv; variánsok a meglévő nyomási változatokra | `server/test/pokemon.test.ts` |
| T-PKM-04 | A | S-63/EF5-7,10 | Előnézet és felvétel álszerverrel | Hibák és összesítés; setkód, sorok, képek; a képgyűjtő addig vár; hálózati hibánál semmi nem kerül be | `server/test/pokemon.test.ts` |
| T-PKM-05 | E | S-63/EF4-6 | Új Pokémon oldal | Névkiegészítés, ellenőrzés, előnézet; ismeretlen név és már felvett Pokémon | `e2e/pokemon.spec.ts` |
| T-PKM-06 | A | S-63/EF10 | Kézzel felvett sor képe a felvett TCGcollector lapokból | Pokémon, szám és set(kód) alapján, régiónként | `server/test/pokemon.test.ts` |
| T-PDEL-01 | A | S-65/EF2 | Megerősítés nélkül, ismeretlen névvel | Nem töröl | `server/test/pokemon.test.ts` |
| T-PDEL-02 | A | S-65/EF3 | A mentés nem sikerül | Semmit nem töröl, megmondja az okát | `server/test/pokemon.test.ts` |
| T-PDEL-03 | A | S-65/EF4 | Sikeres mentés után | A Pokémon összes lapja és képe törlődik | `server/test/pokemon.test.ts` |
| T-PDEL-04 | E | S-65/EF1-3 | Két megerősítés a felületen, mentési mappa nélkül | Hibaüzenet, nem töröl | `e2e/pokemon.spec.ts` |
| T-REN-01 | A | S-66/EF4 | `ops rename` próbafuttatás | Kiszámolja, nem ír | `server/test/renames.test.ts` |
| T-REN-02 | A | S-66/EF1,3 | Pokémon beolvasztás | Átnevezve, a „megvan” és a kép marad, az azonosító frissül | `server/test/renames.test.ts` |
| T-REN-03 | A | S-66/EF2 | Setnév és setkód átnevezés, HTML-entitás | Átnevezve, a nem szereplő értékek jelezve | `server/test/renames.test.ts` |
| T-REN-04 | A | S-66/EF4 | Ütközés, hibás fájl | Semmi sem változik, érthető hiba | `server/test/renames.test.ts` |
| T-BND-01 | U | S-67/EF3 | Nemzetközi blokk | Setek időrendben, lapszám, nyomási változat, nyelvek rögzített sorrendben | `shared/test/binder.test.ts` |
| T-BND-02 | U | S-67/EF4 | Ázsiai blokkok | A nemzetközi után, nyelvenként, saját időrendben; thai és hagyományos kínai a japán dátummal | `shared/test/binder.test.ts` |
| T-BND-03 | U | S-67/EF5 | Promók és dátum nélküli setek | Promó a blokk végén, utána a dátum nélküliek jelölve | `shared/test/binder.test.ts` |
| T-BND-04 | U | S-67/EF2 | Lechonk és Oinkologne | Egyben, lapszám szerint keveredik | `shared/test/binder.test.ts` |
| T-BND-05 | U | S-67/EF1,6 | Oldalak | 12 zseb, az utolsó üres zsebekkel; folyamatos és blokkonként új oldal | `shared/test/binder.test.ts` |
| T-BND-06 | U | S-67 | Dátumtábla keresése | Kód kötőjel és kis-nagybetű nélkül, utána setnév, végül más régió; ismeretlenre `null` | `shared/test/binder.test.ts` |
| T-BND-07 | E | S-67/EF1,3,7-9 | Binder oldal böngészőben | 3 × 4 oldal, lapozás, oldalszám; a nemzetközi blokk elöl; a Pokémon-választó külön bindert épít; nyelvszűrő a valódi oldalszámmal; axe | `e2e/binder.spec.ts` |
| T-HDR-01 | C | S-71/EF1-3 | Fejléc | Logó (SVG), „GMS @ Pallr v0.1.0” a health verziójából, „GMS Áttekintés”, „GMS Kártyák”, „MS Áttekintés” és „MS Kártyák” menü | `web/test/app.test.tsx` |
| T-FAV-01 | E | S-68 | Böngésző-ikon és fülcím | Az ikon linkjei és a fülcím az `appTitle` | `e2e/dashboard.spec.ts` |
| T-TXT-01 | U | S-69/EF3-5,7 | Szöveg előállítása | Fejléc (dátum, darabszámok, szűrők), soronként egy kártya ` | ` elválasztóval, setkód nélkül nincs zárójel, a megjegyzés nincs benne; a sorrend a bemeneté; biztonságos fájlnév | `shared/test/text-export.test.ts` |
| T-TXT-02 | C | S-69/EF1-2,6 | „Másolás szövegként” és „TXT” a felületen | A vágólapra csak a szűrt, látható kártyák kerülnek, a szűrők a fejlécben; értesítés; a TXT a szűrőkből képzett néven töltődik le | `web/test/cards.test.tsx` |
| T-SRT-04 | U | S-70/EF1-2,4 | Táblázat-oszlopok szerinti rendezés | Megvan, úton, setkód, finish, megjegyzés mindkét irányban; URL-kulcsok oda-vissza | `shared/test/card-query.test.ts` |
| T-SRT-06 | U | S-15/EF5 | Megjelenési dátum szerinti rendezés | Legrégebbi elöl / legújabb elöl; dátum nélküli szett mindig a végén; URL-kulcs `rendezes=megjelenes` | `shared/test/card-query.test.ts` |
| T-SRT-05 | C | S-70/EF2-3 | Fejlécre kattintás | Növekvő, majd csökkenő, másik oszlop újra növekvő; `aria-sort`; az URL követi | `web/test/cards.test.tsx` |
| T-TXT-03 | E | S-69/EF1,7 | TXT letöltés böngészőben | Letöltődik, a fájlnév `GMS-hianylista-ÉÉÉÉ-HH-NN.txt` | `e2e/export.spec.ts` |

### 4.13 Docker konténer (S-78)

| ID | Szint | Story | Eset | Elvárt eredmény | Hol |
|---|---|---|---|---|---|
| T-DCK-01 | U | S-78/EF4 | `GMS_HOST`, `GMS_ALLOWED_HOSTS`, `GMS_BACKUP_DIR` környezeti változók | `0.0.0.0` elfogadott, más cím (pl. `10.0.0.5`) `ConfigError`; a lista kisbetűsítve; a `GMS_BACKUP_DIR` felülírja a `config.json`-t; a `config.json` `host` mezője továbbra sem engedett | `server/test/config.test.ts` |
| T-DCK-02 | U | S-78/EF4, S-61 | Host-ellenőrzés (`isHostAllowed`) | Loopback mindig; listaelem pontos `név:port` vagy portnélküli `név` egyezéssel; idegen `Host` tiltott; `null` lista minden `Host`-ot enged | `server/test/api.test.ts` |
| T-DCK-03 | I | S-78/EF1-3 | Image build, indítás, újraindítás (kézi és CI) | Az image felépül, a konténer `healthy`, nem root (uid 1000), `200` a `GMS_ALLOWED_HOSTS` címen, `403` idegen `Host`-ra, az adat az újraindítás után megmarad, az imageben nincs `*.sqlite`/`*.xlsx` | `.github/workflows/docker.yml` (smoke) |
| T-DCK-04 | V | S-78/EF1 | Többarchitektúrás publikálás | `ghcr.io/pcsepregi/gms:latest` manifest amd64 és arm64 változattal | `docker.yml` (publish, `main`-re) |
| ET-17 | NAS | S-78/EF2, EF5 | Stack Portainerből, adatmigráció a Macről | A kártyaszám egyezik a Mac-ével; „Mentés most” siker; a böngészés a belső hálózatról megy, az internetről nem érhető el | kézi (Pali, NAS) |

### 4.12 MS (Masterset) (S-72 … S-77)

| ID | Szint | Story | Eset | Elvárt eredmény | Hol |
|---|---|---|---|---|---|
| T-MS-01 | U | S-74/EF2-3 | Set-könyvjelző szövege | Set, lapok, régió, variánsok; nem nemzetközi régió jelölve; hibás és Pokémon-könyvjelzős szöveg elutasítva; a könyvjelző érvényes JavaScript | `server/test/masterset.test.ts` |
| T-MS-02 | A | S-74/EF2-3,6 | Előnézet | Összesítés, új nyomási változatok, becsült idő; hibák 400-zal; semmi nem kerül be | `server/test/masterset.test.ts` |
| T-MS-03 | A | S-74/EF4-5, S-72/EF5 | Felvétel | Szettkód, sorok variánsonként, a TCGcollector-gyűjteményben meglévő variánsok „megvan” állapotban (előnézet: `ownedRows`), `ms…` képek, a GMS lapjai, keresési listái és számai változatlanok | `server/test/masterset.test.ts` |
| T-MS-04 | A | S-73/EF4,6 | Azonos nevű lap a két gyűjteményben | Külön sor, külön megvan; MS-ben duplikátum 409 | `server/test/masterset.test.ts` |
| T-MS-05 | A | S-74/EF6-7 | Már felvett set; hálózati hiba | 409; hiba esetén semmi nem kerül be | `server/test/masterset.test.ts` |
| T-MS-06 | A | S-73/EF3,5, S-72/EF5 | Jelölés, szerkesztés, törlés, statisztika, export | Az MS végpontjai csak az MS-t érintik; `MS-export…` fájlnév; képfájl törlődik | `server/test/masterset.test.ts` |
| T-MS-07 | A | S-73/EF3 | Kép újrakeresése | A TCGcollector lap oldaláról újra letölt; ismeretlen azonosítóra 404 | `server/test/masterset.test.ts` |
| T-MS-08 | A | S-75/EF2-4 | Set törlése | Megerősítés nélkül nem töröl; mentés után törli a lapokat, képeket; sikertelen mentésnél semmi; újra felvehető | `server/test/masterset.test.ts` |
| T-MS-09 | A | S-76/EF1-2 | Napi mentés | SQLite, `gms-…xlsx` és `gms-ms-…xlsx` | `server/test/export-backup.test.ts` |
| T-MS-10 | A | S-72 | Migráció | A `004_masterset` lefut, `ms_card` és `ms_set` létrejön | `server/test/migrate.test.ts` |
| T-MS-UI-01 | C | S-72/EF2-4 | MS Áttekintés | Az MS API-t használja, nyelv- és Pokémon-blokk nélkül, a linkek az MS listára visznek; üres MS: „Set felvétele” | `web/test/ms.test.tsx` |
| T-MS-UI-02 | C | S-73/EF1-3 | MS Kártyák | MS API, „Kártya neve” szűrő, nincs nyelv szűrő, „Új set” gomb, a jelölés az MS végpontra megy | `web/test/ms.test.tsx` |
| T-MS-UI-03 | C | S-74, S-75 | Setek oldal | Könyvjelző, setlista link, előnézet beillesztés után, felvett setek listája | `web/test/ms.test.tsx` |
| T-MS-E2E-01 | E | S-72…S-74 | MS böngészőben | Áttekintés, külön lista (a GMS-ben nincs MS lap), jelölés, set előnézet, axe | `e2e/ms.spec.ts` |
| T-MS-TIER-01 | U | S-77/EF1 | Szint számítás | Base / Master / Grand szabály, promó (egyetlen master set, a stamp is Master, `promo` jelző a set statisztikán), nyomási változat Grand jelölése, kumulatív haladás, szűrők és URL | `shared/test/ms-tiers.test.ts` |
| T-MS-TIER-02 | A | S-77/EF2,5 | Szintek az API-ban | Áttekintés szintenként; a nyomási változat Grand jelölése átrendez; új változat alapértelmezése (trigger); 404 ismeretlen változatra; a 005 migráció a meglévőkre is alapértelmezést állít | `server/test/masterset.test.ts`, `server/test/migrate.test.ts` |
| T-MS-TIER-03 | C | S-77/EF2-6 | Szintek a felületen | „Szintek” blokk setenként három gyűrűvel (promó setnél egyetlen „Master set” gyűrűvel), hiányzó lapokra mutató link; a 100%-os szint gyűrűje zöld; a főkör jelmagyarázatában „Megvan”; szint szűrő chippel és táblázat oszloppal; GMS-ben nincs szint szűrő; Beállításokban átállítható | `web/test/ms.test.tsx`, `web/test/editing.test.tsx` |
| T-MS-SYNC-01 | A | S-80/EF2-7 | Set szinkron | Előnézet: új, változatlan és eltűnt sorok, semmi nem változik; másik set / üres adat 400, ismeretlen set 404; szinkron: csak az új sorok kerülnek be (kép, szettkód, „megvan” a gyűjteményből), a meglévő sor megjegyzése és állapota változatlan, az eltűnt sor megmarad, második futás 400; eltűnt sor törlése megerősítés nélkül 400, sikertelen mentésnél semmi, sikeres mentés után törlődik | `server/test/masterset.test.ts` |
| T-MS-SYNC-UI-01 | C | S-80/EF1-3,5 | Szinkron a Beállításokban | Setlista „Szinkronizálás” gombbal, set-link, előnézet beillesztés után, az eltűnt sor törlése csak az Igen megerősítés után hív API-t | `web/test/ms.test.tsx` |
| T-MS-ERA-01 | U | S-77/EF8 | Éra és setsorrend | kód → éra, promó név az éra nevével, setek sorrendje (újabb éra, friss set elöl, promó az éra végén), statisztika sorrendje | `shared/test/eras.test.ts` |
| T-MS-ERA-02 | A | S-77/EF8 | Promó set neve | felvételkor „Scarlet & Violet Promo”, a meglévő „Promo” set indításkor átnevezése (idempotens) | `server/test/masterset.test.ts` |
| T-MS-ERA-03 | C | S-77/EF8 | Éra szerinti csoportok | az Áttekintésen éra-fejlécek, újabb éra elöl | `web/test/ms.test.tsx` |
| T-MS-ERA-04 | U, C | S-77/EF9 | 30th Celebration | egyetlen master set (egy gyűrű), a set logója mellett a Pikachu-logó | `shared/test/ms-tiers.test.ts`, `web/test/ms.test.tsx` |
| T-MS-IMP-07 | A, U | S-72 | Setkód az importnál | a setkódot a többi lap pótolja és nincs figyelmeztetés; csak akkor van, ha egyik lapról sem olvasható; „… Promos No. 500” cím setneve; a régi „… Promos No.” sor visszajavítása | `server/test/masterset.test.ts`, `server/test/pokemon.test.ts` |
| T-MS-LOGO-01 | U, A | S-77/EF2, EF7 | Set-logó | `og:image` elfogadása csak a TCGcollector képtárából; felvételkor letöltés és eltárolás (átlátszó, max. 480 px), kiszolgálás, statisztika és setlista URL, törléskor törlés; a könyvjelző logó-URL-je alapján a set-oldal nélkül is letölt; köztes oldalnál újrapróbál; logó hiányában a felvétel sikeres, a pótlás (`/api/ms/sets/logos`) letölti; az Áttekintés egyszer kéri a pótlást (`web/test/ms.test.tsx`) | `server/test/masterset.test.ts` |
| ET-18 | NAS | S-80 | Szinkron valódi setnél | Egy felvett setnél a „GMS set” könyvjelzővel a beillesztés előnézete helyes (új / eltűnt sorok), az új lapok felvétele lefut, a meglévő állapotok változatlanok | kézi (Pali) |
| ET-16 | Mac | S-74 | Az első valódi set felvétele a Macen | A hat kezdő set felvehető a „GMS set” könyvjelzővel; a képek letöltődnek | kézi |

## 5. Telepítési és éles ellenőrzőlista (ET)

Ezeket a projekt végzi el Pali Macjén (Remote Control munkamenetben), az első telepítéskor és — ahol jelölve — minden frissítéskor. Az eredmény a telepítési PR-be vagy a szálba kerül.

| ID | Mikor | Lépés | Elvárt eredmény |
|---|---|---|---|
| ET-01 | Első telepítés | Import Pali valódi Exceléből | Összesítő: **376 sor, 210 megvan, 166 hiányzik**; nyelvenkénti számok egyeznek az Excel MASTER SET lapjával (szűrővel megszámolva) |
| ET-02 | Első telepítés | 10 véletlen kártya összevetése az Excellel | Minden mező és a megjegyzés a leképezés szerint |
| ET-03 | Első telepítés | Képgyűjtés befejezése | A pontos / tartalék / nincs kép darabszámok rögzítve a `docs/operations.md`-ben; 10 véletlen pontos képet szemmel ellenőrzünk |
| ET-04 | Mindig | `http://127.0.0.1:4747` megnyitása | A dashboard betölt, `/api/health` ok |
| ET-05 | Első telepítés | Mac újraindítása, bejelentkezés | Az app külön teendő nélkül elérhető |
| ET-06 | Első telepítés | A szerverfolyamat leállítása (`kill`) | 30 mp-en belül újra fut |
| ET-07 | Első telepítés | Elérés a Mac helyi hálózati IP-címéről egy másik eszközről | Nem érhető el |
| ET-08 | Mindig | Kézi mentés a Beállításokból | A fájlok megjelennek a OneDrive `GMS` mappájában; macOS jogosultságkérés nem blokkol |
| ET-09 | Első telepítés | Másnapi ellenőrzés | Automatikus napi mentés elkészült |
| ET-10 | Első telepítés | Visszaállítás próba egy tesztmásolaton | A dokumentált lépésekkel működik |
| ET-11 | Mindig | Frissítés `update.sh`-val | Előtte mentés készül, migrációk lefutnak, a kártyák száma nem változik |
| ET-12 | Első telepítés | Kinézet átnézése Safariban, világos és sötét módban | Pali jóváhagyja ("nem AI-szagú") |
| ET-13 | Frissítéskor, ha a PR kéri | Utólagos lépések az `update.sh` után (pl. `ops rename --apply`, `ops images-retry`) | A parancs kimenete a szálba kerül; a kártyák száma és az állapotok a vártak |
| ET-14 | Első használat (#21) | Valódi Pokémon felvétele a GMS könyvjelzővel a TCGcollectorból | Az előnézet egyezik az oldal lapjaival; a felvétel után a lapok és képek megjelennek. **Még nem volt próba** (2026-11-28) |
| ET-15 | Első használat (#22) | Binder nézet a valódi gyűjteményen | Nincs „Nincs dátum” figyelmeztetés a várt seteken kívül (jelenleg csak a ZHS SV-P1C); Pali jóváhagyja a sorrendet |

## 6. CI folyamat

GitHub Actions minden PR-en és a `main`-re kerüléskor:

1. `npm ci`
2. `npm run lint` (ESLint, Prettier ellenőrzés, a T-EXT-02, T-UI-04 és T-UI-07 szkriptek)
3. `npm run typecheck`
4. `npm test` (egység, API, komponens; lefedettségi küszöbökkel)
5. `npm run build`
5a. `shellcheck -x scripts/*.sh` és `scripts/smoke-install.sh` (Ubuntu: `--no-launchd`; macOS: valódi LaunchAgenttel, T-INS-01…08)
6. `npm run e2e` (Playwright, Chromium és WebKit, `--trace off`; hiba esetén a hibás teszt nyomkövetéssel újrafut)
7. `npm run bench` (teljesítményküszöbök)
8. Külön `docker.yml` workflow: Docker image build és füstteszt a PR-eken (T-DCK-03), amd64 + arm64 publikálás a `main`-re (T-DCK-04)

Futtatókörnyezet: `ubuntu-latest` minden lépésre, valamint `macos-latest` a 4–5. lépésre (a natív modulok és az útvonalkezelés miatt). A PR csak zöld CI-vel kerül a `main`-re.

## 7. Hibakezelés és regresszió

- Minden talált hibához először elbukó teszt készül (a story azonosítójával, ha van), utána a javítás ugyanabban a PR-ben.
- Az éles ellenőrzőlistán talált hiba GitHub issue-ként kerül rögzítésre, és a javítás előtt automatizált teszt készül rá, ha lehetséges.

## 8. Lefedettségi mátrix

| Story | Tesztek |
|---|---|
| S-01 | T-IMP-01…10, ET-01, ET-02 |
| S-02 | T-IMP-11, T-IMP-12, ET-01 |
| S-10 | T-LST-01…04 |
| S-11 | T-LST-05 |
| S-12 | T-SRC-01…07 |
| S-13 | T-FLT-01…03 |
| S-14 | T-FLT-04 |
| S-15 | T-SRT-01…03, T-SRT-06 |
| S-16 | T-URL-01, T-URL-02 |
| S-17 | T-SET-01…03 |
| S-18 | T-FAC-01 |
| S-20 | T-OWN-01…06 |
| S-21 | T-CRD-01…06 |
| S-22 | T-DUP-01…04 |
| S-23 | T-EDT-01…04, T-SEC-04 |
| S-24 | T-DEL-01…03 |
| S-25 | T-OTW-01…07 |
| S-30 | T-DSH-01, T-DSH-02 |
| S-31 | T-DSH-01, T-DSH-03, T-DSH-08 |
| S-32 | T-DSH-04, T-DSH-05 |
| S-33 | T-DSH-06, T-DSH-07 |
| S-34 | T-DON-01, T-STR-01 |
| S-40 | T-IMP-13, T-IMG-01, T-IMG-05…08, T-IMG-12, T-IMG-13, ET-03 |
| S-41 | T-IMG-04, T-IMG-09 |
| S-42 | T-IMG-02, T-IMG-03, T-IMG-10, T-PLH-01 |
| S-43 | T-IMG-11 |
| S-44 | T-SRC2-01…03 |
| S-45 | T-MIMG-01…04 |
| S-50 | T-EXP-01…03, T-EXP-06 |
| S-51 | T-EXP-03…05 |
| S-52 | T-BAK-01…05, ET-09 |
| S-53 | T-BAK-06, T-BAK-07 |
| S-54 | T-BAK-08, ET-10 |
| S-55 | T-BAK-09, ET-08 |
| S-60 | T-INS-01…14, ET-04, ET-05, ET-06, ET-11, ET-13 |
| S-61 | T-SEC-01…03, T-INS-05, ET-07 |
| S-62 | T-UI-01…05, ET-12 |
| S-63 | T-EXT-01, T-EXT-02, T-PKM-01…06, ET-14 |
| S-64 | T-FIN-01 |
| S-65 | T-PDEL-01…04 |
| S-66 | T-REN-01…04 |
| S-67 | T-BND-01…07, ET-15 |
| S-68 | T-FAV-01 |
| S-71 | T-HDR-01 |
| S-69 | T-TXT-01…03 |
| S-70 | T-SRT-04, T-SRT-05 |
| S-72 | T-MS-03, T-MS-10, T-MS-IMP-07, T-MS-UI-01, T-MS-E2E-01 |
| S-73 | T-MS-04, T-MS-06, T-MS-07, T-MS-UI-02 |
| S-74 | T-MS-01, T-MS-02, T-MS-03, T-MS-05, T-MS-UI-03, T-MS-E2E-01, ET-16 |
| S-75 | T-MS-08, T-MS-UI-03 |
| S-76 | T-MS-09 |
| S-80 | T-MS-SYNC-01, T-MS-SYNC-UI-01, ET-18 |
| S-77 | T-MS-TIER-01, T-MS-TIER-02, T-MS-TIER-03, T-MS-ERA-01, T-MS-ERA-02, T-MS-ERA-03, T-MS-ERA-04, T-MS-LOGO-01 |
| S-78 | T-DCK-01…04, ET-17 |
| S-79 | T-MOB-01…07 |

## 9. Mobil nézet tesztjei (K-20)

Playwright „mobile” projekt, 390 × 844, érintéssel (`e2e/mobile.spec.ts`; az asztali projekt ezt kihagyja). T-MOB-01 egyik oldalon sincs vízszintes kicsúszás (9 oldal); T-MOB-02 alsó tabsáv GMS és MS módban, a váltó; T-MOB-03 szűrő alsó lap, élő találatszám, chip; T-MOB-04 sorlista, megvan jelölés, részletek teljes képernyőn; T-MOB-05 Továbbiak lap; T-MOB-06 a Binder 3 oszlopos; T-MOB-07 axe a Kártyák oldalon. A mostani asztali tesztek (1280 px) változatlanok.
