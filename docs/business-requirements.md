# GMS – Lechonk & Oinkologne Grand Master Set webapp

**Üzleti igény (Business Requirements)**

| | |
|---|---|
| Tulajdonos | Pali |
| Verzió | 1.4 (a 2026-11-28-i bővítésekkel, az MS-sel, a NAS-os konténerrel, a mobil nézettel és az MS set szinkronnal) |
| Dátum | 2026-11-30 (első változat: 2026-11-27) |
| Állapot | Megvalósítva, a Macen fut |

### Változások az 1.0-hoz képest

Az első kiadás után Pali által kért és megvalósított bővítések. Mindegyik szerepel a követelmények között (K-…), a [user storykban](user-stories.md), a [technikai specifikációban](technical-spec.md) és a [tesztspecifikációban](test-spec.md).

| Bővítés | Követelmény | PR |
|---|---|---|
| Teljes nyelvnevek, szürke helyettesítő figura, kördiagramos áttekintő | K-02, K-03, K-07 | #12 |
| Setkód megjelenítése és szűrője, angol setnevek, az „Oinkologne ex” az Oinkologne alá | K-03, K-04, K-15 | #13 |
| 15 véletlen kártyakép sávja az áttekintőn | K-02 | #13 |
| Több képforrás (közvetlen setkódos keresés, ázsiai és koreai hivatalos adatbázis, Limitless), Kép újrakeresése | K-07 | #14, #16, #17 |
| Saját kártyakép: feltöltés, képlink, vágólap | K-07 | #15 |
| Ultra Ball stílusú böngésző-ikon, fülcím | K-14 | #18 |
| Fejléc: logó, „GMS @ Pallr v<verzió>” felirat, „GMS Áttekintés” / „GMS Kártyák” menü | K-16 | #29 |
| Egymásra ható szűrők | K-04 | #19 |
| „Úton” állapot | K-11 | #20 |
| Új Pokémon felvétele a TCGcollectorból, Pokémon törlése | K-10, K-13 | #21 |
| Binder nézet, Pokémon-választó külön binderrel | K-12 | #22, #23 |
| Szűrt lista szöveges exportja (vágólapra másolás, TXT) | K-08 | #26 |
| Önálló „Úton” szűrő (legördülő); a táblázat oszlopfejlécre kattintva rendezhető | K-04, K-11 | #27, #28 |
| MS (Masterset): angol set-masterset-ek külön gyűjteményként, „MS Áttekintés” és „MS Kártyák” menü | K-17 | #31 |
| MS szintek: Base szint, Master szint, Grand Master szint setenként; szint szűrő, Beállításokban szerkeszthető Grand Master lista | K-18 | ms-szintek PR |
| Docker konténer a NAS-ra (Portainer), image a ghcr.io-n | K-19, 7.1 | feature/docker-container |
| Mobil nézet (telefon): alsó tabsáv, szűrő alsó lap, sorlista, teljes képernyős részletek, 3 oszlopos Binder | K-20 | #46 |
| MS set szinkronizálása a TCGcollectorral (Beállítások): új lapok azonnali felvétele, eltűnt lapok csak megerősítéssel | K-21 | feature/ms-set-sync |

---

## 1. Háttér

Pali a Lechonk és Oinkologne Pokémon TCG kártyák teljes ("master set") gyűjteményét építi, minden nyelven és minden nyomási változatban. A gyűjteményt jelenleg egy Excel munkafüzet tartja nyilván (`LECHONK_OINKOLOGNE_MASTER_DATABASE_FINAL_MASTER.xlsx`), amely:

- kb. 376 kártyasort tartalmaz 13 nyelven (angol, francia, német, olasz, spanyol, latin-amerikai spanyol, portugál, japán, koreai, egyszerűsített kínai, hagyományos kínai, thai, indonéz),
- egy dashboard lapon nyelvenkénti készültséget mutat (jelenleg kb. 56%),
- egy variáns-szótárt tartalmaz a nyomási változatok (finish) jelentésével,
- egy hiánylistát (kutatási teendőket) is vezet.

Az Excel kezelése nehézkes, nem látványos, és nincsenek benne a kártyák képei.

