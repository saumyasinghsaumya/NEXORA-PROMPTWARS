import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener(
    'load',
    () => {
      void navigator.serviceWorker.register('/service-worker.js').catch((error: unknown) => {
        console.error('LIFEBRIDGE AI service worker registration failed:', error);
      });
    },
    { once: true },
  );
}

createRoot(document.getElementById('root')!).render(<App />);
