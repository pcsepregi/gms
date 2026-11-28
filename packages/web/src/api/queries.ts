import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Card,
  CardInput,
  Finish,
  FinishInput,
  Health,
  ImageStatusCounts,
  ImportSummary,
  Language,
  LanguageInput,
  Lookups,
  PokedexName,
  PokemonImportPreview,
  PokemonImportStatus,
  PokemonSummary,
  Stats,
} from '@gms/shared';
import { ApiError, deleteJson, getJson, sendFile, sendJson } from './client';

export const CARDS_KEY = ['cards'] as const;
export const LOOKUPS_KEY = ['lookups'] as const;

/** Nyelvek, finish-ek, meglévő Pokémon- és setnevek az űrlap javaslataihoz. */
export const useLookups = () =>
  useQuery({ queryKey: LOOKUPS_KEY, queryFn: () => getJson<Lookups>('/api/lookups') });

/** Amíg van képre váró kártya, a lista 3 másodpercenként frissül (S-41/EF2). */
const POLL_MS = 3000;

export const useCards = () =>
  useQuery({
    queryKey: CARDS_KEY,
    queryFn: () => getJson<Card[]>('/api/cards'),
    refetchInterval: (q) =>
      q.state.data?.some((c) => c.image.status === 'pending') ? POLL_MS : false,
  });

export const IMAGE_STATUS_KEY = ['image-status'] as const;

/** A képgyűjtés állapota (darabszámok), a Beállításokhoz. */
export const useImageStatus = () =>
  useQuery({
    queryKey: IMAGE_STATUS_KEY,
    queryFn: () => getJson<ImageStatusCounts>('/api/images/status'),
    refetchInterval: (q) => ((q.state.data?.pending ?? 0) > 0 ? POLL_MS : false),
  });

/** Kép újrakeresése (S-43): a kártya `pending` lesz, a lista pollozása hozza az eredményt. */
export function useRefreshImage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => sendJson<Card>('POST', `/api/cards/${id}/image/refresh`, {}),
    onSuccess: (card) => {
      qc.setQueryData<Card[]>(CARDS_KEY, (list) => patchCard(list, card.id, () => card));
      void qc.invalidateQueries({ queryKey: IMAGE_STATUS_KEY });
    },
  });
}

/** Kézi kép: feltöltött fájl vagy képlink. */
export function useManualImage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, file, url }: { id: number; file?: Blob; url?: string }) =>
      file
        ? sendFile<Card>('PUT', `/api/cards/${id}/image`, file)
        : sendJson<Card>('PUT', `/api/cards/${id}/image`, { url }),
    onSuccess: (card) => {
      qc.setQueryData<Card[]>(CARDS_KEY, (list) => patchCard(list, card.id, () => card));
      void qc.invalidateQueries({ queryKey: IMAGE_STATUS_KEY });
    },
  });
}

/** Dashboard statisztikák; minden megnyitáskor frissül (S-31/EF3). */
export const useStats = () =>
  useQuery({
    queryKey: ['stats'],
    queryFn: () => getJson<Stats>('/api/stats'),
    staleTime: 0,
    refetchOnMount: 'always',
  });

export const useHealth = () =>
  useQuery({ queryKey: ['health'], queryFn: () => getJson<Health>('/api/health') });

/** Az import összesítője; `null`, ha még nem volt import. */
export const useImportSummary = () =>
  useQuery({
    queryKey: ['import-summary'],
    queryFn: async () => {
      try {
        return await getJson<ImportSummary>('/api/import/summary');
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },
  });

interface SetOwnedVars {
  id: number;
  owned: boolean;
}

function patchCard(list: Card[] | undefined, id: number, fn: (c: Card) => Card) {
  return list?.map((c) => (c.id === id ? fn(c) : c));
}

/**
 * Egy kártya optimista módosítása; a hiba esetén a régi állapot áll vissza.
 * A "megvan" jelölés az "úton" jelölést is törli (a szerverrel egyezően).
 */
function useOptimisticCardMutation<V extends { id: number }>(
  mutationFn: (vars: V) => Promise<Card>,
  apply: (card: Card, vars: V) => Card,
  handlers: { onSuccess?: (card: Card, vars: V) => void; onError?: (vars: V) => void },
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onMutate: async (vars: V) => {
      await qc.cancelQueries({ queryKey: CARDS_KEY });
      const previous = qc.getQueryData<Card[]>(CARDS_KEY)?.find((c) => c.id === vars.id);
      qc.setQueryData<Card[]>(CARDS_KEY, (list) => patchCard(list, vars.id, (c) => apply(c, vars)));
      return { previous };
    },
    onError: (_err, vars, ctx) => {
      const previous = ctx?.previous;
      if (previous)
        qc.setQueryData<Card[]>(CARDS_KEY, (list) => patchCard(list, vars.id, () => previous));
      handlers.onError?.(vars);
    },
    onSuccess: (card, vars) => {
      qc.setQueryData<Card[]>(CARDS_KEY, (list) => patchCard(list, card.id, () => card));
      handlers.onSuccess?.(card, vars);
    },
  });
}

/**
 * Megvan / nincs meg jelölés optimista frissítéssel (S-20, technikai spec 8.3):
 * a lista azonnal átvált, hiba esetén az adott kártya visszaáll.
 */