## 2. Cél

Egy **egyszerű, szép, gyorsan használható webapp**, amely Pali MacBookján fut, és amely **átveszi az Excel szerepét: az app lesz a master set egyetlen hiteles forrása.** Az Excel az első betöltés után nem folytatódik.

### Sikerkritériumok

- Pali a gyűjteménye állapotát (mi van meg, mi hiányzik) az appban követi, az Excelt többé nem nyitja meg.
- Egy lap "megvan" jelölése vagy egy új lap felvétele néhány másodperc alatt elvégezhető.
- A dashboard egy pillantással megmutatja, hol tart a gyűjtés.
- Adatvesztés nem fordulhat elő (napi mentés).

## 3. Felhasználó

Egyetlen felhasználó: **Pali**, a saját MacBookján, böngészőből. Nincs regisztráció, bejelentkezés vagy több felhasználó kezelése.

## 4. Hatókör

### 4.1 Benne van

- Az Excel adatainak egyszeri betöltése (migráció).
- Dashboard statisztikákkal.
- Kártyalista képekkel, kereséssel és szűréssel.
- Kártya megvan / nincs meg jelölése, a megrendelt lapoknál „Úton” jelölés (K-11).
- Új kártya (sor) felvétele, meglévő szerkesztése és törlése.
- Kártyaképek automatikus gyűjtése a webről, és saját kép megadása, ahol a forrásokban nincs (K-07).
- Új Pokémon felvétele a TCGcollector listájából, és egy Pokémon teljes törlése (K-10, K-13).
- Binder nézet: a gyűjtemény 3 × 4-es gyűjtőlapokon, időrendben (K-12).
- Export.
- Napi automatikus mentés OneDrive-ra.
- Világos és sötét mód.
- Teljes "end to end" szállítás: tervezés, tesztek, megvalósítás, dokumentáció, telepítés és futtatás a Macen.

### 4.2 Nincs benne (most)

- Darabszám (duplikátumok, cserélhető lapok) nyilvántartása.
- Beszerzési dátum, ár, érték.
- Kutatási munkafolyamat (CHECK státusz, hiánylista, bizonyítékok kezelése). A sorokat adottnak vesszük, a bizonytalanság a megjegyzésbe írható.
- Tömeges műveletek (több lap egyszerre jelölése). Ha később igény lesz rá, külön feature kérésként jön.
- Excel újraimportálása az első betöltés után.
- Elérés más eszközről (telefon, másik gép) vagy az internetről.
- Többnyelvű felület (csak magyar).

## 5. Adatok: egy kártya

| Mező | Kötelező | Leírás | Példa |
|---|---|---|---|
| Megvan | igen | Igen / nem | Igen |
| Pokémon | igen | Melyik Pokémon. Kezdetben Lechonk vagy Oinkologne, de bővíthető (lásd K-10) | Lechonk |
| Set / termék | igen | A kiadás vagy termék neve, angolul (K-15) | Scarlet & Violet |
| Set kód | nem | A set rövid kódja | SVI |
| Kártyaszám | igen | Helyi kártyaszám | 154/198 |
| Nyomási változat (finish) | igen | A variáns-szótárból választható, új érték is felvehető | Reverse Holo |
| Nyelv | igen | A kártya nyelve | English |
| Úton | igen | Igen / nem; megrendelt, még meg nem érkezett lap. Csak hiányzó lapnál lehet igen (K-11) | Nem |
| Megjegyzés | nem | Szabad szöveg (pl. mennyire biztos a sor, honnan származik) | |
| Kép | nem | A kártya képe, automatikusan gyűjtve (lásd K-07) | |
| Azonosító | automatikus | Egyedi azonosító a fenti mezőkből generálva, a felhasználónak nem kell kitöltenie | EN-Lechonk-154/198-Reverse_Holo |

Ugyanaz a Pokémon + set + kártyaszám + finish + nyelv kombináció csak egyszer szerepelhet.

### 5.1 Az Excelből megszűnő oszlopok

