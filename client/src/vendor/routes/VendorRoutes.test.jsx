import { describe, expect, it } from 'vitest';
import { matchRoutes } from 'react-router-dom';
import NotFoundPage from '../../app/NotFoundPage.jsx';
import VendorRoutes from './VendorRoutes.jsx';

const routes = [...VendorRoutes, { path: '*', element: <NotFoundPage /> }];

function matchedLeaf(pathname) {
  const matches = matchRoutes(routes, pathname);
  return matches?.[matches.length - 1]?.route;
}

describe('vendor portal routes', () => {
  it.each([
    ['/vendor/login', '/vendor/login'],
    ['/vendor/register', '/vendor/register'],
    ['/vendor/dashboard', 'dashboard'],
    ['/vendor/hotels', 'hotels'],
    ['/vendor/properties', 'properties'],
    ['/vendor/properties/new', 'properties/new'],
    ['/vendor/properties/abc123/edit', 'properties/:hotelId/edit'],
    ['/vendor/properties/abc123', 'properties/:hotelId'],
    ['/vendor/rooms', 'rooms'],
    ['/vendor/bookings', 'bookings'],
    ['/vendor/profile', 'profile'],
  ])('matches %s to its intended route', (pathname, expectedPath) => {
    expect(matchedLeaf(pathname)?.path).toBe(expectedPath);
  });

  it('redirects the protected vendor root to the dashboard route', () => {
    const rootRoute = matchedLeaf('/vendor');
    expect(rootRoute?.index).toBe(true);
    expect(rootRoute?.element.props.to).toBe('/vendor/dashboard');
  });

  it('returns not found for paths outside the vendor route tree', () => {
    expect(matchedLeaf('/not-a-vendor-route')?.element.type).toBe(NotFoundPage);
  });
});
