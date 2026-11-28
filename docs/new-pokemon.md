# Új Pokémon felvétele és törlése

## Felvétel (Kártyák → Új Pokémon)

1. Beírod a Pokémon angol nevét; a mező az 1025 Pokémon beépített listájából egészíti ki
   (`packages/server/resources/pokedex.json`, forrás: PokeAPI, benne a japán, koreai és kínai nevek is).
2. A TCGcollector a Pokémon listaoldalát (`/pokedex/<sorszám>`) Cloudflare-ellenőrzéssel védi,
   ezért az app ezt nem tudja magától letölteni, és nem is próbálja kijátszani. Helyette a **GMS
   könyvjelző** (egyszer húzod a könyvjelzősávra) a te böngésződben kiolvassa az oldal lapjait,
   régióit és variánsait, és vágólapra másolja. Beilleszted az app mezőjébe.
3. Az app előnézetet mutat (lapok, variánsok, sorok nyelvenként, új nyomási változatok, becsült idő),
   és csak a „Felvétel indítása” gomb után ír az adatbázisba.
4. Háttérben: minden lap saját oldalát letölti (szettkód, nagy kép; kb. 1 kérés/másodperc), majd egy
   tranzakcióban felveszi a sorokat, végül letölti a képeket.

Szabályok (Pali döntései, 2026-11-28):

- Régiók: nemzetközi, JP, KR, CN (egyszerűsített kínai), ID. A nemzetközi lapból nyelvenként külön
  sor lesz (EN, DE, ES, FR, IT, PT). Traditional kínai, thai, latin-amerikai spanyol nem része
  a felvételnek; ezeket kézzel lehet pótolni.
- Minden variáns egy sor. A variánsnevek a meglévő nyomási változatokra képződnek
  (`VARIANT_ALIASES` a `tcgcollector/plan.ts`-ben); ami nem egyezik, új nyomási változat lesz a
  TCGcollector nevével.
- Minden új sor „nincs meg” állapotú, a megjegyzésben `Forrás: <TCGcollector lap linkje>`.
- Már felvett Pokémonnál üzenet („Ez a Pokémon már szerepel…”), a gomb csak új Pokémonhoz való.
- Képek: a lap TCGcollector-képe a lap saját nyelvén pontos kép (EN / JA / KO / ZHS / ID), a többi
  európai nyelvnél tartalék (angol) kép. Ami nem jön le, azt a szokásos képkereső (TCGdex stb.) keresi.
- Kézzel felvett lapnál a képkereső a felvett TCGcollector lapokat is használja forrásként
  (`tcgcollector_card` tábla, `images/tcgcollector.ts`), a Pokémon helyi neveivel az ázsiai
  adatbázisokban is keres (`pokedex.ts`).

A TCGcollector feltételei (2026-11-28): a robots.txt engedi a Pokédex-oldalakat, de a feltételek
tiltják az oldal tartalmának tükrözését (csak személyes, nem kereskedelmi használat), az API zárt.
Ezért a felvétel csak a felhasználó kérésére, kis tempóban, egy Pokémonra fut.

## Törlés (Beállítások → Pokémon törlése)

A felvett Pokémonok listája törlés gombbal. Két megerősítés: először Igen/Nem, aztán a
`TÖRÖLHETŐ` szót be kell írni. Ezután a program mentést készít a szokásos helyre (OneDrive GMS
mappa, ugyanaz, mint a napi mentés); **ha a mentés nem sikerül, nem töröl semmit**, és a hibát az
okkal együtt kiírja. Sikeres mentés után törli a Pokémon összes kártyáját, képét és a hozzá
tartozó TCGcollector-lapokat. A Lechonk és az Oinkologne is törölhető.

## Hibaelhárítás

- „Nem a GMS könyvjelző eredménye”: a könyvjelzőt a TCGcollector Pokémon-oldalán kell megnyomni
  (a címben `/pokedex/<szám>` van), nem a kereső- vagy kártyaoldalon.
- Kevesebb lap, mint várt: az oldalon nem az „All regions” volt kiválasztva.
- „Nem érem el a TCGcollectort”: semmi nem került be; próbáld újra, ha van internet.
