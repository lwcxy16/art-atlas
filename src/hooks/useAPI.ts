import type { Stats, Artist, Artwork, UploadResult, SaveArtworkData } from '../types';

declare global {
  interface Window {
    artAtlasAPI: {
      getStats: () => Promise<Stats>;
      searchArtists: (query: string) => Promise<Artist[]>;
      getAllArtists: () => Promise<Artist[]>;
      getArtistById: (id: number) => Promise<(Artist & { artworks?: Artwork[] }) | null>;
      getArtworksByArtist: (artistId: number, category?: string, sort?: string) => Promise<Artwork[]>;
      getAllArtworks: (category?: string, sort?: string) => Promise<Artwork[]>;
      searchArtworks: (query: string) => Promise<Artwork[]>;
      updateArtwork: (artworkId: number, fields: Record<string, unknown>) => Promise<{ success: boolean }>;
      selectFiles: () => Promise<string[]>;
      uploadArtwork: (filePaths: string[]) => Promise<UploadResult[]>;
      saveArtwork: (data: SaveArtworkData) => Promise<{ success: boolean; artworkId?: number; error?: string }>;
      selectAvatarFile: () => Promise<string | null>;
      updateArtistAvatar: (artistId: number, sourcePath: string) => Promise<{ success: boolean; avatarPath?: string; error?: string }>;
      updateArtistPosition: (artistId: number, mapX: number, mapY: number) => Promise<{ success: boolean; error?: string }>;
      updateArtist: (artistId: number, fields: Record<string, unknown>) => Promise<{ success: boolean; error?: string }>;
      deleteArtwork: (artworkId: number) => Promise<{ success: boolean; error?: string }>;
      deleteArtist: (artistId: number) => Promise<{ success: boolean; error?: string }>;
      toggleFavorite: (artworkId: number) => Promise<{ success: boolean; favorite: number; error?: string }>;
      exportData: () => Promise<{ success: boolean; path?: string; error?: string; canceled?: boolean }>;
      importData: () => Promise<{ success: boolean; path?: string; error?: string; canceled?: boolean }>;
      saveImageFile: (sourcePath: string) => Promise<{ success: boolean; path?: string; canceled?: boolean; error?: string }>;
      openFileLocation: (filePath: string) => Promise<{ success: boolean; error?: string }>;
      openDataFolder: () => Promise<void>;
    };
  }
}

// Generate a subtle grayscale gradient placeholder as data URL for mock mode
function placeholderImg(hue: number): string {
  const c1 = `hsl(${hue}, 8%, 85%)`;
  const c2 = `hsl(${hue}, 6%, 72%)`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>
    </linearGradient></defs>
    <rect width="400" height="300" fill="url(#g)"/>
  </svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

// Browser-mode mock data when Electron preload is not available
const SAMPLE_ARTISTS: Artist[] = [
  { id: 1, name: '赵无极', nationality: 'China', birth_year: 1920, death_year: 2013, bio: '法籍华裔画家，抽象艺术大师', avatar_path: null, map_x: null, map_y: null, artwork_count: 3, created_at: '', updated_at: '' },
  { id: 2, name: '草间弥生', nationality: 'Japan', birth_year: 1929, death_year: null, bio: '日本当代艺术家，波点与装置', avatar_path: null, map_x: null, map_y: null, artwork_count: 2, created_at: '', updated_at: '' },
  { id: 3, name: 'Pablo Picasso', nationality: 'Spain', birth_year: 1881, death_year: 1973, bio: null, avatar_path: null, map_x: null, map_y: null, artwork_count: 2, created_at: '', updated_at: '' },
  { id: 4, name: 'Frida Kahlo', nationality: 'Mexico', birth_year: 1907, death_year: 1954, bio: null, avatar_path: null, map_x: null, map_y: null, artwork_count: 1, created_at: '', updated_at: '' },
];

const SAMPLE_ARTWORKS: Artwork[] = [
  { id: 1, title: '抽象', image_path: placeholderImg(220), thumb_path: placeholderImg(220), artist_id: 1, artist_name: '赵无极', artist_nationality: 'China', type: 'Painting', year: 1965, note: null, favorite: 0, created_at: '', updated_at: '' },
  { id: 2, title: '无题', image_path: placeholderImg(210), thumb_path: placeholderImg(210), artist_id: 1, artist_name: '赵无极', artist_nationality: 'China', type: 'Painting', year: 1972, note: null, favorite: 0, created_at: '', updated_at: '' },
  { id: 3, title: '风景', image_path: placeholderImg(200), thumb_path: placeholderImg(200), artist_id: 1, artist_name: '赵无极', artist_nationality: 'China', type: 'Painting', year: 1958, note: null, favorite: 0, created_at: '', updated_at: '' },
  { id: 4, title: 'Pumpkin', image_path: placeholderImg(40), thumb_path: placeholderImg(40), artist_id: 2, artist_name: '草间弥生', artist_nationality: 'Japan', type: 'Sculpture', year: 2010, note: null, favorite: 0, created_at: '', updated_at: '' },
  { id: 5, title: 'Infinity Nets', image_path: placeholderImg(50), thumb_path: placeholderImg(50), artist_id: 2, artist_name: '草间弥生', artist_nationality: 'Japan', type: 'Painting', year: 2005, note: null, favorite: 0, created_at: '', updated_at: '' },
  { id: 6, title: 'Guernica', image_path: placeholderImg(30), thumb_path: placeholderImg(30), artist_id: 3, artist_name: 'Pablo Picasso', artist_nationality: 'Spain', type: 'Painting', year: 1937, note: null, favorite: 0, created_at: '', updated_at: '' },
  { id: 7, title: 'The Weeping Woman', image_path: placeholderImg(20), thumb_path: placeholderImg(20), artist_id: 3, artist_name: 'Pablo Picasso', artist_nationality: 'Spain', type: 'Painting', year: 1937, note: null, favorite: 0, created_at: '', updated_at: '' },
  { id: 8, title: 'Self Portrait', image_path: placeholderImg(10), thumb_path: placeholderImg(10), artist_id: 4, artist_name: 'Frida Kahlo', artist_nationality: 'Mexico', type: 'Painting', year: 1940, note: null, favorite: 0, created_at: '', updated_at: '' },
];

// Hidden file input singleton for browser-mode uploads
let _fileInput: HTMLInputElement | null = null;

function getFileInput(): HTMLInputElement {
  if (!_fileInput) {
    _fileInput = document.createElement('input');
    _fileInput.type = 'file';
    _fileInput.multiple = true;
    _fileInput.accept = 'image/*';
    _fileInput.style.display = 'none';
    document.body.appendChild(_fileInput);
  }
  return _fileInput;
}

function selectFilesViaInput(multiple: boolean): Promise<string[]> {
  const input = getFileInput();
  input.multiple = multiple;
  return new Promise((resolve) => {
    input.onchange = () => {
      const files = input.files;
      if (!files || files.length === 0) {
        resolve([]);
        return;
      }
      const urls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        urls.push(URL.createObjectURL(files[i]));
      }
      input.value = '';
      resolve(urls);
    };
    input.click();
  });
}

