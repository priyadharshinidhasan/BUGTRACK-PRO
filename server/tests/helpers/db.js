const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const { createApp } = require('../../src/app');
const { User, Organization } = require('../../src/models');
const { ensureDefaultPolicies } = require('../../src/services/slaService');

let mongod;
async function start() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('bugtrack_pro_test'));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}
async function stop() { await mongoose.disconnect(); if (mongod) await mongod.stop(); }
async function reset() {
  const cols = await mongoose.connection.db.collections();
  await Promise.all(cols.map((c) => c.deleteMany({})));
}

const app = createApp();
const PASSWORD = 'Passw0rdTest';

async function makeOrg(name = 'Acme Engineering') {
  const org = await Organization.create({ name });
  await ensureDefaultPolicies(org._id);
  return org;
}
async function makeUser(org, role, name = role, email) {
  return User.create({ name, email: email || `${name.replace(/\s/g, '').toLowerCase()}@example.test`, role, organization: org._id, passwordHash: await bcrypt.hash(PASSWORD, 4), passwordChangedAt: new Date(0) });
}
async function login(user) {
  const res = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.headers['set-cookie'].map((c) => c.split(';')[0]).join('; ');
}
const api = (cookie) => ({
  get: (u) => request(app).get(`/api/v1${u}`).set('Cookie', cookie),
  post: (u, b) => request(app).post(`/api/v1${u}`).set('Cookie', cookie).send(b),
  patch: (u, b) => request(app).patch(`/api/v1${u}`).set('Cookie', cookie).send(b),
  put: (u, b) => request(app).put(`/api/v1${u}`).set('Cookie', cookie).send(b),
  delete: (u, b) => request(app).delete(`/api/v1${u}`).set('Cookie', cookie).send(b),
});

// A ready-made team: admin, PM, developer, QA, plus a project containing everyone.
async function scenario() {
  const org = await makeOrg();
  const users = {
    admin: await makeUser(org, 'admin', 'Ada Admin'), pm: await makeUser(org, 'project_manager', 'Pia Manager'),
    dev: await makeUser(org, 'developer', 'Dev Dani'), dev2: await makeUser(org, 'developer', 'Dev Eli'), qa: await makeUser(org, 'qa', 'Quin QA'),
  };
  const clients = {};
  for (const [k, u] of Object.entries(users)) clients[k] = api(await login(u));
  const created = await clients.admin.post('/projects', { name: 'Payments Platform', projectKey: 'PAY', owner: String(users.pm._id), members: [users.dev, users.dev2, users.qa].map((u) => String(u._id)) });
  if (created.status !== 201) throw new Error(`project create failed ${JSON.stringify(created.body)}`);
  return { org, users, clients, project: created.body.data.project };
}

module.exports = { start, stop, reset, app, makeOrg, makeUser, login, api, scenario, PASSWORD };
