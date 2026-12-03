import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthServer } from '../server/authServer.mjs';

let server;
let baseUrl;

async function startTestServer() {
  server = createAuthServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
}

async function stopTestServer() {
  if (server) {
    await new Promise(resolve => server.close(resolve));
  }
}

async function request(path, { method = 'GET', body = null, cookie = '' } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (cookie) headers['Cookie'] = cookie;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const setCookie = res.headers.get('set-cookie');
  const nextCookie = setCookie ? setCookie.split(';')[0] : cookie;
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, cookie: nextCookie, setCookieHeader: setCookie };
}

test('ShuttleSync 4-Role RBAC & Strict Isolation Suite', async t => {
  await startTestServer();
  t.after(stopTestServer);

  const cookies = {};

  await t.test('1. All 4 seeded accounts log in with own credentials and access their dedicated dashboard (200 OK)', async () => {
    const accounts = [
      { email: 'admin@project.com', role: 'admin', endpoint: '/api/admin/overview' },
      { email: 'staff@project.com', role: 'staff', endpoint: '/api/staff/workspace' },
      { email: 'student@project.com', role: 'student', endpoint: '/api/student/portal' },
      { email: 'guest@project.com', role: 'guest', endpoint: '/api/guest/portal' },
    ];

    for (const acc of accounts) {
      const loginRes = await request('/api/auth/login', {
        method: 'POST',
        body: { identifier: acc.email, password: 'password123' },
      });
      assert.equal(loginRes.status, 200, `${acc.role} login should return 200`);
      assert.equal(loginRes.json.user.role, acc.role);
      assert.equal(loginRes.json.dashboardRoute, `/${acc.role}`);
      assert.ok(loginRes.setCookieHeader?.includes('HttpOnly'), 'Session cookie must be HttpOnly');
      assert.ok(loginRes.setCookieHeader?.includes('SameSite=Strict'), 'Session cookie must be SameSite=Strict');
      assert.equal(loginRes.json.user.passwordHash, undefined, 'Password hash must never be exposed');

      cookies[acc.role] = loginRes.cookie;

      const dashRes = await request(acc.endpoint, { cookie: cookies[acc.role] });
      assert.equal(dashRes.status, 200, `${acc.role} accessing ${acc.endpoint} should return 200`);
      assert.equal(dashRes.json.role, acc.role);
    }
  });

  await t.test('2. Wrong passwords or non-existent emails fail with 403 Forbidden', async () => {
    const wrongPass = await request('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'admin@project.com', password: 'wrongpassword' },
    });
    assert.equal(wrongPass.status, 403);

    const noUser = await request('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'nobody@project.com', password: 'password123' },
    });
    assert.equal(noUser.status, 403);
  });

  await t.test('3. Cross-role access and unauthenticated access are strictly blocked with 403 Forbidden', async () => {
    // Unauthenticated
    assert.equal((await request('/api/admin/overview')).status, 403);
    assert.equal((await request('/api/staff/workspace')).status, 403);
    assert.equal((await request('/api/student/portal')).status, 403);
    assert.equal((await request('/api/guest/portal')).status, 403);

    // Student -> Admin & Staff
    assert.equal((await request('/api/admin/overview', { cookie: cookies.student })).status, 403);
    assert.equal((await request('/api/staff/workspace', { cookie: cookies.student })).status, 403);

    // Guest -> Admin, Staff, Student
    assert.equal((await request('/api/admin/overview', { cookie: cookies.guest })).status, 403);
    assert.equal((await request('/api/staff/workspace', { cookie: cookies.guest })).status, 403);
    assert.equal((await request('/api/student/portal', { cookie: cookies.guest })).status, 403);

    // Staff -> Admin & Student
    assert.equal((await request('/api/admin/overview', { cookie: cookies.staff })).status, 403);
    assert.equal((await request('/api/student/portal', { cookie: cookies.staff })).status, 403);
  });

  await t.test('4. Public /api/auth/register attempting role="admin" or role="staff" is rejected with 403', async () => {
    const adminSignup = await request('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Hacker Admin',
        email: 'hacker.admin@project.com',
        password: 'password123',
        role: 'admin',
      },
    });
    assert.equal(adminSignup.status, 403);

    const staffSignup = await request('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Hacker Staff',
        email: 'hacker.staff@project.com',
        password: 'password123',
        role: 'staff',
      },
    });
    assert.equal(staffSignup.status, 403);

    // Allowed public student signup
    const validSignup = await request('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'New Student',
        email: 'new.student@lpu.in',
        studentId: '12299999',
        password: 'password123',
        role: 'student',
      },
    });
    assert.equal(validSignup.status, 201);
    assert.equal(validSignup.json.user.role, 'student');
  });

  await t.test('5. Profile updates only affect currently authenticated user own record (IDOR blocked with 403)', async () => {
    const ownUpdate = await request('/api/student/profile', {
      method: 'PATCH',
      cookie: cookies.student,
      body: { fullName: 'Maanas Pandey (Updated)' },
    });
    assert.equal(ownUpdate.status, 200);
    assert.equal(ownUpdate.json.user.fullName, 'Maanas Pandey (Updated)');

    const idorAttempt = await request('/api/student/profile', {
      method: 'PATCH',
      cookie: cookies.student,
      body: { userId: 'usr-admin-00000001', fullName: 'Hacked Admin' },
    });
    assert.equal(idorAttempt.status, 403);
  });

  await t.test('6. Logout invalidates session token immediately', async () => {
    const logoutRes = await request('/api/auth/logout', {
      method: 'POST',
      cookie: cookies.guest,
    });
    assert.equal(logoutRes.status, 200);

    // Reusing old guest cookie must fail
    const afterLogout = await request('/api/guest/portal', { cookie: cookies.guest });
    assert.equal(afterLogout.status, 403);
  });
});
