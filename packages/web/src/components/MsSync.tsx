import { useEffect, useRef, useState } from 'react';
import type { SetSummary } from '@gms/shared';
import {
  useMsImportStatus,
  useMsSets,
  usePreviewSync,
  useRefreshMs,
  useRemoveGone,
  useSyncSet,
} from '../api/queries';
import { ApiError } from '../api/client';
import { BookmarkletLink } from '../pages/MsSetsPage';
import { hu } from '../i18n/hu';
import { ConfirmDialog } from './ConfirmDialog';
import { useToast } from './Toasts';

const t = hu.msSync;

/** Egy set szinkronpanelje: beillesztés, előnézet, az új sorok felvétele, az eltűnt sorok törlése. */
function SyncPanel({ set, onClose }: { set: SetSummary; onClose: () => void }) {
  const preview = usePreviewSync();
  const sync = useSyncSet();
  const remove = useRemoveGone();
  const status = useMsImportStatus();
  const refresh = useRefreshMs();
  const toast = useToast();
  const [data, setData] = useState('');
  const [confirming, setConfirming] = useState(false);
  const doneRef = useRef(false);

  const previewMutate = preview.mutate;
  const previewReset = preview.reset;
  useEffect(() => {
    if (data.trim()) previewMutate({ id: set.id, data });
    else previewReset();
  }, [data, set.id, previewMutate, previewReset]);

  const job = status.data;
  const running = job?.state === 'running' && job.sync;
  useEffect(() => {
    if (job?.state === 'done' && job.sync && !doneRef.current) {
      doneRef.current = true;
      void refresh();
      if (data.trim()) previewMutate({ id: set.id, data });
    }
    if (job?.state === 'running') doneRef.current = false;
  }, [job?.state, job?.sync, refresh, data, set.id, previewMutate]);

  const p = preview.data;
  const err = (e: unknown) => (e instanceof ApiError ? e.message : null);
  const previewError = err(preview.error);
  const actionError = err(sync.error) ?? err(remove.error);
  const goneOwned = p?.gone.filter((g) => g.owned).length ?? 0;
  const pct = job && job.total > 0 ? Math.round((job.done / job.total) * 100) : 0;
  const justDone = job?.state === 'done' && job.sync && sync.isSuccess;

  return (
    <div className="stack" data-testid="sync-panel">
      <h3>{t.panelHeading(set.name)}</h3>
      <p>{t.step1}</p>
      <div className="row">
        <a className="btn" href={set.tcUrl} target="_blank" rel="noopener noreferrer">
          {t.open}
        </a>
        <span className="muted">{t.bookmarkletMissing}</span>
        <BookmarkletLink />
      </div>
      <p>{t.step2}</p>
      <div className="field">
        <label className="field-label" htmlFor={`sync-data-${set.id}`}>
          {t.pasteLabel}
        </label>
        <textarea
          id={`sync-data-${set.id}`}
          className="input paste-box"
          rows={3}
          spellCheck={false}
          placeholder={hu.ms.pastePlaceholder}
          value={data}
          onChange={(e) => setData(e.target.value)}
          aria-invalid={previewError ? true : undefined}
        />
        {preview.isPending && <p className="field-hint">{t.checking}</p>}
        {previewError && (
          <p className="field-error" role="alert">
            {previewError}
          </p>
        )}
      </div>

      {running && job && (
        <div className="stack" role="status" data-testid="sync-progress">
          <p>{t.running(job.setName ?? set.name)}</p>
          <p>
            {hu.ms.phases[job.phase ?? 'details']}: {hu.ms.progress(job.done, job.total)}
          </p>
          <progress className="progress" max={100} value={pct} />
        </div>
      )}
      {justDone && job && <p role="status">{t.done(job.created, job.imagesOk)}</p>}
      {job?.state === 'error' && job.sync && !running && (
        <p className="field-error" role="alert">
          {t.failed}: {job.message}
        </p>
      )}

      {p && (
        <div className="stack" data-testid="sync-preview">
          <p>{t.summary(p.newRows, p.unchanged, p.gone.length)}</p>
          {p.newRows === 0 && p.gone.length === 0 && <p>{t.upToDate}</p>}
          {p.newRows > 0 && (
            <>
              {p.newOwnedRows > 0 && <p>{t.newOwned(p.newOwnedRows)}</p>}
              {p.newFinishes.length > 0 && <p>{t.newFinishes(p.newFinishes.join(', '))}</p>}
              <p className="muted">
                {t.estimate(Math.max(1, Math.round(p.estimatedSeconds / 60)))}
              </p>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={sync.isPending || running === true}
                  onClick={() => sync.mutate({ id: set.id, data })}
                >
                  {sync.isPending ? t.adding : t.add(p.newRows)}
                </button>
              </div>
            </>
          )}
          {p.gone.length > 0 && (
            <div className="stack" data-testid="sync-gone">
              <h4>{t.goneHeading(p.gone.length)}</h4>
              <p className="muted">{t.goneIntro}</p>
              <ul>
                {p.gone.map((g) => (
                  <li key={g.id}>
                    {g.displayId} {g.name} {g.cardNumber}, {g.finish}
                    {g.owned ? ` (${t.goneOwned})` : ''}
                    {g.onTheWay ? ` (${t.goneOnTheWay})` : ''}
                  </li>
                ))}
              </ul>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={remove.isPending || running === true}
                  onClick={() => {
                    remove.reset();
                    setConfirming(true);
                  }}
                >
                  {t.remove(p.gone.length)}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {actionError && (
        <p className="field-error" role="alert">
          {actionError}
        </p>
      )}
      <div className="row">
        <button type="button" className="btn" onClick={onClose}>
          {t.close}
        </button>
      </div>
      {confirming && p && (
        <ConfirmDialog
          title={t.confirmTitle(p.gone.length)}
          body={t.confirmBody(goneOwned)}
          confirmLabel={t.confirmYes}
          cancelLabel={t.confirmNo}
          busy={remove.isPending}
          onCancel={() => setConfirming(false)}
          onConfirm={() =>
            remove.mutate(
              { id: set.id, data },
              {
                onSuccess: (r) => {
                  setConfirming(false);
                  toast({ message: t.removed(r.deleted) });
                  previewMutate({ id: set.id, data });
                },
                onError: () => setConfirming(false),
              },
            )
          }
        />
      )}
    </div>
  );
}

/** Beállítások: a felvett MS setek listája „Szinkronizálás” gombbal. */
export function MsSyncBlock() {
  const list = useMsSets();
  const [openId, setOpenId] = useState<number | null>(null);
  const open = list.data?.find((s) => s.id === openId) ?? null;

  return (
    <div className="stack" data-testid="ms-sync">
      <p className="muted">{t.intro}</p>
      {list.isPending && <p className="muted">{hu.common.loading}</p>}
      {list.isError && <p role="alert">{hu.common.loadError}</p>}
      {list.data && list.data.length === 0 && <p>{t.none}</p>}
      {list.data && list.data.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{hu.ms.columnName}</th>
              <th scope="col">{hu.ms.columnCode}</th>
              <th scope="col" className="num">
                {hu.ms.columnCards}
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
                <td className="num">
                  <button
                    type="button"
                    className="btn"
                    aria-label={t.buttonFor(s.name)}
                    aria-expanded={openId === s.id}
                    onClick={() => setOpenId(openId === s.id ? null : s.id)}
                  >
                    {t.button}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {open && <SyncPanel key={open.id} set={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}
