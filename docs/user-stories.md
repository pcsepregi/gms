# GMS – User storyk

| | |
|---|---|
| Tulajdonos | Pali |
| Verzió | 1.1 (a 2026-11-28-i bővítésekkel) |
| Dátum | 2026-11-28 (első változat: 2026-11-27) |
| Alapja | [Üzleti igény](business-requirements.md), [Technikai specifikáció](technical-spec.md) |
| Állapot | Megvalósítva |

Formátum: **Mint gyűjtő, szeretném …, hogy …** A "gyűjtő" mindig Pali. Minden storyhoz elfogadási feltételek (EF) tartoznak; a hozzájuk tartozó tesztek a [Tesztspecifikációban](test-spec.md) a story azonosítójával vannak jelölve.

Prioritás: **M** = kötelező az első kiadáshoz, **K** = kívánatos, de az első kiadás nélküle is használható.

## Áttekintés

| ID | Story | Követelmény | Mérföldkő | Prioritás |
|---|---|---|---|---|
| S-01 | Excel egyszeri betöltése | K-01 | M1 | M |
| S-02 | Import összesítő | K-01 | M1 | M |
| S-10 | Kártyák rácsnézetben | K-03 | M2 | M |
| S-11 | Táblázatos nézet | K-03 | M2 | K |
| S-12 | Azonnali keresés | K-04 | M2 | M |
| S-13 | Kombinált szűrők | K-04 | M2 | M |
| S-14 | Aktív szűrők és törlésük | K-04 | M2 | M |
| S-15 | Rendezés | K-04 | M2 | M |
| S-16 | Szűrt lista megosztható URL-lel | K-02, K-04 | M2 | K |
| S-17 | Setkód a kártyán, a táblázatban és szűrőként | K-03, K-04 | Bővítés (#13) | M |
| S-18 | Egymásra ható szűrők | K-04 | Bővítés (#19) | M |
| S-20 | Megvan / nincs meg egy kattintással | K-05 | M2 | M |
| S-21 | Új kártya felvétele | K-06 | M3 | M |
| S-22 | Duplikátum figyelmeztetés | K-06 | M3 | M |
| S-23 | Kártya szerkesztése, megjegyzés | K-06 | M3 | M |
| S-24 | Kártya törlése | K-06 | M3 | M |
| S-25 | „Úton” jelölés | K-11 | Bővítés (#20) | M |
| S-30 | Teljes készültség a dashboardon | K-02 | M4 | M |
| S-31 | Bontások: nyelv, Pokémon, set, finish | K-02 | M4 | M |
| S-32 | Majdnem kész csoportok és legutóbb megszerzett lapok | K-02 | M4 | M |
| S-33 | Dashboardról a szűrt listára | K-02 | M4 | M |
| S-34 | Kördiagramok és véletlen képsáv az áttekintőn | K-02 | Bővítés (#12, #13) | M |
| S-40 | Képek a meglévő kártyákhoz | K-07 | M5 | M |
| S-41 | Kép új kártyához | K-07 | M5 | M |
| S-42 | Tartalék kép és helykitöltő | K-07 | M5 | M |
| S-43 | Kép újrakeresése | K-07 | M5 | K |
| S-44 | Több képforrás | K-07 | Bővítés (#14, #16, #17) | M |
| S-45 | Saját kártyakép | K-07 | Bővítés (#15) | M |
| S-50 | Teljes export | K-08 | M6 | M |
| S-51 | Szűrt lista exportja | K-08 | M6 | M |
| S-52 | Napi automatikus mentés | K-09 | M6 | M |
| S-53 | Mentés állapota és hibajelzés | K-09 | M6 | M |
| S-54 | Visszaállítás mentésből | K-09 | M6 | M |
| S-55 | Kézi mentés | K-09 | M6 | K |
| S-60 | Automatikus indulás | 7.1 | M7 | M |
| S-61 | Csak erről a Macről elérhető | 7.1 | M7 | M |
| S-62 | Világos és sötét mód | 7.2 | M2 | M |
| S-63 | Új Pokémon felvétele | K-10 | M3, bővítés (#21) | M |
| S-64 | Finish-szótár megtekintése, bővítése | K-01, K-06 | M3 | K |
| S-65 | Pokémon törlése | K-13 | Bővítés (#21) | M |
| S-66 | Egységes Pokémon- és setnevek | K-15 | Bővítés (#13) | M |
| S-67 | Binder nézet | K-12 | Bővítés (#22, #23) | M |
| S-68 | Böngésző-ikon és fülcím | K-14 | Bővítés (#18) | K |
| S-71 | Fejléc: logó, név és verzió | K-16 | Bővítés (#29) | K |
| S-69 | Szűrt lista szöveges exportja | K-08 | Bővítés (#26) | M |
| S-70 | Táblázat rendezése az oszlopfejlécre kattintva | K-04 | Bővítés | M |
| S-77 | MS szintek: Base szint, Master szint, Grand Master szint | K-18 | Bővítés | M |
| S-78 | Futtatás konténerben a NAS-on | K-19 | Bővítés | K |

---

## 1. Adatmigráció

### S-01 Excel egyszeri betöltése
Mint gyűjtő, szeretném, hogy az Excelben vezetett összes kártyám átkerüljön az appba, hogy ne kelljen semmit újra begépelnem.

EF:
1. A MASTER SET lap minden nem üres sora egy kártya lesz (jelenleg 376).
2. `YES` és `yes` egyaránt "megvan"; minden más "nincs meg".
3. A Pokémon, set, setkód, kártyaszám, finish és nyelv értékek változatlanul átkerülnek (a kártyaszám vezető nullái megmaradnak).
4. A megjegyzés tartalmazza az eredeti Notes szöveget; CHECK státusznál az első sor "Ellenőrizendő."; ha volt forráslink, az utolsó sor "Forrás: <link>".
5. A Qty, Region, Status és Master ID oszlopok önálló mezőként nem jelennek meg sehol.
6. A VARIANT DICTIONARY finish értékei leírással együtt bekerülnek; a MASTER SET-ben használt, de a szótárban hiányzó finish értékek leírás nélkül.
7. Ha az adatbázisban már van kártya, az import nem fut le, és erről üzenetet ad.
8. Hibás sor (pl. ismeretlen nyelv) esetén egyetlen kártya sem kerül be, és a hibaüzenet megnevezi a sort.

### S-02 Import összesítő
Mint gyűjtő, szeretném látni, mi töltődött be, hogy biztos legyek benne, hogy semmi nem veszett el.

EF:
1. Az import után összesítő jelenik meg: sorok száma, megvan / hiányzik, nyelvenkénti bontás, újonnan felvett finish értékek.
2. A jelenlegi fájlnál: 376 sor, 210 megvan, 166 hiányzik.
3. Az összesítő később a Beállítások oldalon is megtekinthető.

## 2. Kártyalista, keresés, szűrés

### S-10 Kártyák rácsnézetben
Mint gyűjtő, szeretném a kártyáimat képekkel, rácsban látni, hogy ránézésre lássam, mi van meg.

EF:
1. Minden kártya megjelenik képpel (vagy helykitöltővel), Pokémon névvel, settel, kártyaszámmal, finish-sel és nyelvvel. A nyelv teljes magyar névvel látszik (pl. „Angol”), nem kóddal.
2. A hiányzó lapok szürkék, halványabbak, és "Hiányzik" címkét kapnak; a megvan lapok színesek.
3. A lista 400 kártyánál is akadás nélkül görgethető; a képek görgetés közben töltődnek.
4. Kártyára kattintva megnyílik a részletek panel.

### S-11 Táblázatos nézet
Mint gyűjtő, szeretnék sűrű táblázatos nézetet is, hogy sok sort egyszerre átlássak.

EF:
1. Egy kapcsolóval váltható rács és táblázat között.
2. A táblázat oszlopai: megvan (jelölőnégyzet), úton, kis kép, Pokémon, set, setkód, kártyaszám, finish, nyelv (teljes névvel), megjegyzés eleje.
3. A választott nézet újranyitáskor is megmarad.

### S-12 Azonnali keresés
Mint gyűjtő, szeretnék gépelés közben keresni, hogy pillanatok alatt megtaláljak egy lapot.

EF:
1. A lista gépelés közben, érezhető késés nélkül szűkül.
2. A keresés kiterjed a Pokémonra, setre, setkódra, kártyaszámra, finish-re, nyelvre (magyarul és angolul), megjegyzésre és azonosítóra.
3. Nem számít a kis-/nagybetű és az ékezet ("nemet" megtalálja a német lapokat).
4. Több szó esetén mindegyiknek egyeznie kell ("német reverse 154").
5. A `/` billentyű a keresőmezőbe ugrik, az `Esc` törli a keresést.
6. Ha nincs találat, ezt a lista jelzi, és felajánlja a szűrők törlését.

### S-13 Kombinált szűrők
Mint gyűjtő, szeretném feltételek szerint szűrni a listát, hogy például csak a hiányzó német és francia reverse holókat lássam.

EF:
1. Szűrhető: Pokémon, nyelv, set, setkód, finish (mindegyikből több is választható), állapot (mind / megvan / hiányzik), külön „Úton” legördülő (mind / csak úton / nem úton), képállapot (tartalék / nincs kép).
2. A különböző szűrők ÉS, egy szűrőn belül a választott értékek VAGY kapcsolatban vannak.
3. A szűrők a kereséssel együtt is működnek.
4. A találatok száma látszik: "N kártya, ebből M hiányzik".

### S-14 Aktív szűrők és törlésük
Mint gyűjtő, szeretném látni, milyen szűrők aktívak, és egy mozdulattal törölni őket.

EF:
1. Minden aktív szűrő címkeként látszik a keresőmező alatt.
2. Egy címke x gombja azt az egy szűrőt törli.
3. Az "Összes törlése" minden szűrőt és a keresést is törli.

### S-15 Rendezés
Mint gyűjtő, szeretném a listát rendezni, hogy a lapokat a nekem megfelelő sorrendben lássam.

EF:
1. Rendezhető set, kártyaszám, nyelv, Pokémon, utolsó módosítás, megvan, úton, setkód, nyomási változat, megjegyzés és megjelenési dátum szerint, növekvő és csökkenő sorrendben.
2. A kártyaszám számként rendeződik (`9/021` a `10/021` előtt).
3. A nyelvek a rögzített sorrendben jelennek meg (angol, francia, német, …).
4. Táblázat nézetben az oszlopfejlécre kattintva rendezhető az oszlop szerint (S-70).
5. Rendezhető megjelenési dátum szerint is (a legrégebbi elöl vagy a legújabb elöl). A rendezés mindig az aktuális szűrésnek megfelelő listára vonatkozik; a dátumot a szett kódja/neve és a kártya nyelve adja (ugyanaz a dátumtábla, mint a Binderben); a dátum nélküli szettek iránytól függetlenül a lista végén állnak.

### S-16 Szűrt lista megosztható URL-lel
Mint gyűjtő, szeretném, hogy a szűrt nézet URL-je megőrizze a szűrőket, hogy könyvjelzőzhessem és a vissza gomb is működjön.

EF:
1. A szűrők és a keresés az URL-ben vannak.
2. Az URL újranyitásakor ugyanaz a szűrt lista jelenik meg.
3. A böngésző vissza gombja az előző szűrési állapotra lép.

### S-17 Setkód a kártyán, a táblázatban és szűrőként
Mint gyűjtő, szeretném a setkódot is látni és arra szűrni, mert a lapokat setkód alapján ismerem fel.

EF:
1. A rácsban a setkód a kártyaszám előtt áll (pl. „SVI 154/198”); setkód nélküli lapnál csak a szám.
2. A táblázatban külön „Setkód” oszlop van.
3. A szűrők között van „Setkód” szűrő; a kód mellett a setnév is látszik, több kód választható (VAGY), a kód nélküli lapok külön értéken.
4. A setkód szűrő az URL-ben is megmarad (`setkod=`), és címkeként (chip) látszik.

### S-18 Egymásra ható szűrők
Mint gyűjtő, szeretném, ha egy szűrő csak azokat az értékeket kínálná, amelyekre a többi szűrővel együtt van találat, hogy ne kattintsak üres eredményre.

EF:
1. Minden szűrő lehetőségei és darabszámai a többi aktív szűrőhöz és a kereséshez igazodnak (a szűrő saját értékét nem veszi figyelembe).
2. A már kiválasztott érték akkor is választható marad, ha 0 találata lenne.
3. A Binder nézet szűrői ugyanígy működnek.

### S-20 Megvan / nincs meg egy kattintással
Mint gyűjtő, szeretnék egy kattintással "megvan"-ra állítani egy lapot, hogy a gyűjtést gyorsan vezessem.

EF:
1. A rácsban, a táblázatban és a részletek panelen is egy kattintással átváltható.
2. A változás azonnal látszik, és tartósan mentődik (újratöltés után is megmarad).
3. 5 másodpercig "Visszavonás" lehetőség jelenik meg.
4. Mentési hiba esetén az állapot visszaáll, és hibaüzenet jelenik meg.
5. A dashboard a következő megnyitáskor már az új állapotot mutatja.

### S-25 „Úton” jelölés
Mint gyűjtő, szeretném a megrendelt, de még meg nem érkezett lapokat megjelölni, hogy lássam, mire várok, és ne rendeljem meg kétszer.

EF:
1. Hiányzó lapon a rácsban, a táblázatban és a részletek panelen egy kattintással „Úton”-ra állítható és visszaállítható; megvan lapon a jelölés nem érhető el.
2. Az úton lévő lap „Úton” címkét kap, a hiányzók közé számít, de a darabszám külön mutatja („42 kártya, ebből 30 hiányzik (3 úton)”), az áttekintő is („…hiányzik, ebből 3 úton”).
3. Az „Úton” önálló, háromállású legördülő a szűrők között: mind (alapérték) / csak úton (`uton=igen`) / nem úton (`uton=nem`). Az állapotszűrő (mind / megvan / hiányzik) mellett, attól függetlenül működik: pl. Hiányzik + Csak úton a megrendelt lapokat adja, Hiányzik + Nem úton a még meg sem rendeltet. A régi `allapot=uton` és `uton=1` hivatkozás „csak úton”-t jelent.
4. A lap „megvan”-ra állításakor (a listából vagy szerkesztéskor) az úton jelölés magától törlődik.
5. A jelölés tartósan mentődik (adatbázis `on_the_way` oszlop), az exportban „Úton” oszlop van a „Megvan” után, a napi mentés is tartalmazza.

## 3. Kártyák kezelése

### S-21 Új kártya felvétele
Mint gyűjtő, szeretnék új keresendő kártyát felvenni, hogy a master set bővülhessen.

EF:
1. Az űrlapon megadható: Pokémon, set, setkód, kártyaszám, finish, nyelv, megvan, megjegyzés.
2. Kötelező: Pokémon, set, kártyaszám, finish, nyelv. Hiányzó mezőnél a mentés nem engedélyezett, és a mező mellett magyar hibaüzenet áll.
3. A Pokémon, set, finish és nyelv mező felajánlja a meglévő értékeket, de új érték is beírható.
4. Ismert set választásakor a setkód kitöltődik.
5. Az új kártya alapból "nincs meg".
6. Mentés után az új kártya megjelenik a listában, és automatikusan elindul a képkeresés.

### S-22 Duplikátum figyelmeztetés
Mint gyűjtő, szeretném, ha az app szólna, ha egy kártya már szerepel, hogy ne legyen kétszer a listában.

EF:
1. Ha a Pokémon + set + kártyaszám + finish + nyelv már létezik, az űrlap figyelmeztet, és linket ad a meglévő kártyára.
2. Az összevetés nem érzékeny a kis-/nagybetűre és a szélső szóközökre.
3. Duplikátum nem menthető (szerkesztéskor sem).

### S-23 Kártya szerkesztése, megjegyzés
Mint gyűjtő, szeretném bármelyik kártya bármely mezőjét javítani, és megjegyzést írni hozzá.

EF:
1. A részletek panelen minden mező szerkeszthető, ugyanazokkal a szabályokkal, mint felvételkor.
2. A megjegyzés többsoros, szabad szöveg (max. 5000 karakter), a benne lévő linkek kattinthatók.
3. Ha a Pokémon, set, kártyaszám, finish vagy nyelv változik, a kép újrakeresése elindul, és az azonosító frissül.
4. A mentés után a változás a listában azonnal látszik.

### S-24 Kártya törlése
Mint gyűjtő, szeretnék törölni egy kártyát, ha tévesen került be.

EF:
1. A törlés a részletek panelen érhető el, és megerősítést kér.
2. Megerősítés után a kártya és a képe eltűnik, a dashboard számai frissülnek.
3. Mégse esetén semmi nem változik.

### S-63 Új Pokémon felvétele
Mint gyűjtő, szeretnék később más Pokémont is gyűjteni, és a lapjait egyben felvenni a TCGcollector listájából, hogy ne kelljen soronként begépelnem.

EF:
1. Új kártyánál új Pokémon név adható meg.
2. Az új Pokémon automatikusan megjelenik a szűrőkben és a dashboard Pokémon-bontásában.
3. A kódban nincs Lechonkra vagy Oinkologne-ra írt szabály (code review ellenőrzi).
4. A Kártyák → „Új Pokémon” oldalon a név az 1025 Pokémon beépített listájából egészül ki; ismeretlen névre hibaüzenet.
5. Már felvett Pokémonnál üzenet jelenik meg („Ez a Pokémon már szerepel…”), és nem indul felvétel.
6. A „GMS” könyvjelzőt a TCGcollector Pokémon-oldalán megnyomva a lapok listája (lapok, régiók, variánsok) a vágólapra kerül; beillesztés után az app előnézetet mutat (lapok, variánsok, sorok nyelvenként, új nyomási változatok, becsült idő). Más szövegre érthető hiba.
7. Csak a „Felvétel indítása” gomb után ír az adatbázisba. A lapok adatai (setkód, kép) a háttérben, kb. 1 kérés/másodperc tempóban töltődnek le, majd egy tranzakcióban kerülnek be; hálózati hiba esetén semmi nem kerül be.
8. A nemzetközi lapból 6 sor lesz (angol, német, spanyol, francia, olasz, portugál); a japán, koreai, egyszerűsített kínai és indonéz lap egy-egy sor; minden variáns külön sor; az új sorok „nincs meg” állapotúak, megjegyzésük `Forrás: <TCGcollector link>`.
9. A variánsnevek a meglévő nyomási változatokra képződnek; ami nem egyezik, új nyomási változat lesz.
10. A képek a TCGcollectorból jönnek (a lap saját nyelvén pontos, a többi európai nyelven angol tartalék), ami nem jön le, azt a szokásos képkereső keresi.

### S-64 Finish-szótár megtekintése, bővítése
Mint gyűjtő, szeretném látni a nyomási változatok jelentését, és újat felvenni.

EF:
1. A Beállításokban a finish lista leírásokkal látható, és a leírás szerkeszthető.
2. Új finish az űrlapról (beírással) és a Beállításokból is felvehető.
3. A kártya részletei panelen a finish leírása súgóként megjelenik.

### S-65 Pokémon törlése
Mint gyűjtő, szeretnék egy Pokémont az összes lapjával együtt törölni, ha mégsem gyűjtöm, de úgy, hogy véletlenül ne veszítsek adatot.

EF:
1. A Beállításokban a felvett Pokémonok listája látszik (darabszámmal), mindegyik mellett törlés gomb; bármelyik törölhető, a Lechonk és az Oinkologne is.
2. Első megerősítés: Igen / Nem. Második: a `TÖRÖLHETŐ` szót be kell írni; enélkül a szerver sem töröl.
3. Törlés előtt mentés készül a OneDrive GMS mappába. Ha a mentés nem sikerül (pl. nincs beállított mappa), semmi nem törlődik, és a hiba oka megjelenik.
4. Sikeres mentés után a Pokémon minden kártyája, képe és TCGcollector-adata törlődik, a szűrők és a dashboard frissülnek.
5. Folyamatban lévő felvétel vagy mentés közben a törlés nem indul („próbáld újra”).

### S-66 Egységes Pokémon- és setnevek
Mint gyűjtő, szeretném, ha csak a két Pokémonom szerepelne, és minden setnév angolul lenne, hogy a bontások és a szűrők tiszták legyenek.

EF:
1. Az „Oinkologne ex” lapok az Oinkologne Pokémonhoz tartoznak; külön „Oinkologne ex” Pokémon nincs.
2. Minden setnév angolul szerepel (a hagyományos kínai, indonéz és kétnyelvű latin-amerikai nevek is).
3. Az átnevezés után a „megvan” állapot, az úton jelölés és a képek megmaradnak, az azonosítók újraszámolódnak.
4. Az átnevező eszköz próbafuttatással indul, élesben előtte másolatot készít, és ha két kártya egybeesne, semmit nem változtat.

## 4. Dashboard

### S-30 Teljes készültség a dashboardon
Mint gyűjtő, szeretném az app megnyitásakor azonnal látni, hol tart a gyűjtés.

EF:
1. A nyitóoldal a dashboard.
2. Nagy számmal látszik a megvan / összes és a százalék (pl. "210 / 376 · 56%").
3. A számok egyeznek a lista szűretlen állapotával.

### S-31 Bontások: nyelv, Pokémon, set, finish
Mint gyűjtő, szeretném a készültséget bontásban látni, hogy tudjam, merre érdemes gyűjteni.

EF:
1. Nyelvenként (mind a 13), Pokémononként, setenként és finish-enként látszik a megvan / összes és a százalék.
2. A setek listája a hiányzók száma szerint rendezett, és összecsukható.
3. Egy új kártya vagy jelölés után a bontások a következő megnyitáskor frissek.

### S-32 Majdnem kész csoportok és legutóbb megszerzett lapok
Mint gyűjtő, szeretném látni, mi áll a teljességhez legközelebb, és mit szereztem meg legutóbb.

EF:
1. A "Majdnem kész" blokk legfeljebb 6 nem teljes nyelvet vagy setet mutat, a legkevesebb hiányzó lappal kezdve ("Német – még 2 lap").
2. A teljes (100%) csoportok itt nem szerepelnek.
3. A "Legutóbb megszerzett" blokk az utolsó 8 "megvan"-ra állított lapot mutatja képpel, a legfrissebbel kezdve.
4. Az import során "megvan" lapok itt nem jelennek meg, csak az appban jelöltek.

### S-33 Dashboardról a szűrt listára
Mint gyűjtő, szeretnék a dashboard egy elemére kattintva a megfelelő lapokhoz jutni.

EF:
1. Egy nyelvre, setre, Pokémonra vagy finish-re kattintva a lista az adott csoport hiányzó lapjaira szűrve nyílik meg.
2. Egy "Majdnem kész" elemre kattintva a hiányzó lapok jelennek meg.
3. A legutóbb megszerzett lapra kattintva a kártya részletei nyílnak meg.

### S-34 Kördiagramok és véletlen képsáv az áttekintőn
Mint gyűjtő, szeretném, ha az áttekintő színesebb és látványosabb lenne, de továbbra is egyszerű.

EF:
1. A teljes készültség kördiagramon látszik, Pokémononként saját színnel, közepén a százalék; mellette jelmagyarázat (Pokémononként megvan / összes, hiányzó).
2. Nyelvenként egy-egy kis kördiagram ugyanezzel a színezéssel; kattintásra a nyelv hiányzó lapjai.
3. Egy sávban legfeljebb 15 véletlen kártyakép, csak képes lapokból, ismétlés nélkül; minden oldalbetöltéskor más, de a háttérfrissítés nem keveri újra; kattintásra a kártya részletei.
4. A színek mindkét témában jól olvashatók, nincs színátmenet (a diagramok SVG-k).

## 5. Kártyaképek

### S-40 Képek a meglévő kártyákhoz
Mint gyűjtő, szeretném, hogy a kártyáimhoz automatikusan kép kerüljön, hogy ne kelljen egyenként keresgélnem.

EF:
1. Az import után a képgyűjtés a háttérben elindul, az app közben használható.
2. A kép a lehető legpontosabb: ugyanaz a lap, ugyanazon a nyelven.
3. A letöltött képek helyben tárolódnak; internet nélkül is megjelennek.
4. A Beállításokban látszik a képgyűjtés állapota (pontos / tartalék / nincs kép / folyamatban darabszám).

### S-41 Kép új kártyához
Mint gyűjtő, szeretném, hogy egy újonnan felvett kártyához is automatikusan kép kerüljön.

EF:
1. Mentés után a kép helyén "Kép keresése…" látszik.
2. Ha a kép megérkezik, a lista újratöltés nélkül megmutatja.
3. Internet nélkül a kártya kép nélkül mentődik, és a képkeresés később automatikusan újrapróbálkozik.

### S-42 Tartalék kép és helykitöltő
Mint gyűjtő, szeretném, hogy ha nincs pontos kép, legalább a lap másik nyelvű képét lássam, és tudjam, hogy az nem pontos.

EF:
1. Ha a saját nyelvű kép nem található, a lap másik nyelvű képe jelenik meg.
2. A tartalék képen jelvény mutatja a kép nyelvét ("Kép: angol").
3. Ha egyáltalán nincs kép, egységes szürke, stilizált figura jelenik meg (nem a kártya képe); a nagy nézetben a Pokémon nevével és a kártyaszámmal.
4. A listában szűrni lehet a tartalék képes és a kép nélküli lapokra.

### S-43 Kép újrakeresése
Mint gyűjtő, szeretném egy kártya képét újra kerestetni, ha rossz vagy hiányzik.

EF:
1. A részletek panelen "Kép újrakeresése" gomb van.
2. Az eredmény (új kép, tartalék, nincs) a panelen megjelenik.
3. Ha az újrakeresés hibával áll le, a meglévő kép megmarad.

### S-44 Több képforrás
Mint gyűjtő, szeretném, hogy a nem angol lapokhoz is minél több pontos kép legyen.

EF:
1. A képkereső a kártya nyelvén sorban próbálja a forrásokat: TCGdex (közvetlenül setkód + szám alapján is), Pokémon TCG API (angol), az ázsiai hivatalos adatbázis (thai, indonéz, hagyományos kínai), a koreai hivatalos oldal, Limitless (japán), a felvett TCGcollector lapok; utána a `Forrás:` link képe, végül a tartalék nyelvek.
2. Egy forrás hibája nem hagyja ki a többi forrást.
3. A kép nélküli lapok újrakeresése egy paranccsal indítható (`npm run ops -- images-retry`).

### S-45 Saját kártyakép
Mint gyűjtő, szeretnék saját képet adni azokhoz a lapokhoz, amelyekhez egyik forrásban sincs kép.

EF:
1. A kártya részleteinél „Saját kép megadása”: fájl feltöltése, képlink megadása, vagy kép beillesztése a vágólapról.
2. A kép legfeljebb 15 MB lehet; nem kép fájlra, hibás linkre, letöltési hibára érthető magyar hibaüzenet.
3. A saját kép pontos képnek számít (a kártya nyelvén), a régi képfájl törlődik, és az automatikus képkeresés nem írja felül.

## 6. Export és mentés

### S-50 Teljes export
Mint gyűjtő, szeretném a teljes gyűjteményt Excelbe menteni, hogy az appon kívül is meglegyen.

EF:
1. XLSX és CSV is választható.
2. Az export minden kártyát tartalmaz a következő oszlopokkal: Megvan, Pokémon, Set, Set kód, Kártyaszám, Nyomási változat, Nyelv, Megjegyzés, Azonosító.
3. A fájl magyar Excelben ékezethelyesen nyílik meg (CSV-nél is).
4. A fájlnév tartalmazza a dátumot.

### S-51 Szűrt lista exportja
Mint gyűjtő, szeretném az aktuálisan szűrt listát exportálni, hogy például a hiányzó német lapokat elküldhessem egy kereskedőnek.

EF:
1. A lista Export gombja pontosan a látható kártyákat exportálja, a látható sorrendben.
2. A fájlnév utal a szűrésre (pl. `GMS-hianylista-nemet-2026-11-27.xlsx`).

### S-52 Napi automatikus mentés
Mint gyűjtő, szeretném, hogy az adataim naponta automatikusan mentődjenek a OneDrive-ra, hogy semmi ne vesszen el.

EF:
1. Naponta legalább egy mentés készül a OneDrive `GMS` mappájába, akkor is, ha a Mac éjjel aludt (a mentés a következő ébredéskor pótlódik).
2. A mentés tartalmazza az adatbázist, egy Excel exportot és a képeket.
3. Az utolsó 30 nap mentései és 12 havi mentés megmarad, a régebbiek törlődnek.
4. A mentés nem zavarja az app használatát.

### S-53 Mentés állapota és hibajelzés
Mint gyűjtő, szeretném tudni, ha a mentés nem sikerül.

EF:
1. A Beállításokban látszik az utolsó sikeres mentés ideje és a mentési mappa.
2. Ha az utolsó mentés hibás, vagy 26 óránál régebben volt sikeres mentés, a felület tetején figyelmeztetés látszik, amíg a helyzet meg nem oldódik.

### S-54 Visszaállítás mentésből
Mint gyűjtő, szeretném, ha baj esetén egy korábbi napi állapot visszaállítható lenne.

EF:
1. Egy dokumentált paranccsal bármely meglévő napi mentés visszaállítható.
2. Visszaállítás előtt a jelenlegi adatbázis félrekerül, így a visszaállítás is visszafordítható.
3. Visszaállítás után az app a mentés napi állapotát mutatja (kártyák, jelölések, képek).

### S-55 Kézi mentés
Mint gyűjtő, szeretnék egy gombbal azonnal mentést készíteni, például egy nagyobb módosítás előtt.

EF:
1. A Beállításokban "Mentés most" gomb van, ami visszajelez a sikerről vagy a hibáról.

## 7. Futtatás és megjelenés

### S-60 Automatikus indulás
Mint gyűjtő, szeretném, hogy az app mindig fusson, hogy csak megnyissam a böngészőben.

EF:
1. A Mac bekapcsolása és bejelentkezés után az app külön teendő nélkül elérhető a `http://127.0.0.1:4747` címen.
2. Ha a folyamat leáll, legfeljebb fél percen belül magától újraindul.
3. Palinak semmilyen parancsot nem kell futtatnia a telepítéshez vagy frissítéshez; azt a projekt végzi (beolvadt PR után `scripts/update.sh` a Macen, előtte helyi és OneDrive mentéssel).

### S-61 Csak erről a Macről elérhető
Mint gyűjtő, szeretném, ha az app csak a saját gépemről lenne elérhető.

EF:
1. Ugyanazon a hálózaton lévő másik gépről az app nem érhető el.
2. Más domainnévvel (DNS rebinding) érkező kéréseket a szerver elutasítja.
3. A Mac-es futtatásnál a kötési cím nem módosítható; csak a konténer (S-78) kapcsolhatja be a `GMS_HOST=0.0.0.0` környezeti változóval, és ott a `Host` fejléc a `GMS_ALLOWED_HOSTS` listához kötött.

### S-62 Világos és sötét mód
Mint gyűjtő, szeretnék világos és sötét módot, hogy este is kellemes legyen használni.

EF:
1. Alapból a Mac beállítását követi, és annak változásakor automatikusan vált.
2. A fejlécben Rendszer / Világos / Sötét között váltható, a választás megmarad.
3. Mindkét módban minden szöveg jól olvasható (WCAG AA kontraszt).
4. A kinézet egyszerű, letisztult, nem tartalmaz színátmenetet, üveghatást, emojit vagy csillogó animációt.

## 8. Binder és böngésző

### S-67 Binder nézet
Mint gyűjtő, szeretném a gyűjteményt úgy látni, ahogy a gyűjtőmappában állnak a lapok, hogy tudjam, melyik zseb üres, és hova kerül az új lap.

EF:
1. Az oldalak 3 sor × 4 oszlop (12 zseb); a hiányzó lapnak is van helye, szürkén, „Hiányzik” (illetve „Úton”) jelöléssel; az utolsó oldal üres zsebekkel töltődik ki.
2. A Pokémonok együtt, csak időrendben követik egymást.
3. Elöl a nemzetközi blokk: setek megjelenési sorrendje, kártyaszám, nyomási változat; a nyelvi változatok egymás után angol, német, francia, olasz, spanyol, portugál, latin-amerikai spanyol sorrendben.
4. Utána nyelvenként az ázsiai blokkok (japán, koreai, egyszerűsített kínai, hagyományos kínai, thai, indonéz), mindegyik a saját időrendjében; később felvett más nyelv a végére.
5. A promók a blokk végére kerülnek; utánuk a dátum nélküli setek „Nincs dátum” jelöléssel, és a nézet tetején figyelmeztetés sorolja fel őket.
6. „Minden nyelv új oldalon kezdődjön” kapcsoló (alapból ki), a böngésző megjegyzi.
7. A Pokémon-választó külön bindert épít a kiválasztott Pokémonokból (egy vagy több), saját oldalszámozással; választás nélkül minden Pokémon egyben.
8. A nyelv- és állapotszűrő nem rendezi át a bindert: csak a találatot tartalmazó oldalak látszanak, a többi zseb halvány, az oldalszám a valódi binderé.
9. Az oldal az URL-ben van (`/binder?oldal=17`), nyilakkal és billentyűvel is lapozható; zsebre kattintva a kártya részletei nyílnak.

### S-68 Böngésző-ikon és fülcím
Mint gyűjtő, szeretném a böngészőfülön és a könyvjelzők között könnyen megtalálni az appot.

EF:
1. A fülön saját rajzú, Ultra Ball stílusú ikon látszik (SVG, 32 px-es PNG és Apple touch ikon).
2. A fül címe az alkalmazás neve (`config.json` `appTitle`, alapból a gyűjtemény neve).

### S-71 Fejléc: logó, név és verzió
Mint gyűjtő, szeretném, hogy a felület tetején a logó és az app neve látszódjon a verzióval, hogy tudjam, melyik változatot használom.

EF:
1. A fejlécben a logó (Ultra Ball vonalrajz, `currentColor` és akcentus, világos/sötét módban is jól látszik) és a „GMS @ Pallr v<verzió>” felirat áll.
2. A verzió a szerver `package.json`-jából jön (`/api/health` `version`), nem kézzel beírt szám.
3. A menü első két pontja „GMS Áttekintés” és „GMS Kártyák”.

### S-69 Szűrt lista szöveges exportja
Mint gyűjtő, szeretném az épp látható, szűrt listát szépen másolható szövegként kimenteni, hogy levélbe vagy chatbe illesztve ne essen szét.

EF:
1. A lista Export csoportjában „Másolás szövegként” (vágólapra) és „TXT” (fájl letöltése) gomb van.
2. A szöveg pontosan a látható kártyákat tartalmazza, a látható (szűrt, keresett, rendezett) sorrendben.
3. Fejléc: dátum, a kártyák száma (ebből hiányzik, úton), és ha van szűrő, a szűrők felsorolása.
4. Soronként egy kártya: `- Pokémon | Set (kód) | szám | nyomási változat | nyelv | állapot`. A megjegyzés szándékosan nem kerül bele. Állapot: Megvan, Úton vagy Hiányzik.
5. A formátum nem használ szóközös oszlopigazítást, így proporcionális betűtípusban is olvasható marad.
6. A vágólapra másolás után értesítés jelenik meg; ha a másolás nem sikerül, hibaüzenet, és a TXT letöltés továbbra is használható.
7. A TXT fájlneve a szűrőkből készül (pl. `GMS-hianylista-de-2026-11-30.txt`).

### S-70 Táblázat rendezése az oszlopfejlécre kattintva
Mint gyűjtő, szeretném a táblázat nézetben az oszlopok fejlécére kattintva rendezni a listát, növekvő és csökkenő irányban is.

EF:
1. Minden adatoszlop fejléce rendez: megvan, úton, Pokémon, set, setkód, kártyaszám, nyomási változat, nyelv, megjegyzés (a kép oszlop nem).
2. Az első kattintás növekvő rendezést ad, ugyanarra az oszlopra újra kattintva az irány vált; másik oszlopra kattintva újra növekvő.
3. Az aktív oszlopon nyíl jelzi az irányt (`aria-sort`); a felső Rendezés mező és az irányváltó ugyanazt az állapotot mutatja.
4. A rendezés az URL-ben van (`rendezes=…&irany=csokkeno`), a szűrők megmaradnak; az egyenlők a többi szempont szerint rendeződnek.

## 9. MS (Masterset)

### S-72 MS menü és MS Áttekintés
Mint gyűjtő, szeretnék külön „MS Áttekintés” és „MS Kártyák” menüpontot, hogy az angol set-masterset-eimet a GMS-től függetlenül lássam.

EF:
1. A fejléc menüjében a „GMS Kártyák” után „MS Áttekintés” és „MS Kártyák” áll; az aktív pont kiemelt.
2. Az MS Áttekintés (`/ms`) a GMS áttekintőhöz hasonló: megvan / összes szám és százalék, kördiagram, setenkénti haladás (a hiányzók száma szerint rendezve), „Majdnem kész” setek, finish szerinti bontás, 15 véletlen kártya sávja, legutóbb megszerzett lapok.
3. Az MS Áttekintésen nincs nyelv- és Pokémon-blokk; a sávokra kattintva a hiányzó lapok MS listája nyílik.
4. Üres MS esetén üzenet és a „Set felvétele” link látszik.
5. Az MS számai csak az MS lapjaiból jönnek; a GMS Áttekintés számai az MS-től nem változnak.

### S-73 MS Kártyák
Mint gyűjtő, szeretném az MS lapjait a GMS listához hasonlóan böngészni, keresni, szűrni, jelölni és szerkeszteni.

EF:
1. Az MS Kártyák (`/ms/kartyak`) rács és táblázat nézetet, keresést (kártya neve, set, szám, megjegyzés), szűrőket (kártya neve, set, setkód, nyomási változat, kép, megvan / úton) és rendezést ad, az URL az állapotot tárolja (`/ms/kartyak?set=…`).
2. Nincs nyelv szűrő, nyelv oszlop és nyelv felirat; a „Pokémon” helyett „Kártya neve” szerepel.
3. A megvan és az úton jelölés, a részletek panel, a szerkesztés, a törlés, a saját kép és a kép újrakeresése az MS lapjaira működik, és csak az MS lapjait érinti.
4. Új kártya kézzel is felvehető (nyelv nélküli űrlap, mindig angol); azonos set, szám és nyomási változat másodszor nem vehető fel (409).
5. A lista exportja (XLSX, CSV, szöveg) csak az MS lapjait tartalmazza, a fájlnév `MS-…`.
6. Egy MS lap azonosítója és állapota független a GMS azonos nevű lapjától.

### S-74 Set felvétele a TCGcollectorról
Mint gyűjtő, szeretném egy angol set összes lapját egyszerre felvenni a TCGcollectorról, hogy ne kézzel kelljen begépelni.

EF:
1. Az „Új set” oldalon (`/ms/setek`) a „GMS set” könyvjelző, a TCGcollector setlistájára mutató link és a beillesztő mező van.
2. A set oldalán a könyvjelzőre kattintva a lapok listája a vágólapra kerül; beillesztés után az app azonnal előnézetet mutat (lapok, variánsok, sorok, új nyomási változatok, becsült idő), és semmit nem ír az adatbázisba.
3. Csak a nemzetközi (angol) lapok vehetők fel; más régió esetén érthető hibaüzenet.
4. A „Felvétel indítása” után a háttérben minden lap saját oldala (szettkód, nagy kép) és a képek letöltődnek (kb. 1 kérés/másodperc), a folyamatjelző mutatja a lépést; közben az app használható.
5. Minden lap minden variánsa külön sor, a megjegyzésben `Forrás: <TCGcollector lap linkje>`; az ismeretlen variánsnév új nyomási változat lesz.
5a. A set felvételekor az app a TCGcollector-gyűjteményedből is átveszi, melyik lap melyik variánsa van meg (csak az angol példányok számítanak): ezek „megvan” állapotban kerülnek be, a többi „nincs meg”. Az előnézet mutatja, hány sor lesz „megvan”. Ha nem vagy bejelentkezve a TCGcollectoron, minden sor „nincs meg”.
6. Már felvett setet az app nem vesz fel újra (409, „Ez a set már szerepel az MS-ben”).
7. Hálózati hiba esetén semmi nem kerül be, és a hiba oka látszik.
8. A felvételi ablak kész állapotában az új lapok megnyithatók az MS listában a set szűrőjével.

### S-75 Set törlése az MS-ből
Mint gyűjtő, szeretnék egy tévesen felvett vagy már nem kellő setet törölni.

EF:
1. Az „Új set” oldal alján a felvett setek listája (név, kód, lapok, ebből megvan) törlés gombbal.
2. Két lépéses megerősítés: Igen / Nem, majd a `TÖRÖLHETŐ` szó beírása.
3. Törlés előtt mentés készül a szokásos helyre; ha az nem sikerül, semmi nem törlődik, és a hiba oka látszik.
4. Sikeres mentés után a set minden lapja és képe törlődik; a GMS lapjai érintetlenek maradnak; a set újra felvehető.

### S-77 MS szintek: Base szint, Master szint, Grand Master szint
Mint gyűjtő, szeretném egy set haladását Base, Master és Grand Master szinten is látni, és a szintek szerint szűrni a lapokat.

EF:
1. Minden MS sor egy szintet kap (K-18 szabálya): Base (számozott lap alap variánsa), Master-extra (secret rare), Grand-extra (minden más variáns). Promó setnél nincs Base és nincs Grand-extra: minden sor egyetlen „Master set” része.
   - Az Áttekintésen a promó set kártyáján a három gyűrű helyett egyetlen „Master set” gyűrű van; a Szint szűrő rejtett, ha csak promó set van az MS-ben.
2. Az MS Áttekintésen a főkör alatt „Szintek” blokk: setenként egy kártya három gyűrűvel (Base, Master, Grand Master; megvan / összes, %); a gyűrű az adott set adott szintjének hiányzó lapjaira szűrt MS listára visz. A főkör jelmagyarázatában a „Megvan” szín is szerepel. A kártya fejlécében a set neve helyett a set logója áll (logó nélkül a név); a magyarázó szöveg nincs az oldalon.
3. Az MS Kártyák nézetben „Szint” szűrő: mind, Base, Master (Base-szel együtt), Grand Master (mind), csak Master-extra, csak Grand-extra; aktív szűrő chipként látszik, URL-ben `szint=`.
4. A táblázatban „Szint” oszlop, a részleteknél „Szint” sor.
5. A Beállítások nyomási változatok listájában változatonként átállítható: „Base / Master” vagy „Csak Grand Master”; a szintek azonnal újraszámolódnak.
6. A GMS Grand Master set funkciója és a GMS nézetei változatlanok, a szint szűrő csak az MS-ben jelenik meg.
8. A promó set neve tartalmazza az éra nevét („Scarlet & Violet Promo”). Az Áttekintés szintkártyái éra szerint csoportosítva, a legújabb éra elöl; érán belül a legfrissebb set elöl, a promó az éra végén.
9. A 30th Celebration kollekció is egyetlen master set (egy gyűrű), a kártyán a set logója mellett a Pikachu-fejes „30” logó áll.
7. A set logója új set felvételekor automatikusan letöltődik (TCGcollector set-oldal), törléskor törlődik; a logó nélküli setek logója pótolható.

### S-76 MS a mentésben és az exportban
Mint gyűjtő, szeretném, hogy az MS adatai is a napi mentésben legyenek.

EF:
1. A napi mentés SQLite másolata az MS lapjait és setjeit is tartalmazza (ugyanabban az adatbázisban vannak).
2. A mentés mappájában a `gms-ÉÉÉÉ-HH-NN.xlsx` mellett `gms-ms-ÉÉÉÉ-HH-NN.xlsx` készül az MS lapjairól; a megőrzési szabály mindkettőre vonatkozik.
3. A képtükör az MS képeit is másolja (`ms<azonosító>-<hash>.webp`).

### S-78 Futtatás konténerben a NAS-on
Mint gyűjtő, szeretném, ha az app Docker konténerként is elindítható lenne az otthoni NAS-omon Portainerből, hogy ne csak a Macen éljen.

EF:
1. A repóból Docker image épül (amd64 és arm64), és a GitHub Actions a `ghcr.io/pcsepregi/gms` címre publikálja.
2. A konténer nem root felhasználóval fut, `healthy` állapotot jelez, a NAS-on a portról elérhető.
3. Az adatbázis, a képek és a mentések a konténeren kívüli tárolón vannak; az image frissítése nem veszíti el őket, és az image nem tartalmaz adatot.
4. A napi mentés célmappája, a port, az időzóna és az engedélyezett címek környezeti változókkal állíthatók.
5. A Mac-es adatbázis egyszer átvihető a NAS-ra az útmutató lépéseivel.

### S-80 MS set szinkronizálása a TCGcollectorral
Mint gyűjtő, szeretném egy már felvett MS setet a TCGcollectorral összevetni és frissíteni, hogy a később odakerült lapok is bekerüljenek, de a már megszerzett lapjaim és a megjegyzéseim ne sérüljenek.

EF:
1. A Beállításokban „MS setek szinkronizálása” blokk: a felvett setek listája (set, kód, lapok), soronként „Szinkronizálás” gombbal (telefonon is használható, világos és sötét módban).
2. A gomb panelt nyit: link a set TCGcollector-oldalára, a „GMS set” könyvjelző, és mező a kimásolt szöveg beillesztéséhez. A szerver a TCGcollector set-oldalát nem kéri le; a beillesztés előtt semmi nem történik.
3. Beillesztés után előnézet: hány új sor, hány változatlan, hány eltűnt; az új sorokból hány van meg a TCGcollector-gyűjteményben; új nyomási változatok. Másik setről szóló, nem nemzetközi vagy üres adatra érthető hibaüzenet.
4. „N új sor felvétele”: azonnal indul (megerősítés nélkül), háttérben, a set felvételével azonos szabályokkal (szettkód, kép, megjegyzés-forrás, variánsnevek). Folyamatjelző látszik.
5. Az „eltűnt” lapok (az MS-ben van TCGcollector-forrással, a beillesztett adatban nincs) listája látszik (azonosító, név, szám, változat, megvan/úton jelzés). Törlésük külön gombbal, Igen / Nem megerősítéssel; előtte mentés készül, ha az nem sikerül, semmi nem törlődik. Az app soha nem töröl megerősítés nélkül.
6. A meglévő sorok megjegyzése, „megvan” és „úton” állapota, képe és a kézzel felvett (nem TCGcollector-forrású) sorok a szinkron után is változatlanok; a GMS lapjai érintetlenek.
7. Ha a set naprakész, az előnézet ezt mondja, és nincs teendő.

## 10. Mobil nézet (K-20)

### S-79 Telefonos használat
Mint gyűjtő, telefonon is szeretném használni az appot, hogy kártyavásáron vagy boltban lássam, mi hiányzik.
EF ([részletek](mobile-view.md)), megvalósítva:
1. 390 px szélességen egyik oldal sem csúszik ki vízszintesen, világos és sötét módban sem.
2. A menü alsó tabsáv (Áttekintés, Kártyák, Binder, Beállítások; MS módban Setek), felül GMS | MS váltó.
3. A szűrők egy „Szűrők” gombbal nyíló alsó lapon vannak, élő találatszámmal; a bekapcsolt szűrők chipként látszanak.
4. A táblázat helyett kártyás sorlista van; a megvan jelölés és a részletek nagy érintési felülettel (min. 44 px) működnek.
5. A részletek, a szerkesztés és az új kártya teljes képernyős, rögzített alsó műveleti sávval.
6. A Binder 3 oszlopos oldalakban jelenik meg, gombokkal és legördülővel lapozható (húzással lapozás később); az oldalszámok megegyeznek az asztali nézetével.
7. Az Új Pokémon / Új set felvétele gépes funkció marad (telefonon olvasható tájékoztatás).
