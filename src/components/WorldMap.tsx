import { useState, useMemo, useCallback, useRef } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { useAPI } from '../hooks/useAPI';
import type { Artist } from '../types';
import { COUNTRIES, getCountryCode } from '../data/countries';
import { BORDER_PATHS, BORDER_ISO } from '../data/borderPaths';
import { COUNTRY_REGIONS } from '../data/countryRegions';
import { LAND_PATH } from '../data/landPath';

const MAP_W = 1000;
const MAP_H = 500;
const MIN_SCALE = 0.5;
const MAX_SCALE = 6;
const DOT_R = 1.6;
const COUNTRY_BY_CODE = new Map(COUNTRIES.map(c => [c.code, c]));

function dotRadius(count: number): number {
  return DOT_R * (1 + Math.log2(Math.max(1, count) + 1) * 0.22);
}

function project(lat: number, lng: number): [number, number] {
  const x = ((lng + 180) / 360) * MAP_W;
  const y = ((90 - lat) / 180) * MAP_H;
  return [x, y];
}

interface WorldMapProps {
  artists: Artist[];
  highlightedCountry: string | null;
  highlightedArtistId: number | null;
  onArtistClick: (artist: Artist) => void;
  onHoverArtist?: (artistId: number | null) => void;
  artistImages?: Record<number, string>;
}

function hashToUnit(id: number, salt: string): number {
  let h = id * 2654435761;
  for (let i = 0; i < salt.length; i++) {
    h = ((h << 5) - h + salt.charCodeAt(i)) | 0;
  }
  return ((h >>> 0) % 10000) / 10000;
}

// Vibrant palette — each artist gets a distinct color based on their ID
const DOT_PALETTE = [
  '#E53935', '#1E88E5', '#43A047', '#FB8C00', '#8E24AA',
  '#00ACC1', '#FFB300', '#3949AB', '#C0CA33', '#D81B60',
  '#039BE5', '#7CB342', '#F4511E', '#5E35B1', '#00897B',
  '#FF7043', '#1565C0', '#689F38', '#AD1457', '#0277BD',
  '#F9A825', '#4527A0', '#2E7D32', '#E64A19', '#283593',
  '#0097A7', '#6D4C41', '#558B2F', '#BF360C', '#4A148C',
];

function artistColor(artistId: number): string {
  return DOT_PALETTE[artistId % DOT_PALETTE.length];
}

// 5-level opacity based on artwork count
function opacityLevel(count: number): number {
  if (count <= 1) return 0.25;
  if (count <= 3) return 0.40;
  if (count <= 7) return 0.60;
  if (count <= 15) return 0.78;
  return 0.95;
}