| Excel oszlop | Mi lesz vele |
|---|---|
| Qty | Kimarad (csak megvan / nincs meg számít) |
| Status (CONFIRMED / CHECK) | Kimarad. A CHECK státuszú sorok megjegyzésébe bekerül, hogy "ellenőrizendő" |
| Region | Kimarad |
| Source / Link | Kimarad mezőként, de a link alapértelmezésben bekerül a megjegyzésbe (Pali később törölheti) |
| Notes | Megjegyzés lesz |

## 6. Funkcionális követelmények

### K-01 Adatmigráció az Excelből
- Az app első indításakor (vagy telepítéskor) a MASTER SET lap összes sora betöltődik.
- A "YES" / "yes" értékek egyaránt "megvan"-ként kerülnek át.
- A betöltés után Pali egy összesítést lát (hány sor, hány megvan), ami egyezik az Excel MASTER SET lapjával.
- A variáns-szótár (VARIANT DICTIONARY) is betöltődik, a finish értékek leírásával együtt.

### K-02 Dashboard
- Az app nyitóoldala. Látványos, mégis letisztult.
- Legalább a következőket mutatja:
  - teljes készültség (megvan / összes, százalékban),
  - készültség nyelvenként,
  - készültség Pokémononként (Lechonk / Oinkologne),
  - készültség setenként,
  - készültség nyomási változatonként,
  - a teljességhez legközelebb álló nyelvek / setek ("már csak 1-2 lap hiányzik"),
  - legutóbb "megvan"-ra állított lapok.
- A teljes készültség és a nyelvenkénti készültség kördiagramon látszik, Pokémononként saját színnel; a hiányzó rész semleges.
- Egy sávban 15 véletlenszerűen választott kártyakép (csak képes lapok), minden betöltéskor más; kattintásra a kártya részletei nyílnak.
- Az úton lévő lapok száma a hiányzók mellett külön látszik.
- A dashboard elemeire kattintva a megfelelő szűrt kártyalistára lehet ugrani (pl. "német, hiányzik").

### K-03 Kártyalista
- Az összes kártya áttekinthető listában vagy rácsban, képpel.
- Ránézésre látszik, hogy egy lap megvan-e (a hiányzó lapok vizuálisan elkülönülnek).
- A nyelv mindenhol teljes magyar névvel látszik (pl. „Angol”, „Egyszerűsített kínai”), nem kóddal.
- A setkód a kártyán a kártyaszám előtt látszik (pl. „SVI 154/198”), a táblázatban külön oszlop.

### K-04 Keresés és szűrés
- Gyors, modern, kézre álló keresés: gépelés közben azonnal szűr (pl. set névre, kártyaszámra, megjegyzésre).
- Szűrés kombinálható feltételekkel: Pokémon, nyelv (több is egyszerre), set, setkód, nyomási változat, állapot (megvan / hiányzik), külön „Úton” legördülő (mind / csak úton / nem úton), képállapot.
- A szűrők egymásra hatnak: minden szűrő csak azokat az értékeket kínálja (darabszámmal), amelyek a többi aktív szűrővel együtt találatot adnak; a már kiválasztott érték akkor is megmarad, ha 0 találata lenne.
- A setkód szűrőben a kód mellett a setnév is látszik.
- Az aktív szűrők jól láthatók és egy mozdulattal törölhetők.
- Rendezés legalább set, kártyaszám és nyelv szerint, valamint megjelenési dátum szerint (növekvő és csökkenő; a szűrt listára).

### K-05 Megvan / nincs meg jelölése
- Egy kártya állapota egyetlen kattintással átváltható a listából és a kártya részleteiből is.
- A változás azonnal megjelenik a dashboardon.

### K-06 Kártya felvétele, szerkesztése, törlése
- Új kártya felvétele űrlapon az 5. fejezet mezőivel. A választható értékeknél (Pokémon, nyelv, set, finish) a meglévő értékek felajánlódnak, de új is megadható.
- Az app figyelmeztet, ha a kártya már szerepel (duplikátum).
- Meglévő kártya bármely mezője szerkeszthető.
- Kártya törölhető, megerősítés után.
- A megjegyzés minden kártyánál szabadon írható.

