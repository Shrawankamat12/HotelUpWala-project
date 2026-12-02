import { Navigate, useRoutes } from 'react-router-dom';
import NotFoundPage from '../../app/NotFoundPage.jsx';
import VendorRoutes from './VendorRoutes.jsx';

export default function VendorAppRoutes() {
  return useRoutes([
    { path: '/', element: <Navigate to="/vendor/login" replace /> },
    ...VendorRoutes,
    { path: '*', element: <NotFoundPage /> },
  ]);
}
