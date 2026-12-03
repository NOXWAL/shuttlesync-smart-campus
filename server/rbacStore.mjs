import crypto from 'node:crypto';

export const ALLOWED_ROLES = ['admin', 'staff', 'student', 'guest'];
export const PUBLIC_REGISTER_ROLES = ['student', 'guest'];

const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_KEYLEN = 32;
const PBKDF2_DIGEST = 'sha256';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function hashPasswordPBKDF2(password, existingSalt = null) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto
    .pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, PBKDF2_DIGEST)
    .toString('hex');
  return `${salt}:${derivedKey}`;
}

export function verifyPasswordPBKDF2(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, PBKDF2_DIGEST);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function createRBACStore(sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex')) {
  const users = new Map(); // id -> user record
  const emailIndex = new Map(); // lowercase email -> id
  const userIdIndex = new Map(); // lowercase userCode/studentId -> id
  const sessions = new Map(); // sessionId -> { userId, role, expiresAt, createdAt }
  const auditLogs = [];
  const staffTasks = [
    {
      id: 'req-101',
      title: 'Morning Gate 1 Express Headway Adjustment',
      department: 'LPU Transport Operations',
      status: 'In Progress',
      priority: 'High',
      assignedTo: 'staff@project.com',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'req-102',
      title: 'Student Pass Verification — Block 34 Library Batch',
      department: 'Commuter Support',
      status: 'Pending',
      priority: 'Medium',
      assignedTo: 'staff@project.com',
      updatedAt: new Date().toISOString(),
    },
  ];
  const guestInquiries = [];

  function logAudit(actorEmail, actorRole, action, target, status) {
    auditLogs.unshift({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorEmail,
      actorRole,
      action,
      target,
      status,
    });
    if (auditLogs.length > 100) auditLogs.pop();
  }

  function sanitizeUser(user) {
    if (!user) return null;
    const { passwordHash: _removed, ...safe } = user;
    return safe;
  }

  function insertUser({ email, userCode, fullName, password, role, department = 'LPU Campus', active = true }) {
    const normEmail = email.trim().toLowerCase();
    const normCode = (userCode || '').trim().toLowerCase();

    if (emailIndex.has(normEmail)) {
      throw new Error('EMAIL_EXISTS');
    }
    if (normCode && userIdIndex.has(normCode)) {
      throw new Error('USER_CODE_EXISTS');
    }
    if (!ALLOWED_ROLES.includes(role)) {
      throw new Error('INVALID_ROLE');
    }

    const id = `usr-${role}-${crypto.randomUUID().slice(0, 8)}`;
    const record = {
      id,
      email: normEmail,
      userCode: userCode || id.toUpperCase(),
      fullName: fullName.trim(),
      role,
      department,
      active,
      passwordHash: hashPasswordPBKDF2(password),
      favoriteStopIds: role === 'student' ? ['stop-block-34-lib', 'stop-uni-mall'] : [],
      savedRouteIds: role === 'student' ? ['route-blue-express'] : [],
      createdAt: new Date().toISOString(),
    };

    users.set(id, record);
    emailIndex.set(normEmail, id);
    if (normCode) userIdIndex.set(normCode, id);
    return sanitizeUser(record);
  }

  function seedIfEmpty() {
    if (users.size > 0) return;
    insertUser({
      email: 'admin@project.com',
      userCode: 'ADM-001',
      fullName: 'System Administrator',
      password: 'password123',
      role: 'admin',
      department: 'Central Transport Control',
    });
    insertUser({
      email: 'staff@project.com',
      userCode: 'STF-201',
      fullName: 'Transport Operations Staff',
      password: 'password123',
      role: 'staff',
      department: 'Fleet & Dispatch Operations',
    });
    insertUser({
      email: 'student@project.com',
      userCode: '12214589',
      fullName: 'Maanas Pandey',
      password: 'password123',
      role: 'student',
      department: 'School of Computer Science & Engineering',
    });
    insertUser({
      email: 'guest@project.com',
      userCode: 'GST-901',
      fullName: 'Campus Visitor (Guest)',
      password: 'password123',
      role: 'guest',
      department: 'Public Visitor Access',
    });
    logAudit('system', 'admin', 'SEED_DATABASE', '4 predefined role accounts', 'SUCCESS');
  }

  function signSessionId(sessionId) {
    const sig = crypto
      .createHmac('sha256', sessionSecret)
      .update(sessionId)
      .digest('hex');
    return `${sessionId}.${sig}`;
  }

  function verifySignedSessionToken(signedToken) {
    if (!signedToken || !signedToken.includes('.')) return null;
    const [sessionId, sig] = signedToken.split('.');
    if (!sessionId || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', sessionSecret)
      .update(sessionId)
      .digest('hex');
    const sigBuf = Buffer.from(sig, 'hex');
    const expBuf = Buffer.from(expectedSig, 'hex');
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

    const session = sessions.get(sessionId);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      sessions.delete(sessionId);
      return null;
    }
    const user = users.get(session.userId);
    if (!user || !user.active) return null;
    return { sessionId, user: sanitizeUser(user) };
  }

  function authenticate(identifier, password) {
    if (!identifier || !password) return null;
    const norm = identifier.trim().toLowerCase();
    const userId = emailIndex.get(norm) || userIdIndex.get(norm);
    if (!userId) {
      logAudit(norm, 'unknown', 'LOGIN_FAILED', 'Non-existent account', '403_FORBIDDEN');
      return null;
    }
    const user = users.get(userId);
    if (!user || !user.active) {
      logAudit(norm, user?.role || 'unknown', 'LOGIN_FAILED', 'Account inactive', '403_FORBIDDEN');
      return null;
    }
    if (!verifyPasswordPBKDF2(password, user.passwordHash)) {
      logAudit(user.email, user.role, 'LOGIN_FAILED', 'Invalid password', '403_FORBIDDEN');
      return null;
    }

    const sessionId = crypto.randomBytes(24).toString('hex');
    sessions.set(sessionId, {
      userId: user.id,
      role: user.role,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    logAudit(user.email, user.role, 'LOGIN_SUCCESS', `Session issued for ${user.role}`, '200_OK');
    return {
      signedToken: signSessionId(sessionId),
      user: sanitizeUser(user),
    };
  }

  function invalidateSession(signedToken) {
    if (!signedToken || !signedToken.includes('.')) return false;
    const [sessionId] = signedToken.split('.');
    const existing = sessions.get(sessionId);
    if (existing) {
      const user = users.get(existing.userId);
      logAudit(user?.email || 'unknown', existing.role, 'LOGOUT', 'Session invalidated', '200_OK');
    }
    return sessions.delete(sessionId);
  }

  function updateOwnProfile(userId, updates) {
    const user = users.get(userId);
    if (!user) return null;
    if (typeof updates.fullName === 'string' && updates.fullName.trim()) {
      user.fullName = updates.fullName.trim();
    }
    if (typeof updates.department === 'string' && updates.department.trim()) {
      user.department = updates.department.trim();
    }
    if (typeof updates.newPassword === 'string' && updates.newPassword.length >= 6) {
      user.passwordHash = hashPasswordPBKDF2(updates.newPassword);
    }
    users.set(userId, user);
    logAudit(user.email, user.role, 'PROFILE_UPDATE', user.id, '200_OK');
    return sanitizeUser(user);
  }

  function setUserActiveStatus(targetUserId, active, actor) {
    const target = users.get(targetUserId);
    if (!target) return null;
    target.active = Boolean(active);
    users.set(targetUserId, target);
    if (!target.active) {
      for (const [sid, sess] of sessions.entries()) {
        if (sess.userId === targetUserId) sessions.delete(sid);
      }
    }
    logAudit(actor.email, actor.role, active ? 'ACTIVATE_USER' : 'DEACTIVATE_USER', target.email, '200_OK');
    return sanitizeUser(target);
  }

  seedIfEmpty();

  return {
    insertUser,
    authenticate,
    verifySignedSessionToken,
    invalidateSession,
    updateOwnProfile,
    setUserActiveStatus,
    listUsers: () => Array.from(users.values()).map(sanitizeUser),
    getAuditLogs: () => [...auditLogs],
    getStaffTasks: () => [...staffTasks],
    addGuestInquiry: inquiry => {
      const entry = {
        id: `inq-${Date.now()}`,
        ...inquiry,
        createdAt: new Date().toISOString(),
      };
      guestInquiries.unshift(entry);
      return entry;
    },
    getGuestInquiries: () => [...guestInquiries],
    logAudit,
  };
}