### K-07 Kártyaképek
- A kártyákhoz az app a webről gyűjt képet, a lehető legpontosabb egyezéssel (ugyanaz a lap, ugyanazon a nyelven, ugyanabban a változatban).
- A meglévő kártyák képei a telepítés / első betöltés során gyűlnek össze.
- Új kártya felvételekor az app automatikusan megpróbál képet keresni hozzá.
- Ha pontos kép nem található, az app ugyanannak a lapnak egy másik nyelvű képét használja, és ezt jelzi. Ha egyáltalán nincs kép, egységes helykitöltő jelenik meg.
- A képek helyben tárolódnak, hogy az app internet nélkül is megjelenítse őket.
- A helykitöltő egy szürke, stilizált figura (nem a kártya képe), a nagy nézetben a Pokémon nevével és a kártyaszámmal.
- Keresési sorrend: a kártya nyelvén a képforrások (TCGdex, Pokémon TCG API, ázsiai és koreai hivatalos adatbázis, Limitless, a felvett TCGcollector lapok), majd a megjegyzésben lévő `Forrás:` link képe, majd másik nyelvű tartalék (angol, japán, …). A források részletei: [Kártyaképek](images.md).
- Egy forrás hibája nem akadályozza a többi forrás kipróbálását.
- A kártya részleteinél „Kép újrakeresése” gomb van; hiba esetén a meglévő kép megmarad.
- **Saját kép**: ahol egyik forrásban sincs kép (pl. egyszerűsített kínai lapok), Pali a kártya részleteinél saját képet adhat meg fájlfeltöltéssel, képlinkkel vagy a vágólapról beillesztve. A saját kép pontos képnek számít, és az automatikus képkeresés nem írja felül.

### K-08 Export
- A teljes gyűjtemény exportálható Excel-be (és/vagy CSV-be).
- Az aktuálisan szűrt lista (pl. a hiánylista egy nyelvre) is exportálható, hogy például egy kereskedőnek el lehessen küldeni.
- A szűrt lista szövegként is exportálható: egy gombbal vágólapra másolható, vagy `.txt` fájlként letölthető. A szöveg soronként egy kártya (a megjegyzés nélkül), oszlopigazítás nélkül, hogy levélben és chatben se essen szét.

### K-09 Napi mentés OneDrive-ra
- Az app naponta automatikusan menti a teljes adatbázist (és a képeket) a Macen csatolt OneDrive "GMS" mappájába.
- A mentés visszaállítható; a visszaállítás menete dokumentálva van.
- Ha a mentés nem sikerül, az app ezt jelzi.

### K-10 Bővíthetőség más Pokémonokkal
- Az app ne legyen Lechonkra és Oinkologne-ra bedrótozva: új Pokémon felvehető, és a dashboard / szűrők automatikusan kezelik.
- **Új Pokémon felvétele** (Kártyák → Új Pokémon), részletek: [Új Pokémon felvétele és törlése](new-pokemon.md):
  - a Pokémon neve az 1025 Pokémon beépített listájából egészül ki (angol, japán, koreai, kínai névvel);
  - a lapok listája a TCGcollector Pokémon-oldaláról jön, egy „GMS” könyvjelzővel Pali saját böngészőjéből (az oldal védelmét az app nem játssza ki), beillesztés után előnézet, és csak megerősítés után ír;
  - régiók: nemzetközi, japán, koreai, egyszerűsített kínai, indonéz; a nemzetközi lapból nyelvenként külön sor lesz (angol, német, spanyol, francia, olasz, portugál); a hagyományos kínai, thai és latin-amerikai lapokat kézzel kell pótolni;
  - minden variáns külön sor, a meglévő nyomási változatokra képezve (ami nem egyezik, új nyomási változat lesz); minden új sor „nincs meg”, a megjegyzésben a TCGcollector link;
  - már felvett Pokémonnál az app szól, és nem vesz fel semmit;
  - a lapok adatai és képei a háttérben, kis tempóban töltődnek le, az app közben használható.

