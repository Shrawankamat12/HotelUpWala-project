import { describe, expect, it } from 'vitest';
import { matchRoutes } from 'react-router-dom';
import AdminRoutes from '../admin/routes/AdminRoutes.jsx';
import CustomerRoutes from '../customer/routes/CustomerRoutes.jsx';
import NotFoundPage from './NotFoundPage.jsx';
import VendorRoutes from '../vendor/routes/VendorRoutes.jsx';

const routes = [
  ...AdminRoutes,
  ...VendorRoutes,
  ...CustomerRoutes,
  { path: '*', element: <NotFoundPage /> },
];

function matchedLeaf(pathname) {
  const matches = matchRoutes(routes, pathname);
  return matches?.[matches.length - 1]?.route;
}

describe('application routes', () => {
  it.each([
    ['/admin/login', '/admin/login'],
    ['/vendor/login', '/vendor/login'],
    ['/hotels/a-hotel', 'hotels/:idOrSlug'],
  ])('matches %s to its intended route', (pathname, expectedPath) => {
    expect(matchedLeaf(pathname)?.path).toBe(expectedPath);
  });

  it('uses the not-found page only for unmatched paths', () => {
    expect(matchedLeaf('/not-a-route')?.element.type).toBe(NotFoundPage);
  });
});
