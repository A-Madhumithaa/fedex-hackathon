import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';

import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import '@xyflow/react/dist/style.css';

import './index.css';
import App from './App';
import { NexoraProvider } from './context/NexoraContext';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <NexoraProvider>
        <App />
        <Toaster
          position="bottom-right"
          theme="dark"
          toastOptions={{
            style: {
              background: 'rgba(15, 23, 48, 0.96)',
              border: '1px solid rgba(99, 102, 241, 0.35)',
              color: '#E6EAF5',
              backdropFilter: 'blur(12px)',
            },
          }}
        />
      </NexoraProvider>
    </BrowserRouter>
  </React.StrictMode>
);
