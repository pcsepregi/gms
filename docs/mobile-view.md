# Mobil nézet – terv

| | |
|---|---|
| Állapot | **Megvalósítva** (1. és 2. lépés, a Binder is); a NAS-os elérés és a PWA ikon külön téma |
| Követelmény | K-20 ([business-requirements.md](business-requirements.md)), story S-79 |
| Célméret | 390 × 844 px (iPhone-méret), 360–430 px szélességig; világos és sötét téma |

> **Megvalósítás (2026-12-13):** a terv szerint elkészült: egysoros felső sáv GMS | MS váltóval, alsó tabsáv,
> szűrő alsó lap élő találatszámmal, „Továbbiak” (⋯) lap, sorlista a táblázat helyett, teljes képernyős
> részletek és űrlap, 3 oszlopos Binder, sorkártyás nyomásiváltozat-lista. A kép a valódi kódból készült
> (minta adattal): `docs/mobile-view/megvalositas/`. Eltérések a tervtől: a Binder oldalai még nem húzással
> lapozhatók (gombbal és legördülővel igen); a témaváltó a Beállításokban van; a „Setek” lista nem kapott külön
> kártyás elrendezést (a táblázat vízszintesen görgethető); az Új Pokémon / Új set oldal olvasható, de a
> könyvjelzős felvétel gépes funkció.

## 1. Miért kell

Az app később a NAS-ról fut, Tailscale-en át elérhető, és telefonról is használni szeretnéd (pl. boltban, kártyavásáron
ránézni, mi hiányzik, és egy lapot megvan-ra állítani). A mostani felület asztali böngészőre készült. Kis képernyőn a
legfontosabb funkciók használhatók, de több helyen eltörik.

## 2. Mi törik el most (390 px szélességen)

A képek a `docs/mobile-view/jelenlegi/` mappában vannak, világos és sötét módban. Mérés: minden oldal vízszintesen
kicsúszik (a dokumentum szélesebb, mint a képernyő), ezért a telefon kicsinyítve mutatja az oldalt.

| Oldal | Mi a gond | Mért szélesség |
|---|---|---|
| Fejléc / menü (minden oldal) | A 6 menüpont két sorban, 2 soros címkékkel („GMS Kártyák”), a „Binder” kilóg jobbra; a fejléc kb. 130 px magas, a képernyő ~15%-a | 488 px |
| Áttekintés | A tartalom jó (egy oszlopba rendeződik), de a fejléc miatt kicsúszik | 488 px |
| Kártyák (rács) | A „Új Pokémon”, „Új kártya”, rendezés, nézetváltó egy sorban marad és 946 px-ig kitolja az oldalt; 6 szűrőgomb két sorban, a találatok csak görgetés után jönnek | 946 px |
| Kártyák (táblázat) | 1268 px széles táblázat, az oldal 947 px, a Set oszlop már az első képernyőn levágódik | 947 px |
| Szűrőlenyíló | A kinyíló panel a gomb alatt jobbra kicsúszik a képernyőről, a „Nyelv” lista fele levágva | |
| Részletek / szerkesztés | A panel szélessége jó, de a teljes képernyőn nincs rögzített alsó sáv; a gombok kicsik (kb. 32 px) | |
| Binder | A 3 × 4 oldal 4 oszlopa már kicsi (a kép alig látszik, a nyelvcímke és a név összeér), a Pokémon- és nyelvválasztó kilóg | 488 px |
| MS Áttekintés / Setek | Hasonló, mint a GMS: a fejléc miatt kicsúszik | 488 px |
| Új Pokémon | Hosszú magyarázó szöveg, jól olvasható, a könyvjelző-húzás telefonon nem működik (lásd 6. fejezet) | 488 px |
| Beállítások | A nyomási változatok táblázata 858 px széles | 858 px |

## 3. Alapelvek

- Ugyanaz a dizájnnyelv: meleg szürkék, egyetlen földes narancs kiemelőszín, nincs színátmenet, üveghatás. A színek,
  betűk és sarkok a mostani változókból jönnek, **nem készül külön mobil téma**.
- Egy CSS-töréspont: **720 px alatt** mobilnézet (ez már most is a töréspont a CSS-ben). Nincs külön mobil app, nincs
  külön oldal: ugyanaz a React kód, ugyanazok az útvonalak és URL-ek.
- Érintési felület legalább **44 × 44 px** (jelenleg 28–36 px).
- Minden gomb, ami mellett nincs szöveg, kap `aria-label`-t (ez most is szabály).
- A világos/sötét választó megmarad, a rendszer beállítását követve.
- Telefonon nincs hover-függő funkció; a billentyűparancsok (pl. `/` a kereséshez) csak asztali gépen.

