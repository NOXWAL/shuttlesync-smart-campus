import http from 'node:http';
import { createRBACStore, PUBLIC_REGISTER_ROLES } from './rbacStore.mjs';

const COOKIE_NAME = 'shuttlesync_sid';

function parseCookies(cookieHeader = '') {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

export function createAuthServer(store = createRBACStore()) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;
    const method = req.method || 'GET';

    // CORS for local Vite dev
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // Extract & verify signed HttpOnly cookie (or Bearer fallback)
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[COOKIE_NAME];
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const sessionData = store.verifySignedSessionToken(cookieToken || bearerToken);
    const currentUser = sessionData?.user || null;

    const requireRole = allowedRoles => {
      if (!currentUser) {
        sendJson(res, 403, { error: 'Forbidden: Authentication required' });
        return false;
      }
      if (!allowedRoles.includes(currentUser.role)) {
        store.logAudit(
          currentUser.email,
          currentUser.role,
          'CROSS_ROLE_BLOCKED',
          pathname,
          '403_FORBIDDEN'
        );
        sendJson(res, 403, {
          error: `Forbidden: Role '${currentUser.role}' cannot access ${pathname}`,
        });
        return false;
      }
      return true;
    };

    try {
      // 1. POST /api/auth/login
      if (method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const result = store.authenticate(body.identifier || body.email, body.password);
        if (!result) {
          return sendJson(res, 403, { error: 'Invalid credentials or inactive account' });
        }
        return sendJson(
          res,
          200,
          { user: result.user, dashboardRoute: `/${result.user.role}` },
          {
            'Set-Cookie': `${COOKIE_NAME}=${encodeURIComponent(result.signedToken)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400`,
          }
        );
      }

      // 2. POST /api/auth/register (Public: student or guest ONLY)
      if (method === 'POST' && pathname === '/api/auth/register') {
        const body = await readJsonBody(req);
        const requestedRole = body.role || 'student';

        if (!PUBLIC_REGISTER_ROLES.includes(requestedRole)) {
          store.logAudit(
            body.email || 'anonymous',
            requestedRole,
            'PRIVILEGE_ESCALATION_BLOCKED',
            '/api/auth/register',
            '403_FORBIDDEN'
          );
          return sendJson(res, 403, {
            error: `Forbidden: Public registration cannot assign role '${requestedRole}'`,
          });
        }

        if (!body.email || !body.password || !body.fullName) {
          return sendJson(res, 400, { error: 'fullName, email, and password are required' });
        }

        try {
          const created = store.insertUser({
            email: body.email,
            userCode: body.studentId || body.userCode,
            fullName: body.fullName,
            password: body.password,
            role: requestedRole,
          });
          const session = store.authenticate(created.email, body.password);
          return sendJson(
            res,
            201,
            { user: session.user, dashboardRoute: `/${session.user.role}` },
            {
              'Set-Cookie': `${COOKIE_NAME}=${encodeURIComponent(session.signedToken)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400`,
            }
          );
        } catch (err) {
          if (err.message === 'EMAIL_EXISTS' || err.message === 'USER_CODE_EXISTS') {
            return sendJson(res, 409, { error: 'Account with this email or ID already exists' });
          }
          throw err;
        }
      }

      // 3. POST /api/auth/logout
      if (method === 'POST' && pathname === '/api/auth/logout') {
        if (cookieToken || bearerToken) {
          store.invalidateSession(cookieToken || bearerToken);
        }
        return sendJson(
          res,
          200,
          { success: true },
          {
            'Set-Cookie': `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`,
          }
        );
      }

      // 4. GET /api/auth/me
      if (method === 'GET' && pathname === '/api/auth/me') {
        if (!currentUser) {
          return sendJson(res, 401, { error: 'Not authenticated' });
        }
        return sendJson(res, 200, { user: currentUser });
      }

      // 5. PATCH /api/auth/profile (strictly own profile)
      if (method === 'PATCH' && pathname === '/api/auth/profile') {
        if (!currentUser) {
          return sendJson(res, 403, { error: 'Forbidden: Authentication required' });
        }
        const body = await readJsonBody(req);
        if (body.userId && body.userId !== currentUser.id) {
          store.logAudit(
            currentUser.email,
            currentUser.role,
            'IDOR_BLOCKED',
            `Attempted edit of ${body.userId}`,
            '403_FORBIDDEN'
          );
          return sendJson(res, 403, { error: 'Forbidden: Cannot modify another user profile' });
        }
        const updated = store.updateOwnProfile(currentUser.id, body);
        return sendJson(res, 200, { user: updated });
      }

      // 6. ADMIN ROUTES (/api/admin/*)
      if (pathname.startsWith('/api/admin')) {
        if (!requireRole(['admin'])) return;

        if (method === 'GET' && pathname === '/api/admin/overview') {
          return sendJson(res, 200, {
            role: 'admin',
            user: currentUser,
            users: store.listUsers(),
            auditLogs: store.getAuditLogs(),
          });
        }
        if (method === 'GET' && pathname === '/api/admin/users') {
          return sendJson(res, 200, { users: store.listUsers() });
        }
        if (method === 'POST' && pathname === '/api/admin/users') {
          const body = await readJsonBody(req);
          const created = store.insertUser({
            email: body.email,
            userCode: body.userCode,
            fullName: body.fullName,
            password: body.password || 'password123',
            role: body.role || 'student',
            department: body.department,
          });
          store.logAudit(currentUser.email, 'admin', 'CREATE_USER', created.email, '200_OK');
          return sendJson(res, 201, { user: created });
        }
        if (method === 'PATCH' && pathname.startsWith('/api/admin/users/') && pathname.endsWith('/status')) {
          const targetId = pathname.split('/')[4];
          const body = await readJsonBody(req);
          const updated = store.setUserActiveStatus(targetId, body.active, currentUser);
          if (!updated) return sendJson(res, 404, { error: 'User not found' });
          return sendJson(res, 200, { user: updated });
        }
        if (method === 'GET' && pathname === '/api/admin/audit-logs') {
          return sendJson(res, 200, { auditLogs: store.getAuditLogs() });
        }
      }

      // 7. STAFF ROUTES (/api/staff/*)
      if (pathname.startsWith('/api/staff')) {
        if (!requireRole(['staff'])) return;

        if (method === 'GET' && pathname === '/api/staff/workspace') {
          return sendJson(res, 200, {
            role: 'staff',
            user: currentUser,
            tasks: store.getStaffTasks(),
          });
        }
      }

      // 8. STUDENT ROUTES (/api/student/*)
      if (pathname.startsWith('/api/student')) {
        if (!requireRole(['student'])) return;

        if (method === 'GET' && pathname === '/api/student/portal') {
          return sendJson(res, 200, {
            role: 'student',
            user: currentUser,
            scopedToUserId: currentUser.id,
          });
        }
        if (method === 'PATCH' && pathname === '/api/student/profile') {
          const body = await readJsonBody(req);
          if (body.userId && body.userId !== currentUser.id) {
            return sendJson(res, 403, { error: 'Forbidden: Cannot edit another student profile' });
          }
          const updated = store.updateOwnProfile(currentUser.id, body);
          return sendJson(res, 200, { user: updated });
        }
      }

      // 9. GUEST ROUTES (/api/guest/*)
      if (pathname.startsWith('/api/guest')) {
        if (!requireRole(['guest'])) return;

        if (method === 'GET' && pathname === '/api/guest/portal') {
          return sendJson(res, 200, {
            role: 'guest',
            user: currentUser,
            inquiries: store.getGuestInquiries().filter(i => i.userId === currentUser.id),
          });
        }
        if (method === 'POST' && pathname === '/api/guest/inquiries') {
          const body = await readJsonBody(req);
          const created = store.addGuestInquiry({
            userId: currentUser.id,
            email: currentUser.email,
            subject: body.subject || 'Campus Shuttle Inquiry',
            message: body.message || '',
          });
          return sendJson(res, 201, { inquiry: created });
        }
      }

      return sendJson(res, 404, { error: 'Not Found' });
    } catch (err) {
      if (err.message === 'INVALID_JSON') {
        return sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
      return sendJson(res, 500, { error: 'Internal Server Error' });
    }
  });

  return server;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))) {
  const port = Number(process.env.PORT || 4000);
  const server = createAuthServer();
  server.listen(port, () => {
    console.log(`ShuttleSync RBAC Auth Server listening on http://localhost:${port}`);
  });
}
