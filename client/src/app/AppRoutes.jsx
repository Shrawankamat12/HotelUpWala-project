import { useRoutes } from 'react-router-dom';
import AdminRoutes from '../admin/routes/AdminRoutes.jsx';
import CustomerRoutes from '../customer/routes/CustomerRoutes.jsx';
import VendorRoutes from '../vendor/routes/VendorRoutes.jsx';
import NotFoundPage from './NotFoundPage.jsx';

export default function AppRoutes() {
  return useRoutes([
    ...AdminRoutes,
    ...VendorRoutes,
    ...CustomerRoutes,
    { path: '*', element: <NotFoundPage /> },
  ]);
}
