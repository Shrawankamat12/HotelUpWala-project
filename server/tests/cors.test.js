import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.mock('../src/modules/auth/services/auth.service.js', () => ({
  registerVendor: vi.fn(async () => ({
    user: { id: 'vendor-test-id', role: 'vendor' },
    otpSentTo: ['mobile'],
  })),
}));

const { default: app } = await import('../src/app.js');
const { registerVendor } = await import('../src/modules/auth/services/auth.service.js');

const allowedOrigins = [
  'https://www.hotelupwala.com',
  'https://hotelupwala.com',
  'https://upwalaextranet.com',
  'https://www.upwalaextranet.com',
  'http://localhost:5173',
  'http://localhost:5174',
];

describe('Vendor portal CORS', () => {
  it.each(allowedOrigins)('allows preflight requests from %s', async (origin) => {
    const response = await request(app)
      .options('/api/v1/vendor/auth/register')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,authorization');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe(origin);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    const allowedMethods = response.headers['access-control-allow-methods'];
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
      expect(allowedMethods).toContain(method);
    }
    expect(response.headers['access-control-allow-headers'].toLowerCase()).toContain('authorization');
    expect(response.headers['access-control-allow-headers'].toLowerCase()).toContain('content-type');
  });

  it('rejects preflight requests from unlisted origins', async () => {
    const response = await request(app)
      .options('/api/v1/vendor/auth/register')
      .set('Origin', 'https://unlisted.example')
      .set('Access-Control-Request-Method', 'POST');

    expect(response.status).toBe(403);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('passes registration POSTs to the existing vendor controller with CORS headers', async () => {
    const origin = 'https://www.upwalaextranet.com';
    const response = await request(app)
      .post('/api/v1/vendor/auth/register')
      .set('Origin', origin)
      .send({
        name: 'Vendor Test',
        email: 'vendor-test@example.com',
        mobile: '9876555555',
        password: 'Sup3rSecret',
        businessName: 'Vendor Test Hotels',
        acceptTerms: true,
      });

    expect(response.status).toBe(201);
    expect(response.headers['access-control-allow-origin']).toBe(origin);
    expect(registerVendor).toHaveBeenCalledOnce();
  });

  it('keeps CORS headers on allowed-origin API error responses', async () => {
    const origin = 'https://www.upwalaextranet.com';
    const response = await request(app)
      .post('/api/v1/vendor/auth/register')
      .set('Origin', origin)
      .send({});

    expect(response.status).toBe(400);
    expect(response.headers['access-control-allow-origin']).toBe(origin);
  });
});