export default function WorldMap({ artists, highlightedCountry, highlightedArtistId, onArtistClick, onHoverArtist, artistImages }: WorldMapProps) {
  const { t } = useI18n();
  const api = useAPI();
  const [tooltip, setTooltip] = useState<{ x: number; y: number; artist: Artist; image?: string } | null>(null);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const isPanning = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });
  const [draggingDotId, setDraggingDotId] = useState<number | null>(null);
  const [dotPositions, setDotPositions] = useState<Record<number, { x: number; y: number }>>({});
  const [persistedPositions, setPersistedPositions] = useState<Record<number, { x: number; y: number }>>({});
  const dragStartPos = useRef({ x: 0, y: 0 });
  const dragStartDot = useRef({ x: 0, y: 0 });
  const dotWasDragged = useRef(false);
  const mapWasPanned = useRef(false);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const svg = svgRef.current;
    if (!svg) return;

    const rect = svg.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const svgX = (mx / rect.width) * MAP_W;
    const svgY = (my / rect.height) * MAP_H;

    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    const newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * factor));

    const newTx = svgX - (svgX - translate.x) * (newScale / scale);
    const newTy = svgY - (svgY - translate.y) * (newScale / scale);

    setScale(newScale);
    setTranslate({ x: newTx, y: newTy });
  }, [scale, translate]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 0 && scale > 1) {
      isPanning.current = true;
      lastPos.current = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    }
  }, [scale]);

  const handleDoubleClick = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  const handleDotMouseDown = useCallback((e: React.MouseEvent, artistId: number, cx: number, cy: number) => {
    e.stopPropagation();
    e.preventDefault();
    dotWasDragged.current = false;
    setDraggingDotId(artistId);
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / (rect.width / MAP_W);
    const sy = (e.clientY - rect.top) / (rect.height / MAP_H);
    dragStartPos.current = { x: sx, y: sy };
    dragStartDot.current = { x: cx, y: cy };
    setDotPositions(prev => ({ ...prev, [artistId]: { x: cx, y: cy } }));
  }, []);

  const handleSvgMouseMove = useCallback((e: React.MouseEvent) => {
    if (draggingDotId == null) {
      if (isPanning.current) {
        const dx = e.clientX - lastPos.current.x;
        const dy = e.clientY - lastPos.current.y;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) mapWasPanned.current = true;
        const svg = svgRef.current;
        if (!svg) return;
        const rect = svg.getBoundingClientRect();
        const sx = (dx / rect.width) * MAP_W;
        const sy = (dy / rect.height) * MAP_H;
        setTranslate(prev => ({ x: prev.x + sx, y: prev.y + sy }));
        lastPos.current = { x: e.clientX, y: e.clientY };
      }
      return;
    }
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / (rect.width / MAP_W);
    const sy = (e.clientY - rect.top) / (rect.height / MAP_H);
    const dx = (sx - dragStartPos.current.x) / scale;
    const dy = (sy - dragStartPos.current.y) / scale;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) dotWasDragged.current = true;
    const newPos = { x: dragStartDot.current.x + dx, y: dragStartDot.current.y + dy };
    setDotPositions(prev => ({ ...prev, [draggingDotId]: newPos }));
  }, [draggingDotId]);

  const handleSvgMouseUp = useCallback(() => {
    if (draggingDotId != null && dotWasDragged.current) {
      const pos = dotPositions[draggingDotId];
      if (pos) {
        api.updateArtistPosition(draggingDotId, pos.x, pos.y);
        setPersistedPositions(prev => ({ ...prev, [draggingDotId]: pos }));
      }
    }
    setDraggingDotId(null);
    isPanning.current = false;
  }, [draggingDotId, dotPositions, api]);

  function consumeGestureFlags(): boolean {
    if (dotWasDragged.current) { dotWasDragged.current = false; return true; }
    if (mapWasPanned.current) { mapWasPanned.current = false; return true; }
    return false;
  }

  const handleDotClick = useCallback((e: React.MouseEvent, artist: Artist) => {
    e.stopPropagation();
    if (dotWasDragged.current) return;
    onArtistClick(artist);
  }, [onArtistClick]);

  const handleCountryClick = useCallback((e: React.MouseEvent, iso: string) => {
    e.stopPropagation();
    if (consumeGestureFlags()) return;
    setSelectedCountry(prev => prev === iso ? null : iso);
  }, []);

  const handleSvgClick = useCallback(() => {
    if (consumeGestureFlags()) return;
    setSelectedCountry(null);
  }, []);

  const dots = useMemo(() => {
    const result = artists
      .filter(artist => {
        if (!selectedCountry) return true;
        return getCountryCode(artist.nationality) === selectedCountry;
      })
      .map((artist) => {
      const code = getCountryCode(artist.nationality);
      const country = code ? COUNTRY_BY_CODE.get(code) : undefined;

      let cx: number;
      let cy: number;
      const persisted = persistedPositions[artist.id];
      if (persisted) {
        cx = persisted.x;
        cy = persisted.y;
      } else if (artist.map_x != null && artist.map_y != null) {
        cx = artist.map_x;
        cy = artist.map_y;
      } else if (country) {
        const [baseX, baseY] = project(country.lat, country.lng);
        const salt = code || artist.name;
        const angle = hashToUnit(artist.id, salt + 'a') * Math.PI * 2;
        const dist = hashToUnit(artist.id, salt + 'd') * 1.8;
        cx = baseX + Math.cos(angle) * dist;
        cy = baseY + Math.sin(angle) * dist * 0.45;
      } else {
        const angle = hashToUnit(artist.id, 'fallback') * Math.PI * 2;
        const dist = 80 + hashToUnit(artist.id, 'fbd') * 120;
        cx = MAP_W / 2 + Math.cos(angle) * dist;
        cy = MAP_H / 2 + Math.sin(angle) * dist * 0.55;
      }

      const dotOpacity = opacityLevel(artist.artwork_count);
      const dotR = dotRadius(artist.artwork_count);
      const fillColor = artistColor(artist.id);

      return { artist, code: code || '', cx, cy, fillColor, dotOpacity, dotR };
    });
    return result;
  }, [artists, persistedPositions, selectedCountry]);

  const countryElements = useMemo(() =>
    COUNTRY_REGIONS.map((c) => (
      <path
        key={c.iso}
        d={c.path}
        onClick={(e) => handleCountryClick(e, c.iso)}
        style={{ cursor: 'pointer' }}
      />
    )),
    [handleCountryClick]
  );

  const borderElements = useMemo(() =>
    BORDER_PATHS.map((d, i) => {
      const active = selectedCountry && BORDER_ISO[i]?.includes(selectedCountry);
      return <path key={i} d={d} opacity={selectedCountry ? (active ? 0.4 : 0.12) : 0.2} />;
    }),
    [selectedCountry]
  );

  const containerCursor = scale > 1 ? (isPanning.current ? 'grabbing' : 'grab') : 'default';

  return (
    <div className="world-map" style={{ cursor: containerCursor }}>
      <div className="world-map__svg-wrap">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          className="world-map__svg"
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleSvgMouseMove}
          onMouseUp={handleSvgMouseUp}
          onMouseLeave={handleSvgMouseUp}
          onDoubleClick={handleDoubleClick}
          onClick={handleSvgClick}
        >
          <g transform={`translate(${translate.x},${translate.y}) scale(${scale})`}>
            {/* Land fill — rendered inside SVG, perfectly aligned */}
            <path d={LAND_PATH} className="world-map__land-path" />
            {/* Clickable country regions */}
            <g fill="none" stroke="none" pointerEvents="all">
              {countryElements}
            </g>
            {/* Country borders — selected country edges highlighted */}
            <g fill="none" className="world-map__borders" strokeWidth="0.15">
              {borderElements}
            </g>
            {/* Dots */}
          {dots.map((d) => {
            const { artist, code, cx, cy, fillColor, dotOpacity, dotR } = d;
            const isHighlighted = highlightedArtistId === null && highlightedCountry === code;
            const isArtistHighlighted = highlightedArtistId === artist.id;
            const dimmed = (highlightedArtistId !== null && !isArtistHighlighted) || (highlightedCountry !== null && !isHighlighted);
            const isDragging = draggingDotId === artist.id;
            const pos = (isDragging && dotPositions[artist.id]) || { x: cx, y: cy };

            const scaleR = isArtistHighlighted ? dotR * 1.8 : isHighlighted ? dotR * 1.4 : dotR;
            const effectiveOpacity = isArtistHighlighted ? 1 : isHighlighted ? 1 : dimmed ? 0.1 : dotOpacity;

            return (
              <circle
                key={artist.id}
                cx={pos.x}
                cy={pos.y}
                r={scaleR}
                fill={fillColor}
                style={{
                  cursor: isDragging ? 'grabbing' : 'pointer',
                  opacity: effectiveOpacity,
                  transition: isDragging ? 'none' : 'opacity 300ms ease, r 150ms ease',
                }}
                onClick={(e) => handleDotClick(e, artist)}
                onMouseDown={(e) => handleDotMouseDown(e, artist.id, cx, cy)}
                onMouseEnter={() => {
                  if (draggingDotId != null) return;
                  const svg = svgRef.current;
                  if (!svg) return;
                  const svgRect = svg.getBoundingClientRect();
                  const mapEl = svg.closest('.world-map');
                  const mapRect = mapEl?.getBoundingClientRect();
                  // Dot visual center on screen, accounting for pan & zoom
                  const pos = (draggingDotId === artist.id && dotPositions[artist.id]) || { x: cx, y: cy };
                  const sx = (pos.x * scale + translate.x) * (svgRect.width / MAP_W);
                  const sy = (pos.y * scale + translate.y) * (svgRect.height / MAP_H);
                  // Relative to .world-map (tooltip position parent)
                  const x = sx + (svgRect.left - (mapRect?.left ?? svgRect.left));
                  const y = sy + (svgRect.top - (mapRect?.top ?? svgRect.top));
                  const image = artistImages?.[artist.id];
                  setTooltip({ x, y, artist, image });
                  onHoverArtist?.(artist.id);
                }}
                onMouseLeave={() => {
                  setTooltip(null);
                  onHoverArtist?.(null);
                }}
              />
            );
          })}
        </g>
      </svg>
      </div>

      {tooltip && (
        <div
          className="world-map__tooltip"
          style={{ left: tooltip.x + 14, top: tooltip.y - 20 }}
        >
          {tooltip.image && (
            <img className="world-map__tooltip-img" src={tooltip.image} alt="" />
          )}
          <span className="world-map__tooltip-name">{tooltip.artist.name}</span>
          {(tooltip.artist.birth_year || tooltip.artist.death_year) && (
            <span className="world-map__tooltip-years">
              {tooltip.artist.birth_year || '?'} - {tooltip.artist.death_year || '?'}
            </span>
          )}
          {tooltip.artist.nationality && (
            <span className="world-map__tooltip-nation">{tooltip.artist.nationality}</span>
          )}
        </div>
      )}

      <div className="world-map__zoom-controls">
        <button
          className="world-map__zoom-btn"
          onClick={() => {
            setScale(s => Math.min(MAX_SCALE, s * 1.3));
          }}
        >
          +
        </button>
        <span className="world-map__zoom-level">{Math.round(scale * 100)}%</span>
        <button
          className="world-map__zoom-btn"
          onClick={() => {
            setScale(s => Math.max(MIN_SCALE, s / 1.3));
          }}
        >
          −
        </button>
        <button
          className="world-map__zoom-btn world-map__zoom-btn--reset"
          onClick={() => { setScale(1); setTranslate({ x: 0, y: 0 }); }}
        >
          ↺
        </button>
      </div>
    </div>
  );
}
