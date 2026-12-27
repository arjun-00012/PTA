import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { api } from './lib/api.js';
import './index.css';

// Warm backend & prefetch primary catalog in parallel with initial React render
api.getCategories().catch(() => {});
api.getProducts('best_seller=true').catch(() => {});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
