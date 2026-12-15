import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './themes.css';
import './features.css';
import './history-actions.css';
import './readability.css';
import './tags.css';
import './terminal.css';
import './layout.css';
import './bulk-selection.css';
import './conflict-editor.css';

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
