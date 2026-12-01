import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import { io as ioc } from 'socket.io-client';
import { startApp, stopApp, app, api, bearer, makeCustomer, makeVendor, makeHotel, M } from '../helpers/index.js';
import { stay, book, payAndVerify } from '../helpers/booking.js';
import { initSockets } from '../../src/sockets/index.js';
import { mockGateway } from '../../src/modules/payments/providers/index.js';

let server; let url;
beforeAll(async () => { await startApp(); server = http.createServer(app); initSockets(server); await new Promise((r) => server.listen(0, r)); url = `http://127.0.0.1:${server.address().port}`; });
afterAll(async () => { await new Promise((r) => server.close(r)); await stopApp(); });
const connect = (token) => new Promise((resolve, reject) => { const s = ioc(url, { auth: { token }, transports: ['websocket'], reconnection: false }); s.on('ready', () => resolve(s)); s.on('connect_error', reject); });
const waitFor = (s, ev, ms = 4000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error(`timeout waiting for ${ev}`)), ms); s.once(ev, (p) => { clearTimeout(t); res(p); }); });

describe('Socket.IO real-time notifications', () => {
  it('rejects unauthenticated / forged sockets', async () => {
    await expect(connect('')).rejects.toThrow(/AUTH/);
    await expect(connect('forged.jwt.token')).rejects.toThrow(/AUTH/);
  });
  it('pushes booking events to the customer and to the vendor (and only to them)', async () => {
    mockGateway.reset();
    const v = await makeVendor(); const c = await makeCustomer(); const stranger = await makeCustomer();
    const { hotel, room } = await makeHotel(v.vendor);
    const [cs, vs, ss] = await Promise.all([connect(c.token), connect(v.token), connect(stranger.token)]);
    const gotC = waitFor(cs, 'notification'); const gotV = waitFor(vs, 'booking:new'); let leaked = false; ss.on('notification', () => { leaked = true; }); ss.on('booking:new', () => { leaked = true; });
    const b = await book(c, stay(hotel, room)); await payAndVerify(c, b);
    expect((await gotC).type).toBe('booking_confirmed');
    expect((await gotV).bookingNumber).toMatch(/^HUW-/);
    await new Promise((r) => setTimeout(r, 200)); expect(leaked).toBe(false);
    [cs, vs, ss].forEach((s) => s.close());
  });
  it('a blocked user can no longer open a socket', async () => {
    const c = await makeCustomer(); await M.User.updateOne({ _id: c.user._id }, { $set: { status: 'blocked' } });
    await expect(connect(c.token)).rejects.toThrow(/AUTH/);
  });
});
