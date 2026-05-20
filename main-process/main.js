const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const sharp = require('sharp');
const { initDatabase, setDbPath, saveDatabase, getStats, searchArtists, getArtistById, getArtworksByArtist, getAllArtworks, searchArtworks, updateArtwork, createArtwork, createArtist, getOrCreateTag, linkArtworkTag, getAllArtists, updateArtistAvatar, updateArtistPosition, updateArtist, deleteArtwork, deleteArtist, toggleFavorite, getArtworkPaths, getArtworkForRename } = require('../db/database');

// Access electron modules without top-level destructuring of `app`
// to avoid Electron 33 + Node 20 compatibility issues.
const electron = require('electron');
function getApp() { return electron.app; }

const isDev = process.defaultApp !== undefined || process.execPath.includes('node_modules\\electron\\');

function getBasePath() {
  return isDev ? path.join(__dirname, '..') : getApp().getPath('userData');
}

const STORAGE_ARTWORKS = path.join(getBasePath(), 'storage', 'artworks');
const STORAGE_THUMBS = path.join(getBasePath(), 'storage', 'thumbs');
const STORAGE_AVATARS = path.join(getBasePath(), 'storage', 'avatars');
const DB_PATH = path.join(getBasePath(), 'db', 'art-atlas.db');
const LOGS_DIR = path.join(getBasePath(), 'logs');

function ensureDirectories() {
  [STORAGE_ARTWORKS, STORAGE_THUMBS, STORAGE_AVATARS, path.dirname(DB_PATH), LOGS_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
}

const THUMB_MAX = 400;
const THUMB_QUALITY = 80;

async function createThumbnail(sourcePath, destPath) {
  try {
    const metadata = await sharp(sourcePath).metadata();
    const { width, height } = metadata;
    if (width <= THUMB_MAX && height <= THUMB_MAX) {
      // Already small enough, just re-encode as JPEG
      await sharp(sourcePath).jpeg({ quality: THUMB_QUALITY }).toFile(destPath);
    } else {
      await sharp(sourcePath)
        .resize(THUMB_MAX, THUMB_MAX, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: THUMB_QUALITY })
        .toFile(destPath);
    }
  } catch (_err) {
    // sharp fallback: use Electron nativeImage
    try {
      const img = electron.nativeImage.createFromPath(sourcePath);
      if (!img.isEmpty()) {
        const size = img.getSize();
        if (size.width > THUMB_MAX || size.height > THUMB_MAX) {
          const aspect = size.width / size.height;
          const nw = aspect >= 1 ? THUMB_MAX : Math.round(THUMB_MAX * aspect);
          const nh = aspect >= 1 ? Math.round(THUMB_MAX / aspect) : THUMB_MAX;
          img.resize({ width: nw, height: nh, quality: 'good' });
        }
        fs.writeFileSync(destPath, img.toJPEG(THUMB_QUALITY));
      } else {
        fs.copyFileSync(sourcePath, destPath);
      }
    } catch (_e2) {
      fs.copyFileSync(sourcePath, destPath);
    }
  }
}

