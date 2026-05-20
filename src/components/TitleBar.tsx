import { useState, useEffect, useRef, useCallback } from 'react';
import { useI18n } from '../i18n/I18nContext';

declare global {
  interface Window {
    windowControls?: {
      minimize: () => void;
      close: () => void;
      toggleMaximize: () => void;
      isMaximized: () => Promise<boolean>;
      toggleAlwaysOnTop: () => Promise<boolean>;
      isAlwaysOnTop: () => Promise<boolean>;
      onStateChanged: (callback: (state: { maximized: boolean }) => void) => () => void;
    };
  }
}

export default function TitleBar() {
  const { t } = useI18n();
  const [maximized, setMaximized] = useState(false);
  const [ontop, setOntop] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const wc = window.windowControls;

  useEffect(() => {
    if (!wc) return;
    wc.isMaximized().then(setMaximized);
    wc.isAlwaysOnTop().then(setOntop);
    const unsub = wc.onStateChanged((state) => setMaximized(state.maximized));
    return unsub;
  }, [wc]);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  const handleExport = useCallback(async () => {
    setMenuOpen(false);
    const api = window.artAtlasAPI as any;
    if (!api?.exportData) return;
    const result = await api.exportData();
    if (result.success) {
      alert(`${t('menu.exportSuccess')}: ${result.path}`);
    } else if (!result.canceled) {
      alert(result.error || 'Export failed');
    }
  }, [t]);

  const handleImport = useCallback(async () => {
    setMenuOpen(false);
    const api = window.artAtlasAPI as any;
    if (!api?.importData) return;
    if (!confirm(t('menu.importConfirm'))) return;
    const result = await api.importData();
    if (result.success) {
      alert(t('menu.importSuccess'));
    } else if (result.canceled) {
      // user canceled, do nothing
    } else {
      alert(result.error || t('menu.importInvalid'));
    }
  }, [t]);

  const handleOpenFolder = useCallback(() => {
    setMenuOpen(false);
    const api = window.artAtlasAPI as any;
    api?.openDataFolder?.();
  }, []);

  if (!wc) return null;

  return (
    <div className="titlebar">
      {/* Menu button */}
      <div className="titlebar__menu-wrap" ref={menuRef}>
        <button
          className="titlebar__btn titlebar__menu-btn"
          onClick={() => setMenuOpen(o => !o)}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <circle cx="12" cy="12" r="5" fill="currentColor" opacity="0.45" />
          </svg>
        </button>

        {menuOpen && (
          <div className="titlebar__menu-dropdown">
            <button className="titlebar__menu-item" onClick={handleExport}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>{t('menu.export')}</span>
            </button>
            <button className="titlebar__menu-item" onClick={handleImport}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>{t('menu.import')}</span>
            </button>
            <div className="titlebar__menu-divider" />
            <button className="titlebar__menu-item" onClick={handleOpenFolder}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
              </svg>
              <span>{t('menu.openFolder')}</span>
            </button>
          </div>
        )}
      </div>

      <div className="titlebar__drag" />
      <button
        className="titlebar__btn"
        onClick={() => wc.minimize()}
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>
      <button
        className="titlebar__btn"
        onClick={() => { wc.toggleAlwaysOnTop().then(setOntop); }}
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
          {ontop ? (
            <><rect x="5" y="9" width="12" height="10" rx="1" /><path d="M5 9l-2 2M19 9l2 2M12 5v4" /></>
          ) : (
            <><rect x="5" y="5" width="12" height="10" rx="1" /><path d="M5 5l-2 2M19 5l2 2M12 1v4" /></>
          )}
        </svg>
      </button>
      <button
        className="titlebar__btn"
        onClick={() => wc.toggleMaximize()}
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
          {maximized ? (
            <><rect x="7" y="9" width="8" height="6" rx="0.5" /><path d="M9 9V7a1 1 0 011-1h7a1 1 0 011 1v7a1 1 0 01-1 1h-2" /></>
          ) : (
            <rect x="6" y="6" width="12" height="12" rx="1" />
          )}
        </svg>
      </button>
      <button
        className="titlebar__btn titlebar__btn--close"
        onClick={() => wc.close()}
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}
