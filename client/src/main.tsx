import { ImageTab } from './components/ui/stored-image';
import { isR2Image } from './utils/r2Images';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { initSecurityGuard } from './utils/securityGuard';

// Kích hoạt rào F12 và vô hiệu hóa console
initSecurityGuard();

const imageUrl = new URLSearchParams(window.location.search).get('uth-image');
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isR2Image(imageUrl) ? <ImageTab url={imageUrl} /> : <App />}
  </React.StrictMode>
);
