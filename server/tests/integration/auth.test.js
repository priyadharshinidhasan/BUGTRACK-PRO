const request = require('supertest');
const db = require('../helpers/db');

beforeAll(db.start); afterAll(db.stop); beforeEach(db.reset);
const post = (u, b) => request(db.app).post(`/api/v1${u}`).send(b);

describe('authentication', () => {
  test('first registration bootstraps the organisation and creates an admin', async () => {
    const res = await post('/auth/register', { name: 'Root Admin', email: 'root@example.test', password: 'Passw0rdTest', organizationName: 'Acme' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('admin');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/);
  });
  test('rejects invalid email, weak password and duplicates', async () => {
    expect((await post('/auth/register', { name: 'A B', email: 'nope', password: 'Passw0rdTest' })).status).toBe(400);
    expect((await post('/auth/register', { name: 'A B', email: 'a@example.test', password: 'short' })).status).toBe(400);
    await post('/auth/register', { name: 'Root', email: 'root@example.test', password: 'Passw0rdTest' });
    const dup = await post('/auth/register', { name: 'Root', email: 'root@example.test', password: 'Passw0rdTest' });
    expect(dup.status).toBe(409);
  });
  test('public registration is blocked after bootstrap unless enabled', async () => {
    await post('/auth/register', { name: 'Root', email: 'root@example.test', password: 'Passw0rdTest' });
    const res = await post('/auth/register', { name: 'Late Joiner', email: 'late@example.test', password: 'Passw0rdTest' });
    expect(res.status).toBe(403);
  });
  test('login success, wrong password and unknown user give the same safe error', async () => {
    await post('/auth/register', { name: 'Root', email: 'root@example.test', password: 'Passw0rdTest' });
    expect((await post('/auth/login', { email: 'root@example.test', password: 'Passw0rdTest' })).status).toBe(200);
    const bad = await post('/auth/login', { email: 'root@example.test', password: 'WrongPass1' });
    const none = await post('/auth/login', { email: 'ghost@example.test', password: 'WrongPass1' });
    expect(bad.status).toBe(401); expect(none.status).toBe(401);
    expect(bad.body.message).toBe(none.body.message);
  });
  test('protected routes require authentication', async () => {
    expect((await request(db.app).get('/api/v1/projects')).status).toBe(401);
    expect((await request(db.app).get('/api/v1/auth/me').set('Authorization', 'Bearer garbage')).status).toBe(401);
  });
  test('/me returns the current user and logout clears the cookie', async () => {
    const reg = await post('/auth/register', { name: 'Root', email: 'root@example.test', password: 'Passw0rdTest' });
    const cookie = reg.headers['set-cookie'][0].split(';')[0];
    const me = await request(db.app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(me.body.data.user.email).toBe('root@example.test');
    const out = await request(db.app).post('/api/v1/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(200);
  });
  test('change password invalidates older tokens', async () => {
    const reg = await post('/auth/register', { name: 'Root', email: 'root@example.test', password: 'Passw0rdTest' });
    const old = reg.headers['set-cookie'][0].split(';')[0];
    await new Promise((r) => setTimeout(r, 1100));
    const res = await request(db.app).patch('/api/v1/auth/change-password').set('Cookie', old).send({ currentPassword: 'Passw0rdTest', newPassword: 'NewPassw0rd9' });
    expect(res.status).toBe(200);
    expect((await request(db.app).get('/api/v1/auth/me').set('Cookie', old)).status).toBe(401);
    expect((await post('/auth/login', { email: 'root@example.test', password: 'NewPassw0rd9' })).status).toBe(200);
  });
  test('password reset flow with one-time token', async () => {
    await post('/auth/register', { name: 'Root', email: 'root@example.test', password: 'Passw0rdTest' });
    const { User } = require('../../src/models');
    const { hashToken } = require('../../src/controllers/authController');
    expect((await post('/auth/forgot-password', { email: 'ghost@example.test' })).status).toBe(200); // no account enumeration
    expect((await post('/auth/forgot-password', { email: 'root@example.test' })).status).toBe(200);
    const stored = await User.findOne({ email: 'root@example.test' }).select('+passwordResetTokenHash');
    expect(stored.passwordResetTokenHash).toBeTruthy();
    // We only hold the hash, so mint a known token the same way the controller does.
    const token = 'a'.repeat(64);
    stored.passwordResetTokenHash = hashToken(token); stored.passwordResetExpires = new Date(Date.now() + 60000); await stored.save();
    expect((await post('/auth/reset-password', { token: 'b'.repeat(64), password: 'Another1Pass' })).status).toBe(400);
    expect((await post('/auth/reset-password', { token, password: 'Another1Pass' })).status).toBe(200);
    expect((await post('/auth/reset-password', { token, password: 'Another1Pass' })).status).toBe(400); // single use
    expect((await post('/auth/login', { email: 'root@example.test', password: 'Another1Pass' })).status).toBe(200);
  });
  test('NoSQL operator injection in login is rejected', async () => {
    await post('/auth/register', { name: 'Root', email: 'root@example.test', password: 'Passw0rdTest' });
    const res = await post('/auth/login', { email: { $ne: '' }, password: { $ne: '' } });
    expect(res.status).toBe(400);
  });
});