### K-11 „Úton” állapot
- Egy hiányzó lap „Úton” jelölést kaphat (megrendeltem, még nem érkezett meg), a rácsból, a táblázatból és a részletek panelről egy kattintással.
- Az úton lévő lap a hiányzók közé számít, de a listán, a darabszámban és az áttekintőn külön is látszik.
- A listában az „Úton” külön legördülővel szűrhető (mind / csak úton / nem úton), függetlenül az állapotszűrőtől (megvan / hiányzik), így kombinálható is.
- Amikor a lapot „megvan”-ra állítom (szerkesztéskor is), az „Úton” jelölés magától törlődik. Megvan lap nem lehet úton.
- A jelölés az adatbázisban tartósan mentődik (külön mező), és a mentésben és az exportban („Úton” oszlop) is benne van.

### K-12 Binder nézet
Részletek: [Binder nézet](binder.md).
- A Binder menüpont a gyűjteményt 12 zsebes (3 sor × 4 oszlop) gyűjtőlapokon mutatja; a hiányzó lapoknak is van helyük (szürke, „Hiányzik”, illetve „Úton”).
- A Lechonk és az Oinkologne (az „ex” lapokkal) egyben, csak időrendben követi egymást, nincs Pokémononkénti bontás.
- Először a nemzetközi blokk jön: a setek megjelenési sorrendjében, azon belül kártyaszám és nyomási változat szerint, és minden lapnál a nyelvi változatok egymás után, rögzített sorrendben: angol, német, francia, olasz, spanyol, portugál, latin-amerikai spanyol.
- Utána az ázsiai lapok nyelvenként külön blokkban (japán, koreai, egyszerűsített kínai, hagyományos kínai, thai, indonéz), mindegyik a saját megjelenési időrendjében.
- A promók (pl. SV-P) minden blokk végére kerülnek; utánuk csak a dátum nélküli setek, „Nincs dátum” jelöléssel és figyelmeztetéssel.
- A megjelenési dátumok a TCGcollector setlistáiból származnak; a thai és a hagyományos kínai kiadásnál a japán dátum számít.
- Választható: minden nyelvi blokk új oldalon kezdődjön (alapból kikapcsolva).
- A Pokémon-választó külön bindert épít a kiválasztott Pokémonokból (saját oldalszámozással); választás nélkül minden Pokémon egyben van.
- A nyelv- és állapotszűrő nem rendezi át a bindert, csak kiemel: a többi zseb halvány, az oldalszám a valódi binderé.

### K-13 Pokémon törlése
- A Beállításokban a felvett Pokémonok listája törlés gombbal; bármelyik Pokémon törölhető, a Lechonk és az Oinkologne is.
- Két lépéses megerősítés: először Igen / Nem, aztán a `TÖRÖLHETŐ` szót be kell írni.
- Törlés előtt az app mentést készít a OneDrive GMS mappába. Ha a mentés nem sikerül, semmit nem töröl, és kiírja a hiba okát.
- Sikeres mentés után a Pokémon minden kártyája, képe és a hozzá tartozó TCGcollector-adat törlődik.

### K-14 Böngésző-ikon és fülcím
- Az app saját, Ultra Ball stílusú böngésző-ikont kap (saját rajz, nem a hivatalos grafika), Safari és Chrome fülön, könyvjelzőn és a Mac Dockjában is.
- A böngészőfül címe az alkalmazás neve (a `config.json` `appTitle` értéke).

### K-16 Fejléc: logó, név és verzió
- A felület tetején a korábbi „Lechonk és Oinkologne gyűjtemény” felirat helyett a logó és a „GMS @ Pallr v<verzió>” felirat áll; a verzió az app tényleges verziója (a szerver `package.json`-ja), nem kézzel beírt szám.
- A logó egyszínű Ultra Ball vonalrajz egyetlen akcentussal, világos és sötét módban is olvasható.
- A menüpontok: „GMS Áttekintés”, „GMS Kártyák”, „MS Áttekintés”, „MS Kártyák”, Binder, Beállítások.

