/**
 * Szettek megjelenési dátuma régiónként, a binder nézet időrendjéhez.
 *
 * Forrás: a TCGcollector szettlistái (tcgcollector.com/sets/intl, /jp, /kr, /cn, /id),
 * kiolvasva 2026-11-28-án; a Scarlet & Violet kortól (2022 ősz) kezdve. Egy sor:
 * `SZETTKÓD|ÉÉÉÉ-HH-NN|Szett neve` (a kód hiányozhat). Új szett felvételéhez elég ide egy
 * sort írni; a frissítés módja a docs/binder.md-ben van.
 *
 * A thai és a hagyományos kínai kiadást a TCGcollector nem vezeti: ezeknél a japán dátum
 * adja a sorrendet (ugyanazokat a szetteket, ugyanabban a sorrendben adják ki).
 */
import type { Card } from './types.js';

export type ReleaseRegion = 'intl' | 'jp' | 'kr' | 'cn' | 'id';

const RAW: Record<ReleaseRegion, string> = {
  intl: `
FLO|2027-02-05|Flowing Fists
DLR|2026-11-06|Delta Reign
30C|2026-09-16|30th Celebration
PBL|2026-07-17|Pitch Black
CRI|2026-05-22|Chaos Rising
POR|2026-03-27|Perfect Order
ASC|2026-01-30|Ascended Heroes
PFL|2025-11-14|Phantasmal Flames
MEG|2025-09-26|Mega Evolution
MEE|2025-09-26|Mega Evolution Energies
MEP|2025-09-13|Mega Evolution Promos
BLK|2025-07-18|Black Bolt
WHT|2025-07-18|White Flare
DRI|2025-05-30|Destined Rivals
JTG|2025-03-28|Journey Together
PRE|2025-01-17|Prismatic Evolutions
SSP|2024-11-08|Surging Sparks
SCR|2024-09-13|Stellar Crown
SFA|2024-08-02|Shrouded Fable
TWM|2024-05-24|Twilight Masquerade
TEF|2024-03-22|Temporal Forces
PAF|2024-01-26|Paldean Fates
PAR|2023-11-03|Paradox Rift
MEW|2023-09-22|Scarlet & Violet 151
OBF|2023-08-11|Obsidian Flames
PAL|2023-06-09|Paldea Evolved
SVI|2023-03-31|Scarlet & Violet
SVE|2023-03-31|Scarlet & Violet Energies
SVP|2023-01-01|Scarlet & Violet Promos
CRZ|2023-01-20|Crown Zenith
SIT|2022-11-11|Silver Tempest
|2024-06-21|Battle Academy 2024
CLB|2023-11-17|Pokémon TCG Classic (Blastoise)
CLC|2023-11-17|Pokémon TCG Classic (Charizard)
CLV|2023-11-17|Pokémon TCG Classic (Venusaur)
FBB|2023-09-29|My First Battle (Bulbasaur)
FBC|2023-09-29|My First Battle (Charmander)
FBP|2023-09-29|My First Battle (Pikachu)
FBS|2023-09-29|My First Battle (Squirtle)
M26|2026-11-03|McDonald's Collection 2026
M24|2024-12-04|McDonald's Dragon Discovery 2024
M23|2023-07-27|McDonald's Match Battle 2023
`,
  jp: `
M7|2026-11-27|Aura Seeker
MG|2026-11-13|Mega Gengar ex, Mega Dragonite ex & Mega Feraligatr ex Special Deck Set
M6a|2026-09-16|30th Celebration
MF|2026-09-16|30th Celebration Premium Deck Set: Espeon & Umbreon
MEE|2026-07-31|Eevee ex Starter Set ex
MEM|2026-07-31|Sprigatito & Meowscarada ex Starter Set ex
M6|2026-07-31|Storm Emeralda
MEZ|2026-07-31|Zorua & Zoroark ex Starter Set ex
M5|2026-05-22|Abyss Eye
M4|2026-03-13|Ninja Spinner
M3|2026-01-23|Nullifying Zero
MC|2025-12-19|Start Deck 100 Battle Collection
M2a|2025-11-28|MEGA Dream ex
M2|2025-09-26|Inferno X
MBD|2025-09-05|Mega Diancie ex MEGA Starter Set
MBG|2025-09-05|Mega Gengar ex MEGA Starter Set
M1L|2025-08-01|Mega Brave
MP|2025-08-01|Mega Evolution Promos
MA|2025-08-01|MEGA Premium Trainer Box
M1S|2025-08-01|Mega Symphonia
SV11B|2025-06-06|Black Bolt
SV11W|2025-06-06|White Flare
SV10|2025-04-18|The Glory of Team Rocket
SV9a|2025-03-14|Hot Air Arena
SVOM|2025-02-21|Marnie's Morpeko & Grimmsnarl ex Starter Set ex
SVOD|2025-02-21|Steven's Beldum & Metagross ex Starter Set ex
SV9|2025-01-24|Battle Partners
SVN|2025-01-24|Battle Partners Deck Build Box
SV8a|2024-12-06|Terastal Festival ex
SVM|2024-11-22|Generations Starter Decks
SV8|2024-10-18|Super Electric Breaker
SV7a|2024-09-13|Paradise Dragona
SVLS|2024-08-30|Ceruledge ex Starter Set Tera Type: Stellar
SVLN|2024-08-30|Sylveon ex Starter Set Tera Type: Stellar
SV7|2024-07-19|Stellar Miracle
SVK|2024-07-19|Stellar Miracle Deck Build Box
SV6a|2024-06-07|Night Wanderer
SVJP|2024-05-17|Chien-Pao ex Battle Master Deck
SVJL|2024-05-17|Terastal Charizard ex Battle Master Deck
SV6|2024-04-26|Mask of Change
SV5a|2024-03-22|Crimson Haze
SVI|2024-03-08|Battle Academy
SVHK|2024-01-26|Ancient Koraidon ex Starter Deck & Build Set
SV5M|2024-01-26|Cyber Judge
SVHM|2024-01-26|Future Miraidon ex Starter Deck & Build Set
SV5K|2024-01-26|Wild Force
SV4a|2023-12-01|Shiny Treasure ex
SVG|2023-11-10|Venusaur, Charizard & Blastoise Special Deck Set ex
SV4K|2023-10-27|Ancient Roar
SV4M|2023-10-27|Future Flash
SVEM|2023-09-22|Mewtwo ex Starter Set Terastal
SV3a|2023-09-22|Raging Surf
SVEL|2023-09-22|Skeledirge ex Starter Set Terastal
SV3|2023-07-28|Ruler of the Black Flame
SVF|2023-07-28|Ruler of the Black Flame Deck Build Box
SVD|2023-07-07|ex Starter Decks
SV2a|2023-06-16|Pokémon Card 151
SVP1|2023-05-19|ex Special Set
SV2D|2023-04-14|Clay Burst
SV2P|2023-04-14|Snow Hazard
SVC|2023-03-24|Pikachu ex & Pawmot Starter Set ex
SV1a|2023-03-10|Triplet Beat
SVAL|2023-01-20|Fuecoco & Ampharos ex Starter Set ex
SVB|2023-01-20|Premium Trainer Box ex
SVAW|2023-01-20|Quaxly & Mimikyu ex Starter Set ex
SV1S|2023-01-20|Scarlet ex
SVAM|2023-01-20|Sprigatito & Lucario ex Starter Set ex
SV1V|2023-01-20|Violet ex
SVP|2022-11-18|Scarlet & Violet Promos
S12a|2022-12-02|VSTAR Universe
S12|2022-10-21|Paradigm Trigger
`,
  kr: `
MEE|2026-09-30|Eevee ex Starter Set ex
MEM|2026-09-30|Sprigatito & Meowscarada ex Starter Set ex
MEZ|2026-09-30|Zorua & Zoroark ex Starter Set ex
M6a|2026-09-16|30th Celebration
M6|2026-08-21|Storm Emeralda
M5|2026-06-26|Abyss Eye
M4|2026-05-01|Ninja Spinner
M3|2026-03-13|Nullifying Zero
MC|2026-02-13|Start Deck 100 Battle Collection
M2a|2026-01-23|MEGA Dream ex
M2|2025-11-28|Inferno X
MBD|2025-10-24|Mega Diancie ex MEGA Starter Set
MBG|2025-10-24|Mega Gengar ex MEGA Starter Set
MA|2025-10-24|MEGA Premium Trainer Box
M1L|2025-09-26|Mega Brave
MP|2025-09-26|Mega Evolution Promos
M1S|2025-09-26|Mega Symphonia
SV11B|2025-08-01|Black Bolt
SV11W|2025-08-01|White Flare
SV10|2025-06-20|The Glory of Team Rocket
SV9a|2025-05-16|Hot Air Arena
SVOM|2025-04-25|Marnie's Morpeko & Grimmsnarl ex Starter Set ex
SVOD|2025-04-25|Steven's Beldum & Metagross ex Starter Set ex
SVN|2025-03-28|Battle Partners Battle Enhancement Box
SV9|2025-03-21|Battle Partners
SV8a|2025-01-22|Terastal Festival ex
SVM|2024-12-20|Generations Starter Decks
SVP2|2024-11-30|ex Special Set Ver. 2
SV8|2024-11-27|Super Electric Breaker
SV7a|2024-10-30|Paradise Dragona
SVLS|2024-10-02|Ceruledge ex Starter Set Terastal Type: Stellar
SVLN|2024-10-02|Sylveon ex Starter Set Terastal Type: Stellar
SVK|2024-09-11|Stellar Miracle Battle Enhancement Box
SV7|2024-09-06|Stellar Miracle
SV6a|2024-08-09|Night Wanderer
SVJP|2024-07-05|Chien-Pao ex Battle Master Deck
SVJL|2024-07-05|Terastal Charizard ex Battle Master Deck
SV6|2024-06-21|Mask of Change
SV5a|2024-05-24|Crimson Haze
SVI|2024-04-20|Battle Academy
SV5M|2024-03-06|Cyber Judge
SV5K|2024-03-06|Wild Force
SVHK|2024-02-24|Ancient Koraidon ex Starter Deck & Enhancement Set
SVHM|2024-02-24|Future Miraidon ex Starter Deck & Enhancement Set
SV4a|2024-01-26|Shiny Treasure ex
SVG|2023-12-13|Venusaur, Charizard & Blastoise Special Deck Set ex
SV4K|2023-11-30|Ancient Roar
SV4M|2023-11-30|Future Flash
SV3a|2023-10-20|Raging Surf
SVEM|2023-10-11|Mewtwo ex Starter Set Terastal
SVEL|2023-10-11|Skeledirge ex Starter Set Terastal
SVF|2023-09-15|Ruler of the Black Flame Deck Build Box
SVD|2023-09-08|ex Starter Decks
SV3|2023-08-25|Ruler of the Black Flame
SV2a|2023-07-28|Pokémon Card 151
SVP1|2023-07-07|ex Special Set
SV2D|2023-06-14|Clay Burst
SV2P|2023-06-14|Snow Hazard
SV1a|2023-05-03|Triplet Beat
SVC|2023-04-22|Pikachu Special Set Starter Set ex
SVB|2023-04-21|Premium Trainer Box ex
SV1S|2023-03-15|Scarlet ex
SV1V|2023-03-15|Violet ex
SVAL|2023-02-28|Fuecoco & Ampharos ex Starter Set ex
SVAW|2023-02-28|Quaxly & Mimikyu ex Starter Set ex
SVP|2023-02-28|Scarlet & Violet Promos
SVAM|2023-02-28|Sprigatito & Lucario ex Starter Set ex
S12a|2023-01-13|VSTAR Universe
S12|2022-11-30|Paradigm Trigger
`,
  cn: `
MP|2026-08-07|Mega Evolution Promos
CSV10.5C|2026-11-06|Black Bolt
CBB7C|2026-11-06|Gem Pack Vol. 7
CSV10.6C|2026-11-06|White Flare
CSVH6C|2026-10-15|Happy Set: Trainer's Pokémon
30thC|2026-09-16|30th Celebration
30thDC|2026-09-16|30th Celebration Premium Deck Set: Espeon & Umbreon
CBB6C|2026-08-07|Gem Pack Vol. 6
CSV10C|2026-07-16|Chasing Glory
CSVH5C|2026-07-16|Happy Set: Dragonite & Mewtwo & Camerupt & Sinistcha
CSVM2aC|2026-07-16|Master Strategy Deck Building Set (Raging Bolt ex)
CSVM2bC|2026-07-16|Master Strategy Deck Building Set (Dragapult ex)
CSVM2cC|2026-07-16|Master Strategy Deck Building Set (Gholdengo ex)
CSV9.5C|2026-06-12|Terastal Gathering
CSVNC|2026-05-15|Kitakami Special Pack
CSV9C|2026-05-15|Stellar Crystal
CBB5C|2026-04-24|Gem Pack Vol. 5
CSVH4C|2026-04-10|Happy Set: Decidueye & Melmetal & Koraidon & Miraidon
30thP|2026-03-20|30th Celebration Promos
CSV8C|2026-03-13|Brilliant Illusions
CBB4C|2026-02-06|Gem Pack Vol. 4
CSVSC|2026-01-16|Battle Academy
CSV7C|2026-01-16|Blade Awakening
CSVM1aC|2026-01-16|Master Strategy Deck Building Set (Charizard ex)
CSVM1bC|2026-01-16|Master Strategy Deck Building Set (Gardevoir ex)
CSVM1cC|2026-01-16|Master Strategy Deck Building Set (Miraidon ex)
CSVL2C|2025-11-07|Travel Theme Pack
CSV6C|2025-11-07|True Mystery
CBB3C|2025-09-26|Gem Pack Vol. 3
CSV5C|2025-09-12|Dark Crystal Blaze
CSVH3C|2025-09-12|Happy Set: Altaria & Latios & Infernape & Maushold
CSVE2C|2025-07-18|Battle Party: Shining Dream
CSV4C|2025-07-18|Bonus Round
CSVL1C|2025-06-13|Journey Theme Pack
CSV3C|2025-05-16|Fearless Terastal
CBB2C|2025-05-16|Gem Pack Vol. 2
CSVH2C|2025-05-16|Happy Set: Lucario & Greninja & Zamazenta & Mabosstiff
CSV2C|2025-03-21|Miracle Journey
CSVE1C|2025-02-28|Battle Party: Dream Together
151C|2025-01-17|Collect 151
CSV1C|2025-01-17|Eternal Birth
CBB1C|2025-01-17|Gem Pack Vol. 1
CSVH1C|2025-01-17|Happy Set: Pikachu & Clefairy & Turtwig & Gimmighoul
SVP|2024-08-03|Scarlet & Violet Promos
`,
  id: `
MA7|2026-12-11|Storm Aura
MA6|2026-09-16|30th Celebration
MATL|2026-07-31|Mega Charizard X ex Tactics Deck
MATK|2026-07-31|Mega Dragonite ex Tactics Deck
MATS|2026-07-31|Mega Gardevoir ex Tactics Deck
MATH|2026-07-31|Mega Sharpedo ex Tactics Deck
MA5|2026-06-26|Shadowy Threats
MA4|2026-04-03|Void Blast
MAAL|2026-02-27|Mega Lucario ex Starter Deck
MAAF|2026-02-27|Mega Venusaur ex Starter Deck
MA3|2026-01-30|MEGA Dream ex
MA2|2025-12-05|Blue Blaze
MA1|2025-09-26|Mega Evolution
MP|2025-09-26|Mega Evolution Promos
SV11s|2025-07-25|Black & White
SV10s|2025-05-30|Presence of Champions
SV9s|2025-04-18|Bonds of Destiny
SVM|2025-01-31|Generations Starter Decks
SV8a|2025-01-31|Terastal Festival ex
SV8s|2024-11-29|Stellar Lightning
SVK|2024-10-18|Stellar Guidance Deck Build Box
SV7s|2024-09-20|Stellar Guidance
SVI|2024-08-22|Trainers Camp
SVTS|2024-08-16|Gardevoir ex Tactics Deck
SVTM|2024-08-16|Meowscarada ex Tactics Deck
SVTR|2024-08-16|Miraidon ex Tactics Deck
SVTH|2024-08-16|Scizor ex Tactics Deck
SVTL|2024-08-16|Terastal Charizard ex Tactics Deck
SVTG|2024-08-16|Terastal Garchomp ex Tactics Deck
SV6s|2024-05-31|Transfiguration Mask
SVHK|2024-04-26|Ancient Koraidon ex Starter Deck
SVHM|2024-04-26|Future Miraidon ex Starter Deck
SV5s|2024-03-29|Ace Paradox
SV4a|2024-01-26|Shiny Treasure ex
SV4s|2023-12-15|Paradox Encounters
SVDs|2023-11-10|ex Compact Deck
SV3s|2023-10-27|Black Shine
SV2a|2023-07-28|Pokémon Card 151
SV2D|2023-06-30|Clay Burst
SV2P|2023-06-30|Snow Hazard
SV1a|2023-04-21|Triplet Beat
SVAL|2023-03-03|Fuecoco & Ampharos ex Starter Deck ex
SVAW|2023-03-03|Quaxly & Mimikyu ex Starter Deck ex
SVP|2023-03-03|Scarlet & Violet Promos
SV1S|2023-03-03|Scarlet ex
SVAM|2023-03-03|Sprigatito & Lucario ex Starter Deck ex
SV1V|2023-03-03|Violet ex
S12a|2022-12-23|VSTAR Universe
S12|2022-11-25|Paradigm Trigger
`,
};

