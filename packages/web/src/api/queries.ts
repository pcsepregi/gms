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
  SetImportPreview,
  SetImportStatus,
  SetSummary,
  SetSyncPreview,
  Stats,
} from '@gms/shared';
import { ApiError, deleteJson, getJson, sendFile, sendJson } from './client';
import { collectionKey, useCollection } from '../collection';

export const CARDS_KEY = ['cards'] as const;
export const LOOKUPS_KEY = ['lookups'] as const;

/** Nyelvek, finish-ek, meglévő Pokémon- és setnevek az űrlap javaslataihoz. */
export const useLookups = () => {
  const c = useCollection();
  return useQuery({
    queryKey: collectionKey(LOOKUPS_KEY, c),
    queryFn: () => getJson<Lookups>(`${c.api}/lookups`),
  });
};

/** Az aktuális gyűjtemény kártyalistájának kulcsa. */
export const useCardsKey = () => collectionKey(CARDS_KEY, useCollection());

/** Amíg van képre váró kártya, a lista 3 másodpercenként frissül (S-41/EF2). */
const POLL_MS = 3000;

export const useCards = () => {
  const c = useCollection();
  return useQuery({
    queryKey: collectionKey(CARDS_KEY, c),
    queryFn: () => getJson<Card[]>(`${c.api}/cards`),
    refetchInterval: (q) =>
      q.state.data?.some((x) => x.image.status === 'pending') ? POLL_MS : false,
  });
};

export const IMAGE_STATUS_KEY = ['image-status'] as const;

/** A képgyűjtés állapota (darabszámok), a Beállításokhoz. */
export const useImageStatus = () => {
  const c = useCollection();
  return useQuery({
    queryKey: collectionKey(IMAGE_STATUS_KEY, c),
    queryFn: () => getJson<ImageStatusCounts>(`${c.api}/images/status`),
    refetchInterval: (q) => ((q.state.data?.pending ?? 0) > 0 ? POLL_MS : false),
  });
};

/** Kép újrakeresése (S-43): a kártya `pending` lesz, a lista pollozása hozza az eredményt. */
export function useRefreshImage() {
  const qc = useQueryClient();
  const c = useCollection();
  const cardsKey = collectionKey(CARDS_KEY, c);
  return useMutation({
    mutationFn: (id: number) => sendJson<Card>('POST', `${c.api}/cards/${id}/image/refresh`, {}),
    onSuccess: (card) => {
      qc.setQueryData<Card[]>(cardsKey, (list) => patchCard(list, card.id, () => card));
      void qc.invalidateQueries({ queryKey: IMAGE_STATUS_KEY });
    },
  });
}

/** Kézi kép: feltöltött fájl vagy képlink. */
export function useManualImage() {
  const qc = useQueryClient();
  const c = useCollection();
  const cardsKey = collectionKey(CARDS_KEY, c);
  return useMutation({
    mutationFn: ({ id, file, url }: { id: number; file?: Blob; url?: string }) =>
      file
        ? sendFile<Card>('PUT', `${c.api}/cards/${id}/image`, file)
        : sendJson<Card>('PUT', `${c.api}/cards/${id}/image`, { url }),
    onSuccess: (card) => {
      qc.setQueryData<Card[]>(cardsKey, (list) => patchCard(list, card.id, () => card));
      void qc.invalidateQueries({ queryKey: IMAGE_STATUS_KEY });
    },
  });
}