### K-15 Egységes adatok: Pokémon- és setnevek
- A gyűjteményben csak két Pokémon van: Lechonk és Oinkologne. Az „Oinkologne ex” lapok az Oinkologne alá tartoznak (az „ex” a kártya része, nem külön Pokémon).
- A setnevek mindenhol angolul szerepelnek (az idegen írású és kétnyelvű setnevek az angol nevükre cserélve, pl. „Kilau Hitam” → „Ruler of the Black Flame”).
- Az ilyen tömeges javítások egy ellenőrizhető, próbafuttatással kezdődő eszközzel készülnek, előtte másolat, és ütközés esetén semmi nem változik ([Üzemeltetés](operations.md)).

### K-17 MS (Masterset)
Részletek: [MS (Masterset)](masterset.md).
- Az **MS** a GMS-től teljesen különálló, második gyűjtemény: azokat a Pokémon TCG setekből álló mastersetet tartja nyilván, amelyeket Pali felvesz. A két gyűjtemény lapjai soha nem keverednek: ha egy Lechonk szerepel az MS-ben, az nem jelenti, hogy megvan a GMS-ben is, és fordítva. Külön „megvan” és „úton” állapotuk, külön képeik és statisztikáik vannak.
- Csak angol (nemzetközi) lapok; nincs nyelv választás, a nyelv mindig angol. A lap neve nem feltétlenül Pokémon (lehet Trainer vagy Energy), ezért a felületen „Kártya neve” szerepel.
- Új menüpontok: „MS Áttekintés” (a GMS áttekintőhöz hasonló: megvan / hiányzik, kördiagram, setenkénti haladás, majdnem kész setek, legutóbb megszerzett lapok) és „MS Kártyák” (a GMS kártyalistához hasonló: rács és táblázat, keresés, szűrők, megvan / úton jelölés, részletek, szerkesztés, törlés, szöveges és XLSX/CSV export).
- A setek a TCGcollector set-oldaláról kerülnek be (egy set, az összes angol lap, minden variáns külön sor, nagy képpel, szettkóddal; a TCGcollector-gyűjteményedben meglévő angol lapok „megvan” állapotban jönnek be), ugyanazzal a módszerrel, mint az Új Pokémon: a „GMS set” könyvjelző a felhasználó böngészőjéből másolja át a lapok listáját, az app előnézetet mutat, és csak a jóváhagyás után ír. Az adatok olyanok, mint a GMS-ben (set, setkód, kártyaszám, nyomási változat, megjegyzés a forrás-linkkel, kép).
- A setek kezelése (Új set oldal): a felvett setek listája, törlés két megerősítéssel és előzetes mentéssel (mint a Pokémon törlése).
- Kezdeti setek: Scarlet & Violet (alapsor), Shrouded Fable, Journey Together, Destined Rivals, Prismatic Evolutions, Scarlet & Violet Promos; további setek később ugyanígy.
- A napi mentés és az export az MS-t is tartalmazza (külön `gms-ms-…` XLSX fájl a mentésben, az SQLite másolatban pedig a teljes MS).
- Később: a Binder nézet az MS-hez (most a Binder csak a GMS lapjait mutatja).

