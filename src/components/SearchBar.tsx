import React, { useState, useRef, useEffect } from 'react';
import { useI18n } from '../i18n/I18nContext';
import type { Artist } from '../types';

interface SearchBarProps {
  onSearch: (query: string) => Promise<Artist[]>;
  onSelectArtist: (artist: Artist) => void;
  onHoverResult?: (artist: Artist | null) => void;
  placeholder?: string;
}

export default function SearchBar({ onSearch, onSelectArtist, onHoverResult, placeholder }: SearchBarProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Artist[]>([]);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setQuery(value);
    if (value.trim().length > 0) {
      const data = await onSearch(value.trim());
      setResults(data);
      setOpen(true);
    } else {
      setResults([]);
      setOpen(false);
    }
  }

  function handleSelect(artist: Artist) {
    setQuery(artist.name);
    setOpen(false);
    onSelectArtist(artist);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  return (
    <div className={`search-bar ${focused ? 'search-bar--focused' : ''}`} ref={containerRef}>
      <svg className="search-bar__icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="8" />
        <path d="M21 21l-4.35-4.35" />
      </svg>
      <input
        ref={inputRef}
        type="text"
        className="search-bar__input"
        placeholder={placeholder || t('search.placeholder')}
        value={query}
        onChange={handleChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={handleKeyDown}
      />
      {query && (
        <button className="search-bar__clear" onClick={() => { setQuery(''); setResults([]); inputRef.current?.focus(); }}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      )}
      {open && results.length > 0 && (
        <div className="search-bar__dropdown">
          {results.map((artist) => (
            <button
              key={artist.id}
              className="search-bar__result"
              onClick={() => handleSelect(artist)}
              onMouseEnter={() => onHoverResult?.(artist)}
              onMouseLeave={() => onHoverResult?.(null)}
            >
              <div className="search-bar__result-avatar">
                {artist.name.charAt(0).toUpperCase()}
              </div>
              <div className="search-bar__result-info">
                <span className="search-bar__result-name">{artist.name}</span>
                <span className="search-bar__result-meta">
                  {artist.id < 0
                    ? `${t('stats.artworks')}${artist.nationality ? ` · ${artist.nationality}` : ''}`
                    : `${artist.nationality || t('search.unknown')} · ${artist.artwork_count} ${t('search.artworks')}`
                  }
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
