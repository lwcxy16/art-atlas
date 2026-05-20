import { useState, useRef, useCallback, useEffect } from 'react';

interface TimelineSliderProps {
  min: number;
  max: number;
  start: number;
  end: number;
  onChange: (start: number, end: number) => void;
}

// Piecewise linear scale with three density tiers:
//   Prehistoric (-28000 to -500): 3500 years per unit (~13% of track, most compressed)
//   Classical   (-500 to 1400):   150 years per unit  (~21% of track)
//   Modern      (1400 to 2100):    18 years per unit  (~65% of track, most detail)
const B1 = -500;
const B2 = 1400;
const MAX_YEAR = 2100;
const MIN_YEAR = -28000;

const S1_YEARS = B1 - MIN_YEAR;   // 27500
const S2_YEARS = B2 - B1;         // 1900
const S3_YEARS = MAX_YEAR - B2;   // 700

const S1_UNITS = S1_YEARS / 3500;  // 7.857
const S2_UNITS = S2_YEARS / 150;   // 12.667
const S3_UNITS = S3_YEARS / 18;    // 38.889
const TOTAL_UNITS = S1_UNITS + S2_UNITS + S3_UNITS;  // ~59.413

const F1 = S1_UNITS / TOTAL_UNITS;         // ~0.132 — prehistoric segment end
const F2 = F1 + S2_UNITS / TOTAL_UNITS;    // ~0.346 — classical segment end

function yearToFraction(y: number): number {
  if (y <= B1) {
    return ((y - MIN_YEAR) / S1_YEARS) * F1;
  } else if (y <= B2) {
    return F1 + ((y - B1) / S2_YEARS) * (F2 - F1);
  } else {
    return F2 + ((y - B2) / S3_YEARS) * (1 - F2);
  }
}

// Returns continuous (non-rounded) value during drag for smoothness
function fractionToYear(f: number, round: boolean): number {
  let raw: number;
  if (f <= F1) {
    raw = MIN_YEAR + (f / F1) * S1_YEARS;
  } else if (f <= F2) {
    raw = B1 + ((f - F1) / (F2 - F1)) * S2_YEARS;
  } else {
    raw = B2 + ((f - F2) / (1 - F2)) * S3_YEARS;
  }
  return round ? Math.round(raw) : raw;
}

export default function TimelineSlider({ min, max, start, end, onChange }: TimelineSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<'start' | 'end' | null>(null);
  const rafRef = useRef<number>(0);
  const [localStart, setLocalStart] = useState(start);
  const [localEnd, setLocalEnd] = useState(end);
  // Continuous (non-rounded) values for smooth dragging
  const localStartRaw = useRef(start);
  const localEndRaw = useRef(end);

  useEffect(() => {
    if (!dragging.current) {
      setLocalStart(start);
      setLocalEnd(end);
      localStartRaw.current = start;
      localEndRaw.current = end;
    }
  }, [start, end]);

  const fractionFromEvent = useCallback((e: MouseEvent): number => {
    const track = trackRef.current;
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  }, []);

  const handleThumbDown = useCallback(
    (thumb: 'start' | 'end') => (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragging.current = thumb;
    },
    [],
  );

  // Global mouse move for smooth tracking (avoids React event pooling issues)
  useEffect(() => {
    function onMove(e: MouseEvent) {
      if (!dragging.current) return;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const f = fractionFromEvent(e);
        const year = fractionToYear(f, false);
        if (dragging.current === 'start') {
          const v = Math.min(year, localEndRaw.current - 1);
          localStartRaw.current = v;
          setLocalStart(Math.round(v));
        } else {
          const v = Math.max(year, localStartRaw.current + 1);
          localEndRaw.current = v;
          setLocalEnd(Math.round(v));
        }
      });
    }

    function onUp() {
      if (!dragging.current) return;
      dragging.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      onChange(Math.round(localStartRaw.current), Math.round(localEndRaw.current));
    }

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [fractionFromEvent, onChange]);

  const handleDoubleClick = useCallback(() => {
    localStartRaw.current = min;
    localEndRaw.current = max;
    setLocalStart(min);
    setLocalEnd(max);
    onChange(min, max);
  }, [min, max, onChange]);

  const startPct = yearToFraction(localStart) * 100;
  const endPct = yearToFraction(localEnd) * 100;
  const labelsOverlap = (endPct - startPct) < 15;

  const formatYear = (y: number) => {
    if (y < 0) return `${Math.abs(y)} BCE`;
    return `${y}`;
  };

  return (
    <div className="timeline-slider">
      <div
        className="timeline-slider__track"
        ref={trackRef}
        onDoubleClick={handleDoubleClick}
      >
        <div
          className="timeline-slider__range"
          style={{ left: `${startPct}%`, width: `${endPct - startPct}%` }}
        />
        <div
          className="timeline-slider__thumb"
          style={{ left: `${startPct}%` }}
          onMouseDown={handleThumbDown('start')}
        >
          <span className={`timeline-slider__label${labelsOverlap ? ' timeline-slider__label--below' : ''}`}>
            {formatYear(localStart)}
          </span>
        </div>
        <div
          className="timeline-slider__thumb"
          style={{ left: `${endPct}%` }}
          onMouseDown={handleThumbDown('end')}
        >
          <span className="timeline-slider__label">{formatYear(localEnd)}</span>
        </div>
      </div>
    </div>
  );
}
