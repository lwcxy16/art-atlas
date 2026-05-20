import { useState, useRef, useCallback } from 'react';
import { useI18n } from '../i18n/I18nContext';
import type { Stats, Artist } from '../types';
import { getCountryCode, COUNTRIES } from '../data/countries';

interface StatsPanelProps {
  stats: Stats;
  artists: Artist[];
  onHoverArtist: (artistId: number | null) => void;
}

export default function StatsPanel({ stats, artists, onHoverArtist }: StatsPanelProps) {
  const { t } = useI18n();
  const [hovered, setHovered] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>();

  const grouped = useCallback(() => {
    // Group by country code to merge Chinese/English nationality names
    const codeMap: Record<string, { display: string; artists: Artist[] }> = {};
    for (const a of artists) {
      const code = getCountryCode(a.nationality) || a.nationality || '__unknown__';
      if (!codeMap[code]) {
        if (code === '__unknown__') {
          codeMap[code] = { display: a.nationality || t('search.unknown'), artists: [] };
        } else {
          const country = COUNTRIES.find(c => c.code === code);
          codeMap[code] = { display: country?.name || a.nationality || code, artists: [] };
        }
      }
      codeMap[code].artists.push(a);
    }
    return Object.entries(codeMap)
      .sort(([, a], [, b]) => a.display.localeCompare(b.display))
      .map(([, { display, artists: countryArtists }]) => [
        display,
        [...countryArtists].sort((a, b) => a.name.localeCompare(b.name)),
      ] as const);
  }, [artists, t]);

  function handleMouseEnter() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setHovered(true);
  }

  function handleMouseLeave() {
    closeTimer.current = setTimeout(() => setHovered(false), 200);
  }

  return (
    <div
      className="stats-panel"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="stats-panel__item">
        <span className="stats-panel__value">{stats.artworks}</span>
        <span className="stats-panel__label">{t('stats.artworks')}</span>
      </div>
      <div className="stats-panel__divider" />
      <div className="stats-panel__item">
        <span className="stats-panel__value">{stats.artists}</span>
        <span className="stats-panel__label">{t('stats.artists')}</span>
      </div>
      <div className="stats-panel__divider" />
      <div className="stats-panel__item">
        <span className="stats-panel__value">{stats.countries}</span>
        <span className="stats-panel__label">{t('stats.countries')}</span>
      </div>

      {hovered && (
        <div
          className="stats-panel__popup"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <div className="stats-panel__popup-list">
            {grouped().map(([country, countryArtists]) => (
              <div key={country} className="stats-panel__popup-group">
                <div className="stats-panel__popup-country">
                  {country}
                  <span className="stats-panel__popup-count">{countryArtists.length}</span>
                </div>
                {countryArtists.map(a => (
                  <div
                    key={a.id}
                    className="stats-panel__popup-artist"
                    onMouseEnter={() => onHoverArtist(a.id)}
                    onMouseLeave={() => onHoverArtist(null)}
                  >
                    {a.name}
                    <span className="stats-panel__popup-artwork-count">{a.artwork_count} {t('stats.artworks')}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
