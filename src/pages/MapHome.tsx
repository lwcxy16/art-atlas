import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Header from '../components/Header';
import SearchBar from '../components/SearchBar';
import WorldMap from '../components/WorldMap';
import StatsPanel from '../components/StatsPanel';
import UploadDrawer from '../components/UploadDrawer';
import TimelineSlider from '../components/TimelineSlider';
import { useAPI } from '../hooks/useAPI';
import { useTheme } from '../hooks/useTheme';
import { useI18n } from '../i18n/I18nContext';
import type { Artist, UploadResult, SaveArtworkData } from '../types';
import { getCountryCode } from '../data/countries';

const ART_HISTORY_MIN = -28000;
const ART_HISTORY_MAX = 2100;

function loadYearRange(): [number, number] {
  try {
    const raw = sessionStorage.getItem('art-atlas-yearRange');
    if (raw) {
      const [s, e] = JSON.parse(raw);
      if (typeof s === 'number' && typeof e === 'number' && s < e) return [s, e];
    }
  } catch { /* ignore */ }
  return [ART_HISTORY_MIN, ART_HISTORY_MAX];
}

export default function MapHome() {
  useEffect(() => { sessionStorage.setItem('art-atlas-source', '/'); }, []);
  const navigate = useNavigate();
  const location = useLocation();
  const api = useAPI();
  const { theme, toggle: toggleTheme } = useTheme();
  const { t } = useI18n();
  const [allArtists, setAllArtists] = useState<Artist[]>([]);
  const [highlightedCountry, setHighlightedCountry] = useState<string | null>(null);
  const [highlightedArtistId, setHighlightedArtistId] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [uploadResults, setUploadResults] = useState<UploadResult[]>([]);
  const [dragging, setDragging] = useState(false);
  const dragCounter = useRef(0);
  const [yearRange, setYearRange] = useState<[number, number]>(loadYearRange);

  function handleYearRangeChange(s: number, e: number) {
    setYearRange([s, e]);
    sessionStorage.setItem('art-atlas-yearRange', JSON.stringify([s, e]));
  }

  const loadData = useCallback(async () => {
    try {
      const artists = await api.getAllArtists();
      setAllArtists(artists);
      await api.getStats();
    } catch (err) {
      console.error('Failed to load data:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    loadData();
  }, [location.key]);

  const filteredArtists = useMemo(() => {
    return allArtists.filter(a => {
      if (a.birth_year == null) return true;
      return a.birth_year >= yearRange[0] && a.birth_year <= yearRange[1];
    });
  }, [allArtists, yearRange]);

  const filteredStats = useMemo(() => {
    const countrySet = new Set<string>();
    let totalArtworks = 0;
    for (const a of filteredArtists) {
      totalArtworks += a.artwork_count;
      const code = getCountryCode(a.nationality);
      if (code) countrySet.add(code);
      else if (a.nationality) countrySet.add(a.nationality);
    }
    return {
      artworks: totalArtworks,
      artists: filteredArtists.length,
      countries: countrySet.size,
    };
  }, [filteredArtists]);

  const artistImages = useMemo(() => {
    const map: Record<number, string> = {};
    for (const a of allArtists) {
      if (a.avatar_path) {
        map[a.id] = `atlas://files/${encodeURIComponent(a.avatar_path)}`;
      }
    }
    return map;
  }, [allArtists]);

  function handleSelectArtist(artist: Artist) {
    if (artist.id < 0) {
      navigate('/artworks');
    } else {
      setHighlightedCountry(getCountryCode(artist.nationality));
      setHighlightedArtistId(artist.id);
    }
  }

  async function handleSearch(query: string): Promise<Artist[]> {
    if (!query.trim()) return [];
    const [artists, artworks] = await Promise.all([
      api.searchArtists(query),
      api.searchArtworks(query),
    ]);

    const artworkResults: Artist[] = artworks.map(aw => ({
      id: -aw.id,
      name: aw.title || t('drawer.untitled'),
      nationality: aw.artist_name || null,
      birth_year: null,
      death_year: null,
      bio: null,
      avatar_path: null,
      map_x: null,
      map_y: null,
      artwork_count: 0,
      created_at: aw.created_at,
      updated_at: aw.updated_at,
    }));

    const allResults = [...artists, ...artworkResults];

    if (allResults.length === 1) {
      if (allResults[0].id > 0) {
        setHighlightedCountry(getCountryCode(allResults[0].nationality));
        setHighlightedArtistId(allResults[0].id);
      }
    } else if (allResults.length > 1) {
      setHighlightedCountry(null);
      setHighlightedArtistId(null);
    }

    return allResults;
  }

  function handleArtistClick(artist: Artist) {
    navigate(`/artist/${artist.id}`);
  }

  function handleHoverArtist(artistId: number | null) {
    setHighlightedArtistId(artistId);
    if (artistId === null) {
      setHighlightedCountry(null);
    } else {
      const artist = allArtists.find(a => a.id === artistId);
      if (artist) {
        setHighlightedCountry(getCountryCode(artist.nationality));
      }
    }
  }

  function handleHoverSearchResult(artist: Artist | null) {
    if (artist && artist.id > 0) {
      setHighlightedArtistId(artist.id);
      setHighlightedCountry(getCountryCode(artist.nationality));
    } else {
      setHighlightedArtistId(null);
      setHighlightedCountry(null);
    }
  }

  async function handleUpload() {
    const filePaths = await api.selectFiles();
    if (filePaths.length === 0) return;

    const results = await api.uploadArtwork(filePaths);
    setUploadResults(results);
    setDrawerOpen(true);
  }

  async function handleSaveArtworks(dataList: SaveArtworkData[]) {
    for (const data of dataList) {
      await api.saveArtwork(data);
    }
    setDrawerOpen(false);
    setUploadResults([]);
    await loadData();
  }

  function handleDragEnter(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setDragging(true);
    }
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setDragging(false);
    }
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    dragCounter.current = 0;

    const files = e.dataTransfer.files;
    if (files.length === 0) return;

    const imageFiles: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.type.startsWith('image/')) {
        imageFiles.push((file as any).path);
      }
    }

    if (imageFiles.length === 0) return;

    const results = await api.uploadArtwork(imageFiles);
    setUploadResults(results);
    setDrawerOpen(true);
  }

  return (
    <div
      className="page page--map"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <Header theme={theme} onThemeToggle={toggleTheme}>
        <SearchBar
          onSearch={handleSearch}
          onSelectArtist={handleSelectArtist}
          onHoverResult={handleHoverSearchResult}
        />
        <button className="header-icon-btn" onClick={() => navigate('/artworks')}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
          </svg>
        </button>
        <button className="header-icon-btn" onClick={handleUpload}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" />
          </svg>
        </button>
      </Header>

      <div className="map-area">
        <WorldMap
          artists={filteredArtists}
          highlightedCountry={highlightedCountry}
          highlightedArtistId={highlightedArtistId}
          onArtistClick={handleArtistClick}
          onHoverArtist={handleHoverArtist}
          artistImages={artistImages}
        />
        <TimelineSlider
          min={ART_HISTORY_MIN}
          max={ART_HISTORY_MAX}
          start={yearRange[0]}
          end={yearRange[1]}
          onChange={handleYearRangeChange}
        />
      </div>

      <StatsPanel stats={filteredStats} artists={filteredArtists} onHoverArtist={handleHoverArtist} />

      {dragging && (
        <div className="drag-overlay">
          <div className="drag-overlay__box">
            <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" />
            </svg>
            <span>{t('drag.dropHint')}</span>
          </div>
        </div>
      )}

      <UploadDrawer
        open={drawerOpen}
        uploadResults={uploadResults}
        onSave={handleSaveArtworks}
        onClose={() => { setDrawerOpen(false); setUploadResults([]); }}
      />
    </div>
  );
}
