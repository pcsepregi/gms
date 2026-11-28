import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { foldSearch } from '@gms/shared';
import type { PokemonImportPreview, PokemonImportStatus } from '@gms/shared';
import {
  useBookmarklet,
  useImportPokemon,
  useImportStatus,
  usePokedex,
  usePokemonList,
  usePreviewPokemon,
  useRefreshAfterImport,
} from '../api/queries';
import { ApiError } from '../api/client';
import { Combobox, type ComboOption } from '../components/Combobox';
import { hu } from '../i18n/hu';

const t = hu.newPokemon;

/** A könyvjelző gombja. A `javascript:` címet a React nem engedi, ezért közvetlenül állítjuk be. */
function BookmarkletLink() {
  const bm = useBookmarklet();
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (bm.data && ref.current) ref.current.setAttribute('href', bm.data.href);
  }, [bm.data]);
  return (
    <a
      ref={ref}
      className="btn btn-primary bookmarklet"
      draggable
      data-testid="bookmarklet"
      onClick={(e) => e.preventDefault()}
    >
      {t.bookmarkletName}
    </a>
  );
}

function PreviewView({ preview }: { preview: PokemonImportPreview }) {
  const minutes = Math.max(1, Math.round(preview.estimatedSeconds / 60));
  return (
    <div className="stack" data-testid="pokemon-preview">
      <h3>{t.previewHeading}</h3>
      <p>{t.previewSummary(preview.cards, preview.variants, preview.rows)}</p>
      <p className="muted">{t.previewIntl}</p>
      <dl className="facts">
        {preview.byLanguage.map((l) => (
          <div key={l.shortCode} className="fact-row">
            <dt>{l.nameHu}</dt>
            <dd className="num">{l.rows}</dd>
          </div>
        ))}
      </dl>
      {preview.newFinishes.length > 0 && <p>{t.newFinishes(preview.newFinishes.join(', '))}</p>}
      {preview.skippedCards > 0 && <p className="muted">{t.skipped(preview.skippedCards)}</p>}
      {!preview.allRegions && <p role="alert">{t.notAllRegions}</p>}
      <p className="muted">{t.estimate(minutes)}</p>
      {preview.rows > 500 && <p className="muted">{t.big}</p>}
    </div>
  );
}

function Progress({ status }: { status: PokemonImportStatus }) {
  const label = status.phase ? t.phases[status.phase] : '';
  const pct = status.total > 0 ? Math.round((status.done / status.total) * 100) : 0;
  return (
    <div className="stack" data-testid="import-progress" role="status">
      <h2>{t.running(status.pokemon ?? '')}</h2>
      <p>
        {label}: {t.progress(status.done, status.total)}
      </p>
      <progress className="progress" max={100} value={pct} aria-label={label} />
    </div>
  );
}

