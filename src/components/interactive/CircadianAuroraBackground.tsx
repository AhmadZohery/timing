import React, { useMemo, useSyncExternalStore } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { isNative } from '../../platform/native';

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

function subscribeMobileViewport(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', onStoreChange);
    return () => mql.removeEventListener('change', onStoreChange);
  }
  mql.addListener(onStoreChange);
  return () => mql.removeListener(onStoreChange);
}

function getMobileViewportSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  }
  return window.innerWidth < 768;
}

function getMobileViewportServerSnapshot(): boolean {
  return false;
}

export const CircadianAuroraBackground: React.FC = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const isMobileViewport = useSyncExternalStore(
    subscribeMobileViewport,
    getMobileViewportSnapshot,
    getMobileViewportServerSnapshot
  );
  const isLightweight = isNative() || isMobileViewport;

  const now = new Date();
  const currentHour = now.getHours() + now.getMinutes() / 60;

  // Compute living circadian color scheme
  const auroraTheme = useMemo(() => {
    // 1. Dawn / Fajr (04:30 - 07:30)
    if (currentHour >= 4.5 && currentHour < 7.5) {
      return {
        glow1: isDark ? 'rgba(245, 158, 11, 0.12)' : 'rgba(251, 191, 36, 0.20)', // Amber gold
        glow2: isDark ? 'rgba(244, 63, 94, 0.08)' : 'rgba(253, 164, 175, 0.25)',  // Dawn Rose
        glow3: isDark ? 'rgba(16, 185, 129, 0.07)' : 'rgba(110, 231, 183, 0.18)', // Morning emerald
      };
    }
    // 2. High-energy Morning Focus (07:30 - 12:30)
    if (currentHour >= 7.5 && currentHour < 12.5) {
      return {
        glow1: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(52, 211, 153, 0.22)', // Emerald energy
        glow2: isDark ? 'rgba(6, 182, 212, 0.09)' : 'rgba(103, 232, 249, 0.20)',  // Cyan focus
        glow3: isDark ? 'rgba(59, 130, 246, 0.06)' : 'rgba(147, 197, 253, 0.15)', // Day blue
      };
    }
    // 3. Midday Sun & Rest (12:30 - 16:30)
    if (currentHour >= 12.5 && currentHour < 16.5) {
      return {
        glow1: isDark ? 'rgba(20, 184, 166, 0.10)' : 'rgba(94, 234, 212, 0.20)', // Teal
        glow2: isDark ? 'rgba(234, 179, 8, 0.08)' : 'rgba(253, 224, 71, 0.18)',   // Sunlight
        glow3: isDark ? 'rgba(16, 185, 129, 0.07)' : 'rgba(167, 243, 208, 0.18)', // Mint
      };
    }
    // 4. Sunset / Maghrib Reflection (16:30 - 19:30)
    if (currentHour >= 16.5 && currentHour < 19.5) {
      return {
        glow1: isDark ? 'rgba(249, 115, 22, 0.10)' : 'rgba(253, 186, 116, 0.22)', // Sunset Orange
        glow2: isDark ? 'rgba(168, 85, 247, 0.08)' : 'rgba(216, 180, 254, 0.20)', // Twilight Purple
        glow3: isDark ? 'rgba(244, 63, 94, 0.07)' : 'rgba(251, 113, 133, 0.18)',  // Rose
      };
    }
    // 5. Twilight Wind-Down (19:30 - 21:00)
    if (currentHour >= 19.5 && currentHour < 21.0) {
      return {
        glow1: isDark ? 'rgba(180, 83, 9, 0.10)' : 'rgba(251, 191, 36, 0.18)',   // Warm amber
        glow2: isDark ? 'rgba(120, 53, 15, 0.08)' : 'rgba(245, 158, 11, 0.15)',  // Candle ochre
        glow3: isDark ? 'rgba(69, 26, 3, 0.06)' : 'rgba(252, 211, 77, 0.12)',   // Soft twilight
      };
    }
    // 6. Night / Post-Isha & Deep Sleep Recovery (21:00 - 04:30)
    // Melatonin preservation: Zero blue/cyan light (>600nm warm amber & deep hearth tones)
    return {
      glow1: isDark ? 'rgba(217, 119, 6, 0.08)' : 'rgba(245, 158, 11, 0.15)',  // Melatonin-safe Amber (>600nm)
      glow2: isDark ? 'rgba(146, 64, 14, 0.06)' : 'rgba(217, 119, 6, 0.12)',   // Deep ochre
      glow3: isDark ? 'rgba(80, 30, 5, 0.05)' : 'rgba(253, 230, 138, 0.10)',   // Warm ember
    };
  }, [currentHour, isDark]);

  // Mobile (<768px) & Capacitor native WebView: zero blur layers, zero infinite animations.
  if (isLightweight) {
    return (
      <div
        aria-hidden="true"
        data-aurora-mode="static"
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none contain-strict"
        style={{
          backgroundImage: [
            `radial-gradient(68% 42% at 12% 0%, ${auroraTheme.glow1} 0%, transparent 72%)`,
            `radial-gradient(62% 40% at 92% 28%, ${auroraTheme.glow2} 0%, transparent 72%)`,
            `radial-gradient(70% 38% at 48% 96%, ${auroraTheme.glow3} 0%, transparent 74%)`,
          ].join(', '),
        }}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      data-aurora-mode="orbs"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden transition-colors duration-1000 select-none contain-strict transform-gpu"
    >
      {/* Desktop Ambient Aurora Orbs (md+ web only) */}
      <div
        className="hidden md:block absolute -top-32 -start-32 w-[32rem] h-[32rem] rounded-full blur-3xl opacity-70 transition-all duration-1000 transform-gpu will-change-transform motion-safe:animate-pulse"
        style={{
          background: `radial-gradient(circle, ${auroraTheme.glow1} 0%, transparent 70%)`,
          animationDuration: '10s',
        }}
      />
      <div
        className="hidden md:block absolute top-1/4 -end-32 w-[28rem] h-[28rem] rounded-full blur-3xl opacity-60 transition-all duration-1000 transform-gpu will-change-transform motion-safe:animate-pulse"
        style={{
          background: `radial-gradient(circle, ${auroraTheme.glow2} 0%, transparent 70%)`,
          animationDuration: '12s',
        }}
      />
      <div
        className="hidden md:block absolute bottom-10 start-1/3 w-[30rem] h-[30rem] rounded-full blur-3xl opacity-50 transition-all duration-1000 transform-gpu will-change-transform motion-safe:animate-pulse"
        style={{
          background: `radial-gradient(circle, ${auroraTheme.glow3} 0%, transparent 70%)`,
          animationDuration: '14s',
        }}
      />
    </div>
  );
};
