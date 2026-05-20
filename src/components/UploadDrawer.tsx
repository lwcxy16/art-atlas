import { useState, useEffect, useRef } from 'react';
import { useAPI } from '../hooks/useAPI';
import { imgSrc } from '../lib/imgSrc';
import { getTypeOptions, getCategoryLabel } from '../data/constants';
import { useI18n } from '../i18n/I18nContext';
import type { UploadResult, ArtworkType, SaveArtworkData, Artist } from '../types';

interface UploadDrawerProps {
  open: boolean;
  uploadResults: UploadResult[];
  onSave: (data: SaveArtworkData[]) => Promise<void>;
  onClose: () => void;
  defaultArtistName?: string;
  defaultType?: ArtworkType;
}

interface EditableItem {
  result: UploadResult;
  title: string;
  artistName: string;
  country: string;
  type: ArtworkType;
  year: string;
  tags: string;
  notes: string;
}

export default function UploadDrawer({ open, uploadResults, onSave, onClose, defaultArtistName, defaultType }: UploadDrawerProps) {
  const api = useAPI();
  const { t, lang } = useI18n();
  const [items, setItems] = useState<EditableItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState(false);
  // Artist searchable select
  const [allArtists, setAllArtists] = useState<Artist[]>([]);
  const [artistResults, setArtistResults] = useState<Artist[]>([]);
  const [artistDropdownIndex, setArtistDropdownIndex] = useState(-1);
  const artistContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (uploadResults.length > 0) {
      setItems(
        uploadResults.map((r) => ({
          result: r,
          title: '',
          artistName: defaultArtistName || '',
          country: '',
          type: defaultType || 'Other' as ArtworkType,
          year: '',
          tags: '',
          notes: '',
        }))
      );
      setValidationError(false);
    }
  }, [uploadResults, defaultArtistName, defaultType]);

  useEffect(() => {
    api.getAllArtists().then(setAllArtists);
  }, []);

  // Close artist dropdown on outside click
  useEffect(() => {
    if (artistDropdownIndex < 0) return;
    function onDocClick(e: MouseEvent) {
      if (artistContainerRef.current && !artistContainerRef.current.contains(e.target as Node)) {
        setArtistDropdownIndex(-1);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [artistDropdownIndex]);

  function updateItem(index: number, field: keyof EditableItem, value: string) {
    setValidationError(false);
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  function handleArtistInput(index: number, value: string) {
    updateItem(index, 'artistName', value);
    if (value.trim().length > 0) {
      const lower = value.toLowerCase();
      const matches = allArtists.filter(a => a.name.toLowerCase().includes(lower));
      setArtistResults(matches);
      setArtistDropdownIndex(matches.length > 0 ? index : -1);
    } else {
      setArtistResults([]);
      setArtistDropdownIndex(-1);
    }
  }

  function handleArtistSelect(index: number, artist: Artist) {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        return {
          ...item,
          artistName: artist.name,
          country: artist.nationality || item.country,
        };
      })
    );
    setArtistDropdownIndex(-1);
  }

  function handleArtistArrowClick(index: number) {
    if (artistDropdownIndex === index) {
      setArtistDropdownIndex(-1);
    } else {
      setArtistResults(allArtists);
      setArtistDropdownIndex(index);
    }
  }

  async function handleSave() {
    const hasEmptyArtist = items.some((item) => !item.artistName.trim());
    if (hasEmptyArtist) {
      setValidationError(true);
      return;
    }

    setSaving(true);
    const data: SaveArtworkData[] = items.map((item) => ({
      imagePath: item.result.imagePath || '',
      thumbPath: item.result.thumbPath || '',
      title: item.title.trim() || null,
      artistName: item.artistName.trim() || null,
      country: item.country.trim() || null,
      type: item.type,
      year: item.year ? parseInt(item.year, 10) : null,
      tags: item.tags.split(',').map((t) => t.trim()).filter(Boolean),
      notes: item.notes.trim() || null,
    }));

    await onSave(data);
    setSaving(false);
  }

  if (!open) return null;

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer__header">
          <h2 className="drawer__title">{t('upload.title')}</h2>
          <button className="drawer__close" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="drawer__body">
          {items.map((item, index) => (
            <div key={index} className="upload-item">
              {item.result.imagePath && (
                <div className="upload-item__preview">
                  <img
                    src={imgSrc(item.result.imagePath)}
                    alt={`${t('upload.title')} ${index + 1}`}
                  />
                </div>
              )}
              {item.result.error && (
                <div className="upload-item__error">
                  Error: {item.result.error} ({item.result.filePath})
                </div>
              )}

              {item.result.imagePath && (
                <div className="upload-item__fields">
                  <div className="form-group">
                    <label className="form-label">{t('drawer.title')}</label>
                    <input
                      type="text"
                      className="form-input"
                      value={item.title}
                      onChange={(e) => updateItem(index, 'title', e.target.value)}
                      placeholder={t('drawer.untitled')}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">{t('upload.artistRequired')}</label>
                    <div className="artist-select-wrap" ref={artistDropdownIndex === index ? artistContainerRef : null}>
                      <input
                        type="text"
                        className="form-input form-input--with-arrow"
                        value={item.artistName}
                        onChange={(e) => handleArtistInput(index, e.target.value)}
                        onFocus={() => {
                          if (item.artistName.trim() && allArtists.some(a => a.name.toLowerCase().includes(item.artistName.toLowerCase()))) {
                            const lower = item.artistName.toLowerCase();
                            setArtistResults(allArtists.filter(a => a.name.toLowerCase().includes(lower)));
                            setArtistDropdownIndex(index);
                          }
                        }}
                        placeholder={t('upload.artistPlaceholder')}
                      />
                      <svg
                        className="artist-select__arrow"
                        onClick={() => handleArtistArrowClick(index)}
                        viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"
                        style={{ cursor: 'pointer' }}
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                      {artistDropdownIndex === index && artistResults.length > 0 && (
                        <div className="artist-select__dropdown">
                          {artistResults.map((artist) => (
                            <button
                              key={artist.id}
                              className="artist-select__result"
                              onClick={() => handleArtistSelect(index, artist)}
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
                  </div>

                  <div className="form-group">
                    <label className="form-label">{t('upload.country')}</label>
                    <input
                      type="text"
                      className="form-input"
                      value={item.country}
                      onChange={(e) => updateItem(index, 'country', e.target.value)}
                      placeholder={t('upload.countryPlaceholder')}
                    />
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">{t('drawer.type')}</label>
                      <select
                        className="form-input"
                        value={item.type}
                        onChange={(e) => updateItem(index, 'type', e.target.value)}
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
                        value={item.year}
                        onChange={(e) => updateItem(index, 'year', e.target.value)}
                        placeholder="2024"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">{t('upload.tags')}</label>
                    <input
                      type="text"
                      className="form-input"
                      value={item.tags}
                      onChange={(e) => updateItem(index, 'tags', e.target.value)}
                      placeholder={t('upload.tagsPlaceholder')}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">{t('drawer.note')}</label>
                    <textarea
                      className="form-input form-textarea"
                      value={item.notes}
                      onChange={(e) => updateItem(index, 'notes', e.target.value)}
                      placeholder={t('upload.notePlaceholder')}
                      rows={3}
                    />
                  </div>

                </div>
              )}
            </div>
          ))}
        </div>

        <div className="drawer__footer">
          {validationError && (
            <span className="upload-validation-error">{t('upload.validation')}</span>
          )}
          <button className="btn btn--secondary" onClick={onClose}>
            {t('drawer.cancel')}
          </button>
          <button className="btn btn--primary" onClick={handleSave} disabled={saving}>
            {saving ? t('drawer.saving') : t('upload.saveAll')}
          </button>
        </div>
      </div>
    </div>
  );
}
