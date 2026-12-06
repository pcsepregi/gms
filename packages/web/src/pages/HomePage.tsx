import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  DEFAULT_QUERY,
  queryToParams,
  type CardQuery,
  type ClosestGroup,
  type LanguageGroup,
  type SetTierStat,
  type StatGroup,
  type TierFilter,
  type TierProgress,
} from '@gms/shared';
import { useFillSetLogos, useStats } from '../api/queries';
import { CardImage } from '../components/CardImage';
import { CardStrip } from '../components/CardStrip';
import { useCollection } from '../collection';
import { Donut, type DonutSegment } from '../components/Donut';
import { hu } from '../i18n/hu';

const SETS_COLLAPSED = 10;

/** A csoport hiányzó lapjaira szűrt lista (S-33). */
function missingLink(base: string, filter: Partial<CardQuery>): string {
  const params = queryToParams({ ...DEFAULT_QUERY, owned: 'missing', ...filter });
  return `${base}?${params.toString()}`;
}

const percent = (owned: number, all: number) => (all === 0 ? 0 : Math.round((owned / all) * 100));

function Bar({ owned, all, color }: { owned: number; all: number; color?: string }) {
  const p = all === 0 ? 0 : (owned / all) * 100;
  return (
    <span className="bar" aria-hidden="true">
      <span className="bar-fill" style={{ width: `${p}%`, background: color }} />
    </span>
  );
}

