'use client';

import { useEffect } from 'react';

export function CrmPwaRegistrar() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV !== 'production') return;

    const register = async () => {
      try {
        const reg = await navigator.serviceWorker.register('/crm-sw.js?v=1', {
          scope: '/',
        });
        console.log('[PWA] SW registered:', reg.scope);
        reg.update().catch((err) => console.warn('[PWA] Update check failed:', err));
      } catch (error) {
        console.error('[PWA] SW registration failed:', error);
      }
    };

    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
    }
  }, []);

  return null;
}