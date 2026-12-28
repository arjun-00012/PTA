import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { api } from './lib/api.js';
import './index.css';

// Warm backend & hydrate categories + full catalog in ONE single request before React mounts
api.getBootstrap().catch(() => {});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
