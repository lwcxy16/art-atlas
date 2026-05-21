import { useState, useRef } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { getCategoryLabel, addCustomCategoryTranslation, removeCustomCategoryTranslation, PROTECTED_CATEGORIES } from '../data/constants';

interface CategoryManageModalProps {
  open: boolean;
  categories: string[];
  onSave: (categories: string[]) => void;
  onClose: () => void;
}

export default function CategoryManageModal({ open, categories, onSave, onClose }: CategoryManageModalProps) {
  const { t, lang } = useI18n();
  const [newNameZh, setNewNameZh] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const dragItem = useRef<number | null>(null);
  const dragOverItem = useRef<number | null>(null);

  function handleAdd() {
    const zh = newNameZh.trim();
    const en = newNameEn.trim();
    if (!zh && !en) return;
    // Use Chinese name as the key if available, otherwise English
    const key = zh || en;
    if (categories.includes(key)) return;
    addCustomCategoryTranslation(key, zh, en);
    onSave([...categories, key]);
    setNewNameZh('');
    setNewNameEn('');
  }

  function handleDelete(name: string) {
    removeCustomCategoryTranslation(name);
    onSave(categories.filter(c => c !== name));
  }

  function handleDragStart(index: number) {
    dragItem.current = index;
  }

  function handleDragEnter(index: number) {
    dragOverItem.current = index;
  }

  function handleDragEnd() {
    if (dragItem.current === null || dragOverItem.current === null) return;
    if (dragItem.current === dragOverItem.current) return;
    const next = [...categories];
    const [moved] = next.splice(dragItem.current, 1);
    next.splice(dragOverItem.current, 0, moved);
    onSave(next);
    dragItem.current = null;
    dragOverItem.current = null;
  }

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ width: 340 }}>
        <div className="modal__header">
          <h2 className="modal__title">{t('category.manage')}</h2>
          <button className="modal__close" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="modal__body" style={{ gap: 6 }}>
          {categories.map((name, i) => {
              const display = getCategoryLabel(name, lang, t);
              const isProtected = PROTECTED_CATEGORIES.has(name);
              return (
            <div
              key={name}
              className={`category-manage__row${dragOverItem.current === i ? ' category-manage__row--over' : ''}`}
              draggable
              onDragStart={() => handleDragStart(i)}
              onDragEnter={() => handleDragEnter(i)}
              onDragEnd={handleDragEnd}
              onDragOver={(e) => e.preventDefault()}
            >
              <span className="category-manage__grip">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="8" y1="6" x2="16" y2="6" />
                  <line x1="8" y1="10" x2="16" y2="10" />
                  <line x1="8" y1="14" x2="16" y2="14" />
                </svg>
              </span>
              <span className="category-manage__name">{display}</span>
              {!isProtected && (
                <button
                  className="category-manage__del"
                  onClick={() => handleDelete(name)}
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
            </div>
              );
          })}
          <div className="category-manage__add-row" style={{ flexDirection: 'column', gap: 4 }}>
            <input
              className="form-input"
              value={newNameZh}
              onChange={(e) => setNewNameZh(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
              placeholder="中文名称"
              style={{ width: '100%' }}
            />
            <input
              className="form-input"
              value={newNameEn}
              onChange={(e) => setNewNameEn(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
              placeholder="English name"
              style={{ width: '100%' }}
            />
            <button className="btn btn--primary" onClick={handleAdd} style={{ padding: '7px 14px', fontSize: 12, alignSelf: 'flex-end' }}>
              {t('category.add')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
