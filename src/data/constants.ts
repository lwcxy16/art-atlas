import type { ArtworkType, SortMode } from '../types';
import type { Lang } from '../i18n/translations';

export const CATEGORIES: ('All' | ArtworkType)[] = ['All', 'Photography', 'Painting', 'Sculpture', 'Installation', 'Architecture', 'Other'];

export const CATEGORY_LABELS: Record<string, string> = {
  'All': '全部', 'Photography': '摄影', 'Painting': '绘画',
  'Sculpture': '雕塑', 'Installation': '装置', 'Architecture': '建筑', 'Other': '其他',
};

export const TYPE_LABELS: Record<string, string> = {
  'Photography': '摄影', 'Painting': '绘画', 'Sculpture': '雕塑',
  'Installation': '装置', 'Architecture': '建筑', 'Other': '其他',
};

const DEFAULT_TYPE_OPTIONS: ArtworkType[] = ['Photography', 'Painting', 'Sculpture', 'Installation', 'Architecture', 'Other'];

export function getTypeOptions(): ArtworkType[] {
  try {
    // Read from the same key that AllArtworks uses (CategoryManageModal saves here)
    const raw = localStorage.getItem('art-atlas-custom-categories-all');
    if (raw) {
      const arr: string[] = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return arr.filter((c): c is ArtworkType => c !== 'All');
      }
    }
  } catch { /* ignore */ }
  return [...DEFAULT_TYPE_OPTIONS];
}

// Keep for backward compatibility
export const TYPE_OPTIONS: ArtworkType[] = [...DEFAULT_TYPE_OPTIONS];

// Custom category translations — allows user-added categories to support bilingual display
type CustomTranslations = Record<string, { zh: string; en: string }>;

function loadCustomTranslations(): CustomTranslations {
  try {
    const raw = localStorage.getItem('art-atlas-custom-translations');
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveCustomTranslations(ct: CustomTranslations) {
  localStorage.setItem('art-atlas-custom-translations', JSON.stringify(ct));
}

export function addCustomCategoryTranslation(categoryKey: string, zh: string, en: string) {
  const ct = loadCustomTranslations();
  ct[categoryKey] = { zh, en };
  saveCustomTranslations(ct);
}

export function removeCustomCategoryTranslation(categoryKey: string) {
  const ct = loadCustomTranslations();
  delete ct[categoryKey];
  saveCustomTranslations(ct);
}

/** Get display label for a category, checking built-in translations first, then custom ones. */
export function getCategoryLabel(cat: string, lang: Lang, t: (key: string) => string): string {
  const key = `category.${cat}`;
  const translated = t(key);
  if (translated !== key) return translated; // Built-in translation exists
  // Check custom translations
  const ct = loadCustomTranslations();
  if (ct[cat] && ct[cat][lang]) return ct[cat][lang];
  return cat; // Fallback to raw value
}

export const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'recent', label: '最近添加' },
  { value: 'time_desc', label: '年份 ↓' },
  { value: 'time_asc', label: '年份 ↑' },
];
