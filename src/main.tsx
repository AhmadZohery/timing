import { MotionConfig } from 'framer-motion';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/plus-jakarta-sans/wght-italic.css';
import '@fontsource-variable/jetbrains-mono';
// Weight files include unicode-range per subset, so browsers download only the scripts actually rendered.
import '@fontsource/ibm-plex-sans-arabic/300.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import '@fontsource/amiri/400-italic.css';
import './index.css';
import App from './App.tsx';
import { initializeDatabaseSeed } from './db/db';
import { authService } from './services/authService';
import { LanguageProvider } from './i18n/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { scheduleOfflineWarmup } from './utils/offlineWarmup';
import { isNative } from './platform/native';

// Initialize zero-cloud IndexedDB seed data & master owner credentials
initializeDatabaseSeed()
  .then(() => authService.ensureDefaultOwnerAccount())
  .catch((err) => {
    console.error('Failed to initialize database seed:', err);
  });

// Clear any stale chunk-retry markers after 4 seconds of stable app boot
if (typeof window !== 'undefined' && window.sessionStorage) {
  setTimeout(() => {
    try {
      for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
        const key = window.sessionStorage.key(i);
        if (key && key.startsWith('midmar_chunk_retry_')) {
          window.sessionStorage.removeItem(key);
        }
      }
    } catch {}
  }, 4000);
}

// Register Service Worker for offline-first PWA & native notification icon/badge rendering (web only; native APK bundles assets & uses LocalNotifications)
if (
  !isNative() &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1')
) {
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    try {
      const reloadKey = 'midmar_sw_reloaded_v13';
      if (!window.sessionStorage.getItem(reloadKey)) {
        window.sessionStorage.setItem(reloadKey, '1');
        window.location.reload();
      }
    } catch {}
  });

  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL || './'}sw.js`;
    navigator.serviceWorker
      .register(swUrl)
      .then((reg) => {
        // Check for newer version on load
        reg.update().catch(() => {});
        // Re-check for updates whenever user returns to the tab or app
        window.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            reg.update().catch(() => {});
          }
        });
      })
      .catch((err) => {
        console.warn('Service Worker registration failed:', err);
      });
  });

  // Warm the SW cache with all lazy chunks after the first online visit (web PWA only).
  scheduleOfflineWarmup();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <LanguageProvider>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </LanguageProvider>
      </ThemeProvider>
    </MotionConfig>
  </StrictMode>
);
