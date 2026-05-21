const fs = require('fs');
const path = require('path');

let db = null;

async function initDatabase(dbPath) {
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs();

  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  db.run(schema);

  // Migration: add avatar_path if not present (ALTER TABLE errors are swallowed silently in sql.js via run)
  try {
    const cols = db.exec("PRAGMA table_info(artists)");
    const columnNames = cols[0]?.values?.map(row => row[1]) || [];
    if (!columnNames.includes('avatar_path')) {
      db.run('ALTER TABLE artists ADD COLUMN avatar_path TEXT');
    }
  } catch (_) { /* column may already exist */ }

  // Migration: add map_x, map_y for custom dot positions
  try {
    const cols = db.exec("PRAGMA table_info(artists)");
    const columnNames = cols[0]?.values?.map(row => row[1]) || [];
    if (!columnNames.includes('map_x')) {
      db.run('ALTER TABLE artists ADD COLUMN map_x REAL');
    }
    if (!columnNames.includes('map_y')) {
      db.run('ALTER TABLE artists ADD COLUMN map_y REAL');
    }
  } catch (_) { /* columns may already exist */ }

  // Migration: rebuild artworks table if Architecture type not in CHECK constraint
  try {
    const createSQL = db.exec("SELECT sql FROM sqlite_master WHERE type='table' AND name='artworks'");
    const sql = createSQL[0]?.values?.[0]?.[0] || '';
    if (sql && !sql.includes('Architecture')) {
      db.run('CREATE TABLE artworks_new (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, image_path TEXT NOT NULL, thumb_path TEXT NOT NULL, artist_id INTEGER, type TEXT DEFAULT \'Other\' CHECK(type IN (\'Photography\',\'Painting\',\'Sculpture\',\'Installation\',\'Architecture\',\'Other\')), year INTEGER, note TEXT, favorite INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (artist_id) REFERENCES artists(id) ON DELETE SET NULL)');
      db.run('INSERT INTO artworks_new SELECT * FROM artworks');
      db.run('DROP TABLE artworks');
      db.run('ALTER TABLE artworks_new RENAME TO artworks');
      db.run('CREATE INDEX IF NOT EXISTS idx_artworks_artist ON artworks(artist_id)');
      db.run('CREATE INDEX IF NOT EXISTS idx_artworks_type ON artworks(type)');
    }
  } catch (_) { /* migration may fail if table doesn't exist yet */ }

  // Migration: remove CHECK constraint from artworks.type to allow custom types
  try {
    const createSQL = db.exec("SELECT sql FROM sqlite_master WHERE type='table' AND name='artworks'");
    const sql = createSQL[0]?.values?.[0]?.[0] || '';
    if (sql && sql.includes('CHECK')) {
      db.run('CREATE TABLE artworks_new (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, image_path TEXT NOT NULL, thumb_path TEXT NOT NULL, artist_id INTEGER, type TEXT DEFAULT \'Other\', year INTEGER, note TEXT, favorite INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (artist_id) REFERENCES artists(id) ON DELETE SET NULL)');
      db.run('INSERT INTO artworks_new SELECT * FROM artworks');
      db.run('DROP TABLE artworks');
      db.run('ALTER TABLE artworks_new RENAME TO artworks');
      db.run('CREATE INDEX IF NOT EXISTS idx_artworks_artist ON artworks(artist_id)');
      db.run('CREATE INDEX IF NOT EXISTS idx_artworks_type ON artworks(type)');
    }
  } catch (_) { /* migration may fail if table doesn't exist yet */ }

  saveDatabase(dbPath);

  return db;
}

let currentDbPath = '';

function setDbPath(p) { currentDbPath = p; }

function saveDatabase(dbPath) {
  const data = db.export();
  const buffer = Buffer.from(data);
  const dir = path.dirname(dbPath || currentDbPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dbPath || currentDbPath, buffer);
}

function run(sql, params = []) {
  db.run(sql, params);
}

function get(sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length > 0) stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return row;
  }
  stmt.free();
  return null;
}

function all(sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length > 0) stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function getStats() {
  const artworkCount = get('SELECT COUNT(*) as count FROM artworks');
  const artistCount = get('SELECT COUNT(*) as count FROM artists');
  const countryCount = get(
    "SELECT COUNT(DISTINCT nationality) as count FROM artists WHERE nationality IS NOT NULL AND nationality != ''"
  );
  return {
    artworks: artworkCount.count,
    artists: artistCount.count,
    countries: countryCount.count,
  };
}

