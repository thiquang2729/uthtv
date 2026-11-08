import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { blockDevTools } from './utils/devtoolsBlocker';

// Block DevTools in production (DISABLED FOR DEBUGGING)
// if (import.meta.env.PROD) {
//   blockDevTools();
// }

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
