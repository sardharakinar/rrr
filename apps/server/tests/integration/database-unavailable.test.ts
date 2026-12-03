import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { API, createTestApp, ORIGIN, validUser } from '../helpers/http.js';

describe('when MongoDB is not connected', () => {
  it('auth routes return 503 instead of hanging', async () => {
    const app = createTestApp();
    const register = await request(app).post(`${API}/auth/register`).set('Origin', ORIGIN).send(validUser);
    const me = await request(app).get(`${API}/auth/me`);

    expect(register.status).toBe(503);
    expect(register.body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(register.headers['retry-after']).toBe('5');
    expect(me.status).toBe(503);
  });

  it('guest tokens still work without the database', async () => {
    const res = await request(createTestApp()).post(`${API}/auth/guest`).set('Origin', ORIGIN);
    expect(res.status).toBe(201);
  });
});
