# MS (Masterset)

Az MS a GMS mellett egy **második, teljesen különálló gyűjtemény**: azoknak a Pokémon TCG setekből álló masterset-eknek a nyilvántartása, amelyeket felveszel. Csak angol (nemzetközi) lapok szerepelnek benne. A két gyűjtemény lapjai nem keverednek: ha egy Lechonk szerepel az MS-ben, az nem jelenti, hogy a GMS-ben is megvan, és fordítva.

## Menü

- **GMS Áttekintés, GMS Kártyák:** a Lechonk / Oinkologne gyűjtemény, ahogy eddig.
- **MS Áttekintés** (`/ms`): megvan / összes, kördiagram, setenkénti haladás, majdnem kész setek, finish szerinti bontás, véletlen kártyák sávja, legutóbb megszerzett lapok. Nincs nyelv- és Pokémon-blokk.
- **MS Kártyák** (`/ms/kartyak`): rács és táblázat, keresés, szűrők (kártya neve, set, setkód, nyomási változat, kép, megvan, úton), rendezés, részletek, szerkesztés, törlés, saját kép, export (XLSX, CSV, szöveg). Nincs nyelv; a „Pokémon” helyett „Kártya neve” szerepel.
- **Új set** (`/ms/setek`, az MS Kártyák „Új set” gombjáról): set felvétele a TCGcollectorról, és a felvett setek listája törléssel.
- A Binder a GMS-ről szól, az MS-t nem érinti. A Beállítások nyomási változat listája közös a két gyűjteményben (itt állítható az MS szint, lásd „Szintek”).

## Set felvétele

1. **Egyszeri előkészítés:** az „Új set” oldalon húzd a „GMS set” gombot a böngésző könyvjelzősávjára (Cmd+Shift+B mutatja). Ez más, mint az Új Pokémon „GMS” könyvjelzője: ez a TCGcollector **set-oldalain** működik.
2. Nyisd meg a TCGcollector nemzetközi setlistáját (az oldalon a link), kattints a kívánt setre (pl. Prismatic Evolutions), várd meg, amíg betölt, és kattints a „GMS set” könyvjelzőre. A nemzetközi (Intl) régió legyen kiválasztva.
3. Gyere vissza az appba, és illeszd be a vágólap tartalmát (Cmd+V). Az app előnézetet mutat (lapok, variánsok, sorok, új nyomási változatok, becsült idő), és semmit nem ír az adatbázisba.
4. A „Felvétel indítása” után a háttérben letöltődik minden lap saját oldala (szettkód, nagy kép), majd egy tranzakcióban bekerülnek a sorok, végül a képek. Kb. 1 kérés/másodperc, egy set pár perc. Közben használhatod az appot.

Szabályok:

- Minden lap **minden variánsa külön sor**, a megjegyzésben `Forrás: <TCGcollector lap linkje>`.
- **Gyűjtemény átvétele:** a könyvjelző a bejelentkezett TCGcollector-fiókod gyűjteményéből is kiolvassa, melyik lap melyik variánsa van meg nálad (csak az angol példányok számítanak, a darabszám nem). Ezek „megvan” állapotban kerülnek be, a többi „nincs meg”; az előnézet mutatja az arányt. Ha nem vagy bejelentkezve, minden sor „nincs meg”. Az átvett lapok nem kerülnek a „legutóbb megszerzett” listára.
- A variánsnevek a TCGcollector nevével kerülnek be (lásd „Variánsnevek” lent). A nyomási változatok listája közös a két gyűjteményben.
- A kártya neve a TCGcollector lapcíméből jön (lehet Pokémon, Trainer vagy Energy).
- Már felvett setet az app nem vesz fel újra. Törlés után újra felvehető.
- Hálózati hiba esetén semmi nem kerül be.
- A TCGcollector feltételei ugyanazok, mint az Új Pokémon esetében ([Új Pokémon](new-pokemon.md)): csak a te kérésedre, kis tempóban, egy setre fut; az oldalak tükrözése nincs.

A kezdeti setek: Scarlet & Violet (alapsor), Shrouded Fable, Journey Together, Destined Rivals, Prismatic Evolutions, Scarlet & Violet Promos (a TCGcollectoron 258, 99, 190, 244, 180 és 226 lap).

## Set szinkronizálása

Ha egy már felvett setbe a TCGcollectoron újabb lapok kerültek, nem kell a setet törölni és újra felvenni: a **Beállítások → MS setek szinkronizálása** listában a set melletti „Szinkronizálás” gombbal pótolhatók.