### K-18 MS szintek: Base szint, Master szint, Grand Master szint
Részletek: [MS (Masterset)](masterset.md), „Szintek” fejezet.
- Az MS-ben minden set háromféle teljességi szinten követhető. A nevük: **Base szint**, **Master szint**, **Grand Master szint**. Ez az MS-en belüli, setekre értelmezett fogalom, **nem azonos** a GMS „Grand Master set” funkciójával (az a Pokémon összes lapja); a kettő külön marad.
- **Base szint:** a set számozott lapjainak (pl. SVI 1–198) „alap” variánsai: Normal / Non-holo / Normal Holo, Reverse Holo, Poké Ball és Master Ball reverse holo, és az újabb setek többi ball reverse holója.
- **Master szint:** a Base szint, plusz a secret rare-ek (a kártyaszám a set létszámán túl van, pl. 199/198). A secret rare-eknek nincs másik variánsuk. **Promó setnél** (pl. SV Promos; a neve „Promos”, vagy a kódja promó) a három szint nem értelmezhető: csak egyfajta master set van, minden lap (stampek is) ennek része. Az Áttekintésen ilyenkor egyetlen „Master set” mutató jelenik meg a három szint helyett, a listában és a részleteknél „Master set” a szint, a Szint szűrő pedig nem jelenik meg, ha az MS-ben csak promó set van.
- **Grand Master szint:** a Master szint, plusz az összes többi variáns (stampek, Cosmos Holo stb.), tehát az MS minden sora.
- Minden lap-variáns sor pontosan egy szintet kap (Base, Master-extra vagy Grand-extra), ez látszik a táblázatban és a részleteknél. A szintek egymásra épülnek.
- Az MS Áttekintésen a főkör alatt setenként egy widget mutatja a három szint haladását gyűrűdiagramon (megvan / összes, %). A widget fejlécében a set neve helyett a set logója áll; a logót az app új set felvételekor automatikusan letölti a TCGcollectorról.
- A 30th Celebration (Pikachu) kollekció is egyetlen master set, mint a promó: egy gyűrű, a set logója mellett a Pikachu-fejes „30” logóval.
- A promó set neve ne csak „Promo” legyen: az éra neve is szerepel benne (pl. „Scarlet & Violet Promo”). A szintkártyák éra szerint csoportosítva jelennek meg, a legújabb éra elöl, érán belül a setek megjelenési sorrendjében a frissebbek elöl, a régiek hátrébb.
- Az MS Kártyák nézetben szint szűrő: Base, Master, Grand Master, csak Master-extra (a Masterben van, de a Baseben nincs), csak Grand-extra (a Grand Masterben van, de a Masterben nincs).
- Hogy mely nyomási változatok csak a Grand Master szintbe tartoznak, a Beállítások nyomási változatok listájában módosítható; az alapértelmezés a fenti szabály, az új nyomási változat is ezt kapja.

### K-19 Futtatás konténerben a NAS-on
Részletek: [GMS futtatása Dockerben](docker-portainer.md).
- Az app opcionálisan Docker konténerként is futtatható Pali otthoni NAS-án, Portainerből (stack). A Mac-es telepítés változatlanul működik.
- Az image amd64 és arm64 NAS-on is fut; a GitHub Actions építi és a `ghcr.io/pcsepregi/gms` címre publikálja. Az image csak programot tartalmaz, **adatot nem**: az adatbázis és a képek külön, perzisztens tárolón (volume) élnek, a napi mentés célmappája csatolható (a Mac-en ez a OneDrive GMS mappa).
- Az appban nincs bejelentkezés, ezért a konténer csak a belső hálózaton legyen elérhető (nincs port-továbbítás az internet felé); az engedélyezett címek beállíthatók.
- Az adatok a Mac-ről a NAS-ra egyszer átvihetők (a lépések az útmutatóban).
### K-20 Mobil nézet
Részletek és tervképek: [Mobil nézet – terv](mobile-view.md). **Állapot: megvalósítva** (2026-12-13).
- Az app telefonon (390 × 844 px, világos és sötét téma) is kényelmesen használható legyen: nézés, keresés, szűrés, megvan / úton jelölés, lap megnyitása és szerkesztése, Binder lapozása.
- Egysoros felső sáv és alsó tabsáv a mostani kétsoros menü helyett; szűrők alsó lapon; kártyás sorlista a táblázat helyett; teljes képernyős részletek és űrlap; a Binder telefonon 3 oszlopos oldal, húzással lapozható.
- Ugyanaz a dizájnnyelv és ugyanazok az útvonalak; az asztali nézet nem változik. Érintési felület legalább 44 × 44 px; nincs vízszintes oldalkicsúszás.
- Az Új Pokémon / Új set felvétel (könyvjelzős módszer) gépes funkció marad. A NAS-ról és Tailscale-en át való elérés (cím, Host/Origin, HTTPS, esetleges belépés) külön követelmény.

