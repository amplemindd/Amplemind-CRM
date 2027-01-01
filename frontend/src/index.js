import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { loadDepartments } from './config';
import './index.css';
import './ui.css';
import './theme.css';

loadDepartments().then(() => Promise.all([import('./App'), import('./components/UI'), import('./components/AuthContext')])).then(([a, u, c]) => {
  const App = a.default, { UIProvider } = u, { AuthProvider } = c;
  createRoot(document.getElementById('root')).render(
    <BrowserRouter><UIProvider><AuthProvider><App /></AuthProvider></UIProvider></BrowserRouter>
  );
});
