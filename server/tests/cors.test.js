import { describe, expect, it } from 'vitest';
import request from 'supertest';

process.env.VENDOR_CLIENT_URL = 'http://localhost:5174,https://upwalaextranet.com';
const { default: app } = await import('../src/app.js');

describe('Vendor portal CORS', () => {
  it('allows the www portal alias when the apex origin is configured', async () => {
    const response = await request(app)
      .options('/api/v1/vendor/auth/register')
      .set('Origin', 'https://www.upwalaextranet.com')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe('https://www.upwalaextranet.com');
  });
});
