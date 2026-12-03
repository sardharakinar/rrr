import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { UserModel } from '../../src/models/user.model.js';
import { ensureAdminAccount } from '../../src/modules/admin/admin-accounts.js';
import { verifyGuestToken } from '../../src/utils/tokens.js';
import { agentFor, API, createTestApp, ORIGIN, setCookieHeader, validUser } from '../helpers/http.js';
import { clearTestDb, startTestDb, stopTestDb } from '../helpers/test-db.js';
import request from 'supertest';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

async function registerAndLogin() {
  const client = agentFor(createTestApp());
  const res = await client.post('/auth/register', validUser);
  expect(res.status).toBe(201);
  return { client, res };
}

describe('registration', () => {
  it('creates an account, sets a secure session cookie and never returns the hash', async () => {
    const { res } = await registerAndLogin();

    expect(res.body.ok).toBe(true);
    expect(res.body.data.user).toMatchObject({ username: 'night_owl', email: 'night.owl@example.com', role: 'user' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2/);

    const cookie = setCookieHeader(res).find((value) => value.startsWith('sc_session='));
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//);

    const stored = await UserModel.findOne({ email: 'night.owl@example.com' }).select('+passwordHash').lean();
    expect(stored?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored?.passwordHash).not.toContain(validUser.password);
    expect(stored?.termsAcceptedAt).toBeInstanceOf(Date);
  });

  it('stores only account fields', async () => {
    await registerAndLogin();
    const stored = await UserModel.findOne({}).select('+passwordHash +failedLoginCount +lockUntil').lean();
    expect(Object.keys(stored ?? {}).sort()).toEqual(
      ['_id', 'createdAt', 'email', 'failedLoginCount', 'lockUntil', 'passwordHash', 'role', 'termsAcceptedAt', 'tokenVersion', 'updatedAt', 'username'].sort(),
    );
  });

  it('rejects invalid input with field errors', async () => {
    const client = agentFor(createTestApp());
    const res = await client.post('/auth/register', { username: 'a', email: 'bad', password: 'short', confirmPassword: 'x', acceptTerms: false });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.error.fields)).toEqual(expect.arrayContaining(['username', 'email', 'password', 'acceptTerms']));
  });

  it('rejects unknown role injection', async () => {
    const client = agentFor(createTestApp());
    const res = await client.post('/auth/register', { ...validUser, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('user');
  });

  it('rejects a duplicate email (case-insensitive)', async () => {
    await registerAndLogin();
    const client = agentFor(createTestApp());
    const res = await client.post('/auth/register', { ...validUser, username: 'other_name', email: 'NIGHT.OWL@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(res.body.error.fields.email).toBeDefined();
  });

  it('rejects a duplicate username (case-insensitive)', async () => {
    await registerAndLogin();
    const client = agentFor(createTestApp());
    const res = await client.post('/auth/register', { ...validUser, username: 'NIGHT_OWL', email: 'other@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('USERNAME_TAKEN');
  });
});

describe('login, session and logout', () => {
  it('logs in with correct credentials and /auth/me returns the user', async () => {
    await registerAndLogin();
    const client = agentFor(createTestApp());

    const login = await client.post('/auth/login', { email: 'night.owl@example.com', password: validUser.password });
    expect(login.status).toBe(200);

    const me = await client.get('/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.username).toBe('night_owl');
    expect(me.headers['cache-control']).toBe('no-store');
  });

  it('uses the same generic error for unknown email and wrong password', async () => {
    await registerAndLogin();
    const client = agentFor(createTestApp());

    const wrongPassword = await client.post('/auth/login', { email: 'night.owl@example.com', password: 'nope-nope-nope' });
    const unknownEmail = await client.post('/auth/login', { email: 'ghost@example.com', password: 'nope-nope-nope' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('returns 401 for /auth/me without a cookie and with a forged cookie', async () => {
    const app = createTestApp();
    const anonymous = await request(app).get(`${API}/auth/me`);
    expect(anonymous.status).toBe(401);

    const forged = await request(app).get(`${API}/auth/me`).set('Cookie', 'sc_session=eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.');
    expect(forged.status).toBe(401);
    expect(setCookieHeader(forged).some((value) => value.startsWith('sc_session=;'))).toBe(true);
  });

  it('/auth/session returns 200 with null for guests and the user when logged in', async () => {
    const app = createTestApp();
    const guest = await request(app).get(`${API}/auth/session`);
    expect(guest.status).toBe(200);
    expect(guest.body.data.user).toBeNull();

    const forged = await request(app).get(`${API}/auth/session`).set('Cookie', 'sc_session=not-a-jwt');
    expect(forged.status).toBe(200);
    expect(forged.body.data.user).toBeNull();
    expect(setCookieHeader(forged).some((value) => value.startsWith('sc_session=;'))).toBe(true);

    const { client } = await registerAndLogin();
    const loggedIn = await client.get('/auth/session');
    expect(loggedIn.body.data.user.username).toBe('night_owl');
  });

  it('logout clears the cookie and ends the session', async () => {
    const { client } = await registerAndLogin();
    const logout = await client.post('/auth/logout');
    expect(logout.status).toBe(200);
    expect(setCookieHeader(logout).some((value) => value.startsWith('sc_session=;'))).toBe(true);

    const me = await client.get('/auth/me');
    expect(me.status).toBe(401);
  });

  it('locks the account after 10 failed attempts', async () => {
    await registerAndLogin();
    const client = agentFor(createTestApp());
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const res = await client.post('/auth/login', { email: 'night.owl@example.com', password: 'wrong-password' });
      expect(res.status).toBe(401);
    }
    const locked = await client.post('/auth/login', { email: 'night.owl@example.com', password: validUser.password });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('ACCOUNT_LOCKED');

    await UserModel.updateOne({}, { $set: { lockUntil: new Date(Date.now() - 1000) } });
    const unlocked = await client.post('/auth/login', { email: 'night.owl@example.com', password: validUser.password });
    expect(unlocked.status).toBe(200);
  });
});

describe('account management', () => {
  it('changes the username and rejects a taken one', async () => {
    const { client } = await registerAndLogin();
    await agentFor(createTestApp()).post('/auth/register', { ...validUser, username: 'taken_name', email: 'b@example.com' });

    const taken = await client.patch('/users/me', { username: 'Taken_Name' });
    expect(taken.status).toBe(409);

    const ok = await client.patch('/users/me', { username: 'new_name' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.user.username).toBe('new_name');
  });

  it('password change requires the current password and signs out other sessions', async () => {
    const { client } = await registerAndLogin();
    const otherDevice = agentFor(createTestApp());
    await otherDevice.post('/auth/login', { email: 'night.owl@example.com', password: validUser.password });
    expect((await otherDevice.get('/auth/me')).status).toBe(200);

    const wrong = await client.patch('/users/me/password', {
      currentPassword: 'not-it-at-all',
      newPassword: 'brand-new-pass-1',
      confirmPassword: 'brand-new-pass-1',
    });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.fields.currentPassword).toBeDefined();

    const ok = await client.patch('/users/me/password', {
      currentPassword: validUser.password,
      newPassword: 'brand-new-pass-1',
      confirmPassword: 'brand-new-pass-1',
    });
    expect(ok.status).toBe(200);

    expect((await client.get('/auth/me')).status).toBe(200);
    expect((await otherDevice.get('/auth/me')).status).toBe(401);

    const relogin = await agentFor(createTestApp()).post('/auth/login', { email: 'night.owl@example.com', password: 'brand-new-pass-1' });
    expect(relogin.status).toBe(200);
  });

  it('deletes the account only with the correct password', async () => {
    const { client } = await registerAndLogin();

    const wrong = await client.delete('/users/me', { password: 'wrong-password' });
    expect(wrong.status).toBe(400);
    expect(await UserModel.countDocuments()).toBe(1);

    const ok = await client.delete('/users/me', { password: validUser.password });
    expect(ok.status).toBe(200);
    expect(await UserModel.countDocuments()).toBe(0);
    expect((await client.get('/auth/me')).status).toBe(401);
  });
});

describe('guest access', () => {
  it('issues a signed guest token without touching the database', async () => {
    const client = agentFor(createTestApp());
    const before = await UserModel.countDocuments();
    const res = await client.post('/auth/guest');

    expect(res.status).toBe(201);
    expect(verifyGuestToken(res.body.data.guestToken)?.sub).toMatch(/^g_/);
    expect(Date.parse(res.body.data.expiresAt)).toBeGreaterThan(Date.now());
    expect(setCookieHeader(res)).toHaveLength(0);
    expect(await UserModel.countDocuments()).toBe(before);
  });

  it('rejects a tampered guest token', async () => {
    const res = await agentFor(createTestApp()).post('/auth/guest');
    const token: string = res.body.data.guestToken;
    expect(verifyGuestToken(`${token.slice(0, -2)}xx`)).toBeNull();
  });
});

describe('admin authentication', () => {
  const admin = { email: 'admin@example.com', username: 'site_admin', password: 'admin-password-1' };

  beforeEach(async () => {
    await ensureAdminAccount(admin, { resetPassword: false });
  });

  it('logs in an admin and protects /admin/auth/me', async () => {
    const client = agentFor(createTestApp());
    expect((await client.get('/admin/auth/me')).status).toBe(401);

    const login = await client.post('/admin/auth/login', { email: admin.email, password: admin.password });
    expect(login.status).toBe(200);
    expect(setCookieHeader(login).some((value) => value.startsWith('sc_admin='))).toBe(true);
    expect((await client.get('/admin/auth/me')).body.data.user.role).toBe('admin');
  });

  it('rejects a regular user with the generic error', async () => {
    await registerAndLogin();
    const client = agentFor(createTestApp());
    const res = await client.post('/admin/auth/login', { email: 'night.owl@example.com', password: validUser.password });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('does not accept a user cookie for admin routes or vice versa', async () => {
    const { client } = await registerAndLogin();
    const userCookie = setCookieHeader(await client.post('/auth/login', { email: 'night.owl@example.com', password: validUser.password }))
      .find((value) => value.startsWith('sc_session='))
      ?.split(';')[0]
      ?.replace('sc_session=', '');

    const app = createTestApp();
    const asAdmin = await request(app).get(`${API}/admin/auth/me`).set('Cookie', `sc_admin=${userCookie}`);
    expect(asAdmin.status).toBe(401);

    const adminClient = agentFor(createTestApp());
    const adminLogin = await adminClient.post('/admin/auth/login', { email: admin.email, password: admin.password });
    const adminCookie = setCookieHeader(adminLogin).find((value) => value.startsWith('sc_admin='))?.split(';')[0]?.replace('sc_admin=', '');
    const asUser = await request(app).get(`${API}/auth/me`).set('Cookie', `sc_session=${adminCookie}`);
    expect(asUser.status).toBe(401);
  });

  it('revokes the admin session when the account is demoted', async () => {
    const client = agentFor(createTestApp());
    await client.post('/admin/auth/login', { email: admin.email, password: admin.password });
    await UserModel.updateOne({ email: admin.email }, { $set: { role: 'user' } });
    expect((await client.get('/admin/auth/me')).status).toBe(401);
  });

  it('ensureAdminAccount does not bump the token version when nothing changes', async () => {
    const before = await UserModel.findOne({ email: admin.email }).lean();
    const result = await ensureAdminAccount(admin, { resetPassword: true });
    const after = await UserModel.findOne({ email: admin.email }).lean();
    expect(result).toBe('unchanged');
    expect(after?.tokenVersion).toBe(before?.tokenVersion);
  });
});

describe('request protections', () => {
  it('rejects state-changing requests without an allowed Origin', async () => {
    const app = createTestApp();
    const missing = await request(app).post(`${API}/auth/login`).send({ email: 'a@b.co', password: 'x' });
    const foreign = await request(app).post(`${API}/auth/login`).set('Origin', 'https://evil.example').send({ email: 'a@b.co', password: 'x' });

    expect(missing.status).toBe(403);
    expect(foreign.status).toBe(403);
    expect(foreign.body.error.code).toBe('ORIGIN_REJECTED');
  });

  it('rate limits login attempts per IP and email', async () => {
    const app = createTestApp({ login: { windowMs: 60_000, limit: 3 } });
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const res = await request(app).post(`${API}/auth/login`).set('Origin', ORIGIN).send({ email: 'x@example.com', password: 'wrong-password' });
      statuses.push(res.status);
    }
    expect(statuses).toEqual([401, 401, 401, 429]);
  });
});