/** Kód-összevetéshez: nagybetű, kötőjel és szóköz nélkül (`SV-P` → `SVP`). */
export function normalizeSetCode(code: string): string {
  return code.toUpperCase().replace(/[\s-]/gu, '');
}

/** Név-összevetéshez: kisbetű, ékezet és írásjelek nélkül. */
function normalizeSetName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim();
}

interface RegionTable {
  byCode: Map<string, string>;
  byName: Map<string, string>;
}

/** A táblában promóként ("... Promos") szereplő szettkódok, minden régióból. */
const PROMO_CODES = new Set<string>();

function parse(raw: string): RegionTable {
  const byCode = new Map<string, string>();
  const byName = new Map<string, string>();
  for (const line of raw.split('\n')) {
    const [code = '', date = '', name = ''] = line.split('|');
    if (!date) continue;
    const c = normalizeSetCode(code);
    if (c && /promo/iu.test(name)) PROMO_CODES.add(c);
    // Azonos kódnál (pl. egy szett több része) a korábbi dátum számít.
    if (c && (!byCode.has(c) || date < byCode.get(c)!)) byCode.set(c, date);
    const n = normalizeSetName(name);
    if (n && !byName.has(n)) byName.set(n, date);
  }
  return { byCode, byName };
}

const TABLES = Object.fromEntries(
  Object.entries(RAW).map(([region, raw]) => [region, parse(raw)]),
) as Record<ReleaseRegion, RegionTable>;

