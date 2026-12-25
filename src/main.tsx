import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register Service Worker for full offline usage & automatic updates
registerSW({
  immediate: true,
  onOfflineReady() {
    window.dispatchEvent(new CustomEvent('pw-offline-ready'));
  },
});

createRoot(document.getElementById('root')!).render(<App />);