1. A gomb panelt nyit: nyisd meg a set oldalát a TCGcollectoron (link a panelben), kattints a „GMS set” könyvjelzőre (a nemzetközi régió legyen kiválasztva), majd illeszd be a kimásolt szöveget. A szerver a TCGcollector set-oldalát nem kéri le, ugyanúgy a böngésződből jön az adat, mint a felvételnél; a beillesztésig semmi nem történik.
2. **Előnézet:** hány új sor, hány változatlan, hány eltűnt; az új sorokból hány van meg a TCGcollector-gyűjteményedben; új nyomási változatok. Másik setről szóló adatot az app elutasít.
3. **Új lapok:** a „N új sor felvétele” azonnal indul, megerősítés nélkül. Ugyanazok a szabályok, mint a set felvételénél (szettkód, kép, megjegyzés `Forrás: …`, a TCGcollector variánsnevei, „megvan” a TCGcollector-gyűjteményedből).
4. **Eltűnt lapok:** ami az MS-ben van (TCGcollector-forrással), de a beillesztett adatban nincs. A lista látszik, a törlés külön gombbal és Igen / Nem megerősítéssel megy; előtte mentés készül (ha az nem sikerül, semmi nem törlődik). Az app soha nem töröl magától. Kézzel felvett sort (nincs TCGcollector-forrás a megjegyzésben) a szinkron eltűntnek sem tekint.
5. A meglévő sorok megjegyzéséhez, „megvan” és „úton” állapotához, képéhez a szinkron nem nyúl.

## Set törlése

Az „Új set” oldal alján a felvett setek listája törlés gombbal. Két megerősítés: Igen / Nem, majd a `TÖRÖLHETŐ` szó beírása. A törlés előtt mentés készül a szokásos helyre (OneDrive GMS mappa); ha a mentés nem sikerül, semmi nem törlődik. Sikeres mentés után a set lapjai és képei törlődnek; a GMS-hez nem nyúl.

## Set-logó

A set logóját az app a TCGcollector set-oldalának `og:image` képéből szedi le (a „GMS set” könyvjelző a böngészőből elküldi a kép URL-jét, mert a TCGcollector Cloudflare-védelme a szerver set-oldal-kéréseit néha köztes oldallal blokkolja; ha az URL nem érkezik meg, a szerver a set-oldalról próbálja, legfeljebb négyszer, szünettel. **A könyvjelzőt a frissítés után egyszer újra kell húzni a könyvjelzősávra** az „Új set” oldalról, hogy az új változat küldje a logót) (átlátszó PNG, eltárolva átlátszó WebP-ként, legfeljebb 480 px szélesen, `msset<set azonosító>-<hash>.webp` néven a képek mappájában). Új set felvételekor a lapképek után automatikusan letöltődik; ha nem sikerül, a set felvétele ettől még sikeres, és a logó utólag pótolható: `POST /api/ms/sets/logos` (a logó nélküli setekre). Az MS Áttekintés megnyitásakor, ha van logó nélküli set, az oldal egyszer magától megkéri a pótlást. A logó az Áttekintés szintkártyáin a set neve helyett látszik (sötét témában világos alapon), a név az alternatív szöveg. A set törlésekor a logó is törlődik.

## Mentés és export

- A napi mentés SQLite másolata az MS-t is tartalmazza (ugyanabban az adatbázisban van); az XLSX mellett `gms-ms-ÉÉÉÉ-HH-NN.xlsx` készül az MS lapjairól.
- Az MS Kártyák Export gombjai az MS lapjait adják (`MS-…` fájlnév).

## Műszaki háttér

[Technikai specifikáció 18. fejezet](technical-spec.md), tesztek: [Tesztspecifikáció 4.12](test-spec.md).

## Szintek: Base szint, Master szint, Grand Master szint

Az MS-ben minden set háromféle teljességi szinten követhető. Ez a setre értelmezett MS-fogalom, **nem azonos** a GMS „Grand Master set” funkciójával (az a Pokémon összes lapja).

- **Base szint:** a set számozott lapjai (pl. SVI 1–198) az „alap” variánsaikban: Normal / Non-holo / Normal Holo, Reverse Holo, Poké Ball és Master Ball reverse holo, és az újabb setek többi ball reverse holója.
- **Master szint:** a Base szint, plusz a secret rare-ek (a kártyaszám a set létszámán túl van, pl. 199/198). Promó setnél (pl. SV Promos) nincs külön Base és nincs Grand Master szint sem: csak egyfajta master set van, minden lap (a stampek is) ennek része. A **30th Celebration** (kód: 30C) kollekció is egyetlen master set, mint a promó: egyetlen gyűrű, a kártyán a set logója mellett a 30th Celebration Pikachu-logó (`packages/web/public/sets/30c-pikachu.png`). Az Áttekintésen a promó set egyetlen „Master set” gyűrűt kap (a kártya közepén), a listában és a részleteknél „Master set” a szint, a Szint szűrő pedig el sem jelenik, ha csak promó set van az MS-ben.
- **Grand Master szint:** a Master szint, plusz minden más variáns (stamp, Cosmos Holo stb.), vagyis az MS minden sora.