function sanitizeFilename(name) {
  return name.replace(/[<>:"/\\|?*]/g, '-').replace(/\s+/g, ' ').trim();
}

function buildArtworkFilename(title, artistName, year, ext) {
  const t = sanitizeFilename(title || 'Untitled');
  const a = sanitizeFilename(artistName || 'Unknown');
  const y = year ? String(year) : 'Unknown';
  return `${t}-${a}-${y}${ext}`;
}

function renameToSafePath(dir, desiredName) {
  let name = desiredName;
  let destPath = path.join(dir, name);
  if (!fs.existsSync(destPath)) return destPath;
  const ext = path.extname(name);
  const base = name.slice(0, -ext.length);
  let counter = 1;
  do {
    name = `${base} (${counter})${ext}`;
    destPath = path.join(dir, name);
    counter++;
  } while (fs.existsSync(destPath));
  return destPath;
}

function deleteFileIfExists(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (_) { /* ignore */ }
}

let mainWindow = null;

function createWindow() {
  mainWindow = new electron.BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1000,
    minHeight: 700,
    frame: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
    },
    backgroundColor: '#f8f8f8',
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window-state-changed', { maximized: true });
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window-state-changed', { maximized: false });
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function setupIPC() {
  electron.ipcMain.handle('getStats', () => {
    try {
      return getStats();
    } catch (err) {
      return { artworks: 0, artists: 0, countries: 0 };
    }
  });

  electron.ipcMain.handle('searchArtists', (_event, query) => {
    if (!query || query.trim() === '') return [];
    return searchArtists(query);
  });

  electron.ipcMain.handle('getAllArtists', () => {
    return getAllArtists();
  });

  electron.ipcMain.handle('getArtistById', (_event, id) => {
    return getArtistById(id);
  });

  electron.ipcMain.handle('getArtworksByArtist', (_event, artistId, category, sort) => {
    return getArtworksByArtist(artistId, category, sort);
  });

  electron.ipcMain.handle('getAllArtworks', (_event, category, sort) => {
    return getAllArtworks(category, sort);
  });

  electron.ipcMain.handle('searchArtworks', (_event, query) => {
    if (!query || query.trim() === '') return [];
    return searchArtworks(query);
  });

  electron.ipcMain.handle('updateArtwork', (_event, artworkId, fields) => {
    // Get old file info before update for potential rename
    const oldInfo = getArtworkForRename(artworkId);
    const result = updateArtwork(artworkId, fields);
    saveDatabase();

    // Rename files if title/artist/year changed
    if (result.success && oldInfo && oldInfo.image_path) {
      const newTitle = fields.title !== undefined ? fields.title : oldInfo.title;
      const newArtistName = fields.artist_name !== undefined ? fields.artist_name : oldInfo.artist_name;
      const newYear = fields.year !== undefined ? fields.year : oldInfo.year;

      if (
        fields.title !== undefined ||
        fields.artist_name !== undefined ||
        fields.year !== undefined
      ) {
        const ext = path.extname(oldInfo.image_path);
        const newName = buildArtworkFilename(newTitle, newArtistName, newYear, ext);
        const newImagePath = renameToSafePath(STORAGE_ARTWORKS, newName);
        const finalName = path.basename(newImagePath);
        const thumbBase = finalName.slice(0, -ext.length);
        const newThumbPath = renameToSafePath(STORAGE_THUMBS, thumbBase + '.jpg');

        let updatedImage = oldInfo.image_path;
        let updatedThumb = oldInfo.thumb_path;
        try { fs.renameSync(oldInfo.image_path, newImagePath); updatedImage = newImagePath; } catch (_) { /* keep old */ }
        try { fs.renameSync(oldInfo.thumb_path, newThumbPath); updatedThumb = newThumbPath; } catch (_) { /* keep old */ }

        if (updatedImage !== oldInfo.image_path || updatedThumb !== oldInfo.thumb_path) {
          updateArtwork(artworkId, { image_path: updatedImage, thumb_path: updatedThumb });
          saveDatabase();
        }
      }
    }

    return result;
  });

  electron.ipcMain.handle('selectFiles', async () => {
    const result = await electron.dialog.showOpenDialog(mainWindow, {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
    });
    if (result.canceled) return [];
    return result.filePaths;
  });

  electron.ipcMain.handle('uploadArtwork', async (_event, filePaths) => {
    const results = [];
    for (const filePath of filePaths) {
      try {
        const ext = path.extname(filePath);
        const fileName = `${uuidv4()}${ext}`;
        const destPath = path.join(STORAGE_ARTWORKS, fileName);
        const thumbName = `${uuidv4()}.jpg`;
        const thumbPath = path.join(STORAGE_THUMBS, thumbName);

        fs.copyFileSync(filePath, destPath);
        await createThumbnail(filePath, thumbPath);

        results.push({
          imagePath: destPath,
          thumbPath,
        });
      } catch (err) {
        results.push({
          error: err.message,
          filePath,
        });
      }
    }
    return results;
  });

  electron.ipcMain.handle('saveArtwork', async (_event, data) => {
    try {
      let artistId = null;
      let artistName = data.artistName || '';
      if (artistName.trim()) {
        const artist = createArtist({
          name: artistName.trim(),
          nationality: data.country || null,
        });
        artistId = artist.id;
        artistName = artist.name;
      }

      let imagePath = data.imagePath;
      let thumbPath = data.thumbPath;

      const artworkId = createArtwork({
        title: data.title || null,
        image_path: imagePath,
        thumb_path: thumbPath,
        artist_id: artistId,
        type: data.type || 'Other',
        year: data.year || null,
        note: data.notes || null,
      });

      // Rename files from UUID to readable names: Title-Artist-Year.ext
      const ext = path.extname(imagePath);
      const newName = buildArtworkFilename(data.title, artistName, data.year, ext);
      const newImagePath = renameToSafePath(STORAGE_ARTWORKS, newName);
      const finalName = path.basename(newImagePath);
      const thumbBase = finalName.slice(0, -ext.length);
      const newThumbPath = renameToSafePath(STORAGE_THUMBS, thumbBase + '.jpg');

      try { fs.renameSync(imagePath, newImagePath); } catch (_) { /* keep original */ }
      try { fs.renameSync(thumbPath, newThumbPath); } catch (_) { /* keep original */ }

      // Update DB with the new readable paths
      imagePath = fs.existsSync(newImagePath) ? newImagePath : imagePath;
      thumbPath = fs.existsSync(newThumbPath) ? newThumbPath : thumbPath;
      updateArtwork(artworkId, { image_path: imagePath, thumb_path: thumbPath });

      if (data.tags && Array.isArray(data.tags)) {
        for (const tagName of data.tags) {
          if (tagName && tagName.trim()) {
            const tag = getOrCreateTag(tagName.trim());
            linkArtworkTag(artworkId, tag.id);
          }
        }
      }

      saveDatabase();
      return { success: true, artworkId, imagePath: newImagePath, thumbPath: newThumbPath };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // Artist avatar
  electron.ipcMain.handle('selectAvatarFile', async () => {
    const result = await electron.dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  electron.ipcMain.handle('updateArtistAvatar', async (_event, artistId, sourcePath) => {
    try {
      const ext = path.extname(sourcePath);
      const fileName = `avatar_${artistId}_${Date.now()}${ext}`;
      const destPath = path.join(STORAGE_AVATARS, fileName);
      fs.copyFileSync(sourcePath, destPath);
      updateArtistAvatar(artistId, destPath);
      saveDatabase();
      return { success: true, avatarPath: destPath };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  electron.ipcMain.handle('updateArtistPosition', async (_event, artistId, mapX, mapY) => {
    try {
      updateArtistPosition(artistId, mapX, mapY);
      saveDatabase();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  electron.ipcMain.handle('updateArtist', async (_event, artistId, fields) => {
    try {
      const ok = updateArtist(artistId, fields);
      saveDatabase();
      return { success: ok };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  electron.ipcMain.handle('deleteArtwork', async (_event, artworkId) => {
    try {
      const paths = deleteArtwork(artworkId);
      saveDatabase();
      if (paths) {
        deleteFileIfExists(paths.image_path);
        deleteFileIfExists(paths.thumb_path);
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  electron.ipcMain.handle('deleteArtist', async (_event, artistId) => {
    try {
      const artworkPaths = deleteArtist(artistId);
      saveDatabase();
      if (artworkPaths && Array.isArray(artworkPaths)) {
        for (const p of artworkPaths) {
          deleteFileIfExists(p.image_path);
          deleteFileIfExists(p.thumb_path);
        }
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  electron.ipcMain.handle('toggleFavorite', async (_event, artworkId) => {
    try {
      const result = toggleFavorite(artworkId);
      saveDatabase();
      return { success: true, favorite: result };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // Data export/import
  electron.ipcMain.handle('exportData', async () => {
    try {
      const result = await electron.dialog.showSaveDialog(mainWindow, {
        title: 'Export Data',
        defaultPath: `art-atlas-backup-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`,
        properties: ['createDirectory'],
      });
      if (result.canceled || !result.filePath) return { success: false, canceled: true };

      const dest = result.filePath;
      if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });

      const dbSrc = DB_PATH;
      if (fs.existsSync(dbSrc)) {
        fs.copyFileSync(dbSrc, path.join(dest, path.basename(dbSrc)));
      }

      const storageDirs = ['artworks', 'thumbs', 'avatars'];
      const storageSrcBase = path.join(getBasePath(), 'storage');
      for (const dir of storageDirs) {
        const srcDir = path.join(storageSrcBase, dir);
        const dstDir = path.join(dest, dir);
        if (fs.existsSync(srcDir)) {
          fs.cpSync(srcDir, dstDir, { recursive: true });
        }
      }

      return { success: true, path: dest };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  electron.ipcMain.handle('importData', async () => {
    try {
      const result = await electron.dialog.showOpenDialog(mainWindow, {
        title: 'Import Data',
        properties: ['openDirectory'],
      });
      if (result.canceled || result.filePaths.length === 0) return { success: false, canceled: true };

      const src = result.filePaths[0];
      const dbFile = path.join(src, 'art-atlas.db');
      if (!fs.existsSync(dbFile)) {
        return { success: false, error: 'Invalid backup folder: no art-atlas.db found' };
      }

      if (fs.existsSync(DB_PATH)) fs.copyFileSync(dbFile, DB_PATH);

      const storageDirs = ['artworks', 'thumbs', 'avatars'];
      const storageDstBase = path.join(getBasePath(), 'storage');
      for (const dir of storageDirs) {
        const srcDir = path.join(src, dir);
        const dstDir = path.join(storageDstBase, dir);
        if (fs.existsSync(srcDir)) {
          if (fs.existsSync(dstDir)) fs.rmSync(dstDir, { recursive: true, force: true });
          fs.cpSync(srcDir, dstDir, { recursive: true });
        }
      }

      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  electron.ipcMain.handle('saveImageFile', async (_event, sourcePath) => {
    try {
      const ext = path.extname(sourcePath);
      const defaultName = path.basename(sourcePath);
      const result = await electron.dialog.showSaveDialog(mainWindow, {
        title: 'Save Image',
        defaultPath: defaultName,
        filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
      });
      if (result.canceled || !result.filePath) return { success: false, canceled: true };
      fs.copyFileSync(sourcePath, result.filePath);
      return { success: true, path: result.filePath };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  electron.ipcMain.handle('openFileLocation', async (_event, filePath) => {
    try {
      electron.shell.showItemInFolder(filePath);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  electron.ipcMain.handle('openDataFolder', async () => {
    const basePath = getBasePath();
    electron.shell.openPath(basePath);
  });

  // Window controls
  electron.ipcMain.handle('window-minimize', () => {
    mainWindow?.minimize();
  });

  electron.ipcMain.handle('window-close', () => {
    mainWindow?.close();
  });

  electron.ipcMain.handle('window-maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });

  electron.ipcMain.handle('window-is-maximized', () => {
    return mainWindow?.isMaximized() ?? false;
  });

  electron.ipcMain.handle('window-toggle-ontop', () => {
    const current = mainWindow?.isAlwaysOnTop() ?? false;
    mainWindow?.setAlwaysOnTop(!current);
    return !current;
  });

  electron.ipcMain.handle('window-is-ontop', () => {
    return mainWindow?.isAlwaysOnTop() ?? false;
  });
}

setImmediate(() => {
  const app = getApp();

  app.whenReady().then(async () => {
    // Register custom protocol for local image files (works in dev & prod)
    electron.protocol.handle('atlas', (request) => {
      const filePath = decodeURIComponent(request.url.slice('atlas://files/'.length));
      const normalized = process.platform === 'win32' ? filePath.replace(/\//g, '\\') : filePath;
      try {
        const data = fs.readFileSync(normalized);
        const ext = path.extname(normalized).toLowerCase();
        const mimeMap = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };
        const mimeType = mimeMap[ext] || 'application/octet-stream';
        return new Response(data, { headers: { 'content-type': mimeType } });
      } catch {
        return new Response('', { status: 404 });
      }
    });

    ensureDirectories();
    await initDatabase(DB_PATH);
    setDbPath(DB_PATH);
    setupIPC();
    createWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    if (electron.BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
