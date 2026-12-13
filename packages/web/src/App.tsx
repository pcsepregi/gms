import { useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { useHealth } from './api/queries';
import { useBackupStatus } from './api/backup';
import { Logo } from './components/Logo';
import { ToastProvider } from './components/Toasts';
import { hu } from './i18n/hu';
import { BinderPage } from './pages/BinderPage';
import { CardsPage } from './pages/CardsPage';
import { HomePage } from './pages/HomePage';
import { MsSetsPage } from './pages/MsSetsPage';
import { CollectionProvider, MS_COLLECTION } from './collection';
import { NewPokemonPage } from './pages/NewPokemonPage';
import { SettingsPage } from './pages/SettingsPage';
import { ThemeSwitch } from './theme';

/** Telefonon az alsó tabsáv: a gyűjtemény (GMS / MS) szerint más elemekkel. */
function BottomTabs({ ms }: { ms: boolean }) {
  const n = hu.nav;
  return (
    <nav className="bottom-tabs" aria-label={n.tabs}>
      {ms ? (
        <>
          <NavLink to="/ms" end>
            {n.tabHome}
          </NavLink>
          <NavLink to="/ms/kartyak">{n.tabCards}</NavLink>
          <NavLink to="/ms/setek">{n.tabSets}</NavLink>
        </>
      ) : (
        <>
          <NavLink to="/" end>
            {n.tabHome}
          </NavLink>
          <NavLink to="/kartyak">{n.tabCards}</NavLink>
          <NavLink to="/binder">{n.binder}</NavLink>
        </>
      )}
      <NavLink to="/beallitasok">{n.settings}</NavLink>
    </nav>
  );
}

export function App() {
  const ms = useLocation().pathname.startsWith('/ms');
  const health = useHealth();
  const backup = useBackupStatus();
  const warn = backup.data?.configured && backup.data.stale;
  const title = health.data?.appTitle ?? hu.appTitle;
  // A böngészőfül címe is a beállított alkalmazásnév.
  useEffect(() => {
    document.title = title;
  }, [title]);
  return (
    <ToastProvider>
      {warn && (
        <div className="backup-warning" role="alert">
          <span>
            {backup.data!.lastStatus === 'error' ? hu.backup.warningError : hu.backup.warningOld}
          </span>
          <NavLink to="/beallitasok">{hu.backup.details}</NavLink>
        </div>
      )}
      <header className="app-header">
        <span className="app-title">
          <Logo />
          <span>{hu.brand(health.data?.version)}</span>
        </span>
        <nav>
          <NavLink to="/" end>
            {hu.nav.home}
          </NavLink>
          <NavLink to="/kartyak">{hu.nav.cards}</NavLink>
          <NavLink to="/ms" end>
            {hu.nav.msHome}
          </NavLink>
          <NavLink to="/ms/kartyak">{hu.nav.msCards}</NavLink>
          <NavLink to="/binder">{hu.nav.binder}</NavLink>
          <NavLink to="/beallitasok">{hu.nav.settings}</NavLink>
        </nav>
        <div className="collection-switch" role="group" aria-label={hu.nav.switchLabel}>
          <Link to="/" className={ms ? '' : 'active'} aria-current={ms ? undefined : 'page'}>
            GMS
          </Link>
          <Link to="/ms" className={ms ? 'active' : ''} aria-current={ms ? 'page' : undefined}>
            MS
          </Link>
        </div>
        <div className="header-end">
          <ThemeSwitch />
        </div>
      </header>
      <main className="app-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/kartyak" element={<CardsPage />} />
          <Route path="/kartyak/uj" element={<CardsPage creating />} />
          <Route path="/kartyak/:id" element={<CardsPage />} />
          <Route path="/binder" element={<BinderPage />} />
          <Route
            path="/ms"
            element={
              <CollectionProvider collection={MS_COLLECTION}>
                <HomePage />
              </CollectionProvider>
            }
          />
          <Route
            path="/ms/kartyak"
            element={
              <CollectionProvider collection={MS_COLLECTION}>
                <CardsPage />
              </CollectionProvider>
            }
          />
          <Route
            path="/ms/kartyak/uj"
            element={
              <CollectionProvider collection={MS_COLLECTION}>
                <CardsPage creating />
              </CollectionProvider>
            }
          />
          <Route
            path="/ms/kartyak/:id"
            element={
              <CollectionProvider collection={MS_COLLECTION}>
                <CardsPage />
              </CollectionProvider>
            }
          />
          <Route
            path="/ms/setek"
            element={
              <CollectionProvider collection={MS_COLLECTION}>
                <MsSetsPage />
              </CollectionProvider>
            }
          />
          <Route path="/pokemon/uj" element={<NewPokemonPage />} />
          <Route path="/beallitasok" element={<SettingsPage />} />
        </Routes>
      </main>
      <BottomTabs ms={ms} />
    </ToastProvider>
  );
}