Minden sor pontosan egy szintet kap, a szintek egymásra épülnek. Az MS Áttekintés „Szintek” blokkja közvetlenül a főkör alatt setenként egy kártyát mutat (a kártya fejlécében a set logója áll, logó nélkül a set neve), benne a Base, a Master és a Grand Master szint gyűrűjével (megvan / összes, %); a gyűrűre kattintva az adott set adott szintjének hiányzó lapjai jelennek meg. Ha egy szint 100%-os (minden lap megvan), a gyűrű tompa, piszkos zöld (`--complete`, világos és sötét témában is), különben az alap színű. A főkör jelmagyarázata a „Megvan” és a „Hiányzik” színt is tartalmazza.

**Setkód az importnál.** Az importer minden lap TCGcollector-oldaláról kiolvassa a setkódot; ha egy lap oldala nem érhető el vagy nincs rajta kód, a set többi lapjáról pótolja, és ez nem hiba (a hiányzó kódú lap azonosítója a naplóba kerül: „tcgcollector hiányzó szettkód”). A „N lapnál nem sikerült a szettkódot kiolvasni” figyelmeztetés csak akkor jelenik meg, ha a set egyetlen lapjáról sem olvasható ki a kód. A „… Promos No. 500” című lapnál a „No.” a kártyaszám előtagja, a setnév „… Promos”; a korábban „… Promos No.” setnévvel felvett lapot az app induláskor a set nevére javítja.

**Mellékelt set-logók.** A Mega Evolution Promos (MEP) és a Scarlet & Violet Promos (SVP) setnél (a TCGcollector set-oldalának képe náluk csak a „Promo” csillag-jelvény) a TCGcollectorról töltött logó helyett a Pali által megadott logó áll (`packages/web/public/sets/mep.png`, `svp.png`; a `HomePage.tsx` `SET_LOGO_OVERRIDES` táblája kód szerint).

**Érák és sorrend.** A set nevét és kódját a TCGcollector adja. A promó set általános neve („Promo”) elé az app odateszi az éra nevét (pl. „Scarlet & Violet Promo”), felvételkor és a már felvett setekre is (induláskor, egyszer). Az éra a set kódjából jön (`shared/src/eras.ts`: Sword & Shield, Scarlet & Violet, Mega Evolution; új setnél a kódot az éra listájához kell írni). Az Áttekintés „Szintek” blokkja éra szerint csoportosít (az éra neve függőleges, az éra színét viselő sávban áll a setkártyák sávjának bal szélén; a setkártyán csak a set logója áll, felirat nélkül; a sávban az éra logója áll elforgatva (`packages/web/public/eras/`: Scarlet & Violet, Mega Evolution; ahol nincs logó, az éra neve): a legújabb éra elöl, érán belül a legfrissebb set elöl (a megjelenési dátumok táblája szerint), a promó set az éra végén; az ismeretlen éra „Egyéb” csoportban a lista végén.

Az MS Kártyák nézetben a „Szint” szűrő: Base, Master (Base-szel együtt), Grand Master (mind), **csak Master-extra** (a Masterben van, de a Baseben nincs) és **csak Grand-extra** (a Grand Masterben van, de a Masterben nincs). A táblázatban „Szint” oszlop, a részleteknél „Szint” sor van.

Hogy mely nyomási változatok tartoznak csak a Grand Master szintbe, a **Beállítások → Nyomási változatok** listában az „MS szint” oszlopban állítható („Base / Master” vagy „Csak Grand Master”). Alapértelmezés: az alap fajták (fent) Base / Master, minden más csak Grand Master; az új nyomási változat is ezt kapja. A módosítás azonnal érvényes, nem kell újra importálni.

## Variánsnevek (nyomási változatok)

Az MS a TCGcollector variántípusait változtatás nélkül használja (pl. „Normal Holo”, „Non-holo”, „Reverse Holo”, „Cosmos Holo”). A GMS-ben használt átnevezések (pl. „Normal Holo” → „Holo”, „Non-holo” → „Normal”) csak a GMS importjára vonatkoznak. Az azonos nevű, már meglévő nyomási változat közös marad, a többi új változatként jön létre.