/** Dashboard statisztikák; minden megnyitáskor frissül (S-31/EF3). */
export const useStats = () => {
  const c = useCollection();
  return useQuery({
    queryKey: collectionKey(['stats'] as const, c),
    queryFn: () => getJson<Stats>(`${c.api}/stats`),
    staleTime: 0,
    refetchOnMount: 'always',
  });
};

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
  const cardsKey = collectionKey(CARDS_KEY, useCollection());
  return useMutation({
    mutationFn,
    onMutate: async (vars: V) => {
      await qc.cancelQueries({ queryKey: cardsKey });
      const previous = qc.getQueryData<Card[]>(cardsKey)?.find((c) => c.id === vars.id);
      qc.setQueryData<Card[]>(cardsKey, (list) => patchCard(list, vars.id, (c) => apply(c, vars)));
      return { previous };
    },
    onError: (_err, vars, ctx) => {
      const previous = ctx?.previous;
      if (previous)
        qc.setQueryData<Card[]>(cardsKey, (list) => patchCard(list, vars.id, () => previous));
      handlers.onError?.(vars);
    },
    onSuccess: (card, vars) => {
      qc.setQueryData<Card[]>(cardsKey, (list) => patchCard(list, card.id, () => card));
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
  const c = useCollection();
  return useOptimisticCardMutation<SetOwnedVars>(
    ({ id, owned }) => sendJson<Card>('PUT', `${c.api}/cards/${id}/owned`, { owned }),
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
  const c = useCollection();
  return useOptimisticCardMutation<SetOnTheWayVars>(
    ({ id, onTheWay }) => sendJson<Card>('PUT', `${c.api}/cards/${id}/on-the-way`, { onTheWay }),
    (c, { onTheWay }) => ({ ...c, onTheWay }),
    handlers,
  );
}

/** A kártyák és a javaslatok frissítése egy módosítás után (a azonosítók is változhatnak). */
function useRefreshAll() {
  const qc = useQueryClient();
  // A kulcs-előtag mindkét gyűjteményt érinti (a nyomási változatok közösek); a stats is frissül.
  return () =>
    Promise.all(
      [CARDS_KEY, LOOKUPS_KEY, ['stats'] as const].map((queryKey) =>
        qc.invalidateQueries({ queryKey }),
      ),
    );
}

export function useSaveCard() {
  const qc = useQueryClient();
  const refresh = useRefreshAll();
  const c = useCollection();
  const cardsKey = collectionKey(CARDS_KEY, c);
  return useMutation({
    mutationFn: ({ id, input }: { id: number | null; input: CardInput }) =>
      id === null
        ? sendJson<Card>('POST', `${c.api}/cards`, input)
        : sendJson<Card>('PATCH', `${c.api}/cards/${id}`, input),
    onSuccess: async (card) => {
      // Azonnal látszik (S-23/EF4), a háttérben a teljes lista is frissül.
      qc.setQueryData<Card[]>(
        cardsKey,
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
  const c = useCollection();
  const cardsKey = collectionKey(CARDS_KEY, c);
  return useMutation({
    mutationFn: (id: number) => deleteJson(`${c.api}/cards/${id}`),
    onSuccess: async (_v, id) => {
      qc.setQueryData<Card[]>(cardsKey, (list) => list?.filter((x) => x.id !== id));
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
    mutationFn: ({ id, ...patch }: { id: number; description?: string; msGrand?: boolean }) =>
      sendJson<Finish>('PATCH', `/api/finishes/${id}`, patch),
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

export const MS_SETS_KEY = ['ms-sets'] as const;
export const MS_IMPORT_STATUS_KEY = ['ms-set-import-status'] as const;

/** Az MS felvett setjei (a törléshez). */
/** A logó nélküli MS setek logójának pótlása (a szerver újrapróbálkozik); utána frissülnek a statisztikák. */
export function useFillSetLogos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      sendJson<{ updated: string[]; missing: string[] }>('POST', '/api/ms/sets/logos', {}),
    onSuccess: async (r) => {
      if (r.updated.length === 0) return;
      await Promise.all(
        [['stats'], MS_SETS_KEY].map((queryKey) => qc.invalidateQueries({ queryKey })),
      );
    },
  });
}

export const useMsSets = () =>
  useQuery({ queryKey: MS_SETS_KEY, queryFn: () => getJson<SetSummary[]>('/api/ms/sets') });

export const useMsBookmarklet = () =>
  useQuery({
    queryKey: ['ms-bookmarklet'],
    queryFn: () => getJson<{ href: string; setsUrl: string }>('/api/ms/bookmarklet'),
    staleTime: Infinity,
  });

/** A set felvételének állapota; futás közben másodpercenként frissül. */
export const useMsImportStatus = () =>
  useQuery({
    queryKey: MS_IMPORT_STATUS_KEY,
    queryFn: () => getJson<SetImportStatus>('/api/ms/sets/import/status'),
    refetchInterval: (q) => (q.state.data?.state === 'running' ? 1000 : false),
  });

export function usePreviewSet() {
  return useMutation({
    mutationFn: (v: { data: string }) =>
      sendJson<SetImportPreview>('POST', '/api/ms/sets/preview', v),
  });
}

export function useImportSet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { data: string }) =>
      sendJson<SetImportStatus>('POST', '/api/ms/sets/import', v),
    onSuccess: (status) => qc.setQueryData(MS_IMPORT_STATUS_KEY, status),
  });
}

/** Mentés/törlés után az MS minden, a lapokból számolt adata frissül. */
export function useRefreshMs() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      [CARDS_KEY, LOOKUPS_KEY, IMAGE_STATUS_KEY, MS_SETS_KEY, ['stats'] as const].map((queryKey) =>
        qc.invalidateQueries({ queryKey }),
      ),
    );
}

export function useDeleteSet() {
  const refresh = useRefreshMs();
  return useMutation({
    mutationFn: (v: { id: number; confirm: string }) =>
      sendJson<{ set: string; deleted: number; backupFile: string }>(
        'POST',
        '/api/ms/sets/delete',
        v,
      ),
    onSuccess: () => refresh(),
  });
}

/** Egy felvett set szinkronizálásának előnézete a beillesztett TCGcollector-adatból. */
export function usePreviewSync() {
  return useMutation({
    mutationFn: (v: { id: number; data: string }) =>
      sendJson<SetSyncPreview>('POST', `/api/ms/sets/${v.id}/sync/preview`, { data: v.data }),
  });
}

/** Az új lapok felvétele háttérben (a már meglévő sorokhoz nem nyúl). */
export function useSyncSet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: number; data: string }) =>
      sendJson<SetImportStatus>('POST', `/api/ms/sets/${v.id}/sync`, { data: v.data }),
    onSuccess: (status) => qc.setQueryData(MS_IMPORT_STATUS_KEY, status),
  });
}

/** A TCGcollectoron már nem létező sorok törlése (megerősítés és mentés után). */
export function useRemoveGone() {
  const refresh = useRefreshMs();
  return useMutation({
    mutationFn: (v: { id: number; data: string }) =>
      sendJson<{ set: string; deleted: number; backupFile: string }>(
        'POST',
        `/api/ms/sets/${v.id}/sync/remove`,
        { data: v.data, confirm: true },
      ),
    onSuccess: () => refresh(),
  });
}
