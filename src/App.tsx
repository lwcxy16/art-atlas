import { Routes, Route } from 'react-router-dom';
import TitleBar from './components/TitleBar';
import MapHome from './pages/MapHome';
import ArtistGallery from './pages/ArtistGallery';
import AllArtworks from './pages/AllArtworks';
import './App.css';

function App() {
  return (
    <div className="app">
      <TitleBar />
      <Routes>
        <Route path="/" element={<MapHome />} />
        <Route path="/artist/:id" element={<ArtistGallery />} />
        <Route path="/artworks" element={<AllArtworks />} />
      </Routes>
    </div>
  );
}

export default App;