function createArtist({ name, nationality, birth_year, death_year, bio, avatar_path }) {
  const existing = get('SELECT id, nationality FROM artists WHERE name = ?', [name]);
  if (existing) {
    // Update nationality if it was previously null/empty and we now have one
    if (!existing.nationality && nationality) {
      run('UPDATE artists SET nationality = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [nationality, existing.id]);
    }
    return existing;
  }
  run(
    'INSERT INTO artists (name, nationality, birth_year, death_year, bio, avatar_path) VALUES (?, ?, ?, ?, ?, ?)',
    [name, nationality || null, birth_year || null, death_year || null, bio || null, avatar_path || null]
  );
  const result = get('SELECT last_insert_rowid() as id');
  return { id: result.id, name };
}

function updateArtistAvatar(artistId, avatarPath) {
  run('UPDATE artists SET avatar_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [avatarPath, artistId]);
}

function updateArtistPosition(artistId, mapX, mapY) {
  run('UPDATE artists SET map_x = ?, map_y = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [mapX, mapY, artistId]);
}

function updateArtist(artistId, fields) {
  const allowed = ['name', 'nationality', 'birth_year', 'death_year', 'bio', 'avatar_path'];
  const updates = [];
  const values = [];

  for (const key of allowed) {
    if (fields[key] !== undefined) {
      updates.push(`${key} = ?`);
      values.push(fields[key]);
    }
  }

  if (updates.length === 0) return false;

  values.push(artistId);
  run(`UPDATE artists SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, values);
  return true;
}

function getAllArtists() {
  const artists = all(`
    SELECT a.*, (SELECT COUNT(*) FROM artworks aw WHERE aw.artist_id = a.id) as artwork_count
    FROM artists a
  `);
  return artists.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
}

function searchArtists(query) {
  const q = `%${query}%`;
  return all(`
    SELECT a.*, (SELECT COUNT(*) FROM artworks aw WHERE aw.artist_id = a.id) as artwork_count
    FROM artists a
    WHERE a.name LIKE ? OR a.nationality LIKE ?
    ORDER BY artwork_count DESC
  `, [q, q]);
}

function getArtistById(id) {
  const artist = get(`
    SELECT a.*, (SELECT COUNT(*) FROM artworks aw WHERE aw.artist_id = a.id) as artwork_count
    FROM artists a
    WHERE a.id = ?
  `, [id]);

  if (!artist) return null;

  const artworks = all(
    'SELECT * FROM artworks WHERE artist_id = ? ORDER BY created_at DESC',
    [id]
  );

  return { ...artist, artworks };
}

function createArtwork({ title, image_path, thumb_path, artist_id, type, year, note }) {
  run(
    'INSERT INTO artworks (title, image_path, thumb_path, artist_id, type, year, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [title || null, image_path, thumb_path, artist_id || null, type || 'Other', year || null, note || null]
  );
  const result = get('SELECT last_insert_rowid() as id');
  return result.id;
}

function applyArtworkSort(query, sort) {
  switch (sort) {
    case 'time_asc':  return query + ' ORDER BY year ASC, created_at DESC';
    case 'time_desc': return query + ' ORDER BY year DESC, created_at DESC';
    default:          return query + ' ORDER BY year DESC, created_at DESC';
  }
}

function appendCategoryFilter(query, params, category) {
  if (!category || category === 'All') return { query, params };
  if (category === 'Favorites') {
    return { query: query + ' AND aw.favorite = 1', params };
  }
  return { query: query + ' AND aw.type = ?', params: [...params, category] };
}

function getArtworksByArtist(artistId, category, sort) {
  let query = `
    SELECT aw.*, a.name as artist_name, a.nationality as artist_nationality
    FROM artworks aw
    LEFT JOIN artists a ON aw.artist_id = a.id
    WHERE aw.artist_id = ?
  `;
  let { query: q, params } = appendCategoryFilter(query, [artistId], category);
  return all(applyArtworkSort(q, sort), params);
}

function updateArtwork(artworkId, fields) {
  if (fields.artist_name && fields.artist_name.trim()) {
    const artist = createArtist({ name: fields.artist_name.trim() });
    fields.artist_id = artist.id;
    fields.artist_name = artist.name;
  } else if (fields.artist_id !== undefined) {
    if (fields.artist_id !== null) {
      const artist = get('SELECT name FROM artists WHERE id = ?', [fields.artist_id]);
      fields.artist_name = artist ? artist.name : null;
    } else {
      fields.artist_name = null;
    }
  }

  const allowed = ['title', 'type', 'year', 'note', 'favorite', 'artist_id', 'image_path', 'thumb_path'];
  const updates = [];
  const values = [];

  for (const key of allowed) {
    if (fields[key] !== undefined) {
      updates.push(`${key} = ?`);
      values.push(fields[key]);
    }
  }

  if (updates.length === 0) return { success: false, error: 'No valid fields to update' };

  values.push(artworkId);
  run(`UPDATE artworks SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, values);

  if (fields.tags && Array.isArray(fields.tags)) {
    run('DELETE FROM artwork_tags WHERE artwork_id = ?', [artworkId]);
    for (const tagName of fields.tags) {
      if (tagName && tagName.trim()) {
        const tag = getOrCreateTag(tagName.trim());
        linkArtworkTag(artworkId, tag.id);
      }
    }
  }

  return { success: true };
}

function getAllArtworks(category, sort) {
  let query = `
    SELECT aw.*, a.name as artist_name, a.nationality as artist_nationality
    FROM artworks aw
    LEFT JOIN artists a ON aw.artist_id = a.id
    WHERE 1=1
  `;
  let { query: q, params } = appendCategoryFilter(query, [], category);
  return all(applyArtworkSort(q, sort), params);
}

function searchArtworks(query) {
  const q = `%${query}%`;
  return all(`
    SELECT aw.*, a.name as artist_name, a.nationality as artist_nationality
    FROM artworks aw
    LEFT JOIN artists a ON aw.artist_id = a.id
    WHERE aw.title LIKE ? OR a.name LIKE ?
    ORDER BY aw.created_at DESC
    LIMIT 50
  `, [q, q]);
}

function getArtworkPaths(artworkId) {
  return get('SELECT image_path, thumb_path FROM artworks WHERE id = ?', [artworkId]);
}

function getArtworkForRename(artworkId) {
  return get(`
    SELECT aw.image_path, aw.thumb_path, aw.title, aw.year, a.name as artist_name
    FROM artworks aw
    LEFT JOIN artists a ON aw.artist_id = a.id
    WHERE aw.id = ?
  `, [artworkId]);
}

function deleteArtwork(artworkId) {
  const paths = getArtworkPaths(artworkId);
  run('DELETE FROM artwork_tags WHERE artwork_id = ?', [artworkId]);
  run('DELETE FROM artworks WHERE id = ?', [artworkId]);
  return paths;
}

function deleteArtist(artistId) {
  const artworkPaths = all('SELECT image_path, thumb_path FROM artworks WHERE artist_id = ?', [artistId]);
  const artworkIds = all('SELECT id FROM artworks WHERE artist_id = ?', [artistId]).map(r => r.id);
  for (const awId of artworkIds) {
    run('DELETE FROM artwork_tags WHERE artwork_id = ?', [awId]);
  }
  run('DELETE FROM artworks WHERE artist_id = ?', [artistId]);
  run('DELETE FROM artists WHERE id = ?', [artistId]);
  return artworkPaths;
}

function toggleFavorite(artworkId) {
  const row = get('SELECT favorite FROM artworks WHERE id = ?', [artworkId]);
  if (!row) return null;
  const next = row.favorite ? 0 : 1;
  run('UPDATE artworks SET favorite = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [next, artworkId]);
  return next;
}

function getOrCreateTag(name) {
  const existing = get('SELECT id FROM tags WHERE name = ?', [name]);
  if (existing) return existing;
  run('INSERT INTO tags (name) VALUES (?)', [name]);
  const result = get('SELECT last_insert_rowid() as id');
  return { id: result.id, name };
}

function linkArtworkTag(artworkId, tagId) {
  run('INSERT OR IGNORE INTO artwork_tags (artwork_id, tag_id) VALUES (?, ?)', [artworkId, tagId]);
}

function getArtworkTags(artworkId) {
  return all(`
    SELECT t.* FROM tags t
    JOIN artwork_tags at ON at.tag_id = t.id
    WHERE at.artwork_id = ?
  `, [artworkId]);
}

module.exports = {
  initDatabase,
  setDbPath,
  saveDatabase,
  getStats,
  createArtist,
  updateArtistAvatar,
  updateArtistPosition,
  updateArtist,
  getAllArtists,
  searchArtists,
  getArtistById,
  createArtwork,
  getArtworksByArtist,
  getAllArtworks,
  searchArtworks,
  updateArtwork,
  deleteArtwork,
  deleteArtist,
  toggleFavorite,
  getOrCreateTag,
  linkArtworkTag,
  getArtworkTags,
  getArtworkPaths,
  getArtworkForRename,
};
