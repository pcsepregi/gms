/**
 * Két külön gyűjtemény ugyanabban a felületben: a GMS és az MS (Masterset). Az oldalak és a
 * lekérdezések a környezetből tudják, melyik API-t, útvonalat és szövegeket használják.
 */
import { createContext, useContext, type ReactNode } from 'react';

export type CollectionId = 'gms' | 'ms';

export interface CollectionInfo {
  id: CollectionId;
  /** Az API előtagja (`/api` vagy `/api/ms`). */
  api: string;
  /** Az áttekintő útvonala. */
  home: string;
  /** A kártyalista útvonala; a kártya `${cards}/${id}`, az új `${cards}/uj`. */
  cards: string;
  /** Az MS-ben nincs nyelv (mindig angol), és a név nem feltétlenül Pokémon. */
  ms: boolean;
}

export const GMS_COLLECTION: CollectionInfo = {
  id: 'gms',
  api: '/api',
  home: '/',
  cards: '/kartyak',
  ms: false,
};

export const MS_COLLECTION: CollectionInfo = {
  id: 'ms',
  api: '/api/ms',
  home: '/ms',
  cards: '/ms/kartyak',
  ms: true,
};

const Ctx = createContext<CollectionInfo>(GMS_COLLECTION);

export function CollectionProvider({
  collection,
  children,
}: {
  collection: CollectionInfo;
  children: ReactNode;
}) {
  return <Ctx.Provider value={collection}>{children}</Ctx.Provider>;
}

export const useCollection = () => useContext(Ctx);

/** Lekérdezési kulcs: a GMS kulcsa változatlan, az MS-é ugyanazzal az előtaggal egészül ki. */
export const collectionKey = <K extends readonly string[]>(base: K, c: CollectionInfo) =>
  c.ms ? ([...base, 'ms'] as const) : base;
