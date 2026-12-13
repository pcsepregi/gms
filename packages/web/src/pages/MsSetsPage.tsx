import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { SetImportPreview, SetImportStatus, SetSummary } from '@gms/shared';
import {
  useDeleteSet,
  useImportSet,
  useMsBookmarklet,
  useMsImportStatus,
  useMsSets,
  usePreviewSet,
  useRefreshMs,
} from '../api/queries';
import { ApiError } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TypeToConfirm } from '../components/DeletePokemon';
import { useToast } from '../components/Toasts';
import { hu } from '../i18n/hu';

const t = hu.ms;

/** A könyvjelző gombja. A `javascript:` címet a React nem engedi, ezért közvetlenül állítjuk be. */
export function BookmarkletLink() {
  const bm = useMsBookmarklet();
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

function PreviewView({ preview }: { preview: SetImportPreview }) {
  const minutes = Math.max(1, Math.round(preview.estimatedSeconds / 60));
  return (
    <div className="stack" data-testid="set-preview">
      <h3>{t.previewHeading(preview.setName)}</h3>
      <p>{t.previewSummary(preview.cards, preview.variants, preview.rows)}</p>
      <p>{preview.ownedRows > 0 ? t.previewOwned(preview.ownedRows) : t.previewOwnedNone}</p>
      {preview.newFinishes.length > 0 && <p>{t.newFinishes(preview.newFinishes.join(', '))}</p>}
      {preview.skippedCards > 0 && <p className="muted">{t.skipped(preview.skippedCards)}</p>}
      <p className="muted">{t.estimate(minutes)}</p>
      {preview.rows > 500 && <p className="muted">{t.big}</p>}
    </div>
  );
}

function Progress({ status }: { status: SetImportStatus }) {
  const label = status.phase ? t.phases[status.phase] : '';
  const pct = status.total > 0 ? Math.round((status.done / status.total) * 100) : 0;
  return (
    <div className="stack" data-testid="import-progress" role="status">
      <h2>{t.running(status.setName ?? '')}</h2>
      <p>
        {label}: {t.progress(status.done, status.total)}
      </p>
      <progress className="progress" max={100} value={pct} aria-label={label} />
    </div>
  );
}

/** A felvett setek listája törlés gombbal, kétlépéses megerősítéssel. */
function SetList() {
  const list = useMsSets();
  const remove = useDeleteSet();
  const toast = useToast();
  const [target, setTarget] = useState<SetSummary | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const d = hu.settings;

  const close = () => {
    setTarget(null);
    setStep(1);
    remove.reset();
  };
  const run = () => {
    if (!target) return;
    remove.mutate(
      { id: target.id, confirm: d.deleteWord },
      {
        onSuccess: (r) => {
          toast({ message: d.deleted(r.set, r.deleted) });
          close();
        },
      },
    );
  };

  return (
    <div className="stack" data-testid="delete-set">
      <h2>{t.listHeading}</h2>
      <p className="muted">{t.deleteIntro}</p>
      {list.isPending && <p className="muted">{hu.common.loading}</p>}
      {list.isError && <p role="alert">{hu.common.loadError}</p>}
      {list.data && list.data.length === 0 && <p>{t.deleteNone}</p>}
      {list.data && list.data.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t.columnName}</th>
              <th scope="col">{t.columnCode}</th>
              <th scope="col" className="num">
                {t.columnCards}
              </th>
              <th scope="col" className="num">
                {t.columnOwned}
              </th>
              <td />
            </tr>
          </thead>
          <tbody>
            {list.data.map((s) => (
              <tr key={s.id}>
                <th scope="row">{s.name}</th>
                <td>{s.code ?? ''}</td>
                <td className="num">{s.cards}</td>
                <td className="num">{s.owned}</td>
                <td className="num">
                  <button
                    type="button"
                    className="btn btn-danger"
                    aria-label={d.deleteButtonFor(s.name)}
                    onClick={() => {
                      remove.reset();
                      setStep(1);
                      setTarget(s);
                    }}
                  >
                    {d.deleteButton}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {target && step === 1 && (
        <ConfirmDialog
          title={d.deleteStep1Title(target.name)}
          body={d.deleteStep1Body(target.cards, target.owned)}
          confirmLabel={d.deleteYes}
          cancelLabel={d.deleteNo}
          onConfirm={() => setStep(2)}
          onCancel={close}
        />
      )}
      {target && step === 2 && (
        <TypeToConfirm
          pokemon={target}
          busy={remove.isPending}
          error={remove.error instanceof ApiError ? remove.error.message : null}
          onConfirm={run}
          onCancel={close}
        />
      )}
    </div>
  );
}

/** MS: setek felvétele a TCGcollectorból és a felvett setek kezelése. */
export function MsSetsPage() {
  const status = useMsImportStatus();
  const preview = usePreviewSet();
  const start = useImportSet();
  const bm = useMsBookmarklet();
  const refresh = useRefreshMs();
  const [data, setData] = useState('');
  const doneRef = useRef(false);

  const previewMutate = preview.mutate;
  const previewReset = preview.reset;
  useEffect(() => {
    if (data.trim()) previewMutate({ data });
    else previewReset();
  }, [data, previewMutate, previewReset]);

  const job = status.data;
  const running = job?.state === 'running';

  // A kész felvétel után egyszer frissíti az MS adatait.
  useEffect(() => {
    if (job?.state === 'done' && !doneRef.current) {
      doneRef.current = true;
      void refresh();
    }
    if (job?.state === 'running') doneRef.current = false;
  }, [job?.state, refresh]);

  if (running && job) return <Progress status={job} />;

  if (job?.state === 'done' && job.setName && start.isSuccess) {
    return (
      <section className="stack" data-testid="import-done">
        <h1>{t.doneHeading(job.setName)}</h1>
        <p>{t.doneSummary(job.created, job.imagesOk, job.imagesMissing)}</p>
        {job.setCodesMissing > 0 && (
          <p className="muted">{t.setCodeMissing(job.setCodesMissing)}</p>
        )}
        <div className="row">
          <Link
            className="btn btn-primary"
            to={`/ms/kartyak?set=${encodeURIComponent(job.setName)}`}
          >
            {t.showCards}
          </Link>
          <button
            type="button"
            className="btn"
            onClick={() => {
              start.reset();
              setData('');
            }}
          >
            {t.another}
          </button>
        </div>
      </section>
    );
  }

  const previewError = preview.error instanceof ApiError ? preview.error.message : null;
  const startError = start.error instanceof ApiError ? start.error.message : null;
  const failed = job?.state === 'error' && !start.isPending;

  return (
    <section className="stack new-pokemon">
      <p>
        <Link to="/ms/kartyak">{t.back}</Link>
      </p>
      <h1>{t.heading}</h1>
      <p className="muted">{t.intro}</p>

      <h2>{t.addHeading}</h2>
      <div className="stack">
        <h3>{t.step1}</h3>
        <p>{t.step1Body}</p>
        <div className="row">
          <BookmarkletLink />
          <span className="muted">{t.bookmarkletHint}</span>
        </div>
      </div>

      <div className="stack">
        <h3>{t.step2}</h3>
        <p>{t.step2Body}</p>
        <div className="row">
          <a
            className="btn"
            href={bm.data?.setsUrl ?? 'https://www.tcgcollector.com/sets/intl'}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.openTc}
          </a>
        </div>
      </div>

      <div className="stack">
        <h3>{t.step3}</h3>
        <p>{t.step3Body}</p>
        <div className="field">
          <label className="field-label" htmlFor="ms-data">
            {t.pasteLabel}
          </label>
          <textarea
            id="ms-data"
            className="input paste-box"
            rows={3}
            spellCheck={false}
            placeholder={t.pastePlaceholder}
            value={data}
            onChange={(e) => setData(e.target.value)}
            aria-invalid={previewError ? true : undefined}
            aria-describedby={previewError ? 'ms-data-error' : undefined}
          />
          {preview.isPending && <p className="field-hint">{t.checking}</p>}
          {previewError && (
            <p id="ms-data-error" className="field-error" role="alert">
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
              onClick={() => start.mutate({ data })}
            >
              {start.isPending ? t.starting : failed ? t.tryAgain : t.start}
            </button>
          </div>
        </>
      )}

      <SetList />
    </section>
  );
}
