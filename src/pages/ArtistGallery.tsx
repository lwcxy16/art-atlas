import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import ArtworkDrawer from '../components/ArtworkDrawer';
import ArtistEditModal from '../components/ArtistEditModal';
import CategoryManageModal from '../components/CategoryManageModal';
import UploadDrawer from '../components/UploadDrawer';
import { useAPI } from '../hooks/useAPI';
import { useTheme } from '../hooks/useTheme';
import { imgSrc } from '../lib/imgSrc';
import { CATEGORIES, SORT_OPTIONS, getCategoryLabel, normalizeCategoryOrder } from '../data/constants';
import { useI18n } from '../i18n/I18nContext';
import type { Artist, Artwork, ArtworkType, SortMode, UploadResult, SaveArtworkData } from '../types';

const LS_CATEGORIES_PREFIX = 'art-atlas-custom-categories-';

function loadCategories(artistId: number | null): string[] {
  if (!artistId) return CATEGORIES;
  try {
    const raw = localStorage.getItem(LS_CATEGORIES_PREFIX + artistId);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length > 0) return normalizeCategoryOrder(arr);
    }
  } catch { /* ignore */ }
  return CATEGORIES;
}

function saveCategories(artistId: number | null, cats: string[]) {
  if (!artistId) return;
  localStorage.setItem(LS_CATEGORIES_PREFIX + artistId, JSON.stringify(cats));
}

