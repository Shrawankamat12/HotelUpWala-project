import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { SocketAudienceProvider } from './context/SocketContext';
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <SocketAudienceProvider audience="customer">
          <SocketAudienceProvider audience="vendor">
            <SocketAudienceProvider audience="admin">
              <App />
            </SocketAudienceProvider>
          </SocketAudienceProvider>
        </SocketAudienceProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