function createBrowserMock() {
  let artists = [...SAMPLE_ARTISTS];
  let artworks = [...SAMPLE_ARTWORKS];
  let nextArtistId = 10;
  let nextArtworkId = 10;

  function getStats(): Stats {
    const countrySet = new Set(artists.map(a => a.nationality).filter(Boolean));
    return { artworks: artworks.length, artists: artists.length, countries: countrySet.size };
  }

  function searchArtists(q: string): Artist[] {
    const lower = q.toLowerCase();
    return artists.filter(a => a.name.toLowerCase().includes(lower) || (a.nationality || '').toLowerCase().includes(lower));
  }

  async function getAllArtists() {
    return artists
      .map(a => ({ ...a, artwork_count: artworks.filter(aw => aw.artist_id === a.id).length }))
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  }

  function getArtistById(id: number) {
    const a = artists.find(a => a.id === id);
    if (!a) return null;
    return { ...a, artworks: artworks.filter(aw => aw.artist_id === id), artwork_count: artworks.filter(aw => aw.artist_id === id).length };
  }

  function getArtworksByArtist(artistId: number, category?: string, sort?: string): Artwork[] {
    let list = artworks.filter(aw => aw.artist_id === artistId);
    if (category && category !== 'All') list = list.filter(aw => aw.type === category);
    if (sort === 'time_asc') list.sort((a, b) => (a.year || 0) - (b.year || 0));
    else if (sort === 'time_desc') list.sort((a, b) => (b.year || 0) - (a.year || 0));
    return list;
  }

  function getAllArtworks(category?: string, sort?: string): Artwork[] {
    let list = [...artworks];
    if (category && category !== 'All') list = list.filter(aw => aw.type === category);
    if (sort === 'time_asc') list.sort((a, b) => (a.year || 0) - (b.year || 0));
    else list.sort((a, b) => (b.year || 0) - (a.year || 0));
    return list;
  }

  function searchArtworks(q: string): Artwork[] {
    const lower = q.toLowerCase();
    return artworks.filter(aw =>
      (aw.title || '').toLowerCase().includes(lower) ||
      (aw.artist_name || '').toLowerCase().includes(lower)
    );
  }

  function updateArtwork(id: number, fields: Record<string, unknown>) {
    const aw = artworks.find(a => a.id === id);
    if (!aw) return { success: false };
    if (fields.artist_name && typeof fields.artist_name === 'string' && fields.artist_name.trim()) {
      const name = fields.artist_name.trim();
      let artist = artists.find(a => a.name === name);
      if (!artist) {
        artist = { id: nextArtistId++, name, nationality: null, birth_year: null, death_year: null, bio: null, avatar_path: null, map_x: null, map_y: null, artwork_count: 0, created_at: '', updated_at: '' };
        artists.push(artist);
      }
      aw.artist_id = artist.id;
      aw.artist_name = artist.name;
      aw.artist_nationality = artist.nationality;
      delete fields.artist_name;
    } else if (fields.artist_id !== undefined) {
      const artist = artists.find(a => a.id === fields.artist_id);
      aw.artist_name = artist?.name || null;
      aw.artist_nationality = artist?.nationality || null;
    }
    Object.assign(aw, fields);
    return { success: true };
  }

  async function selectFiles() { return selectFilesViaInput(true); }
  async function uploadArtwork(filePaths: string[]) {
    return filePaths.map(url => ({ imagePath: url, thumbPath: url }));
  }
  async function saveArtwork(data: SaveArtworkData) {
    const artist = artists.find(a => a.name === data.artistName);
    const artistId = artist?.id || nextArtistId++;
    if (!artist && data.artistName) {
      artists.push({ id: artistId, name: data.artistName, nationality: data.country || null, birth_year: null, death_year: null, bio: null, avatar_path: null, map_x: null, map_y: null, artwork_count: 0, created_at: '', updated_at: '' });
    }
    const id = nextArtworkId++;
    artworks.push({
      id, title: data.title, image_path: data.imagePath, thumb_path: data.thumbPath,
      artist_id: artistId, artist_name: data.artistName, artist_nationality: data.country || null,
      type: data.type, year: data.year, note: data.notes, favorite: 0, created_at: '', updated_at: '',
    });
    return { success: true, artworkId: id };
  }
  async function selectAvatarFile(): Promise<string | null> {
    const urls = await selectFilesViaInput(false);
    if (urls.length === 0) return null;
    return urls[0];
  }
  async function updateArtistAvatar(artistId: number, sourcePath: string) {
    const artist = artists.find(a => a.id === artistId);
    if (artist) {
      artist.avatar_path = sourcePath || null;
    }
    return { success: true, avatarPath: sourcePath };
  }
  async function updateArtistPosition(artistId: number, mapX: number, mapY: number) {
    const artist = artists.find(a => a.id === artistId);
    if (artist) {
      artist.map_x = mapX;
      artist.map_y = mapY;
    }
    return { success: true };
  }
  async function deleteArtwork(artworkId: number) {
    artworks = artworks.filter(aw => aw.id !== artworkId);
    return { success: true };
  }
  async function updateArtist(artistId: number, fields: Record<string, unknown>) {
    const artist = artists.find(a => a.id === artistId);
    if (!artist) return { success: false, error: 'Artist not found' };
    if (fields.name !== undefined) artist.name = fields.name as string;
    if (fields.nationality !== undefined) artist.nationality = fields.nationality as string | null;
    if (fields.birth_year !== undefined) artist.birth_year = fields.birth_year as number | null;
    if (fields.death_year !== undefined) artist.death_year = fields.death_year as number | null;
    if (fields.bio !== undefined) artist.bio = fields.bio as string | null;
    if (fields.avatar_path !== undefined) artist.avatar_path = fields.avatar_path as string | null;
    if (fields.map_x !== undefined) artist.map_x = fields.map_x as number | null;
    if (fields.map_y !== undefined) artist.map_y = fields.map_y as number | null;
    return { success: true };
  }
  async function deleteArtist(artistId: number) {
    artworks = artworks.filter(aw => aw.artist_id !== artistId);
    artists = artists.filter(a => a.id !== artistId);
    return { success: true };
  }
  async function toggleFavorite(artworkId: number) {
    const aw = artworks.find(a => a.id === artworkId);
    if (!aw) return { success: false, favorite: 0, error: 'Not found' };
    aw.favorite = aw.favorite ? 0 : 1;
    return { success: true, favorite: aw.favorite };
  }

  async function saveImageFile(sourcePath: string) {
    try {
      // For blob/data URLs, fetch and download via anchor
      if (sourcePath.startsWith('blob:') || sourcePath.startsWith('data:')) {
        const a = document.createElement('a');
        a.href = sourcePath;
        a.download = 'image';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return { success: true };
      }
      return { success: false, error: 'Browser mode does not support saving local files' };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }
  async function openFileLocation(_filePath: string) {
    return { success: false, error: 'Browser mode does not support opening file location' };
  }

  return { getStats, searchArtists, getAllArtists, getArtistById, getArtworksByArtist, getAllArtworks, searchArtworks, updateArtwork, selectFiles, uploadArtwork, saveArtwork, selectAvatarFile, updateArtistAvatar, updateArtistPosition, updateArtist, deleteArtwork, deleteArtist, toggleFavorite, saveImageFile, openFileLocation };
}

let mockApi: ReturnType<typeof createBrowserMock> | null = null;

export function useAPI() {
  if (!window.artAtlasAPI) {
    if (!mockApi) mockApi = createBrowserMock();
    return mockApi;
  }
  return window.artAtlasAPI;
}