/**
 * Nyelvenként a dátumtáblák, amelyekben keresünk (sorrendben). A thai és a hagyományos
 * kínai a japán dátumot használja; a koreai és az indonéz, ha a saját listájában nincs,
 * szintén a japánt.
 */
const LANGUAGE_REGIONS: Record<string, readonly ReleaseRegion[]> = {
  EN: ['intl'],
  DE: ['intl'],
  FR: ['intl'],
  IT: ['intl'],
  ES: ['intl'],
  PT: ['intl'],
  LA: ['intl'],
  JA: ['jp'],
  KO: ['kr', 'jp'],
  ZHS: ['cn'],
  ZHT: ['jp'],
  TH: ['jp'],
  ID: ['id', 'jp'],
};

/** Ha a nyelv saját táblájában nincs találat, végül a többiben is keresünk. */
const ALL_REGIONS: readonly ReleaseRegion[] = ['intl', 'jp', 'kr', 'cn', 'id'];

/**
 * Egy szett (kód, név) megjelenési dátuma az adott nyelven, `ÉÉÉÉ-HH-NN` alakban, vagy
 * `null`, ha a táblában nincs. Sorrend: a nyelv táblái kód szerint, majd név szerint; a
 * thai külön kódjai (`SVALT`) a végükön `T` nélkül is; végül a többi régió kód szerint.
 */
