import './pauseControl'; // 要最先載入，才能接管遊戲之後建立的聲音
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './game/install';

// 加到主畫面用的 service worker（只在正式版註冊）
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(<App />);
