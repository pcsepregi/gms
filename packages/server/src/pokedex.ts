/**
 * A 1025 Pokémon névlistája (országos sorszám, angol és ázsiai nevek). Forrás:
 * `packages/server/resources/pokedex.json` (PokeAPI). Az új Pokémon felvételénél a
 * névkiegészítéshez, az ázsiai képkeresők névkereséséhez és a TCGdex sorszámához kell.
 */
import fs from 'node:fs';
import { keyText } from '@gms/shared';
import { POKEDEX_JSON } from './paths.js';

export interface PokedexEntry {
  dex: number;
  en: string;
  ja: string;
  ko: string;
  zhHant: string;
  zhHans: string;
}

let cache: PokedexEntry[] | null = null;
let byName: Map<string, PokedexEntry> | null = null;

export function pokedex(): readonly PokedexEntry[] {
  cache ??= (JSON.parse(fs.readFileSync(POKEDEX_JSON, 'utf8')) as { pokemon: PokedexEntry[] })
    .pokemon;
  return cache;
}

/** A Pokémon a (kártyán szereplő) angol neve alapján, kis-/nagybetűtől függetlenül. */
export function findPokemon(name: string): PokedexEntry | null {
  byName ??= new Map(pokedex().map((p) => [keyText(p.en), p]));
  return byName.get(keyText(name)) ?? null;
}

/** Képkód → a névlista mezője (thai névhez nincs adat). */
const LOCAL_FIELD: Record<string, keyof PokedexEntry> = {
  ja: 'ja',
  ko: 'ko',
  'zh-tw': 'zhHant',
  'zh-cn': 'zhHans',
};

/** A Pokémon helyi neve az adott képkódhoz, ha ismert. */
export function localName(pokemon: string, languageCode: string): string | null {
  const field = LOCAL_FIELD[languageCode];
  const entry = field ? findPokemon(pokemon) : null;
  return entry && field ? String(entry[field]) : null;
}