## 4. Oldalankénti terv

A tervképek a `docs/mobile-view/terv/` mappában vannak (világos és sötét). Ezek **vázlatok** a valódi színekkel; a
végleges kinézetet a megvalósítás után valódi adattal ellenőrizzük.

### 4.1 Fejléc és navigáció

![Áttekintés terv](mobile-view/terv/1-attekintes-light.png)

- A kétsoros fejléc helyett **egysoros felső sáv**: logó, rövid cím („GMS”, az „@ gép v0.1.0” feliratot telefonon a
  Beállításokba tesszük), **GMS | MS váltó**, és téma ikon.
- **Alsó tabsáv** (hüvelykujjal elérhető), 4 elem: Áttekintés, Kártyák, Binder, Beállítások. MS módban a Binder helyén
  a **Setek** áll. A GMS | MS váltó egyben az „MS …” menüpontokat is kiváltja, így a 6 menüpontból 4 tab lesz.
- A mentési figyelmeztetés sávja marad a felső sáv fölött, egy sorban rövidítve.
- Az aktív tab a kiemelőszínnel és félkövérrel jelölt; a tabsáv az iPhone alsó biztonsági sávját is kezeli
  (`env(safe-area-inset-bottom)`).

### 4.2 Áttekintés (GMS és MS)

- Egy oszlop. A nagy kördiagram és a „22 / 43” szám egymás mellett, kisebb gyűrűvel (110 px), alatta a Pokémonok.
- A nyelvi gyűrűk **két oszlopban**, a 15 véletlen kártyakép sáv vízszintesen görgethető (ez most is az).
- MS: a setkártyák egy oszlopban, a három szint gyűrűje a kártyán belül egymás mellett; a promó/30th egyetlen gyűrű marad.
- A „majdnem kész” és „legutóbb megszerzett” listák egy oszlopban, nagy érintési sorokkal.

### 4.3 Kártyák: rács

![Rács és szűrőlap](mobile-view/terv/2-racs-light.png)

- Fejléc: cím és darabszám; jobbra egy **+** gomb (Új kártya). Az Export, Új Pokémon / Új set és a rendezés a
  **⋯ menübe** kerül (alsó lap), mert ritkán kellenek telefonon.
- A **⋯ („Továbbiak”) menü** alsó lapként nyílik, soraiban: Exportálás (Excel, CSV, szöveg másolása), Új Pokémon / Új set felvétele, Rendezés, Nézet (rács | lista). Így a fejlécben csak **két gomb** marad: ⋯ és ＋. Tervkép: [Továbbiak menü](mobile-view/terv/8-tobbi-menu-light.png), [sötét](mobile-view/terv/8-tobbi-menu-dark.png).
- Javaslat az asztali nézetre is: a Kártyák fejléc ott is tisztulhat, ha az Export, Új Pokémon és Nézet egy „⋯” legördülőbe kerül (a ＋ Új kártya, a keresés és a Szűrők marad kint). Ezt Pali döntse el.
- Egy sor: **kereső** és **Szűrők gomb a bekapcsolt szűrők számával**. A hat szűrőgomb helyett egy gomb.
- A bekapcsolt szűrők **chipként** a keresősor alatt, egy sorban vízszintesen görgethetően, „Törlés” linkkel.
- Rács: 2 oszlop (mint most, a 150 px-es csempe jó), a „Megvan” jelölő nagyobb (min. 44 px érintési felület, a vizuális
  jel marad 22 px). A csempére koppintás megnyitja a részleteket, a pipára koppintás vált.
- Végtelen görgetés helyett marad a mostani teljes lista (43 / ~700 lap); ha lassú, listavirtualizálás (lásd 8. fejezet).

### 4.4 Szűrők: alsó lap

![Szűrőlap](mobile-view/terv/3-szuro-lap-light.png)

- A „Szűrők” gomb **alsó lapot** nyit (a képernyő ~65%-a). Tetején az állapot (Mind / Megvan / Hiányzik) nagy
  szegmentált gombként, alatta a szűrők sorai: Pokémon, Nyelv, Set, Setkód, Nyomási változat, Kép, Úton.
- Egy sorra koppintva a sor **kinyílik a lapon belül** (jelölőnégyzetes lista keresővel, mint most a legördülő); nem
  kicsúszó lebegő panel.
- Alul rögzített sáv: **Törlés** és **„21 találat mutatása”** (élő darabszám), bezárja a lapot.
- Ugyanez az alsó lap az MS Kártyák szűrője is (kiegészítve a Szint szűrővel).
- A szűrők továbbra is az URL-ben vannak, így a böngésző Vissza gombja és a megosztható link működik.

