export interface Artist {
  id: number;
  name: string;
  nationality: string | null;
  birth_year: number | null;
  death_year: number | null;
  bio: string | null;
  avatar_path: string | null;
  map_x: number | null;
  map_y: number | null;
  artwork_count: number;
  created_at: string;
  updated_at: string;
}

export interface Artwork {
  id: number;
  title: string | null;
  image_path: string;
  thumb_path: string;
  artist_id: number | null;
  artist_name?: string | null;
  artist_nationality?: string | null;
  type: ArtworkType;
  year: number | null;
  note: string | null;
  favorite: number;
  created_at: string;
  updated_at: string;
}

export type ArtworkType = 'Photography' | 'Painting' | 'Sculpture' | 'Installation' | 'Architecture' | 'Other';

export type SortMode = 'recent' | 'time_asc' | 'time_desc';

export interface UploadResult {
  imagePath?: string;
  thumbPath?: string;
  error?: string;
  filePath?: string;
}

export interface Stats {
  artworks: number;
  artists: number;
  countries: number;
}

export interface CountryData {
  code: string;
  name: string;
  lat: number;
  lng: number;
}

export interface SaveArtworkData {
  imagePath: string;
  thumbPath: string;
  title: string | null;
  artistName: string | null;
  country: string | null;
  type: ArtworkType;
  year: number | null;
  tags: string[];
  notes: string | null;
}