export function releaseDate(
  card: Pick<Card, 'setCode' | 'setName'> & { language: Pick<Card['language'], 'shortCode'> },
): string | null {
  const own = LANGUAGE_REGIONS[card.language.shortCode] ?? ALL_REGIONS;
  const code = card.setCode ? normalizeSetCode(card.setCode) : '';
  const codes = [code];
  if (card.language.shortCode === 'TH' && code.endsWith('T')) codes.push(code.slice(0, -1));
  const name = normalizeSetName(card.setName);
  for (const r of own) {
    for (const c of codes) {
      const d = c ? TABLES[r].byCode.get(c) : undefined;
      if (d) return d;
    }
  }
  for (const r of own) {
    const d = TABLES[r].byName.get(name);
    if (d) return d;
  }
  for (const r of ALL_REGIONS) {
    if (own.includes(r)) continue;
    const d = code ? TABLES[r].byCode.get(code) : undefined;
    if (d) return d;
  }
  return null;
}

/**
 * Promó szett-e: a neve "Promo"-t tartalmaz, vagy a kódja a táblában promó szetté
 * (pl. `SV-P`). A binderben a promók a nyelvük (blokkjuk) végére kerülnek.
 */
export function isPromoSet(card: Pick<Card, 'setCode' | 'setName'>): boolean {
  if (/promo/iu.test(card.setName)) return true;
  return !!card.setCode && PROMO_CODES.has(normalizeSetCode(card.setCode));
}