### K-21 MS set szinkronizálása
Részletek: [MS (Masterset)](masterset.md), „Set szinkronizálása”. **Állapot: megvalósítva.**
- Ha egy már felvett setbe a TCGcollectoron újabb lapok kerültek, a Beállításokban a felvett setek listájában a set mellett „Szinkronizálás” gomb pótolja őket.
- A szinkron összeveti a set lapjait a TCGcollectorral. **Új lap** (a TCGcollectoron van, az MS-ben nincs): előnézet után azonnal felvehető, a meglévő MS import szabályaival. **Eltűnt lap** (az MS-ben van, a TCGcollectoron már nincs): csak külön megerősítéssel törölhető, előtte mentés készül; az app sosem töröl magától.
- A meglévő sorokhoz (megjegyzés, „megvan” és „úton” állapot, kép) a szinkron nem nyúl.
- A TCGcollector ugyanúgy a böngészőből jön (a „GMS set” könyvjelző), mint a set felvételénél; a szerver a set-oldalt nem kéri le.

## 7. Nem funkcionális követelmények

### 7.1 Futtatás és elérés
- Az app kizárólag Pali MacBookján fut.
- A Mac indulásakor automatikusan elindul, és mindig elérhető, külön teendő nélkül.
- Csak erről a Macről, böngészőből érhető el; más gépről vagy az internetről nem.
- Kivétel a szándékosan beállított NAS-os konténer (K-19): ott a belső hálózatról érhető el, a beállított címeken; az internet felől továbbra sem.

### 7.2 Megjelenés
- Egyszerű, letisztult, modern design, amely első látásra **nem "AI-szagú"** (kerüli a generikus sablonos kinézetet: túlzott színátmeneteket, csillogó kártyákat, emoji-dekorációt).
- Világos és sötét mód, váltható; alapértelmezésben a Mac beállítását követi.
- A felület nyelve magyar.

### 7.3 Teljesítmény és használhatóság
- Kereséskor, szűréskor és jelöléskor a válasz azonnalinak hat.
- Az app internetkapcsolat nélkül is teljesen használható (kivéve az új képek keresését).

### 7.4 Megbízhatóság
- Minden változás azonnal, tartósan mentődik.
- Napi mentés (K-09).

### 7.5 Szállítás
- A projekt része a tervezés, az automatizált tesztek, a megvalósítás, a felhasználói és üzemeltetési dokumentáció, valamint a telepítés és futtatás a Macen.
- A változtatások a GitHub repóba (`pcsepregi/gms`) pull requesten keresztül kerülnek be (a `main` ág védett).
- Kiadás: Pali jóváhagyása után a PR beolvad, és a projekt a Macen az `update.sh` szkripttel frissít (előtte helyi és OneDrive mentés, utána ellenőrzés). Palinak nem kell parancsot futtatnia. Részletek: [Üzemeltetés](operations.md), [Telepítés a Macre](install-mac.md).
- Minden új funkcióhoz a dokumentáció (üzleti igény, user story, spec, teszt) ugyanabban a PR-ben frissül.

## 8. Feltételezések és megjegyzések

- Az Excel dashboard összesítői között kisebb eltérés van (376 vs. 372 sor). Az irányadó a MASTER SET lap tartalma.
- A FINAL GAP LIST (kutatási hiánylista) nem kerül át az appba.
- A képgyűjtés nyilvános forrásokból történik, személyes használatra. Ritka változatokhoz (pl. stampelt, thai, indonéz kiadások) várhatóan sokszor csak a tartalék (másik nyelvű) kép lesz elérhető.
- A OneDrive mappa a Macen helyben csatolva van, így a mentés egyszerű fájlmásolás.
- **TCGcollector használati szabályai** (2026-11-28): a robots.txt engedi a Pokémon-oldalakat, de a feltételek tiltják az oldal tükrözését (csak személyes, nem kereskedelmi használat), az API zárt, és a Pokémon-oldalt Cloudflare-ellenőrzés védi. Ezért az app nem szinkronizál automatikusan a TCGcollectorral: adatot csak Pali kérésére, egy Pokémonra, Pali böngészőjéből (könyvjelző) és kis tempóban (kb. 1 kérés/másodperc) vesz át, a védelmet nem kerüli meg. A TCGcollector és a GMS egyszeri összevetése külön feladat, nem az app funkciója.

## 9. Lehetséges későbbi bővítések

- Tömeges jelölés.
- Darabszám / duplikátumok kezelése.