export function NewPokemonPage() {
  const pokedex = usePokedex();
  const mine = usePokemonList();
  const status = useImportStatus();
  const preview = usePreviewPokemon();
  const start = useImportPokemon();
  const bm = useBookmarklet();
  const refresh = useRefreshAfterImport();

  const [name, setName] = useState('');
  const [data, setData] = useState('');
  const doneRef = useRef(false);

  const options: ComboOption[] = useMemo(
    () => (pokedex.data ?? []).map((p) => ({ value: p.name, hint: `#${p.dex}` })),
    [pokedex.data],
  );
  const picked = useMemo(
    () => pokedex.data?.find((p) => foldSearch(p.name) === foldSearch(name.trim())) ?? null,
    [pokedex.data, name],
  );
  const existing = useMemo(
    () => mine.data?.find((p) => foldSearch(p.name) === foldSearch(picked?.name ?? '')) ?? null,
    [mine.data, picked],
  );

  // Beillesztés után azonnal ellenőrzi és összesíti, mit venne fel.
  const previewMutate = preview.mutate;
  const previewReset = preview.reset;
  useEffect(() => {
    if (picked && !existing && data.trim()) {
      previewMutate({ pokemon: picked.name, data });
    } else {
      previewReset();
    }
  }, [picked, existing, data, previewMutate, previewReset]);

  const job = status.data;
  const running = job?.state === 'running';

  // A kész felvétel után egyszer frissíti a gyűjtemény adatait.
  useEffect(() => {
    if (job?.state === 'done' && !doneRef.current) {
      doneRef.current = true;
      void refresh();
    }
    if (job?.state === 'running') doneRef.current = false;
  }, [job?.state, refresh]);

  if (running && job) return <Progress status={job} />;

  if (job?.state === 'done' && job.pokemon && !start.isPending && start.isSuccess) {
    return (
      <section className="stack" data-testid="import-done">
        <h1>{t.doneHeading(job.pokemon)}</h1>
        <p>{t.doneSummary(job.created, job.imagesOk, job.imagesMissing)}</p>
        {job.setCodesMissing > 0 && (
          <p className="muted">{t.setCodesMissing(job.setCodesMissing)}</p>
        )}
        <div className="row">
          <Link
            className="btn btn-primary"
            to={`/kartyak?pokemon=${encodeURIComponent(job.pokemon)}`}
          >
            {t.showCards}
          </Link>
          <button
            type="button"
            className="btn"
            onClick={() => {
              start.reset();
              setName('');
              setData('');
            }}
          >
            {t.another}
          </button>
        </div>
      </section>
    );
  }

  const previewError =
    preview.error instanceof ApiError && preview.error.code !== 'EXISTS'
      ? preview.error.message
      : null;
  const startError = start.error instanceof ApiError ? start.error.message : null;
  const failed = job?.state === 'error' && !start.isPending;

  return (
    <section className="stack new-pokemon">
      <p>
        <Link to="/kartyak">{t.back}</Link>
      </p>
      <h1>{t.heading}</h1>
      <p className="muted">{t.intro}</p>

      <div className="field">
        <label className="field-label" htmlFor="np-name">
          {t.nameLabel}
        </label>
        <Combobox
          id="np-name"
          label={t.nameLabel}
          value={name}
          onChange={setName}
          options={options}
          placeholder={t.namePlaceholder}
          describedBy="np-name-hint"
          limit={12}
        />
        <p
          id="np-name-hint"
          className="field-hint"
          role={name.trim() && !picked ? 'status' : undefined}
        >
          {name.trim() && !picked ? t.unknownName : ''}
        </p>
        {existing && (
          <p className="field-error" role="alert" data-testid="pokemon-exists">
            {t.exists(existing.name)}
          </p>
        )}
      </div>

      {picked && !existing && (
        <>
          <div className="stack">
            <h2>{t.step1}</h2>
            <p>{t.step1Body}</p>
            <div className="row">
              <BookmarkletLink />
              <span className="muted">{t.bookmarkletHint}</span>
            </div>
          </div>

          <div className="stack">
            <h2>{t.step2}</h2>
            <p>{t.step2Body(picked.name)}</p>
            <div className="row">
              <a
                className="btn"
                href={`${bm.data?.pokedexUrl ?? 'https://www.tcgcollector.com/pokedex/'}${picked.dex}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t.openTc(picked.name)}
              </a>
            </div>
          </div>

          <div className="stack">
            <h2>{t.step3}</h2>
            <p>{t.step3Body}</p>
            <div className="field">
              <label className="field-label" htmlFor="np-data">
                {t.pasteLabel}
              </label>
              <textarea
                id="np-data"
                className="input paste-box"
                rows={3}
                spellCheck={false}
                placeholder={t.pastePlaceholder}
                value={data}
                onChange={(e) => setData(e.target.value)}
                aria-invalid={previewError ? true : undefined}
                aria-describedby={previewError ? 'np-data-error' : undefined}
              />
              {preview.isPending && <p className="field-hint">{t.checking}</p>}
              {previewError && (
                <p id="np-data-error" className="field-error" role="alert">
                  {previewError}
                </p>
              )}
            </div>
          </div>

          {preview.data && (
            <>
              <PreviewView preview={preview.data} />
              {startError && (
                <p className="field-error" role="alert">
                  {startError}
                </p>
              )}
              {failed && job && (
                <p className="field-error" role="alert">
                  {t.failed}: {job.message}
                </p>
              )}
              <div className="row">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={start.isPending}
                  onClick={() => start.mutate({ pokemon: picked.name, data })}
                >
                  {start.isPending ? t.starting : failed ? t.tryAgain : t.start}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
