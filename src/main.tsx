import React from 'react';
import { createRoot } from 'react-dom/client';
import { RpgMusicForgeApp } from './RpgMusicForgeApp';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RpgMusicForgeApp />
  </React.StrictMode>,
);
