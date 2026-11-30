import { useEffect, useRef, useState } from 'react';
import type { PokemonSummary } from '@gms/shared';
import { ApiError } from '../api/client';
import { useDeletePokemon, usePokemonList } from '../api/queries';
import { hu } from '../i18n/hu';
import { ConfirmDialog } from './ConfirmDialog';
import { useToast } from './Toasts';

const t = hu.settings;

/** A második lépés: a megerősítő szót pontosan be kell írni. */
export function TypeToConfirm({
  pokemon,
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  pokemon: PokemonSummary;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onCancel]);
  const ok = text === t.deleteWord;
  return (
    <div className="dialog-layer">
      <div className="dialog-backdrop" onClick={onCancel} aria-hidden="true" />
      <form
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="del2-title"
        aria-describedby="del2-body"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok && !busy) onConfirm();
        }}
      >
        <h2 id="del2-title">{t.deleteStep2Title(pokemon.name)}</h2>
        <p id="del2-body">{t.deleteStep2Body(t.deleteWord)}</p>
        <div className="field">
          <label className="field-label" htmlFor="del2-input">
            {t.deleteConfirmLabel}
          </label>
          <input
            id="del2-input"
            ref={inputRef}
            className="input"
            autoComplete="off"
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onCancel}>
            {hu.confirm.cancel}
          </button>
          <button type="submit" className="btn btn-danger" disabled={!ok || busy}>
            {busy ? t.deleteRunning : t.deleteRun}
          </button>
        </div>
      </form>
    </div>
  );
}

/** Beállítások: a felvett Pokémonok listája törlés gombbal, kétlépéses megerősítéssel. */
export function DeletePokemon() {
  const list = usePokemonList();
  const remove = useDeletePokemon();
  const toast = useToast();
  const [target, setTarget] = useState<PokemonSummary | null>(null);
  const [step, setStep] = useState<1 | 2>(1);

  const close = () => {
    setTarget(null);
    setStep(1);
    remove.reset();
  };

  const run = () => {
    if (!target) return;
    remove.mutate(
      { pokemon: target.name, confirm: t.deleteWord },
      {
        onSuccess: (r) => {
          toast({ message: t.deleted(r.pokemon, r.deleted) });
          close();
        },
      },
    );
  };

  return (
    <div className="stack" data-testid="delete-pokemon">
      <p className="muted">{t.deleteIntro}</p>
      {list.isPending && <p className="muted">{hu.common.loading}</p>}
      {list.isError && <p role="alert">{hu.common.loadError}</p>}
      {list.data && list.data.length === 0 && <p>{t.deleteNone}</p>}
      {list.data && list.data.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t.deleteColumnName}</th>
              <th scope="col" className="num">
                {t.deleteColumnCards}
              </th>
              <th scope="col" className="num">
                {t.deleteColumnOwned}
              </th>
              <td />
            </tr>
          </thead>
          <tbody>
            {list.data.map((p) => (
              <tr key={p.name}>
                <th scope="row">{p.name}</th>
                <td className="num">{p.cards}</td>
                <td className="num">{p.owned}</td>
                <td className="num">
                  <button
                    type="button"
                    className="btn btn-danger"
                    aria-label={t.deleteButtonFor(p.name)}
                    onClick={() => {
                      remove.reset();
                      setStep(1);
                      setTarget(p);
                    }}
                  >
                    {t.deleteButton}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {target && step === 1 && (
        <ConfirmDialog
          title={t.deleteStep1Title(target.name)}
          body={t.deleteStep1Body(target.cards, target.owned)}
          confirmLabel={t.deleteYes}
          cancelLabel={t.deleteNo}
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
