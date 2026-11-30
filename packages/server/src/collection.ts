/**
 * Két külön gyűjtemény ugyanabban az adatbázisban: a GMS (a saját kártyagyűjtemény, minden nyelv)
 * és az MS (angol set-masterset-ek). Külön táblában élnek, így soha nem keverednek; a kód a
 * `Collection` alapján választ táblát és képfájl-előtagot.
 */
export type CollectionId = 'gms' | 'ms';

export interface Collection {
  id: CollectionId;
  table: 'card' | 'ms_card';
  /** A képfájlnevek előtagja (`ms12-ab12cd34.webp`), hogy a két tábla azonosítói ne ütközzenek. */
  imagePrefix: '' | 'ms';
  /** A természetes kulcs előtagja (üres a GMS-nél, hogy a meglévő kulcsok ne változzanak). */
  keyPrefix: '' | 'ms|';
}

export const GMS: Collection = { id: 'gms', table: 'card', imagePrefix: '', keyPrefix: '' };
export const MS: Collection = { id: 'ms', table: 'ms_card', imagePrefix: 'ms', keyPrefix: 'ms|' };