### 4.5 Kártyák: lista (a táblázat helyett)

![Kártyalista](mobile-view/terv/4-lista-light.png)

- Telefonon a táblázat **kártyás sorlistára** vált: bélyegkép (44 × 60), név, set, `SVI 154/198 · Normal · EN`, jobbra
  nagy pipa. Az „Úton” kék szöveggel a sor második sorában.
- A rendezés a „↕” gombbal nyíló lapról (oszlop + irány); a táblázat oszlopfejléces rendezése telefonon nem kell.
- A nézetváltó (rács | lista) marad; a mostani táblázat csak ≥ 720 px-en jelenik meg. A tárolt választás
  (`gms.cardView`) érvényes marad: telefonon a „table” érték listát jelent.

### 4.6 Részletek, szerkesztés, új kártya

![Részletek](mobile-view/terv/5-reszletek-light.png)

- A mostani oldalsó panel telefonon **teljes képernyős lap**: felül vissza nyíl, cím, ⋯ menü (Szerkesztés, Törlés,
  Kép újrakeresése, Saját kép).
- Kép felül (a szélesség ~60%-a), alatta nagy „Megvan” kapcsoló és az adatok kulcs–érték sorokban (mint most).
- Alul **rögzített műveleti sáv**: Szerkesztés és Törlés (a törlés megerősítése kisebb párbeszédablakban, két nagy
  gombbal).
- Szerkesztés / Új kártya: ugyanaz az űrlap egy oszlopban, a mezők teljes szélességűek, a bevitel `font-size: 16px`
  (hogy az iPhone ne nagyítson rá), a „Felvétel” gomb rögzített sáv alján.
- A kombinált (Combobox) mezők listája teljes szélességű, a billentyűzet fölé igazítva.

### 4.7 Binder

![Binder](mobile-view/terv/6-binder-light.png)

- Egy oldal **3 oszlop × 4 sor** (ugyanaz a 12 zseb; gépen 4 oszlop × 3 sor, telefonon 3 oszlop × 4 sor), mert 4 oszlop 390 px-en
  kicsi. A „lap” fogalma és az oldalszámozás **nem változik**, így a telefonon és gépen ugyanaz az oldal ugyanazt mutatja
  (`/binder?oldal=17`).
- Oldalak közt **vízszintes húzás** (swipe) és alul ‹ › gombok; az oldalszám és „7 / 12 megvan” a fejlécben.
- A Pokémon-, nyelv- és állapotválasztó a „Szűrők” alsó lapba kerül (mint a Kártyáknál), a „Minden nyelv új oldalon”
  kapcsoló is ott.
- A zseb alján csak a nyelvkód látszik (a név és szám elrejtve, mint most a kis méretnél); **koppintásra** a részletek
  lap nyílik. Hosszú nyomás nincs.

### 4.8 MS (Setek, Új set)

![MS](mobile-view/terv/7-ms-light.png)

- MS módban a tabsáv: Áttekintés, Kártyák, Setek, Beállítások. A Setek lista egy oszlopos kártyák: logó, név, haladás,
  szintek chipként.
- Az Új set / Új Pokémon felvétel **a könyvjelzős módszerrel telefonon nem használható** (lásd 6. fejezet), ezért a
  mobilnézetben ezek az oldalak csak olvashatók, a felvételhez gépre irányító szöveggel.

### 4.9 Beállítások

- Egy oszlop. Az Export gombok egymás alatt, teljes szélességben.
- A **nyomási változatok táblázata** telefonon sorlista: név + leírás + a Grand Master kapcsoló, a szerkesztés
  koppintásra nyílik. A mostani 858 px-es táblázat megszűnik.
- A „GMS @ gép v0.1.0” felirat ide kerül, a mentés állapotával együtt.

## 5. Műszaki megközelítés

1. **Viewport és alap**: a `meta viewport` már jó; hozzájön `viewport-fit=cover` és a `env(safe-area-inset-*)` a
   tabsávhoz. A `body` oldalirányú görgetése tiltva (`overflow-x: clip`), hogy kicsúszás ne maradjon észrevétlen.
2. **Közös hook**: `useIsMobile()` (`matchMedia('(max-width: 719px)')`), ahol a **szerkezet** más (tabsáv, szűrő-lap,
   lista a táblázat helyett); ahol csak a méret más, tiszta CSS marad.
3. **Új komponensek**: `BottomTabs`, `BottomSheet` (közös az alsó laphoz: szűrő, rendezés, ⋯ menü; fókuszcsapda, Esc,
   húzással zárás), `FilterSheet` (a `FilterMenu` opcióit használja újra), `CardList` (a `CardTable` mobil párja).
