/** Az API által visszaadott alakok. */

export type ImageStatus = 'pending' | 'exact' | 'fallback' | 'none' | 'error';

export interface Language {
  id: number;
  name: string;
  nameHu: string;
  shortCode: string;
  imageCode: string | null;
  sortOrder: number;
}

export interface Finish {
  id: number;
  name: string;
  description: string | null;
  sortOrder: number;
  /** MS: a nyomási változat csak a Grand Master szintben szerepel (a Base/Master szintben nem). */
  msGrand: boolean;
}

export interface Card {
  id: number;
  displayId: string;
  owned: boolean;
  /** Megrendelve, de még nem érkezett meg; csak nem "megvan" lapnál igaz. */
  onTheWay: boolean;
  pokemon: string;
  setName: string;
  setCode: string | null;
  cardNumber: string;
  finish: Pick<Finish, 'id' | 'name' | 'description' | 'msGrand'>;
  language: Pick<Language, 'id' | 'name' | 'nameHu' | 'shortCode' | 'sortOrder'>;
  note: string;
  image: {
    status: ImageStatus;
    url: string | null;
    thumbUrl: string | null;
    /** Tartalék képnél a kép nyelve (magyar név), különben `null`. */
    languageId: number | null;
    languageNameHu: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ImageStatusCounts {
  total: number;
  pending: number;
  exact: number;
  fallback: number;
  none: number;
  error: number;
}

export interface Lookups {
  languages: Language[];
  finishes: Finish[];
  pokemon: string[];
  sets: { name: string; codes: string[] }[];
}

export interface ImportLanguageCount {
  name: string;
  nameHu: string;
  shortCode: string;
  owned: number;
  all: number;
}

export interface ImportSummary {
  importedAt: string;
  sourceFile: string;
  total: number;
  owned: number;
  missing: number;
  byLanguage: ImportLanguageCount[];
  finishesFromDictionary: number;
  newFinishes: string[];
  needsCheck: number;
  warnings: string[];
}

export interface Health {
  ok: boolean;
  version: string;
  dbPath: string;
  appTitle: string;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}

/** Új Pokémon felvétele a TCGcollectorból: a háttérfolyamat állapota. */
export interface PokemonImportStatus {
  state: 'idle' | 'running' | 'done' | 'error';
  pokemon: string | null;
  /** details: a lapok oldalai; saving: mentés; images: képek letöltése. */
  phase: 'details' | 'saving' | 'images' | null;
  done: number;
  total: number;
  /** Felvett sorok száma. */
  created: number;
  imagesOk: number;
  imagesMissing: number;
  setCodesMissing: number;
  message: string | null;
}

/** A felvétel előnézete (még semmi nem került be). */
export interface PokemonImportPreview {
  pokemon: string;
  dex: number;
  /** A TCGcollector lapjai (régiónként egy bejegyzés). */
  cards: number;
  variants: number;
  /** Ennyi sor kerül az appba (nyelv × nyomási változat). */
  rows: number;
  byRegion: { region: string; cards: number }[];
  byLanguage: { shortCode: string; nameHu: string; rows: number }[];
  newFinishes: string[];
  skippedCards: number;
  allRegions: boolean;
  /** Becsült idő másodpercben. */
  estimatedSeconds: number;
}

/** Pokémon a Beállítások törlési listájához. */
export interface PokemonSummary {
  name: string;
  cards: number;
  owned: number;
}

/** Egy Pokémon a beépített 1025-ös névlistából. */
export interface PokedexName {
  dex: number;
  name: string;
}

/** MS (Masterset): egy set felvétele a TCGcollectorból, a háttérfolyamat állapota. */
export interface SetImportStatus {
  state: 'idle' | 'running' | 'done' | 'error';
  setName: string | null;
  /** details: a lapok oldalai; saving: mentés; images: képek letöltése. */
  phase: 'details' | 'saving' | 'images' | null;
  done: number;
  total: number;
  /** Felvett sorok száma. */
  created: number;
  imagesOk: number;
  imagesMissing: number;
  setCodesMissing: number;
  message: string | null;
  /** Szinkronizálás volt-e (csak hiányzó lapok pótlása egy már felvett setben). */
  sync: boolean;
}

/** A set felvételének előnézete (még semmi nem került be). */
export interface SetImportPreview {
  setId: number;
  setName: string;
  /** A TCGcollector lapjai. */
  cards: number;
  variants: number;
  /** Ennyi sor kerül az appba (lap × nyomási változat). */
  rows: number;
  /** Ebből ennyi van meg a TCGcollector-gyűjteményben (angolul), ezek „megvan” állapotban kerülnek be. */
  ownedRows: number;
  newFinishes: string[];
  skippedCards: number;
  /** Az oldalon a nemzetközi (angol) régió volt-e kiválasztva. */
  intl: boolean;
  estimatedSeconds: number;
}

/** Felvett set az MS beállítási listájához (törléshez). */
export interface SetSummary {
  id: number;
  name: string;
  code: string | null;
  cards: number;
  owned: number;
  /** Az eltárolt set-logó (`/api/images/…`), ha letöltődött. */
  logoUrl: string | null;
  /** A set oldala a TCGcollectoron (a szinkronhoz). */
  tcUrl: string;
}

/** Egy lap, ami az MS-ben megvan, de a TCGcollector set-oldalán már nincs (törlésre javasolt). */
export interface SetSyncGoneRow {
  id: number;
  displayId: string;
  name: string;
  cardNumber: string;
  finish: string;
  owned: boolean;
  onTheWay: boolean;
}

/** Egy felvett set szinkronizálásának előnézete (még semmi nem változott). */
export interface SetSyncPreview {
  /** Az MS set azonosítója (`SetSummary.id`). */
  setId: number;
  setName: string;
  /** A TCGcollector nemzetközi lapjai a beillesztett adatban. */
  cards: number;
  /** Az appban már meglévő sorok, ezekhez a szinkron nem nyúl. */
  unchanged: number;
  /** Új sorok (a TCGcollectoron van, az appban nincs): azonnal felvehetők. */
  newRows: number;
  newCards: number;
  /** Az új sorokból ennyi van meg a TCGcollector-gyűjteményben. */
  newOwnedRows: number;
  newFinishes: string[];
  skippedCards: number;
  /** Az appban van, a TCGcollectoron már nincs: csak külön megerősítéssel törölhető. */
  gone: SetSyncGoneRow[];
  estimatedSeconds: number;
}
