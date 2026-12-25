import React, { useEffect, useRef, useState } from 'react';
import createGlobe, { type Globe } from 'cobe';

/** Makkah al-Mukarramah (Holy Kaaba) coordinates. */
const MECCA_COORDS: [number, number] = [21.4225, 39.8262];

export interface QiblaGlobeProps {
  /** User city latitude. */
  latitude: number;
  /** User city longitude. */
  longitude: number;
  /** Square canvas size in CSS pixels. */
  size?: number;
  /** Visual mode matching Midmar surfaces. */
  dark?: boolean;
  className?: string;
}

function latLngToAngles(lat: number, lng: number): { phi: number; theta: number } {
  const theta = (lat * Math.PI) / 180;
  const phi = Math.PI * 1.5 - (lng * Math.PI) / 180;
  return { phi, theta: Math.max(-0.9, Math.min(0.9, theta * 0.65)) };
}

/**
 * Lightweight (~6 KB) WebGL 3D globe powered by COBE v2.
 * Renders a golden-emerald geodesic arc connecting the user's location directly
 * to Makkah (Kaaba). Clamps devicePixelRatio to 2 for mobile battery efficiency,
 * honors prefers-reduced-motion, and degrades gracefully if WebGL is unavailable.
 */
export const QiblaGlobe: React.FC<QiblaGlobeProps> = ({
  latitude,
  longitude,
  size = 188,
  dark = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const globeRef = useRef<Globe | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const safeLat = Number.isFinite(latitude) ? latitude : MECCA_COORDS[0];
  const safeLng = Number.isFinite(longitude) ? longitude : MECCA_COORDS[1];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const midLat = (safeLat + MECCA_COORDS[0]) / 2;
    const midLng = (safeLng + MECCA_COORDS[1]) / 2;
    const target = latLngToAngles(midLat, midLng);
    let currentPhi = target.phi;
    let rafId = 0;

    try {
      const globe = createGlobe(canvas, {
        devicePixelRatio: dpr,
        width: size * dpr,
        height: size * dpr,
        phi: currentPhi,
        theta: target.theta,
        dark: dark ? 1 : 0,
        diffuse: 1.2,
        mapSamples: 9000,
        mapBrightness: dark ? 5 : 2.5,
        baseColor: dark ? [0.08, 0.14, 0.12] : [0.92, 0.96, 0.93],
        markerColor: [0.12, 0.72, 0.08],
        glowColor: dark ? [0.08, 0.32, 0.24] : [0.74, 0.91, 0.76],
        markers: [
          { location: MECCA_COORDS, size: 0.08, color: [0.96, 0.62, 0.04], id: 'mecca' },
          { location: [safeLat, safeLng], size: 0.06, color: [0.12, 0.72, 0.08], id: 'user' },
        ],
        arcs: [
          {
            from: [safeLat, safeLng],
            to: MECCA_COORDS,
            color: [0.96, 0.62, 0.04],
            id: 'qibla',
          },
        ],
        arcColor: [0.96, 0.62, 0.04],
        arcWidth: 0.6,
        arcHeight: 0.28,
      });
      globeRef.current = globe;

      if (!reducedMotion) {
        const tick = () => {
          currentPhi += 0.0022;
          globe.update({ phi: currentPhi, theta: target.theta });
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      }
    } catch {
      queueMicrotask(() => setWebglFailed(true));
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      globeRef.current?.destroy();
      globeRef.current = null;
    };
  }, [safeLat, safeLng, size, dark]);

  if (webglFailed) {
    return null;
  }

  return (
    <div
      className={`relative mx-auto flex items-center justify-center rounded-full overflow-hidden ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size, contain: 'layout paint size' }}
      />
    </div>
  );
};