4. **Meglévők átalakítása**: `App.tsx` (fejléc), `CardsPage` (eszköztár), `Panel` (teljes képernyős mód), `CardForm`
   (mezők, rögzített sáv), `BinderPage` (3 oszlop, swipe, szűrők laphoz), `SettingsPage` (változatlista), `HomePage`/
   `MsSetsPage` (rács).
5. **Tesztek**: új Playwright-projekt „mobil” 390 × 844-en (és 360 × 740-en): minden oldalra „nincs vízszintes
   kicsúszás” ellenőrzés, a szűrő-lap, a pipa és a binder-lapozás kipróbálása, axe-ellenőrzés; érintési felület
   ≥ 44 px ellenőrzés a gombokra. A mostani asztali tesztek változatlanul futnak (1280 px).
6. **Képernyőképek**: a megvalósítás után valódi (minta)adattal, világos/sötét, a `docs/mobile-view/` mappába.

## 6. Ami nem a mobilnézet része, de a telefonos használathoz kell

Ezeket külön tervezzük, a mobilnézettől függetlenül; itt csak azért szerepelnek, mert a telefonos használat velük
együtt teljes:

- **Elérés a NAS-ról**: a szerver most csak `127.0.0.1`-en hallgat, Host/Origin ellenőrzéssel. NAS + Tailscale esetén a
  Tailscale címén is el kell érni, és a Host/Origin ellenőrzést erre kell hangolni. A Tailscale hálózat védi, de
  érdemes mérlegelni egy egyszerű belépést is (a hálózaton lévő minden eszköz írhatja az adatot). Ez egy külön
  döntés, nem része a mobilnézetnek.
- **HTTPS**: a vágólap-műveletek (pl. „Másolás szövegként”, képbeillesztés) és a „kezdőképernyőre” tett app-szerű
  használat HTTPS-t kér; a `tailscale serve` ezt adja.
- **Új Pokémon / Új set felvétele**: a TCGcollector könyvjelzős módszere telefonon (Safari) kényelmetlen. Az új
  Pokémon/set felvétel marad **gépes funkció**; telefonról a meglévő gyűjtemény nézése, keresése, megvan/úton jelölése
  és szerkesztése a cél.
- **Kezdőképernyős ikon / PWA**: opcionális, kis munka (manifest + ikon, a meglévő Ultra Ball). Offline mód **nincs**.

## 7. Becsült nagyságrend

Egy PR-ben nem érdemes: három lépésben, mindegyik önállóan kipróbálható.

| Lépés | Tartalom | Becslés |
|---|---|---|
| 1. Alap | Fejléc → felső sáv + alsó tabsáv, vízszintes kicsúszás megszüntetése minden oldalon, Beállítások és Áttekintés rendbe, mobil Playwright-projekt | közepes (kb. 1 PR) |
| 2. Kártyák | Szűrő alsó lap, ⋯ menü, rács finomítás, lista a táblázat helyett, teljes képernyős részletek, űrlap | nagy (a legtöbb munka, 1–2 PR) |
| 3. Binder és MS | Binder 3 × 4 swipe-pal, MS Setek, finomhangolás valódi adattal | közepes (kb. 1 PR) |
| 4. (opcionális) | PWA ikon, HTTPS-barát beállítások | kicsi |

Összesen **3 PR**, főként a `packages/web` változik (CSS + kb. 4 új komponens + 7 meglévő módosítása); a szerver és az
adatbázis **nem** változik. Az asztali nézet kinézete és viselkedése változatlan.

## 8. Kockázatok és nyitott kérdések

- **Lista hossza**: a valódi gyűjtemény ~700 lap; a rács 2 oszlopban hosszú, de a képek lusta betöltésűek. Ha lassú,
  listavirtualizálás kerül be (külön lépésben, csak ha mérés indokolja).
- **Binder 3×4 vs. 4×3**: a terv a 3 oszlopos, 4 soros elrendezést javasolja; ha ragaszkodsz a gyűjtőlap pontos
  képéhez (4 oszlop), a zsebek kisebbek lesznek (kb. 85 px széles).
- **Oldalirányú húzás és böngésző „vissza” gesztus**: iPhone Safarin a szélről húzás vissza lép; a binder-swipe a
  kép belsejében marad, és a gombok is mindig elérhetők.
- **Tabsáv és billentyűzet**: az űrlapoknál a tabsáv elrejtésre kerül, amíg a billentyűzet nyitva van.
- **Döntendő** (lásd a szálban): a nyomási változat és a többi ritka funkció mennyire kell telefonon; az Új
  Pokémon/set maradjon-e gépes funkció (javaslat: igen).