export function useSetOwned(handlers: {
  onSuccess?: (card: Card, vars: SetOwnedVars) => void;
  onError?: (vars: SetOwnedVars) => void;
}) {
  return useOptimisticCardMutation<SetOwnedVars>(
    ({ id, owned }) => sendJson<Card>('PUT', `/api/cards/${id}/owned`, { owned }),
    (c, { owned }) => ({ ...c, owned, onTheWay: owned ? false : c.onTheWay }),
    handlers,
  );
}

interface SetOnTheWayVars {
  id: number;
  onTheWay: boolean;
}

/** "Úton" (megrendelve) jelölés ugyanígy, optimista frissítéssel. */
export function useSetOnTheWay(handlers: {
  onSuccess?: (card: Card, vars: SetOnTheWayVars) => void;
  onError?: (vars: SetOnTheWayVars) => void;
}) {
  return useOptimisticCardMutation<SetOnTheWayVars>(
    ({ id, onTheWay }) => sendJson<Card>('PUT', `/api/cards/${id}/on-the-way`, { onTheWay }),
    (c, { onTheWay }) => ({ ...c, onTheWay }),
    handlers,
  );
}

/** A kártyák és a javaslatok frissítése egy módosítás után (a azonosítók is változhatnak). */
function useRefreshAll() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: CARDS_KEY }),
      qc.invalidateQueries({ queryKey: LOOKUPS_KEY }),
    ]);
}

export function useSaveCard() {
  const qc = useQueryClient();
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ id, input }: { id: number | null; input: CardInput }) =>
      id === null
        ? sendJson<Card>('POST', '/api/cards', input)
        : sendJson<Card>('PATCH', `/api/cards/${id}`, input),
    onSuccess: async (card) => {
      // Azonnal látszik (S-23/EF4), a háttérben a teljes lista is frissül.
      qc.setQueryData<Card[]>(
        CARDS_KEY,
        (list) =>
          list &&
          (list.some((c) => c.id === card.id)
            ? patchCard(list, card.id, () => card)
            : [...list, card]),
      );
      await refresh();
    },
  });
}

export function useDeleteCard() {
  const qc = useQueryClient();
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (id: number) => deleteJson(`/api/cards/${id}`),
    onSuccess: async (_v, id) => {
      qc.setQueryData<Card[]>(CARDS_KEY, (list) => list?.filter((c) => c.id !== id));
      await refresh();
    },
  });
}

export function useCreateFinish() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (input: FinishInput) => sendJson<Finish>('POST', '/api/finishes', input),
    onSuccess: () => refresh(),
  });
}

export function useUpdateFinish() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ id, description }: { id: number; description: string }) =>
      sendJson<Finish>('PATCH', `/api/finishes/${id}`, { description }),
    onSuccess: () => refresh(),
  });
}

export function useCreateLanguage() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (input: LanguageInput) => sendJson<Language>('POST', '/api/languages', input),
    onSuccess: () => refresh(),
  });
}

export const POKEMON_KEY = ['pokemon'] as const;
export const IMPORT_STATUS_KEY = ['pokemon-import-status'] as const;

/** A beépített 1025 Pokémon angol neve (az autocomplete-hez); nem változik. */
export const usePokedex = () =>
  useQuery({
    queryKey: ['pokedex'],
    queryFn: () => getJson<PokedexName[]>('/api/pokedex'),
    staleTime: Infinity,
  });

/** A felvett Pokémonok (a törléshez). */
export const usePokemonList = () =>
  useQuery({ queryKey: POKEMON_KEY, queryFn: () => getJson<PokemonSummary[]>('/api/pokemon') });

export const useBookmarklet = () =>
  useQuery({
    queryKey: ['bookmarklet'],
    queryFn: () => getJson<{ href: string; pokedexUrl: string }>('/api/tcgcollector/bookmarklet'),
    staleTime: Infinity,
  });

/** A Pokémon felvételének állapota; futás közben másodpercenként frissül. */
export const useImportStatus = () =>
  useQuery({
    queryKey: IMPORT_STATUS_KEY,
    queryFn: () => getJson<PokemonImportStatus>('/api/pokemon/import/status'),
    refetchInterval: (q) => (q.state.data?.state === 'running' ? 1000 : false),
  });

export function usePreviewPokemon() {
  return useMutation({
    mutationFn: (v: { pokemon: string; data: string }) =>
      sendJson<PokemonImportPreview>('POST', '/api/pokemon/preview', v),
  });
}

/** Mentés után minden, ami a kártyákból számolódik, frissül. */
function useRefreshCollection() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      [CARDS_KEY, LOOKUPS_KEY, POKEMON_KEY, IMAGE_STATUS_KEY, ['stats']].map((queryKey) =>
        qc.invalidateQueries({ queryKey }),
      ),
    );
}

export function useImportPokemon() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { pokemon: string; data: string }) =>
      sendJson<PokemonImportStatus>('POST', '/api/pokemon/import', v),
    onSuccess: (status) => qc.setQueryData(IMPORT_STATUS_KEY, status),
  });
}

/** Egy kész felvétel után a gyűjtemény adatai frissülnek. */
export function useRefreshAfterImport() {
  return useRefreshCollection();
}

export function useDeletePokemon() {
  const refresh = useRefreshCollection();
  return useMutation({
    mutationFn: (v: { pokemon: string; confirm: string }) =>
      sendJson<{ pokemon: string; deleted: number; backupFile: string }>(
        'POST',
        '/api/pokemon/delete',
        v,
      ),
    onSuccess: () => refresh(),
  });
}
