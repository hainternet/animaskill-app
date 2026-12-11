import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { applyLang } from './i18n.js';
import './styles.css';

applyLang();
createRoot(document.getElementById('root')).render(<App />);
