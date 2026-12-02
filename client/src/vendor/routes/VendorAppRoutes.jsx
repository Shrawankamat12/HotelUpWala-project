import { useRoutes } from 'react-router-dom';
import NotFoundPage from '../../app/NotFoundPage.jsx';
import VendorRoutes from './VendorRoutes.jsx';

export default function VendorAppRoutes() {
  return useRoutes([...VendorRoutes, { path: '*', element: <NotFoundPage /> }]);
}
