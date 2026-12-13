import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  DEFAULT_QUERY,
  binderPages,
  filterCards,
  queryFromParams,
  queryToParams,
  type BinderPage as Page,
  type BinderPocket,
  type Card,
  type CardQuery,
  type OwnedFilter,
} from '@gms/shared';
import { useCards, useLookups } from '../api/queries';
import { CardImage } from '../components/CardImage';
import { FilterMenu, type FilterOption } from '../components/FilterMenu';
import { OnTheWaySelect } from '../components/OnTheWaySelect';
import { FilterSheet } from '../components/FilterSheet';
import { ChevronIcon, FilterIcon } from '../components/icons';
import { hu } from '../i18n/hu';

const t = hu.binder;
const OWNED: OwnedFilter[] = ['all', 'owned', 'missing'];
const PAGE_PARAM = 'oldal';
const NEW_PAGE_KEY = 'gms.binderNewPagePerBlock';

function readNewPage(): boolean {
  try {
    return localStorage.getItem(NEW_PAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/** A "minden nyelv új oldalon" választás a böngészőben megmarad. */
function useNewPagePerBlock() {
  const [value, setValue] = useState(readNewPage);
  const set = useCallback((v: boolean) => {
    setValue(v);
    try {
      localStorage.setItem(NEW_PAGE_KEY, v ? '1' : '0');
    } catch {
      // nem kötelező
    }
  }, []);
  return [value, set] as const;
}

function countOptions(
  cards: readonly Card[],
  key: (c: Card) => string,
  label: (v: string) => string,
  order: (v: string) => number | string,
): FilterOption[] {
  const m = new Map<string, number>();
  for (const c of cards) m.set(key(c), (m.get(key(c)) ?? 0) + 1);
  return [...m]
    .map(([value, count]) => ({ value, label: label(value), count }))
    .sort((a, b) => {
      const x = order(a.value);
      const y = order(b.value);
      return x < y ? -1 : x > y ? 1 : 0;
    });
}

function Pocket({ pocket, dim }: { pocket: BinderPocket | null; dim: boolean }) {
  if (!pocket) {
    return (
      <li className="pocket pocket-empty" data-testid="pocket-empty">
        <span className="sr-only">{t.emptyPocket}</span>
      </li>
    );
  }
  const c = pocket.card;
  const status = c.owned
    ? hu.cards.ownedTag
    : c.onTheWay
      ? hu.cards.onTheWayTag
      : hu.cards.missingTag;
  const name = `${c.pokemon} ${c.setCode ?? c.setName} ${c.cardNumber} ${c.finish.name} ${c.language.nameHu}`;
  return (
    <li
      className="pocket"
      data-owned={String(c.owned)}
      data-on-the-way={String(c.onTheWay)}
      data-dim={String(dim)}
      data-testid="pocket"
    >
      <Link className="pocket-link" to={`/kartyak/${c.id}`} title={t.pocketTitle(name, status)}>
        <span className="sr-only">{t.pocketTitle(name, status)}</span>
        <span className="pocket-media">
          <CardImage card={c} />
          <span className="pocket-lang">{c.language.shortCode}</span>
          {!c.owned && (
            <span className="pocket-status">
              {c.onTheWay ? hu.cards.onTheWayTag : hu.cards.missingTag}
            </span>
          )}
        </span>
        <span className="pocket-caption">
          <span className="pocket-line">
            {c.setCode && <span className="set-code">{c.setCode} </span>}
            <span className="num">{c.cardNumber}</span>
          </span>
          <span className="pocket-line pocket-finish">
            {c.finish.name}
            {pocket.releaseDate === null && <span className="pocket-nodate"> · {t.noDateTag}</span>}
          </span>
        </span>
      </Link>
    </li>
  );
}

export function BinderPage() {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const cardsQuery = useCards();
  const lookups = useLookups();
  const allCards = useMemo(() => cardsQuery.data ?? [], [cardsQuery.data]);
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => queryFromParams(params), [params]);
  const [newPagePerBlock, setNewPagePerBlock] = useNewPagePerBlock();

  const finishOrder = useMemo(
    () => new Map((lookups.data?.finishes ?? []).map((f) => [f.id, f.sortOrder])),
    [lookups.data],
  );
  // A kiválasztott Pokémonokból külön binder épül (saját sorrend és oldalszámozás);
  // kiválasztás nélkül az összes Pokémon egyben.
  const binderCards = useMemo(() => {
    if (query.pokemon.length === 0) return allCards;
    const chosen = new Set(query.pokemon);
    return allCards.filter((c) => chosen.has(c.pokemon));
  }, [allCards, query.pokemon]);
  const pages = useMemo(
    () => binderPages(binderCards, { newPagePerBlock, finishOrder }),
    [binderCards, newPagePerBlock, finishOrder],
  );

  // A szűrés nem rendezi át a bindert: csak azokat az oldalakat mutatja, amelyeken van
  // megfelelő lap, a többi zseb halványan látszik, így az oldalszám a valódi binderé.
  const binderQuery: CardQuery = useMemo(
    () => ({
      ...DEFAULT_QUERY,
      languages: query.languages,
      owned: query.owned,
      onTheWay: query.onTheWay,
    }),
    [query.pokemon, query.languages, query.owned, query.onTheWay],
  );
  const filtering =
    binderQuery.languages.length > 0 ||
    binderQuery.owned !== 'all' ||
    binderQuery.onTheWay !== 'all';
  const matching = useMemo(
    () => new Set(filterCards(binderCards, binderQuery).map((c) => c.id)),
    [binderCards, binderQuery],
  );
  const visible = useMemo(
    () =>
      filtering ? pages.filter((p) => p.pockets.some((x) => x && matching.has(x.card.id))) : pages,
    [pages, filtering, matching],
  );

  const langNames = useMemo(() => {
    const m = new Map<string, { name: string; order: number }>();
    for (const c of allCards) {
      m.set(c.language.shortCode, { name: c.language.nameHu, order: c.language.sortOrder });
    }
    return m;
  }, [allCards]);
  const blockName = (b: string) => (b === 'intl' ? t.intl : (langNames.get(b)?.name ?? b));

  const pokemonOptions = useMemo(
    () =>
      countOptions(
        allCards,
        (c) => c.pokemon,
        (v) => v,
        (v) => v,
      ),
    [allCards],
  );
  const languageOptions = useMemo(
    () =>
      countOptions(
        filterCards(binderCards, { ...binderQuery, languages: [] }),
        (c) => c.language.shortCode,
        (v) => langNames.get(v)?.name ?? v,
        (v) => langNames.get(v)?.order ?? Infinity,
      ),
    [binderCards, binderQuery, langNames],
  );

  const undated = useMemo(() => {
    const sets = new Map<string, number>();
    for (const p of pages) {
      for (const x of p.pockets) {
        if (x && x.releaseDate === null) {
          const k = `${x.card.setCode ?? ''} ${x.card.setName}`.trim();
          sets.set(k, (sets.get(k) ?? 0) + 1);
        }
      }
    }
    return { count: [...sets.values()].reduce((a, b) => a + b, 0), sets: [...sets.keys()] };
  }, [pages]);

  // Az aktuális oldal az URL-ben (könyvjelzőzhető); ha a szűrő miatt nem látszik,
  // a következő látható oldal, különben az utolsó.
  const requested = Number(params.get(PAGE_PARAM)) || 1;
  const current: Page | undefined =
    visible.find((p) => p.number >= requested) ?? visible[visible.length - 1];
  const index = current ? visible.indexOf(current) : -1;

  const update = useCallback(
    (patch: Partial<CardQuery>, page?: number) => {
      setParams((prev) => {
        const next = queryToParams({ ...queryFromParams(prev), ...patch });
        const p = page ?? Number(prev.get(PAGE_PARAM));
        if (p > 1) next.set(PAGE_PARAM, String(p));
        return next;
      });
    },
    [setParams],
  );
  const goTo = useCallback(
    (page: Page | undefined) => {
      if (!page) return;
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (page.number > 1) next.set(PAGE_PARAM, String(page.number));
          else next.delete(PAGE_PARAM);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  const prev = index > 0 ? visible[index - 1] : undefined;
  const next = index >= 0 && index < visible.length - 1 ? visible[index + 1] : undefined;

  // Billentyűs lapozás: az aktuális oldalt mindig a legfrissebb URL-ből számolja, így
  // gyors egymás utáni lenyomásnál sem marad le lépés.
  const visibleRef = useRef(visible);
  // A react-router a függvényes setParams-nak a legutóbbi renderelés értékét adja, ezért a
  // kért oldalszámot külön is nyilvántartjuk.
  const requestedRef = useRef(requested);
  useEffect(() => {
    visibleRef.current = visible;
    requestedRef.current = requested;
  }, [visible, requested]);
  const step = useCallback(
    (delta: number) => {
      const list = visibleRef.current;
      let i = list.findIndex((p) => p.number >= requestedRef.current);
      if (i < 0) i = list.length - 1;
      const target = list[Math.min(Math.max(i + delta, 0), list.length - 1)];
      if (!target) return;
      requestedRef.current = target.number;
      goTo(target);
    },
    [goTo],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)))
        return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  const filled = current?.pockets.filter(Boolean) as BinderPocket[] | undefined;

  return (
    <section className="binder-page">
      <div className="page-head">
        <h1>{t.heading}</h1>
        <p className="result-count" data-testid="binder-summary">
          {cardsQuery.data
            ? `${t.summary(pages.length, binderCards.length, query.pokemon)} · ${t.layout}`
            : ''}
        </p>
      </div>

      <div className="toolbar">
        <div className="search-row mobile-only">
          <button
            type="button"
            className={`btn mobile-filter-button${filtering || query.pokemon.length > 0 ? ' is-active' : ''}`}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen(true)}
          >
            <FilterIcon />
            {hu.mobile.filters}
          </button>
        </div>
        <FilterSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          resultCount={binderCards.length}
        >
          <FilterMenu
            label={hu.cards.filters.pokemon}
            options={pokemonOptions}
            selected={query.pokemon}
            onChange={(pokemon) => update({ pokemon }, 1)}
          />
          <FilterMenu
            label={hu.cards.filters.language}
            options={languageOptions}
            selected={query.languages}
            onChange={(languages) => update({ languages })}
          />
          <div className="segmented" role="group" aria-label={hu.cards.owned.label}>
            {OWNED.map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={query.owned === o}
                onClick={() => update({ owned: o })}
              >
                {hu.cards.owned[o]}
              </button>
            ))}
          </div>
          <OnTheWaySelect value={query.onTheWay} onChange={(onTheWay) => update({ onTheWay })} />
          <label className="check binder-option" title={t.newPagePerBlockHint}>
            <input
              type="checkbox"
              checked={newPagePerBlock}
              onChange={(e) => setNewPagePerBlock(e.target.checked)}
            />
            <span>{t.newPagePerBlock}</span>
          </label>
          {(filtering || query.pokemon.length > 0) && (
            <button
              type="button"
              className="link-button"
              onClick={() =>
                update({ pokemon: [], languages: [], owned: 'all', onTheWay: 'all' }, 1)
              }
            >
              {t.clearFilters}
            </button>
          )}
        </FilterSheet>
      </div>

      {undated.count > 0 && (
        <p className="binder-notice" role="note" data-testid="binder-undated">
          {t.noDate(undated.count, undated.sets.join(', '))}
        </p>
      )}

      {cardsQuery.isPending ? (
        <p className="empty">{hu.common.loading}</p>
      ) : cardsQuery.isError ? (
        <p className="empty">{hu.common.loadError}</p>
      ) : pages.length === 0 ? (
        <p className="empty">{t.empty}</p>
      ) : !current ? (
        <p className="empty">{t.noMatch}</p>
      ) : (
        <>
          <nav className="binder-pager" aria-label={t.jump}>
            <button
              type="button"
              className="btn icon-button pager-prev"
              aria-label={t.prev}
              disabled={!prev}
              onClick={() => goTo(prev)}
            >
              <ChevronIcon />
            </button>
            <label className="pager-select">
              <span className="sr-only">{t.jump}</span>
              <select
                className="input select"
                value={current.number}
                onChange={(e) => goTo(visible.find((p) => p.number === Number(e.target.value)))}
                data-testid="binder-page-select"
              >
                {visible.map((p) => (
                  <option key={p.number} value={p.number}>
                    {t.pageLabel(p.number)} · {p.blocks.map(blockName).join(', ')}
                  </option>
                ))}
              </select>
            </label>
            <span className="muted">{t.pageOf(pages.length)}</span>
            <button
              type="button"
              className="btn icon-button pager-next"
              aria-label={t.next}
              disabled={!next}
              onClick={() => goTo(next)}
            >
              <ChevronIcon />
            </button>
            {filtering && (
              <span className="muted small">{t.filteredPages(visible.length, pages.length)}</span>
            )}
          </nav>

          <article className="binder-sheet" aria-labelledby="binder-page-title">
            <header className="binder-sheet-head">
              <h2 id="binder-page-title" data-testid="binder-page-title">
                {t.pageLabel(current.number)}
              </h2>
              <span className="binder-blocks">{current.blocks.map(blockName).join(' · ')}</span>
              <span className="muted small push-end">
                {t.pageStats(filled!.filter((x) => x.card.owned).length, filled!.length)}
              </span>
            </header>
            <ol className="binder-grid" data-testid="binder-grid">
              {current.pockets.map((pocket, i) => (
                <Pocket
                  key={pocket ? pocket.card.id : `empty-${i}`}
                  pocket={pocket}
                  dim={filtering && !!pocket && !matching.has(pocket.card.id)}
                />
              ))}
            </ol>
          </article>
          <p className="muted small binder-hint">{t.keyboardHint}</p>
        </>
      )}
    </section>
  );
}
