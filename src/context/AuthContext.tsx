import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { hashPasswordPBKDF2, verifyPasswordPBKDF2 } from '../lib/rbacCrypto';
import { UserProfile, UserRole, RoleAuditLog, StaffTask, GuestInquiry } from '../types';

interface StoredUserRecord extends UserProfile {
  passwordHash: string;
}

interface StoredSessionRecord {
  token: string;
  userId: string;
  role: UserRole;
  expiresAt: number;
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isLiveSupabase: boolean;
  signIn: (
    identifier: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<{ success: boolean; error?: string; role?: UserRole }>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    studentId: string,
    requestedRole?: UserRole
  ) => Promise<{ success: boolean; error?: string; statusCode?: number; role?: UserRole }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string; message?: string }>;
  updatePassword: (newPassword: string) => Promise<{ success: boolean; error?: string }>;
  updateProfile: (updates: Partial<UserProfile>, targetUserId?: string) => Promise<{ success: boolean; error?: string; statusCode?: number }>;
  // Admin-only RBAC methods
  listAllUsers: () => { success: boolean; users?: UserProfile[]; error?: string; statusCode?: number };
  adminCreateUser: (payload: {
    email: string;
    fullName: string;
    userCode: string;
    role: UserRole;
    password?: string;
    department?: string;
  }) => Promise<{ success: boolean; user?: UserProfile; error?: string; statusCode?: number }>;
  adminToggleUserStatus: (targetUserId: string, active: boolean) => { success: boolean; error?: string; statusCode?: number };
  getAuditLogs: () => { success: boolean; logs?: RoleAuditLog[]; error?: string; statusCode?: number };
  // Staff-only RBAC methods
  getStaffTasks: () => { success: boolean; tasks?: StaffTask[]; error?: string; statusCode?: number };
  updateStaffTaskStatus: (taskId: string, status: StaffTask['status']) => { success: boolean; error?: string; statusCode?: number };
  // Guest-only RBAC methods
  getGuestInquiries: () => { success: boolean; inquiries?: GuestInquiry[]; error?: string; statusCode?: number };
  submitGuestInquiry: (subject: string, message: string) => { success: boolean; inquiry?: GuestInquiry; error?: string; statusCode?: number };
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LOCAL_SESSION_TOKEN_KEY = 'shuttlesync_rbac_session_token';
const LOCAL_SESSIONS_STORE_KEY = 'shuttlesync_rbac_sessions_store';
const LOCAL_USERS_DB_KEY = 'shuttlesync_rbac_users_v2';
const LOCAL_AUDIT_LOGS_KEY = 'shuttlesync_rbac_audit_logs';
const LOCAL_STAFF_TASKS_KEY = 'shuttlesync_rbac_staff_tasks';
const LOCAL_GUEST_INQUIRIES_KEY = 'shuttlesync_rbac_guest_inquiries';

const DEFAULT_STAFF_TASKS: StaffTask[] = [
  {
    id: 'tsk-101',
    title: 'Morning Gate 1 Express Headway Check',
    department: 'LPU Transport Operations',
    status: 'In Progress',
    priority: 'High',
    assignedTo: 'staff@project.com',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tsk-102',
    title: 'Verify Hostel BH-4 Evening Shuttle Boarding Queue',
    department: 'Commuter Support',
    status: 'Pending',
    priority: 'Medium',
    assignedTo: 'staff@project.com',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tsk-103',
    title: 'Inspect EV Charging Dock at Uni-Mall Square',
    department: 'Fleet Maintenance',
    status: 'Completed',
    priority: 'Low',
    assignedTo: 'staff@project.com',
    updatedAt: new Date().toISOString(),
  },
];

function sanitizeUser(record: StoredUserRecord): UserProfile {
  const { passwordHash: _removed, ...safe } = record;
  return safe;
}

function readUsersDb(): StoredUserRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_DB_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeUsersDb(users: StoredUserRecord[]) {
  localStorage.setItem(LOCAL_USERS_DB_KEY, JSON.stringify(users));
}

