import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ArtworkDrawer from '../components/ArtworkDrawer';
import SearchBar from '../components/SearchBar';
import CategoryManageModal from '../components/CategoryManageModal';
import UploadDrawer from '../components/UploadDrawer';
import Header from '../components/Header';
import { useAPI } from '../hooks/useAPI';
import { useTheme } from '../hooks/useTheme';
import { imgSrc } from '../lib/imgSrc';
import { CATEGORIES, SORT_OPTIONS, getCategoryLabel } from '../data/constants';
import { useI18n } from '../i18n/I18nContext';
import type { Artwork, ArtworkType, SortMode, UploadResult, SaveArtworkData } from '../types';

const LS_CATEGORIES_PREFIX = 'art-atlas-custom-categories-';

function loadCategories(): string[] {
  const merged = new Set<string>(CATEGORIES);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(LS_CATEGORIES_PREFIX)) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) {
            for (const cat of arr) {
              if (cat !== 'All') merged.add(cat);
            }
          }
        }
      }
    }
  } catch { /* ignore */ }
  return [...merged];
}

function saveCategories(cats: string[]) {
  localStorage.setItem(LS_CATEGORIES_PREFIX + 'all', JSON.stringify(cats));
}

export default function AllArtworks() {
  useEffect(() => { sessionStorage.setItem('art-atlas-source', '/artworks'); }, []);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const api = useAPI();
  const { theme, toggle: toggleTheme } = useTheme();
  const { t, lang } = useI18n();

  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<string>(searchParams.get('category') || 'All');
  const [sort, setSort] = useState<SortMode>('recent');
  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchCache = useRef<Map<number, Artwork>>(new Map());
  const [categories, setCategories] = useState<string[]>(loadCategories);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadResults, setUploadResults] = useState<UploadResult[]>([]);

  function handleSaveCategories(newCats: string[]) {
    if (!newCats.includes('All')) newCats = ['All', ...newCats];
    setCategories(newCats);
    saveCategories(newCats);
    if (!newCats.includes(category)) setCategory('All');
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    const data = await api.getAllArtworks(category, sort);
    setArtworks(data);
    setLoading(false);
  }, [category, sort]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredArtworks = useMemo(() => {
    if (!searchQuery.trim()) return artworks;
    const q = searchQuery.toLowerCase();
    return artworks.filter(aw =>
      (aw.title || '').toLowerCase().includes(q) ||
      (aw.artist_name || '').toLowerCase().includes(q)
    );
  }, [artworks, searchQuery]);

  async function handleSearch(query: string) {
    if (!query.trim()) {
      setSearchQuery('');
      return [];
    }
    // Filter locally for the gallery grid
    setSearchQuery(query.trim());
    // Also return results for the search dropdown
    const results = await api.searchArtworks(query);
    return results.map((aw: Artwork) => ({
      id: aw.id,
      name: aw.title || t('drawer.untitled'),
      nationality: aw.artist_name || null,
      artwork_count: 0,
    })) as any;
  }

  function handleSelectResult(item: any) {
    // Jump to the specific artwork and open its drawer
    const aw = artworks.find(a => a.id === item.id);
    if (aw) {
      setSelectedArtwork(aw);
      setDrawerOpen(true);
    }
  }

  function handleArtworkClick(artwork: Artwork) {
    setSelectedArtwork(artwork);
    setDrawerOpen(true);
  }

  async function handleSaveArtwork(artworkId: number, fields: Record<string, unknown>) {
    await api.updateArtwork(artworkId, fields);
    await loadData();
    const data = await api.getAllArtworks();
    const updated = data.find(a => a.id === artworkId);
    if (updated) setSelectedArtwork(updated);
  }

  async function handleDeleteArtwork(artworkId: number) {
    await api.deleteArtwork(artworkId);
    await loadData();
  }

  async function handleToggleFavorite(artworkId: number) {
    await api.toggleFavorite(artworkId);
    await loadData();
  }

  async function handleMasonryFavorite(artworkId: number, e: React.MouseEvent) {
    e.stopPropagation();
    await api.toggleFavorite(artworkId);
    await loadData();
  }

  async function handleMasonryDelete(artworkId: number, e: React.MouseEvent) {
    e.stopPropagation();
    await api.deleteArtwork(artworkId);
    await loadData();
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
    await loadData();
  }

  return (
    <div className="page page--gallery">
      <Header theme={theme} onThemeToggle={toggleTheme}>
        <SearchBar
          onSearch={handleSearch}
          onSelectArtist={handleSelectResult}
          placeholder={t('all.searchPlaceholder')}
        />
        <button className="header-icon-btn" onClick={() => { setCategory('All'); setSort('recent'); setSearchQuery(''); }}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
          </svg>
        </button>
        <button className="header-icon-btn" onClick={handleUploadClick}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" />
          </svg>
        </button>
      </Header>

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

      {/* Loading */}
      {loading && (
        <div className="gallery-empty">
          <p>{t('all.loading')}</p>
        </div>
      )}

      {/* Masonry grid */}
      {!loading && filteredArtworks.length > 0 && (
        <div className="masonry">
          {filteredArtworks.map((artwork) => (
            <div
              key={artwork.id}
              className="masonry__item"
              onClick={() => handleArtworkClick(artwork)}
            >
              {artwork.thumb_path ? (
                <img
                  src={imgSrc(artwork.thumb_path)}
                  alt={artwork.title || t('drawer.untitled')}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="masonry__item-placeholder" />
              )}
              <div className="masonry__item-actions">
                <button
                  className={`masonry__item-fav ${artwork.favorite ? 'masonry__item-fav--active' : ''}`}
                  onClick={(e) => handleMasonryFavorite(artwork.id, e)}
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill={artwork.favorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </button>
                <button
                  className="masonry__item-del"
                  onClick={(e) => handleMasonryDelete(artwork.id, e)}
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              <div className="masonry__item-overlay">
                <span className="masonry__item-title">{artwork.title || t('drawer.untitled')}</span>
                <span className="masonry__item-year">
                  {(() => { const v = getCategoryLabel(artwork.type, lang, t); return v + (artwork.year ? ` · ${artwork.year}` : ''); })()}
                </span>
                {artwork.artist_name && (
                  <span
                    className="masonry__item-artist"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (artwork.artist_id) navigate(`/artist/${artwork.artist_id}`);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && artwork.artist_id) {
                        e.stopPropagation();
                        navigate(`/artist/${artwork.artist_id}`);
                      }
                    }}
                  >
                    {artwork.artist_name}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filteredArtworks.length === 0 && (
        <div className="gallery-empty">
          <p>{searchQuery.trim() ? t('all.noResults') : t('all.empty')}</p>
        </div>
      )}

      <CategoryManageModal
        open={categoryModalOpen}
        categories={categories}
        onSave={handleSaveCategories}
        onClose={() => setCategoryModalOpen(false)}
      />

      <ArtworkDrawer
        open={drawerOpen}
        artwork={selectedArtwork}
        onSave={handleSaveArtwork}
        onClose={() => { setDrawerOpen(false); setSelectedArtwork(null); }}
        onDelete={handleDeleteArtwork}
        onToggleFavorite={handleToggleFavorite}
        onPrev={filteredArtworks.length > 1 ? () => {
          const idx = filteredArtworks.findIndex(a => a.id === selectedArtwork?.id);
          const newIdx = idx <= 0 ? filteredArtworks.length - 1 : idx - 1;
          setSelectedArtwork(filteredArtworks[newIdx]);
        } : undefined}
        onNext={filteredArtworks.length > 1 ? () => {
          const idx = filteredArtworks.findIndex(a => a.id === selectedArtwork?.id);
          const newIdx = idx >= filteredArtworks.length - 1 ? 0 : idx + 1;
          setSelectedArtwork(filteredArtworks[newIdx]);
        } : undefined}
      />

      <UploadDrawer
        open={uploadOpen}
        uploadResults={uploadResults}
        onSave={handleSaveUploads}
        onClose={() => { setUploadOpen(false); setUploadResults([]); }}
      />
    </div>
  );
}
