import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { ApiResponse, HealthResponse } from '../../src/shared/index.js';
import { createApp } from '../../src/app.js';

const app = createApp();

describe('GET /api/v1/health', () => {
  it('returns ok with database status', async () => {
    const res = await request(app).get('/api/v1/health');
    const body = res.body as ApiResponse<HealthResponse>;

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    if (body.ok) {
      expect(body.data.status).toBe('ok');
      expect(['connected', 'connecting', 'disconnected']).toContain(body.data.database);
      expect(typeof body.data.uptimeSeconds).toBe('number');
    }
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('sends CORS headers for an allowed origin', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:3000');

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('omits CORS headers for a disallowed origin', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'https://evil.example');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('applies security headers', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('keeps every API response out of search engines', async () => {
    const health = await request(app).get('/api/v1/health');
    const missing = await request(app).get('/robots.txt');

    expect(health.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(missing.status).toBe(404);
    expect(missing.headers['x-robots-tag']).toBe('noindex, nofollow');
  });
});

describe('error handling', () => {
  it('returns the standard 404 shape for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ ok: false, error: { code: 'NOT_FOUND', message: 'Resource not found' } });
  });

  it('rejects malformed JSON without leaking details', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('rejects oversized bodies', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ data: 'x'.repeat(20_000) }));

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
