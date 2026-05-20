import { useState, useEffect } from 'react';
import { imgSrc } from '../lib/imgSrc';
import { useI18n } from '../i18n/I18nContext';
import type { Artist } from '../types';

interface ArtistEditModalProps {
  open: boolean;
  artist: Artist | null;
  onSave: (artistId: number, fields: Record<string, unknown>) => Promise<void>;
  onSelectAvatar: () => Promise<string | null>;
  onClose: () => void;
}

export default function ArtistEditModal({ open, artist, onSave, onSelectAvatar, onClose }: ArtistEditModalProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [nationality, setNationality] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [bio, setBio] = useState('');
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!artist) return;
    setName(artist.name || '');
    setNationality(artist.nationality || '');
    setBirthYear(artist.birth_year?.toString() || '');
    setDeathYear(artist.death_year?.toString() || '');
    setBio(artist.bio || '');
    setAvatarPath(artist.avatar_path);
  }, [artist]);

  async function handleAvatarClick() {
    const path = await onSelectAvatar();
    if (path) setAvatarPath(path);
  }

  async function handleSave() {
    if (!artist) return;
    setSaving(true);
    await onSave(artist.id, {
      name: name.trim() || null,
      nationality: nationality.trim() || null,
      birth_year: birthYear ? parseInt(birthYear, 10) : null,
      death_year: deathYear ? parseInt(deathYear, 10) : null,
      bio: bio.trim() || null,
      avatar_path: avatarPath,
    });
    setSaving(false);
    onClose();
  }

  if (!open || !artist) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal__header">
          <h2 className="modal__title">{t('artist.editTitle')}</h2>
          <button className="modal__close" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="modal__body">
          <div className="modal__avatar" onClick={handleAvatarClick}>
            {avatarPath ? (
              <img src={imgSrc(avatarPath)} alt={name} />
            ) : (
              <span className="modal__avatar-placeholder">{name.charAt(0).toUpperCase()}</span>
            )}
            <div className="modal__avatar-overlay">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">{t('artist.editName')}</label>
            <input
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">{t('artist.editNationality')}</label>
            <input
              type="text"
              className="form-input"
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">{t('artist.editBirthYear')}</label>
              <input
                type="number"
                className="form-input"
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">{t('artist.editDeathYear')}</label>
              <input
                type="number"
                className="form-input"
                value={deathYear}
                onChange={(e) => setDeathYear(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">{t('artist.editBio')}</label>
            <textarea
              className="form-input form-textarea"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={4}
            />
          </div>
        </div>

        <div className="modal__footer">
          <button className="btn btn--secondary" onClick={onClose}>
            {t('drawer.cancel')}
          </button>
          <button className="btn btn--primary" onClick={handleSave} disabled={saving}>
            {saving ? t('drawer.saving') : t('drawer.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
