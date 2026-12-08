import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ErrorBoundary } from './components/ErrorBoundary';
import { testFirestoreConnection } from './lib/firebase';

function cleanupLegacyAdStateAndRefreshSW(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const obsoleteKeys = [
        'djouma_foot_ad_consent_v1',
        'djouma_foot_admob_rewards_v1',
        'djouma_foot_app_open_last_v1',
      ];
      for (const k of obsoleteKeys) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage access errors in restricted modes
  }

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      let reloaded = false;
      const onControllerChange = () => {
        if (reloaded) return;
        const alreadyReloaded =
          typeof window !== 'undefined' &&
          window.sessionStorage?.getItem('djouma_sw_refreshed') === '1';
        if (!alreadyReloaded) {
          reloaded = true;
          try {
            window.sessionStorage?.setItem('djouma_sw_refreshed', '1');
          } catch {
            // ignore
          }
          window.location.reload();
        }
      };

      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.addEventListener('controllerchange', onControllerChange, {
          once: true,
        });
      }

      if (typeof window !== 'undefined' && 'caches' in window) {
        window.caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((k) => k.startsWith('workbox-precache') || k.includes('admob'))
                .map((k) => window.caches.delete(k))
            )
          )
          .catch(() => undefined);
      }

      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          for (const reg of registrations) {
            reg.update().catch(() => undefined);
          }
        })
        .catch(() => undefined);
    }
  } catch {
    // Ignore service worker check errors
  }
}

cleanupLegacyAdStateAndRefreshSW();
testFirestoreConnection().catch(() => undefined);

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

