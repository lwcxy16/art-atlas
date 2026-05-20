const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('artAtlasAPI', {
  getStats: () => ipcRenderer.invoke('getStats'),
  searchArtists: (query) => ipcRenderer.invoke('searchArtists', query),
  getAllArtists: () => ipcRenderer.invoke('getAllArtists'),
  getArtistById: (id) => ipcRenderer.invoke('getArtistById', id),
  getArtworksByArtist: (artistId, category, sort) =>
    ipcRenderer.invoke('getArtworksByArtist', artistId, category, sort),
  getAllArtworks: (category, sort) =>
    ipcRenderer.invoke('getAllArtworks', category, sort),
  searchArtworks: (query) =>
    ipcRenderer.invoke('searchArtworks', query),
  updateArtwork: (artworkId, fields) =>
    ipcRenderer.invoke('updateArtwork', artworkId, fields),
  selectFiles: () => ipcRenderer.invoke('selectFiles'),
  uploadArtwork: (filePaths) => ipcRenderer.invoke('uploadArtwork', filePaths),
  saveArtwork: (data) => ipcRenderer.invoke('saveArtwork', data),
  selectAvatarFile: () => ipcRenderer.invoke('selectAvatarFile'),
  updateArtistAvatar: (artistId, sourcePath) => ipcRenderer.invoke('updateArtistAvatar', artistId, sourcePath),
  updateArtistPosition: (artistId, mapX, mapY) => ipcRenderer.invoke('updateArtistPosition', artistId, mapX, mapY),
  updateArtist: (artistId, fields) => ipcRenderer.invoke('updateArtist', artistId, fields),
  deleteArtwork: (artworkId) => ipcRenderer.invoke('deleteArtwork', artworkId),
  deleteArtist: (artistId) => ipcRenderer.invoke('deleteArtist', artistId),
  toggleFavorite: (artworkId) => ipcRenderer.invoke('toggleFavorite', artworkId),
  exportData: () => ipcRenderer.invoke('exportData'),
  importData: () => ipcRenderer.invoke('importData'),
  saveImageFile: (sourcePath) => ipcRenderer.invoke('saveImageFile', sourcePath),
  openFileLocation: (filePath) => ipcRenderer.invoke('openFileLocation', filePath),
  openDataFolder: () => ipcRenderer.invoke('openDataFolder'),
});

contextBridge.exposeInMainWorld('windowControls', {
  minimize: () => ipcRenderer.invoke('window-minimize'),
  close: () => ipcRenderer.invoke('window-close'),
  toggleMaximize: () => ipcRenderer.invoke('window-maximize'),
  isMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  toggleAlwaysOnTop: () => ipcRenderer.invoke('window-toggle-ontop'),
  isAlwaysOnTop: () => ipcRenderer.invoke('window-is-ontop'),
  onStateChanged: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('window-state-changed', handler);
    return () => ipcRenderer.removeListener('window-state-changed', handler);
  },
});