function appendAuditLog(actorEmail: string, actorRole: string, action: string, target: string, status: string) {
  try {
    const raw = localStorage.getItem(LOCAL_AUDIT_LOGS_KEY);
    const logs: RoleAuditLog[] = raw ? JSON.parse(raw) : [];
    logs.unshift({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorEmail,
      actorRole,
      action,
      target,
      status,
    });
    localStorage.setItem(LOCAL_AUDIT_LOGS_KEY, JSON.stringify(logs.slice(0, 100)));
  } catch {
    // ignore storage errors
  }
}

async function seedDatabaseIfEmpty(): Promise<void> {
  const existing = readUsersDb();
  if (existing.length > 0) return;

  const defaultHash = await hashPasswordPBKDF2('password123');
  const seedUsers: StoredUserRecord[] = [
    {
      id: 'usr-admin-001',
      email: 'admin@project.com',
      userCode: 'ADM-001',
      studentId: 'ADM-001',
      fullName: 'System Administrator',
      role: 'admin',
      department: 'Central Transport Control',
      active: true,
      passwordHash: await hashPasswordPBKDF2('password123'),
      favoriteStopIds: [],
      savedRouteIds: [],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'usr-staff-201',
      email: 'staff@project.com',
      userCode: 'STF-201',
      studentId: 'STF-201',
      fullName: 'Transport Operations Staff',
      role: 'staff',
      department: 'Fleet & Dispatch Operations',
      active: true,
      passwordHash: await hashPasswordPBKDF2('password123'),
      favoriteStopIds: [],
      savedRouteIds: [],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'usr-student-12214589',
      email: 'student@project.com',
      userCode: '12214589',
      studentId: '12214589',
      fullName: 'Maanas Pandey',
      role: 'student',
      department: 'School of Computer Science & Engineering',
      active: true,
      passwordHash: defaultHash,
      favoriteStopIds: ['stop-block-34-lib', 'stop-uni-mall'],
      savedRouteIds: ['route-blue-express'],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'usr-guest-901',
      email: 'guest@project.com',
      userCode: 'GST-901',
      studentId: 'GST-901',
      fullName: 'Campus Visitor (Guest)',
      role: 'guest',
      department: 'Public Visitor Access',
      active: true,
      passwordHash: await hashPasswordPBKDF2('password123'),
      favoriteStopIds: [],
      savedRouteIds: [],
      createdAt: new Date().toISOString(),
    },
  ];

  writeUsersDb(seedUsers);
  if (!localStorage.getItem(LOCAL_STAFF_TASKS_KEY)) {
    localStorage.setItem(LOCAL_STAFF_TASKS_KEY, JSON.stringify(DEFAULT_STAFF_TASKS));
  }
  appendAuditLog('system', 'admin', 'SEED_ACCOUNTS', 'admin, staff, student, guest', '200_OK');
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const initializeAuth = async () => {
      try {
        await seedDatabaseIfEmpty();

        if (isSupabaseConfigured && supabase) {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', session.user.id)
              .single();

            if (profile) {
              setUser({
                id: profile.id,
                email: profile.email || session.user.email || '',
                fullName: profile.full_name || 'LPU Commuter',
                studentId: profile.student_id || '12200000',
                userCode: profile.student_id || '12200000',
                role: (profile.role as UserRole) || 'student',
                active: true,
                avatarUrl: profile.avatar_url || '',
                favoriteStopIds: profile.favorite_stops || ['stop-block-34-lib'],
                savedRouteIds: profile.saved_routes || ['route-blue-express'],
                createdAt: profile.created_at || new Date().toISOString(),
              });
              setIsLoading(false);
              return;
            }
          }
        }

        // Restore signed session token from local/session storage
        const activeToken =
          localStorage.getItem(LOCAL_SESSION_TOKEN_KEY) ||
          sessionStorage.getItem(LOCAL_SESSION_TOKEN_KEY);

        if (activeToken) {
          const sessionsRaw = localStorage.getItem(LOCAL_SESSIONS_STORE_KEY);
          const sessions: Record<string, StoredSessionRecord> = sessionsRaw ? JSON.parse(sessionsRaw) : {};
          const sess = sessions[activeToken];

          if (sess && Date.now() < sess.expiresAt) {
            const dbUsers = readUsersDb();
            const found = dbUsers.find(u => u.id === sess.userId && u.active !== false);
            if (found) {
              setUser(sanitizeUser(found));
            } else {
              delete sessions[activeToken];
              localStorage.setItem(LOCAL_SESSIONS_STORE_KEY, JSON.stringify(sessions));
              localStorage.removeItem(LOCAL_SESSION_TOKEN_KEY);
              sessionStorage.removeItem(LOCAL_SESSION_TOKEN_KEY);
            }
          } else if (sess) {
            delete sessions[activeToken];
            localStorage.setItem(LOCAL_SESSIONS_STORE_KEY, JSON.stringify(sessions));
            localStorage.removeItem(LOCAL_SESSION_TOKEN_KEY);
            sessionStorage.removeItem(LOCAL_SESSION_TOKEN_KEY);
          }
        }
      } catch (err) {
        console.error('Auth initialization failed:', err);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const signIn = async (
    identifier: string,
    password: string,
    rememberMe = true
  ): Promise<{ success: boolean; error?: string; role?: UserRole }> => {
    const trimmedId = identifier.trim().toLowerCase();
    if (!trimmedId || !password) {
      return { success: false, error: 'Email / User ID and password are required.' };
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedId,
        password,
      });
      if (error) return { success: false, error: error.message };
      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();
        const role = (profile?.role as UserRole) || 'student';
        setUser({
          id: data.user.id,
          email: data.user.email || trimmedId,
          fullName: profile?.full_name || 'LPU User',
          studentId: profile?.student_id || '12200000',
          role,
          active: true,
          favoriteStopIds: profile?.favorite_stops || [],
          savedRouteIds: profile?.saved_routes || [],
          createdAt: data.user.created_at,
        });
        return { success: true, role };
      }
    }

    await seedDatabaseIfEmpty();
    const usersDb = readUsersDb();
    const matchedUser = usersDb.find(
      u =>
        u.email.toLowerCase() === trimmedId ||
        u.studentId.toLowerCase() === trimmedId ||
        (u.userCode && u.userCode.toLowerCase() === trimmedId)
    );

    if (!matchedUser) {
      appendAuditLog(trimmedId, 'unknown', 'LOGIN_FAILED', 'Account not found', '403_FORBIDDEN');
      return { success: false, error: 'Invalid credentials. Account not found.' };
    }

    if (matchedUser.active === false) {
      appendAuditLog(matchedUser.email, matchedUser.role, 'LOGIN_FAILED', 'Deactivated account', '403_FORBIDDEN');
      return { success: false, error: 'This account has been deactivated by an Administrator.' };
    }

    const isPasswordValid = await verifyPasswordPBKDF2(password, matchedUser.passwordHash);
    if (!isPasswordValid) {
      appendAuditLog(matchedUser.email, matchedUser.role, 'LOGIN_FAILED', 'Incorrect password', '403_FORBIDDEN');
      return { success: false, error: 'Incorrect password. Each account uses its own single credential.' };
    }

    // Create server-style session token
    const tokenBytes = new Uint8Array(24);
    crypto.getRandomValues(tokenBytes);
    const token = Array.from(tokenBytes, b => b.toString(16).padStart(2, '0')).join('');

    const sessionsRaw = localStorage.getItem(LOCAL_SESSIONS_STORE_KEY);
    const sessions: Record<string, StoredSessionRecord> = sessionsRaw ? JSON.parse(sessionsRaw) : {};
    sessions[token] = {
      token,
      userId: matchedUser.id,
      role: matchedUser.role,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    };
    localStorage.setItem(LOCAL_SESSIONS_STORE_KEY, JSON.stringify(sessions));

    if (rememberMe) {
      localStorage.setItem(LOCAL_SESSION_TOKEN_KEY, token);
      sessionStorage.removeItem(LOCAL_SESSION_TOKEN_KEY);
    } else {
      sessionStorage.setItem(LOCAL_SESSION_TOKEN_KEY, token);
      localStorage.removeItem(LOCAL_SESSION_TOKEN_KEY);
    }

    const safeProfile = sanitizeUser(matchedUser);
    setUser(safeProfile);
    appendAuditLog(matchedUser.email, matchedUser.role, 'LOGIN_SUCCESS', `Role: ${matchedUser.role}`, '200_OK');

    return { success: true, role: matchedUser.role };
  };

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    studentId: string,
    requestedRole: UserRole = 'student'
  ): Promise<{ success: boolean; error?: string; statusCode?: number; role?: UserRole }> => {
    // STRICT RBAC: Never allow public sign-up to self-assign admin or staff
    if (requestedRole !== 'student' && requestedRole !== 'guest') {
      appendAuditLog(
        email || 'anonymous',
        requestedRole,
        'PRIVILEGE_ESCALATION_BLOCKED',
        'Public /register',
        '403_FORBIDDEN'
      );
      return {
        success: false,
        statusCode: 403,
        error: `403 Forbidden: Public registration cannot assign '${requestedRole}' role. Only 'student' or 'guest' accounts are permitted.`,
      };
    }

    const normEmail = email.trim().toLowerCase();
    const normId = studentId.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail)) {
      return { success: false, error: 'Please enter a valid email address.' };
    }
    if (password.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters long.' };
    }

    await seedDatabaseIfEmpty();
    const usersDb = readUsersDb();

    if (usersDb.some(u => u.email.toLowerCase() === normEmail)) {
      return { success: false, error: 'An account with this email already exists.' };
    }
    if (normId && usersDb.some(u => u.studentId.toLowerCase() === normId.toLowerCase())) {
      return { success: false, error: 'This User / Student ID is already registered.' };
    }

    const passwordHash = await hashPasswordPBKDF2(password);
    const newUser: StoredUserRecord = {
      id: `usr-${requestedRole}-${Date.now()}`,
      email: normEmail,
      studentId: normId || `GST-${Date.now().toString().slice(-4)}`,
      userCode: normId || `GST-${Date.now().toString().slice(-4)}`,
      fullName: fullName.trim(),
      role: requestedRole,
      department: requestedRole === 'student' ? 'LPU Student Commuter' : 'Public Guest Visitor',
      active: true,
      passwordHash,
      favoriteStopIds: requestedRole === 'student' ? ['stop-lpu-gate1'] : [],
      savedRouteIds: [],
      createdAt: new Date().toISOString(),
    };

    usersDb.push(newUser);
    writeUsersDb(usersDb);
    appendAuditLog(newUser.email, requestedRole, 'REGISTER_ACCOUNT', newUser.id, '201_CREATED');

    // Automatically log in the newly registered user
    await signIn(newUser.email, password, true);
    return { success: true, role: requestedRole };
  };

  const signOut = async () => {
    const activeToken =
      localStorage.getItem(LOCAL_SESSION_TOKEN_KEY) ||
      sessionStorage.getItem(LOCAL_SESSION_TOKEN_KEY);

    if (activeToken) {
      const sessionsRaw = localStorage.getItem(LOCAL_SESSIONS_STORE_KEY);
      const sessions: Record<string, StoredSessionRecord> = sessionsRaw ? JSON.parse(sessionsRaw) : {};
      delete sessions[activeToken];
      localStorage.setItem(LOCAL_SESSIONS_STORE_KEY, JSON.stringify(sessions));
    }

    if (user) {
      appendAuditLog(user.email, user.role, 'LOGOUT', 'Session invalidated', '200_OK');
    }

    localStorage.removeItem(LOCAL_SESSION_TOKEN_KEY);
    sessionStorage.removeItem(LOCAL_SESSION_TOKEN_KEY);

    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  };

  const resetPassword = async (email: string) => {
    const normEmail = email.trim().toLowerCase();
    const usersDb = readUsersDb();
    const found = usersDb.find(u => u.email.toLowerCase() === normEmail);
    if (!found) {
      return { success: false, error: 'No account found with that email address.' };
    }
    return {
      success: true,
      message: `Password recovery link dispatched to ${normEmail}. Your account and role (${found.role}) remain preserved.`,
    };
  };

  const updatePassword = async (newPassword: string) => {
    if (!user) return { success: false, error: 'Not authenticated.' };
    if (newPassword.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters.' };
    }

    const usersDb = readUsersDb();
    const idx = usersDb.findIndex(u => u.id === user.id);
    if (idx !== -1) {
      usersDb[idx].passwordHash = await hashPasswordPBKDF2(newPassword);
      writeUsersDb(usersDb);
      appendAuditLog(user.email, user.role, 'PASSWORD_UPDATED', user.id, '200_OK');
    }
    return { success: true };
  };

  const updateProfile = async (
    updates: Partial<UserProfile>,
    targetUserId?: string
  ): Promise<{ success: boolean; error?: string; statusCode?: number }> => {
    if (!user) {
      return { success: false, statusCode: 403, error: '403 Forbidden: Authentication required.' };
    }
    // Strict ownership check: block IDOR
    if (targetUserId && targetUserId !== user.id) {
      appendAuditLog(user.email, user.role, 'IDOR_BLOCKED', targetUserId, '403_FORBIDDEN');
      return { success: false, statusCode: 403, error: '403 Forbidden: Cannot modify another user profile.' };
    }

    // Prevent self-escalation via profile update
    const { role: _ignoredRole, id: _ignoredId, active: _ignoredActive, ...safeUpdates } = updates;

    const usersDb = readUsersDb();
    const idx = usersDb.findIndex(u => u.id === user.id);
    if (idx !== -1) {
      usersDb[idx] = { ...usersDb[idx], ...safeUpdates };
      writeUsersDb(usersDb);
      const updatedSafe = sanitizeUser(usersDb[idx]);
      setUser(updatedSafe);
      appendAuditLog(user.email, user.role, 'PROFILE_UPDATE', user.id, '200_OK');
    }
    return { success: true };
  };

  // ADMIN-ONLY RBAC METHODS
  const listAllUsers = useCallback(() => {
    if (!user || user.role !== 'admin') {
      appendAuditLog(user?.email || 'anonymous', user?.role || 'none', 'ADMIN_ACCESS_DENIED', 'listAllUsers', '403_FORBIDDEN');
      return { success: false, statusCode: 403, error: '403 Forbidden: Admin role required.' };
    }
    return { success: true, users: readUsersDb().map(sanitizeUser) };
  }, [user]);

  const adminCreateUser = async (payload: {
    email: string;
    fullName: string;
    userCode: string;
    role: UserRole;
    password?: string;
    department?: string;
  }) => {
    if (!user || user.role !== 'admin') {
      appendAuditLog(user?.email || 'anonymous', user?.role || 'none', 'ADMIN_CREATE_DENIED', payload.email, '403_FORBIDDEN');
      return { success: false, statusCode: 403, error: '403 Forbidden: Admin role required.' };
    }

    const normEmail = payload.email.trim().toLowerCase();
    const usersDb = readUsersDb();
    if (usersDb.some(u => u.email.toLowerCase() === normEmail)) {
      return { success: false, error: 'Email already exists.' };
    }

    const passwordHash = await hashPasswordPBKDF2(payload.password || 'password123');
    const created: StoredUserRecord = {
      id: `usr-${payload.role}-${Date.now()}`,
      email: normEmail,
      studentId: payload.userCode.trim(),
      userCode: payload.userCode.trim(),
      fullName: payload.fullName.trim(),
      role: payload.role,
      department: payload.department || 'LPU Campus',
      active: true,
      passwordHash,
      favoriteStopIds: [],
      savedRouteIds: [],
      createdAt: new Date().toISOString(),
    };
    usersDb.push(created);
    writeUsersDb(usersDb);
    appendAuditLog(user.email, 'admin', 'CREATE_USER', `${created.email} (${created.role})`, '201_CREATED');
    return { success: true, user: sanitizeUser(created) };
  };

  const adminToggleUserStatus = (targetUserId: string, active: boolean) => {
    if (!user || user.role !== 'admin') {
      return { success: false, statusCode: 403, error: '403 Forbidden: Admin role required.' };
    }
    const usersDb = readUsersDb();
    const idx = usersDb.findIndex(u => u.id === targetUserId);
    if (idx === -1) return { success: false, error: 'User not found.' };
    usersDb[idx].active = active;
    writeUsersDb(usersDb);
    appendAuditLog(user.email, 'admin', active ? 'ACTIVATE_USER' : 'DEACTIVATE_USER', usersDb[idx].email, '200_OK');
    return { success: true };
  };

  const getAuditLogs = useCallback(() => {
    if (!user || user.role !== 'admin') {
      return { success: false, statusCode: 403, error: '403 Forbidden: Admin role required.' };
    }
    const raw = localStorage.getItem(LOCAL_AUDIT_LOGS_KEY);
    const logs: RoleAuditLog[] = raw ? JSON.parse(raw) : [];
    return { success: true, logs };
  }, [user]);

  // STAFF-ONLY RBAC METHODS
  const getStaffTasks = useCallback(() => {
    if (!user || user.role !== 'staff') {
      appendAuditLog(user?.email || 'anonymous', user?.role || 'none', 'STAFF_ACCESS_DENIED', 'getStaffTasks', '403_FORBIDDEN');
      return { success: false, statusCode: 403, error: '403 Forbidden: Staff role required.' };
    }
    const raw = localStorage.getItem(LOCAL_STAFF_TASKS_KEY);
    const tasks: StaffTask[] = raw ? JSON.parse(raw) : DEFAULT_STAFF_TASKS;
    return { success: true, tasks };
  }, [user]);

  const updateStaffTaskStatus = (taskId: string, status: StaffTask['status']) => {
    if (!user || user.role !== 'staff') {
      return { success: false, statusCode: 403, error: '403 Forbidden: Staff role required.' };
    }
    const raw = localStorage.getItem(LOCAL_STAFF_TASKS_KEY);
    const tasks: StaffTask[] = raw ? JSON.parse(raw) : DEFAULT_STAFF_TASKS;
    const updated = tasks.map(t => (t.id === taskId ? { ...t, status, updatedAt: new Date().toISOString() } : t));
    localStorage.setItem(LOCAL_STAFF_TASKS_KEY, JSON.stringify(updated));
    appendAuditLog(user.email, 'staff', 'UPDATE_TASK_STATUS', `${taskId} -> ${status}`, '200_OK');
    return { success: true };
  };

  // GUEST-ONLY RBAC METHODS
  const getGuestInquiries = useCallback(() => {
    if (!user || user.role !== 'guest') {
      return { success: false, statusCode: 403, error: '403 Forbidden: Guest role required.' };
    }
    const raw = localStorage.getItem(LOCAL_GUEST_INQUIRIES_KEY);
    const all: GuestInquiry[] = raw ? JSON.parse(raw) : [];
    return { success: true, inquiries: all.filter(i => i.userId === user.id) };
  }, [user]);

  const submitGuestInquiry = (subject: string, message: string) => {
    if (!user || user.role !== 'guest') {
      return { success: false, statusCode: 403, error: '403 Forbidden: Guest role required.' };
    }
    const raw = localStorage.getItem(LOCAL_GUEST_INQUIRIES_KEY);
    const all: GuestInquiry[] = raw ? JSON.parse(raw) : [];
    const inquiry: GuestInquiry = {
      id: `inq-${Date.now()}`,
      userId: user.id,
      email: user.email,
      subject: subject.trim(),
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };
    all.unshift(inquiry);
    localStorage.setItem(LOCAL_GUEST_INQUIRIES_KEY, JSON.stringify(all));
    appendAuditLog(user.email, 'guest', 'SUBMIT_INQUIRY', inquiry.subject, '201_CREATED');
    return { success: true, inquiry };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        isLiveSupabase: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        resetPassword,
        updatePassword,
        updateProfile,
        listAllUsers,
        adminCreateUser,
        adminToggleUserStatus,
        getAuditLogs,
        getStaffTasks,
        updateStaffTaskStatus,
        getGuestInquiries,
        submitGuestInquiry,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
