export function imgSrc(path: string): string {
  if (!path || typeof path !== 'string') return '';
  if (path.startsWith('data:') || path.startsWith('blob:') || path.startsWith('http') || path.startsWith('atlas://')) return path;
  const normalized = path.replace(/\\/g, '/');
  return `atlas://files/${encodeURI(normalized)}`;
}
