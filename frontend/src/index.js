import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { loadDepartments } from './config';
import './index.css';
import './ui.css';
import './theme.css';

// Pehle server se departments aati hain (har business ki alag), phir app khulta hai.
// App / AuthContext baad me import hote hain, taaki /doctor, /teaching-staff jaise links pehchane ja sakein.
loadDepartments().then(() => Promise.all([import('./App'), import('./components/UI'), import('./components/AuthContext')])).then(([a, u, c]) => {
  const App = a.default, { UIProvider } = u, { AuthProvider } = c;
  createRoot(document.getElementById('root')).render(
    <BrowserRouter><UIProvider><AuthProvider><App /></AuthProvider></UIProvider></BrowserRouter>
  );
});
