import { useEffect, type ReactNode } from 'react';
import { hu } from '../i18n/hu';
import { CloseIcon } from './icons';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Az élő találatszám a „mutatása” gombra. */
  resultCount: number;
  children: ReactNode;
}

/**
 * A szűrők tartója. Asztali nézeten átlátszó (a szűrők a keresősor alatt, egy sorban vannak);
 * telefonon alsó lap, amelyet a „Szűrők” gomb nyit.
 */
export function FilterSheet({ open, onClose, resultCount, children }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div className={`filter-sheet${open ? ' is-open' : ''}`}>
      {open && <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />}
      <div className="sheet" role="group" aria-label={hu.mobile.filters}>
        <div className="sheet-grab" aria-hidden="true" />
        <div className="sheet-head">
          <h2>{hu.mobile.filters}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label={hu.mobile.closeSheet}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="filters sheet-body">{children}</div>
        <div className="sheet-foot">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {hu.mobile.showResults(resultCount)}
          </button>
        </div>
      </div>
    </div>
  );
}
