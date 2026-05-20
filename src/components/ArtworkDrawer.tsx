import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAPI } from '../hooks/useAPI';
import { imgSrc } from '../lib/imgSrc';
import { getTypeOptions, getCategoryLabel } from '../data/constants';
import { useI18n } from '../i18n/I18nContext';
import type { Artwork, ArtworkType, Artist } from '../types';

interface ArtworkDrawerProps {
  open: boolean;
  artwork: Artwork | null;
  onSave: (artworkId: number, fields: Record<string, unknown>) => Promise<void>;
  onClose: () => void;
  onDelete?: (artworkId: number) => Promise<void>;
  onToggleFavorite?: (artworkId: number) => Promise<void>;
  onPrev?: () => void;
  onNext?: () => void;
}

const MIN_PANEL = 200;
const MAX_PANEL_RATIO = 0.4;

export default function ArtworkDrawer({ open, artwork, onSave, onClose, onDelete, onToggleFavorite, onPrev, onNext }: ArtworkDrawerProps) {
  const navigate = useNavigate();
  const api = useAPI();
  const { t, lang } = useI18n();
  const [title, setTitle] = useState(artwork?.title || '');
  const [artistName, setArtistName] = useState(artwork?.artist_name || '');
  const [artistId, setArtistId] = useState<number | null>(artwork?.artist_id ?? null);
  const [type, setType] = useState<ArtworkType>(artwork?.type || 'Other');
  const [year, setYear] = useState(artwork?.year?.toString() || '');
  const [notes, setNotes] = useState(artwork?.note || '');
  const [saving, setSaving] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [favorite, setFavorite] = useState(artwork?.favorite === 1);
  const [panelWidth, setPanelWidth] = useState(260);
  // Inline image zoom + pan
  const [imageScale, setImageScale] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const isPanning = useRef(false);
  const lastPanPos = useRef({ x: 0, y: 0 });
  const imageWasDragged = useRef(false);
  const imageRef = useRef<HTMLDivElement>(null);
  // Fullscreen zoom + pan
  const [fsScale, setFsScale] = useState(1);
  const [fsPanX, setFsPanX] = useState(0);
  const [fsPanY, setFsPanY] = useState(0);
  const fsIsPanning = useRef(false);
  const fsLastPan = useRef({ x: 0, y: 0 });
  const fsWasDragged = useRef(false);
  const fsRef = useRef<HTMLDivElement>(null);
  const resizing = useRef(false);
  const splitRef = useRef<HTMLDivElement>(null);
  // Artist searchable select
  const [allArtists, setAllArtists] = useState<Artist[]>([]);
  const [artistResults, setArtistResults] = useState<Artist[]>([]);
  const [artistDropdownOpen, setArtistDropdownOpen] = useState(false);
  const [artistEditing, setArtistEditing] = useState(false);
  const artistContainerRef = useRef<HTMLDivElement>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setFavorite(artwork?.favorite === 1);
    setArtistName(artwork?.artist_name || '');
    setArtistId(artwork?.artist_id ?? null);
    setTitle(artwork?.title || '');
    setType(artwork?.type || 'Other');
    setYear(artwork?.year?.toString() || '');
    setNotes(artwork?.note || '');
    setImageScale(1);
    setPanX(0);
    setPanY(0);
    setArtistEditing(false);
    // Load artists list for searchable select
    api.getAllArtists().then(setAllArtists);
  }, [artwork]);

  // Close artist dropdown on outside click
  useEffect(() => {
    if (!artistDropdownOpen) return;
    function onDocClick(e: MouseEvent) {
      if (artistContainerRef.current && !artistContainerRef.current.contains(e.target as Node)) {
        setArtistDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [artistDropdownOpen]);

  function handleArtistInput(value: string) {
    setArtistName(value);
    setArtistId(null);
    if (value.trim().length > 0) {
      const lower = value.toLowerCase();
      const matches = allArtists.filter(a => a.name.toLowerCase().includes(lower));
      setArtistResults(matches);
      setArtistDropdownOpen(matches.length > 0);
    } else {
      setArtistResults([]);
      setArtistDropdownOpen(false);
    }
  }

  function handleArtistSelect(artist: Artist) {
    setArtistName(artist.name);
    setArtistId(artist.id);
    setArtistDropdownOpen(false);
  }

  function handleArtistArrowClick() {
    if (artistDropdownOpen) {
      setArtistDropdownOpen(false);
    } else {
      setArtistResults(allArtists);
      setArtistDropdownOpen(true);
    }
  }

  // Keyboard navigation for prev/next artwork
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft' && onPrev) {
        // Don't intercept when typing in inputs
        const tag = (e.target as HTMLElement).tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        onPrev();
      } else if (e.key === 'ArrowRight' && onNext) {
        const tag = (e.target as HTMLElement).tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        onNext();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onPrev, onNext]);

  useEffect(() => {
    if (!fullscreen) return;
    setFsScale(1);
    setFsPanX(0);
    setFsPanY(0);
    document.body.requestFullscreen?.().catch(() => {});
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setFullscreen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, [fullscreen]);

  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    resizing.current = true;
    const startX = e.clientX;
    const startW = panelWidth;

    function onMove(ev: MouseEvent) {
      if (!resizing.current) return;
      const dx = startX - ev.clientX;
      const next = Math.max(MIN_PANEL, Math.min(window.innerWidth * MAX_PANEL_RATIO, startW + dx));
      setPanelWidth(next);
    }

    function onUp() {
      resizing.current = false;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, [panelWidth]);

  // Inline image zoom — mouse-centered
  const handleImageWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = imageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left - rect.width / 2;
    const my = e.clientY - rect.top - rect.height / 2;
    const factor = e.deltaY < 0 ? 1.2 : 1 / 1.2;
    setImageScale(prev => {
      const next = Math.min(6, Math.max(1, prev * factor));
      setPanX(px => mx - (mx - px) * (next / prev));
      setPanY(py => my - (my - py) * (next / prev));
      return next;
    });
  }, []);

  const handleImageDoubleClick = useCallback(() => {
    setImageScale(1);
    setPanX(0);
    setPanY(0);
  }, []);

  const handleImageMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0 || imageScale <= 1) return;
    isPanning.current = true;
    imageWasDragged.current = false;
    lastPanPos.current = { x: e.clientX, y: e.clientY };
    e.preventDefault();
  }, [imageScale]);

  const handleImageMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isPanning.current) return;
    const dx = e.clientX - lastPanPos.current.x;
    const dy = e.clientY - lastPanPos.current.y;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) imageWasDragged.current = true;
    setPanX(px => px + dx);
    setPanY(py => py + dy);
    lastPanPos.current = { x: e.clientX, y: e.clientY };
  }, []);

  const handleImageMouseUp = useCallback(() => {
    isPanning.current = false;
  }, []);

  const handleImageClick = useCallback(() => {
    if (imageWasDragged.current) return;
    setFullscreen(true);
  }, []);

  // Fullscreen zoom — mouse-centered
  const handleFsWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = fsRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left - rect.width / 2;
    const my = e.clientY - rect.top - rect.height / 2;
    const factor = e.deltaY < 0 ? 1.2 : 1 / 1.2;
    setFsScale(prev => {
      const next = Math.min(8, Math.max(1, prev * factor));
      setFsPanX(px => mx - (mx - px) * (next / prev));
      setFsPanY(py => my - (my - py) * (next / prev));
      return next;
    });
  }, []);

  const handleFsDoubleClick = useCallback(() => {
    setFsScale(1);
    setFsPanX(0);
    setFsPanY(0);
  }, []);

  const handleFsMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0 || fsScale <= 1) return;
    fsIsPanning.current = true;
    fsWasDragged.current = false;
    fsLastPan.current = { x: e.clientX, y: e.clientY };
    e.preventDefault();
  }, [fsScale]);

  const handleFsMouseMove = useCallback((e: React.MouseEvent) => {
    if (!fsIsPanning.current) return;
    const dx = e.clientX - fsLastPan.current.x;
    const dy = e.clientY - fsLastPan.current.y;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) fsWasDragged.current = true;
    setFsPanX(px => px + dx);
    setFsPanY(py => py + dy);
    fsLastPan.current = { x: e.clientX, y: e.clientY };
  }, []);

  const handleFsMouseUp = useCallback(() => {
    fsIsPanning.current = false;
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const menuW = 200;
    const menuH = 88;
    let mx = e.clientX;
    let my = e.clientY;
    if (mx + menuW > window.innerWidth) mx -= menuW;
    if (my + menuH > window.innerHeight) my -= menuH;
    setContextMenu({ x: mx, y: my });
  }, []);

  function closeContextMenu() {
    setContextMenu(null);
  }

  useEffect(() => {
    if (!contextMenu) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('.image-context-menu')) return;
      setContextMenu(null);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [contextMenu]);

  async function handleSaveImage() {
    closeContextMenu();
    if (!artwork) return;
    await api.saveImageFile(artwork.image_path);
  }

  async function handleOpenFileLocation() {
    closeContextMenu();
    if (!artwork) return;
    await api.openFileLocation(artwork.image_path);
  }

  async function handleSave() {
    if (!artwork) return;
    setSaving(true);
    const fields: Record<string, unknown> = {
      title: title.trim() || null,
      type,
      year: year ? parseInt(year, 10) : null,
      note: notes.trim() || null,
    };
    if (artistId) {
      fields.artist_id = artistId;
    } else if (artistName.trim()) {
      fields.artist_name = artistName.trim();
    } else {
      fields.artist_id = null;
      fields.artist_name = null;
    }
    await onSave(artwork.id, fields);
    setSaving(false);
    setArtistEditing(false);
    onClose();
  }

  async function handleDelete() {
    if (!artwork || !onDelete) return;
    await onDelete(artwork.id);
    onClose();
  }

  async function handleToggleFavorite() {
    if (!artwork || !onToggleFavorite) return;
    await onToggleFavorite(artwork.id);
    setFavorite(!favorite);
  }

  if (!open || !artwork) return null;

  const drawerContent = (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer-split" ref={splitRef} onClick={(e) => e.stopPropagation()}>
        {/* Left: Full artwork image */}
        <div
          className="drawer-split__image"
          ref={imageRef}
          onContextMenu={handleContextMenu}
          onWheel={handleImageWheel}
          onDoubleClick={handleImageDoubleClick}
          onMouseDown={handleImageMouseDown}
          onMouseMove={handleImageMouseMove}
          onMouseUp={handleImageMouseUp}
          onMouseLeave={handleImageMouseUp}
          onClick={handleImageClick}
          style={{ cursor: imageScale > 1 ? (isPanning.current ? 'grabbing' : 'grab') : 'zoom-in' }}
        >
          {onPrev && (
            <button
              className="drawer-split__nav drawer-split__nav--prev"
              onClick={(e) => { e.stopPropagation(); onPrev(); }}
            >
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
          )}
          {onNext && (
            <button
              className="drawer-split__nav drawer-split__nav--next"
              onClick={(e) => { e.stopPropagation(); onNext(); }}
            >
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          )}
          <div
            className="drawer-split__image-zoom"
            style={{ transform: `translate(${panX}px, ${panY}px) scale(${imageScale})` }}
          >
            <img key={artwork?.id} src={imgSrc(artwork.image_path)} alt={artwork.title || t('drawer.untitled')} />
          </div>
        </div>

        {/* Resize handle */}
        <div className="drawer-split__handle" onMouseDown={handleResizeStart} />

        {/* Right: Info panel */}
        <div className="drawer-split__panel" style={{ width: panelWidth, maxWidth: 'none' }}>
          <div className="drawer__header">
            <h2 className="drawer__title">{t('drawer.detail')}</h2>
            <div className="drawer__header-actions">
              <button className="drawer__icon-btn" onClick={handleToggleFavorite}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill={favorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              </button>
              <button className="drawer__icon-btn drawer__icon-btn--danger" onClick={handleDelete}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
              </button>
              <button className="drawer__close" onClick={onClose}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          <div className="drawer__body">
            <div className="artwork-detail__fields">
              <div className="form-group">
                <label className="form-label">{t('drawer.title')}</label>
                <input
                  type="text"
                  className="form-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('drawer.untitled')}
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('drawer.artist')}</label>
                {artistId && !artistEditing ? (
                  <div className="artist-display-row">
                    <button
                      className="artist-name-link"
                      onClick={() => { navigate(`/artist/${artistId}`); }}
                    >
                      {artistName || t('drawer.untitled')}
                    </button>
                    <button
                      className="artist-edit-btn"
                      onClick={() => {
                        setArtistEditing(true);
                        setArtistResults(allArtists);
                      }}
                    >
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div className="artist-select-wrap" ref={artistContainerRef}>
                    <input
                      type="text"
                      className="form-input form-input--with-arrow"
                      value={artistName}
                      onChange={(e) => handleArtistInput(e.target.value)}
                      onFocus={() => {
                        if (artistName.trim() && allArtists.some(a => a.name.toLowerCase().includes(artistName.toLowerCase()))) {
                          const lower = artistName.toLowerCase();
                          setArtistResults(allArtists.filter(a => a.name.toLowerCase().includes(lower)));
                          setArtistDropdownOpen(true);
                        }
                      }}
                      placeholder={t('drawer.artistPlaceholder')}
                    />
                    <svg
                      className="artist-select__arrow"
                      onClick={handleArtistArrowClick}
                      viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"
                      style={{ cursor: 'pointer' }}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                    {artistDropdownOpen && artistResults.length > 0 && (
                      <div className="artist-select__dropdown">
                        {artistResults.map((artist) => (
                          <button
                            key={artist.id}
                            className="artist-select__result"
                            onClick={() => handleArtistSelect(artist)}
                          >
                            <span className="artist-select__result-avatar">{artist.name.charAt(0).toUpperCase()}</span>
                            <span className="artist-select__result-name">{artist.name}</span>
                            {artist.nationality && (
                              <span className="artist-select__result-meta">{artist.nationality} · {artist.artwork_count} {t('stats.artworks')}</span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">{t('drawer.type')}</label>
                  <select
                    className="form-input"
                    value={type}
                    onChange={(e) => setType(e.target.value as ArtworkType)}
                  >
                    {getTypeOptions().map((tv) => {
                      const display = getCategoryLabel(tv, lang, t);
                      return <option key={tv} value={tv}>{display}</option>;
                    })}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">{t('drawer.year')}</label>
                  <input
                    type="number"
                    className="form-input"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder={t('drawer.year')}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">{t('drawer.note')}</label>
                <textarea
                  className="form-input form-textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('drawer.notePlaceholder')}
                  rows={4}
                />
              </div>
            </div>
          </div>

          <div className="drawer__footer">
            <button className="btn btn--secondary" onClick={onClose}>
              {t('drawer.cancel')}
            </button>
            <button className="btn btn--primary" onClick={handleSave} disabled={saving}>
              {saving ? t('drawer.saving') : t('drawer.save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const fullscreenViewer = fullscreen && createPortal(
    <div
      className="fullscreen-viewer"
      onMouseMove={handleFsMouseMove}
      onMouseUp={handleFsMouseUp}
      onMouseLeave={handleFsMouseUp}
      style={{ cursor: fsScale > 1 ? (fsIsPanning.current ? 'grabbing' : 'grab') : 'default' }}
    >
      <button className="fullscreen-viewer__close" onClick={() => setFullscreen(false)}>
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
      <div
        className="fullscreen-viewer__zoom"
        ref={fsRef}
        onContextMenu={handleContextMenu}
        onWheel={handleFsWheel}
        onDoubleClick={handleFsDoubleClick}
        onMouseDown={handleFsMouseDown}
        style={{ transform: `translate(${fsPanX}px, ${fsPanY}px) scale(${fsScale})` }}
      >
        <img
          src={imgSrc(artwork.image_path)}
          alt={artwork.title || t('drawer.untitled')}
          draggable={false}
        />
      </div>
    </div>,
    document.body
  );

  const contextMenuPortal = contextMenu && createPortal(
    <div
      className="image-context-menu"
      style={{ left: contextMenu.x, top: contextMenu.y }}
    >
      <button className="image-context-menu__item" onClick={handleSaveImage}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
        </svg>
        {t('drawer.saveImage')}
      </button>
      <button className="image-context-menu__item" onClick={handleOpenFileLocation}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
        </svg>
        {t('drawer.openFileLocation')}
      </button>
    </div>,
    document.body
  );

  return (
    <>
      {drawerContent}
      {fullscreenViewer}
      {contextMenuPortal}
    </>
  );
}
