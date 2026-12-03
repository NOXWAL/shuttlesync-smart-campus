import { UserRole } from '../types';

const PBKDF2_ITERATIONS = 100_000;

function toHex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export async function hashPasswordPBKDF2(password: string, existingSaltHex?: string): Promise<string> {
  const saltHex = existingSaltHex || generateSaltHex();
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const saltBytes = fromHex(saltHex);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return `${saltHex}:${toHex(derivedBits)}`;
}

export async function verifyPasswordPBKDF2(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [saltHex, expectedHex] = storedHash.split(':');
  if (!saltHex || !expectedHex) return false;

  const computed = await hashPasswordPBKDF2(password, saltHex);
  const [, computedHex] = computed.split(':');
  if (!computedHex || computedHex.length !== expectedHex.length) return false;

  // Constant-time string comparison
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ computedHex.charCodeAt(i);
  }
  return diff === 0;
}

export function getDashboardRouteForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'admin';
    case 'staff':
      return 'staff';
    case 'student':
      return 'student';
    case 'guest':
    default:
      return 'guest';
  }
}

export const ROLE_ALLOWED_TABS: Record<UserRole, string[]> = {
  admin: [
    'admin',
    'overview',
    'live-map',
    'routes',
    'fleet',
    'drivers',
    'students',
    'occupancy',
    'notifications',
    'analytics',
    'settings',
    'design-thinking',
  ],
  staff: [
    'staff',
    'overview',
    'live-map',
    'routes',
    'fleet',
    'drivers',
    'occupancy',
    'notifications',
    'design-thinking',
  ],
  student: [
    'student',
    'overview',
    'live-map',
    'planner',
    'occupancy',
    'notifications',
    'design-thinking',
  ],
  guest: [
    'guest',
    'overview',
    'live-map',
    'design-thinking',
  ],
};

export function isTabAllowedForRole(tab: string, role: UserRole | null): boolean {
  if (tab === 'login' || tab === 'register') return true;
  if (!role) {
    // Unauthenticated visitors may only view login/register/overview/live-map preview/design-thinking
    return ['overview', 'live-map', 'design-thinking'].includes(tab);
  }
  return ROLE_ALLOWED_TABS[role].includes(tab);
}
