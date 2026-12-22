import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionGlobalConfig } from 'motion/react';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import { App } from './ui/App';
import { store } from './ui/hooks/useStore';
import { applyAccent, applyTheme, resolveAccent } from './ui/lib/accent';
import { toast } from './ui/lib/toast';

// A hidden page gets no animation frames, so anything that starts animating
// while the app is in the background (opened from a link, data changed by
// another tab) would sit on its first frame. Settle it instantly instead.
const syncSkipAnimations = () => {
  MotionGlobalConfig.skipAnimations = document.visibilityState === 'hidden';
};
syncSkipAnimations();
document.addEventListener('visibilitychange', syncSkipAnimations);

// Paint the saved theme and accent before the first frame so there is no flash.
const initialSettings = store.get().settings;
applyTheme(initialSettings.theme);
applyAccent(resolveAccent(initialSettings.accent), initialSettings.theme);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline support: production only, so the dev server is never cached.
// When a newer build activates over an existing controller, offer a quiet refresh.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let updateNotified = false;
    const notifyUpdate = () => {
      if (!hadController || updateNotified) return;
      updateNotified = true;
      toast('Update available', {
        duration: 15000,
        action: { label: 'Refresh', run: () => window.location.reload() },
      });
    };

    navigator.serviceWorker.addEventListener('controllerchange', notifyUpdate);
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'activated') notifyUpdate();
          });
        });
      })
      .catch(() => undefined);
  });
}