export default function ArtistGallery() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const api = useAPI();
  const { theme, toggle: toggleTheme } = useTheme();
  const { t, lang } = useI18n();

  const [artist, setArtist] = useState<Artist | null>(null);
  const [allArtists, setAllArtists] = useState<Artist[]>([]);
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [category, setCategory] = useState<string>('All');
  const [sort, setSort] = useState<SortMode>('recent');
  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadResults, setUploadResults] = useState<UploadResult[]>([]);
  const [categories, setCategories] = useState<string[]>([...CATEGORIES]);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  const [cardPadV, setCardPadV] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('art-atlas-card-padding');
      return saved ? parseInt(saved, 10) : 0;
    } catch { return 0; }
  });
  const resizing = useRef({ active: false, startY: 0, startPad: 0, currentPad: 0 });

  const artistId = id ? parseInt(id, 10) : null;

  // Hold-to-cycle: rapid artist switching when holding key or button
  const cycleTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const cycleDelay = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cycling = useRef(false);
  const allArtistsRef = useRef(allArtists);
  const artistIdRef = useRef(artistId);
  allArtistsRef.current = allArtists;
  artistIdRef.current = artistId;

  const stopCycle = useCallback(() => {
    if (cycleDelay.current) { clearTimeout(cycleDelay.current); cycleDelay.current = null; }
    if (cycleTimer.current) { clearInterval(cycleTimer.current); cycleTimer.current = null; }
    cycling.current = false;
  }, []);

  const startCycle = useCallback((direction: 'prev' | 'next') => {
    if (cycling.current) return;
    cycling.current = true;

    function step() {
      const list = allArtistsRef.current;
      const curId = artistIdRef.current;
      const idx = list.findIndex(a => a.id === curId);
      if (idx < 0) { stopCycle(); return; }
      const nextIdx = direction === 'next'
        ? (idx + 1) % list.length
        : (idx - 1 + list.length) % list.length;
      goToArtist(list[nextIdx]);
    }

    step(); // immediate first step

    cycleDelay.current = setTimeout(() => {
      cycleTimer.current = setInterval(step, 150);
    }, 400);
  }, [stopCycle]);

  function handleResizeStart(e: React.MouseEvent) {
    e.preventDefault();
    resizing.current = { active: true, startY: e.clientY, startPad: cardPadV, currentPad: cardPadV };
    document.addEventListener('mousemove', handleResizeMove);
    document.addEventListener('mouseup', handleResizeEnd);
  }

  function handleResizeMove(e: MouseEvent) {
    if (!resizing.current.active) return;
    const dy = e.clientY - resizing.current.startY;
    const newPad = Math.max(-20, Math.min(40, resizing.current.startPad + dy));
    resizing.current.currentPad = newPad;
    setCardPadV(newPad);
  }

  function handleResizeEnd() {
    resizing.current.active = false;
    localStorage.setItem('art-atlas-card-padding', String(resizing.current.currentPad));
    document.removeEventListener('mousemove', handleResizeMove);
    document.removeEventListener('mouseup', handleResizeEnd);
  }

  const avatarSize = useMemo(() => {
    return Math.round(Math.max(80, 80 + cardPadV * 1.75));
  }, [cardPadV]);

  const currentIndex = artistId ? allArtists.findIndex(a => a.id === artistId) : -1;
  const prevArtist = currentIndex > 0 ? allArtists[currentIndex - 1] : null;
  const nextArtist = currentIndex >= 0 && currentIndex < allArtists.length - 1 ? allArtists[currentIndex + 1] : null;

  const loadArtist = useCallback(async () => {
    if (!artistId) return;
    const artistData = await api.getArtistById(artistId);
    setArtist(artistData);
  }, [artistId]);

  const loadArtworks = useCallback(async () => {
    if (!artistId) return;
    const data = await api.getArtworksByArtist(artistId, category, sort);
    setArtworks(data);
  }, [artistId, category, sort]);

  useEffect(() => { api.getAllArtists().then(setAllArtists); }, [artistId]);
  useEffect(() => { loadArtist(); }, [loadArtist]);
  useEffect(() => { loadArtworks(); }, [loadArtworks]);
  useEffect(() => { setCategories(loadCategories(artistId)); }, [artistId]);

  // Keyboard navigation with hold-to-cycle
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        startCycle('prev');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        startCycle('next');
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        stopCycle();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      stopCycle();
    };
  }, [startCycle, stopCycle]);

  function handleArtworkClick(artwork: Artwork) {
    setSelectedArtwork(artwork);
    setDrawerOpen(true);
  }

  async function handleAvatarClick() {
    setEditModalOpen(true);
  }

  async function handleSelectAvatarFile(): Promise<string | null> {
    const filePath = await api.selectAvatarFile();
    if (filePath && artist) {
      const result = await api.updateArtistAvatar(artist.id, filePath);
      if (result.success && result.avatarPath) {
        return result.avatarPath;
      }
    }
    return null;
  }

  async function handleUpdateArtist(aid: number, fields: Record<string, unknown>) {
    await api.updateArtist(aid, fields);
    await loadArtist();
    api.getAllArtists().then(setAllArtists);
  }

  async function handleSaveArtwork(artworkId: number, fields: Record<string, unknown>) {
    await api.updateArtwork(artworkId, fields);
    await loadArtworks();
    const allWorks = await api.getArtworksByArtist(artistId!);
    const updated = allWorks.find(a => a.id === artworkId);
    if (updated) setSelectedArtwork(updated);
  }

  async function handleDeleteArtwork(artworkId: number) {
    await api.deleteArtwork(artworkId);
    await loadArtworks();
  }

  async function handleToggleFavorite(artworkId: number) {
    await api.toggleFavorite(artworkId);
    await loadArtworks();
  }

  async function handleUploadClick() {
    const filePaths = await api.selectFiles();
    if (filePaths.length === 0) return;
    const results = await api.uploadArtwork(filePaths);
    setUploadResults(results);
    setUploadOpen(true);
  }

  async function handleSaveUploads(dataList: SaveArtworkData[]) {
    for (const data of dataList) {
      await api.saveArtwork(data);
    }
    setUploadOpen(false);
    setUploadResults([]);
    await loadArtworks();
  }

  async function handleMasonryFavorite(aid: number, e: React.MouseEvent) {
    e.stopPropagation();
    await api.toggleFavorite(aid);
    await loadArtworks();
  }

  async function handleDeleteArtist() {
    if (!artist || !window.confirm(t('artist.deleteWarn'))) return;
    const result = await api.deleteArtist(artist.id);
    if (result.success) {
      const updatedList = await api.getAllArtists();
      if (updatedList.length === 0) {
        navigate('/');
        return;
      }
      const deletedIdx = allArtists.findIndex(a => a.id === artist.id);
      const next = updatedList[Math.min(deletedIdx, updatedList.length - 1)];
      navigate(`/artist/${next.id}`);
    }
  }

  async function handleMasonryDelete(aid: number, e: React.MouseEvent) {
    e.stopPropagation();
    await api.deleteArtwork(aid);
    await loadArtworks();
  }

  function goToArtist(a: Artist) {
    navigate(`/artist/${a.id}`);
  }

  function handleSaveCategories(newCats: string[]) {
    const normalized = normalizeCategoryOrder(newCats);
    setCategories(normalized);
    saveCategories(artistId, normalized);
    if (!normalized.includes(category)) setCategory('All');
  }

  return (
    <div className="page page--gallery">
      <Header
        theme={theme}
        onThemeToggle={toggleTheme}
        onLogoClick={() => {
          const source = sessionStorage.getItem('art-atlas-source');
          navigate(source || '/');
        }}
      />

      {/* Artist info card — vertically centered */}
      {artist && (
        <div
          className="artist-card"
          style={{ paddingTop: 20 + cardPadV, paddingBottom: 16 + cardPadV }}
        >
          {/* Avatar row with nav arrows */}
          <div className="artist-card__avatar-row">
            <button
              className="artist-card__nav-arrow"
              disabled={!prevArtist}
              onMouseDown={(e) => { e.preventDefault(); startCycle('prev'); }}
              onMouseUp={stopCycle}
              onMouseLeave={stopCycle}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>

            <div
              className="artist-card__avatar"
              onClick={handleAvatarClick}
              role="button"
              tabIndex={0}
              style={{ width: avatarSize, height: avatarSize }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleAvatarClick();
                }
              }}
            >
              {artist.avatar_path ? (
                <img src={imgSrc(artist.avatar_path)} alt={artist.name} decoding="async" />
              ) : (
                <span className="artist-card__avatar-initial" style={{ fontSize: Math.round(avatarSize * 0.4) }}>{artist.name.charAt(0).toUpperCase()}</span>
              )}
            </div>

            <button
              className="artist-card__nav-arrow"
              disabled={!nextArtist}
              onMouseDown={(e) => { e.preventDefault(); startCycle('next'); }}
              onMouseUp={stopCycle}
              onMouseLeave={stopCycle}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>

          {/* Name & info */}
          <div className="artist-card__name-row">
            <h1 className="artist-card__name">{artist.name}</h1>
            <button className="artist-card__delete-icon" onClick={handleDeleteArtist}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
            </button>
          </div>
          {artist.nationality && (
            <p className="artist-card__nation">{artist.nationality}</p>
          )}
          {(artist.birth_year || artist.death_year) && (
            <p className="artist-card__years">
              {artist.birth_year || '?'} – {artist.death_year || t('artist.present')}
            </p>
          )}
          {artist.bio && <p className="artist-card__bio">{artist.bio}</p>}
          <p className="artist-card__count">{artworks.length} {t('stats.artworks')}</p>
          <div className="artist-card__resize-handle" onMouseDown={handleResizeStart} />
        </div>
      )}

      {/* Filters */}
      <div className="gallery-filters">
        <div className="gallery-filters__tabs">
          {categories.map((cat) => {
              const display = getCategoryLabel(cat, lang, t);
              return (
            <button
              key={cat}
              className={`tab ${category === cat ? 'tab--active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {display}
            </button>
            );
          })}
          <button className="gallery-filters__add-btn" onClick={() => setCategoryModalOpen(true)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>
        <div className="gallery-filters__sort">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              className={`tab tab--small ${sort === opt.value ? 'tab--active' : ''}`}
              onClick={() => setSort(opt.value)}
            >
              {t(`sort.${opt.value}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Masonry grid */}
      <div className="masonry">
        {artworks.map((a) => (
          <div
            key={a.id}
            className="masonry__item"
            onClick={() => handleArtworkClick(a)}
          >
            {a.thumb_path ? (
              <img
                src={imgSrc(a.thumb_path)}
                alt={a.title || t('drawer.untitled')}
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="masonry__item-placeholder" />
            )}
            <div className="masonry__item-actions">
              <button
                className={`masonry__item-fav ${a.favorite ? 'masonry__item-fav--active' : ''}`}
                onClick={(e) => handleMasonryFavorite(a.id, e)}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill={a.favorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              </button>
              <button
                className="masonry__item-del"
                onClick={(e) => handleMasonryDelete(a.id, e)}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="masonry__item-overlay">
              <span className="masonry__item-title">{a.title || t('drawer.untitled')}</span>
              <span className="masonry__item-year">
                {(() => { const v = getCategoryLabel(a.type, lang, t); return v + (a.year ? ` · ${a.year}` : ''); })()}
              </span>
            </div>
          </div>
        ))}
        <div className="masonry__item masonry__item--add" onClick={handleUploadClick}>
          <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="1.5">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </div>
      </div>

      {artworks.length === 0 && (
        <div className="gallery-empty">
          <p>{t('artist.noArtworks')}</p>
        </div>
      )}

      <ArtworkDrawer
        open={drawerOpen}
        artwork={selectedArtwork}
        onSave={handleSaveArtwork}
        onClose={() => { setDrawerOpen(false); setSelectedArtwork(null); }}
        onDelete={handleDeleteArtwork}
        onToggleFavorite={handleToggleFavorite}
        onPrev={artworks.length > 1 ? () => {
          const idx = artworks.findIndex(a => a.id === selectedArtwork?.id);
          const newIdx = idx <= 0 ? artworks.length - 1 : idx - 1;
          setSelectedArtwork(artworks[newIdx]);
        } : undefined}
        onNext={artworks.length > 1 ? () => {
          const idx = artworks.findIndex(a => a.id === selectedArtwork?.id);
          const newIdx = idx >= artworks.length - 1 ? 0 : idx + 1;
          setSelectedArtwork(artworks[newIdx]);
        } : undefined}
      />

      <ArtistEditModal
        open={editModalOpen}
        artist={artist}
        onSave={handleUpdateArtist}
        onSelectAvatar={handleSelectAvatarFile}
        onClose={() => setEditModalOpen(false)}
      />

      <UploadDrawer
        open={uploadOpen}
        uploadResults={uploadResults}
        onSave={handleSaveUploads}
        onClose={() => { setUploadOpen(false); setUploadResults([]); }}
        defaultArtistName={artist?.name}
        defaultType={category !== 'All' ? category as ArtworkType : undefined}
      />

      <CategoryManageModal
        open={categoryModalOpen}
        categories={categories.filter(c => c !== 'All')}
        onSave={handleSaveCategories}
        onClose={() => setCategoryModalOpen(false)}
      />
    </div>
  );
}
