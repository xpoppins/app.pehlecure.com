import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPwaAutoUpdater } from './utils/pwaUpdater';

// Initialize automatic PWA update detection (startup, foreground resume, periodic poll)
initPwaAutoUpdater();

createRoot(document.getElementById('root')!).render(<App />);
