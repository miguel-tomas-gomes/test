import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { music } from './lib/music';
import './index.css';

// Download the song once the first screen's images are in, so it can start on the first tap
// instead of after a download (decoding still waits for that tap: browsers require a gesture).
const prefetchMusic = () => window.setTimeout(() => music.prefetch(), 500);
if (document.readyState === 'complete') prefetchMusic();
else window.addEventListener('load', prefetchMusic, { once: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