function BarList({
  groups,
  filter,
  colors,
}: {
  groups: readonly StatGroup[];
  filter: (g: StatGroup) => Partial<CardQuery>;
  colors?: Map<string, string>;
}) {
  const t = hu.home;
  const { cards } = useCollection();
  return (
    <ul className="bar-list">
      {groups.map((g) => (
        <li key={g.key}>
          <Link
            className="bar-row"
            to={missingLink(cards, filter(g))}
            data-complete={g.owned === g.all}
          >
            <span className="bar-name">{g.label}</span>
            <span className="bar-count num">
              {g.owned} / {g.all}
            </span>
            <span className="bar-percent num">{t.percent(percent(g.owned, g.all))}</span>
            <Bar owned={g.owned} all={g.all} color={colors?.get(g.key)} />
            <span className="sr-only">{t.openMissing}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Pokémon → diagramszín. A szín a Pokémonhoz tartozik (a dashboard Pokémon-sorrendje
 * szerint), nem a helyezéshez; a 3. utáni Pokémonok közös semleges színt kapnak.
 */
const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)'] as const;
function pokemonColors(pokemon: readonly StatGroup[]): Map<string, string> {
  return new Map(pokemon.map((p, i) => [p.key, SERIES[i] ?? 'var(--series-other)']));
}

function segments(
  owned: Record<string, number>,
  colors: Map<string, string>,
  context: string,
): DonutSegment[] {
  return [...colors].map(([key, color]) => ({
    key,
    color,
    value: owned[key] ?? 0,
    title: hu.home.segmentTitle(context, key, owned[key] ?? 0),
  }));
}

function LanguageDonuts({
  groups,
  colors,
}: {
  groups: readonly LanguageGroup[];
  colors: Map<string, string>;
}) {
  const t = hu.home;
  const { cards } = useCollection();
  return (
    <ul className="lang-grid">
      {groups.map((g) => (
        <li key={g.key}>
          <Link
            className="lang-item"
            to={missingLink(cards, { languages: [g.key] })}
            data-complete={g.owned === g.all}
          >
            <span className="lang-name">{g.label}</span>
            <span className="lang-count num">
              {g.owned} / {g.all}
            </span>
            <Donut
              className="lang-donut"
              size={56}
              thickness={8}
              total={g.all}
              segments={segments(g.ownedByPokemon, colors, g.label)}
            >
              <span className="num">{t.percent(percent(g.owned, g.all))}</span>
            </Donut>
            <span className="sr-only">{t.openMissing}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const TIER_ROWS = ['base', 'master', 'grand'] as const;
/** Promó setnél egyetlen master set mutató van. */
const PROMO_ROWS = ['master'] as const;

/** A szint hiányzó lapjaira szűrt lista (a szint szűrője kumulatív: master = Base + Master-extra). */
function tierLink(base: string, tier: TierFilter, setName: string): string {
  return missingLink(base, { tier, sets: [setName] });
}

/** Setenként egy kártya, benne a Base / Master / Grand Master szint gyűrűje. */
/** Az éra színsávjának azonosítója (a CSS ez alapján választ színt). */
function eraSlug(era: string | null): string {
  switch (era) {
    case 'Mega Evolution':
      return 'mega';
    case 'Scarlet & Violet':
      return 'sv';
    case 'Sword & Shield':
      return 'swsh';
    default:
      return 'other';
  }
}

/** Az éra logója (a sávhoz elforgatva, `public/eras`); ahol nincs, az éra neve áll a sávban. */
/** Különleges kollekciók: a set logója MELLÉ kerülő további kép (set-kód szerint). */
const SET_EXTRA_LOGOS: Record<string, string | undefined> = {
  '30C': '/sets/30c-pikachu.png',
};

const ERA_LOGOS: Record<string, string | undefined> = {
  sv: '/eras/sv.png',
  mega: '/eras/mega.png',
};

function SetTiers({ sets }: { sets: readonly SetTierStat[] }) {
  const t = hu.home.tiers;
  // A setek már a megjelenésük szerint vannak rendezve (újabb elöl); az éra szerinti csoportok
  // ugyanebben a sorrendben követik egymást.
  const groups: { era: string | null; sets: SetTierStat[] }[] = [];
  for (const s of sets) {
    const last = groups[groups.length - 1];
    if (last && last.era === s.era) last.sets.push(s);
    else groups.push({ era: s.era, sets: [s] });
  }
  return (
    <div className="tier-eras">
      {groups.map((g) => (
        <section key={g.era ?? ''} className="tier-era" data-testid="tier-era">
          {/* Függőleges színsáv az éra nevével a setkártyák sávjának bal szélén. */}
          <h3 className="tier-era-band" data-era={eraSlug(g.era)}>
            {ERA_LOGOS[eraSlug(g.era)] ? (
              <img src={ERA_LOGOS[eraSlug(g.era)]} alt={g.era ?? ''} loading="lazy" />
            ) : (
              <span>{g.era ?? t.otherEra}</span>
            )}
          </h3>
          <SetTierList sets={g.sets} />
        </section>
      ))}
    </div>
  );
}

/** Mellékelt (Pali által megadott) set-logók: a TCGcollectorról töltött helyett ezt mutatjuk. */
const SET_LOGO_OVERRIDES: Record<string, string | undefined> = {
  MEP: '/sets/mep.png',
  SVP: '/sets/svp.png',
};

function logoOf(s: SetTierStat): string | null {
  return (s.setCode ? SET_LOGO_OVERRIDES[s.setCode.toUpperCase()] : undefined) ?? s.logoUrl;
}

function extra(s: SetTierStat): string | undefined {
  return s.setCode ? SET_EXTRA_LOGOS[s.setCode.toUpperCase()] : undefined;
}

function SetTierList({ sets }: { sets: readonly SetTierStat[] }) {
  const t = hu.home.tiers;
  const { cards } = useCollection();
  return (
    <ul className="tier-sets">
      {sets.map((s) => (
        <li key={s.key} className="tier-set" data-testid="tier-set">
          <h4 className="tier-set-name">
            {logoOf(s) || extra(s) ? (
              <span className="tier-logo">
                {logoOf(s) && <img src={logoOf(s)!} alt={s.label} loading="lazy" />}
                {extra(s) && (
                  <img src={extra(s)} alt="" loading="lazy" data-testid="set-extra-logo" />
                )}
                {!logoOf(s) && <span>{s.label}</span>}
              </span>
            ) : (
              s.label
            )}
          </h4>
          <ul className="tier-donuts" data-single={s.singleMaster ? 'true' : undefined}>
            {(s.singleMaster ? PROMO_ROWS : TIER_ROWS).map((k) => {
              const p: TierProgress = s[k];
              const label = s.singleMaster ? t.promoMaster : t[k];
              return (
                <li key={k}>
                  <Link
                    className="tier-item"
                    to={tierLink(cards, k, s.key)}
                    data-complete={p.owned === p.all}
                    data-testid={`tier-${k}`}
                  >
                    <Donut
                      size={72}
                      thickness={10}
                      total={p.all}
                      segments={[
                        {
                          key: 'ms',
                          color:
                            p.all > 0 && p.owned === p.all ? 'var(--complete)' : 'var(--series-1)',
                          value: p.owned,
                          title: hu.home.segmentTitle(`${s.label}, ${label}`, 'megvan', p.owned),
                        },
                      ]}
                    >
                      <span className="num">{hu.home.percent(percent(p.owned, p.all))}</span>
                    </Donut>
                    <span className="tier-label">{label}</span>
                    <span className="tier-count num">
                      {p.owned} / {p.all}
                    </span>
                    <span className="sr-only">{t.openMissing}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function closestFilter(g: ClosestGroup): Partial<CardQuery> {
  return g.kind === 'language' ? { languages: [g.key] } : { sets: [g.key] };
}

export function HomePage() {
  const collection = useCollection();
  const ms = collection.ms;
  const stats = useStats();
  const [allSets, setAllSets] = useState(false);
  // MS: ha egy setnek nincs logója (a TCGcollector akadt), az oldal egyszer megkéri a pótlást.
  const fillLogos = useFillSetLogos();
  const logoAsked = useRef(false);
  const missingLogo = ms && (stats.data?.bySetTier ?? []).some((x) => x.logoUrl === null);
  useEffect(() => {
    if (missingLogo && !logoAsked.current) {
      logoAsked.current = true;
      fillLogos.mutate();
    }
  }, [missingLogo, fillLogos]);
  const t = hu.home;
  const s = stats.data;
  // Az MS-ben a „Pokémon” csoportok kártyanevek (több száz), ezért egyetlen szín jelzi a megvan lapokat.
  const colors = pokemonColors(ms ? [] : (s?.byPokemon ?? []));
  if (ms) colors.set('ms', SERIES[0]);

  return (
    <section className="dashboard">
      <h1>{t.heading}</h1>
      {stats.isPending && <p className="muted">{hu.common.loading}</p>}
      {stats.isError && <p role="alert">{hu.common.loadError}</p>}
      {s && s.total.all === 0 && (
        <p>
          {ms ? t.emptyMs : t.empty}
          {ms && (
            <>
              {' '}
              <Link to="/ms/setek">{t.addSet}</Link>
            </>
          )}
        </p>
      )}
      {s && s.total.all > 0 && (
        <>
          <div className="hero" data-testid="hero">
            <Donut
              className="hero-donut"
              size={152}
              thickness={18}
              total={s.total.all}
              segments={segments(
                ms
                  ? { ms: s.total.owned }
                  : Object.fromEntries(s.byPokemon.map((p) => [p.key, p.owned])),
                colors,
                t.heading,
              )}
            >
              <span className="hero-percent num" data-testid="hero-percent">
                {t.percent(percent(s.total.owned, s.total.all))}
              </span>
            </Donut>
            <div className="hero-main">
              <p className="hero-label">{t.progress(s.total.owned, s.total.all)}</p>
              <p className="hero-figure num" aria-hidden="true">
                <span data-testid="hero-owned">{s.total.owned}</span>
                <span className="hero-all"> / {s.total.all}</span>
              </p>
              <p className="muted hero-sub">
                {t.missingCount(s.total.all - s.total.owned, s.total.onTheWay)}
                {' · '}
                <Link to={collection.cards}>{t.toList}</Link>
              </p>
            </div>
            <ul className="legend" aria-label={t.legend}>
              {ms && (
                <li>
                  <span className="swatch" style={{ background: colors.get('ms') }} />
                  <span className="legend-name">{t.legendOwned}</span>
                  <span className="muted num">{s.total.owned}</span>
                </li>
              )}
              {(ms ? [] : s.byPokemon).map((p) => (
                <li key={p.key}>
                  <span className="swatch" style={{ background: colors.get(p.key) }} />
                  <span className="legend-name">{p.label}</span>
                  <span className="muted num">
                    {p.owned} / {p.all}
                  </span>
                </li>
              ))}
              <li>
                <span className="swatch swatch-missing" />
                <span className="legend-name">{t.legendMissing}</span>
                <span className="muted num">{s.total.all - s.total.owned}</span>
              </li>
            </ul>
          </div>

          <div className="dash-grid">
            {!ms && (
              <section className="dash-card dash-wide" aria-labelledby="dash-lang">
                <h2 id="dash-lang">{t.languages}</h2>
                <LanguageDonuts groups={s.byLanguage} colors={colors} />
              </section>
            )}

            {ms && (
              <section className="dash-card dash-wide" aria-labelledby="dash-tiers">
                <h2 id="dash-tiers">{t.tiers.heading}</h2>
                <SetTiers sets={s.bySetTier} />
              </section>
            )}

            <div className="dash-wide">
              <CardStrip />
            </div>

            <section className="dash-card" aria-labelledby="dash-closest">
              <h2 id="dash-closest">{t.closest}</h2>
              {s.closest.length === 0 ? (
                <p className="muted">{t.closestNone}</p>
              ) : (
                <ul className="closest-list">
                  {s.closest
                    .filter((g) => !ms || g.kind === 'set')
                    .map((g) => (
                      <li key={`${g.kind}:${g.key}`}>
                        <Link
                          className="closest-item"
                          to={missingLink(collection.cards, closestFilter(g))}
                        >
                          <span>{t.closestItem(g.label, g.missing)}</span>
                          <span className="muted small">
                            {g.kind === 'set' ? t.closestSet : t.closestLanguage}
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
              )}
            </section>

            {!ms && (
              <section className="dash-card" aria-labelledby="dash-pokemon">
                <h2 id="dash-pokemon">{t.pokemon}</h2>
                <BarList
                  groups={s.byPokemon}
                  filter={(g) => ({ pokemon: [g.key] })}
                  colors={colors}
                />
              </section>
            )}

            <section className="dash-card" aria-labelledby="dash-finish">
              <h2 id="dash-finish">{t.finishes}</h2>
              <BarList groups={s.byFinish} filter={(g) => ({ finishes: [g.key] })} />
            </section>

            <section className="dash-card dash-wide" aria-labelledby="dash-sets">
              <h2 id="dash-sets">{t.sets}</h2>
              <p className="muted small">{t.setsHint(s.bySet.length)}</p>
              <BarList
                groups={allSets ? s.bySet : s.bySet.slice(0, SETS_COLLAPSED)}
                filter={(g) => ({ sets: [g.key] })}
              />
              {s.bySet.length > SETS_COLLAPSED && (
                <button type="button" className="btn" onClick={() => setAllSets(!allSets)}>
                  {allSets ? t.setsLess : t.setsMore(s.bySet.length)}
                </button>
              )}
            </section>

            <section className="dash-card dash-wide" aria-labelledby="dash-recent">
              <h2 id="dash-recent">{t.recent}</h2>
              {s.recent.length === 0 ? (
                <p className="muted">{t.recentNone}</p>
              ) : (
                <ul className="recent-list">
                  {s.recent.map((c) => (
                    <li key={c.id}>
                      <Link
                        to={`${collection.cards}/${c.id}`}
                        className="recent-item"
                        title={c.displayId}
                      >
                        <CardImage card={c} />
                        {!ms && <span className="small">{c.language.nameHu}</span>}
                        <span className="sr-only">{c.displayId}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
