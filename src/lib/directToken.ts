import type { AppUser } from '../types.ts';

const DIRECT_PREFIX = 'direct.';

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): string | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
    const binary =
      typeof atob === 'function'
        ? atob(padded)
        : Buffer.from(padded, 'base64').toString('binary');
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeDirectToken(user: AppUser): string {
  return `${DIRECT_PREFIX}${toBase64Url(JSON.stringify(user))}`;
}

export function decodeDirectToken(token: string): AppUser | null {
  if (!token || !token.startsWith(DIRECT_PREFIX)) return null;
  const raw = fromBase64Url(token.slice(DIRECT_PREFIX.length));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AppUser>;
    if (!parsed || typeof parsed !== 'object') return null;
    const role: AppUser['role'] =
      parsed.role === 'admin' ||
      parsed.role === 'driver' ||
      parsed.role === 'faculty' ||
      parsed.role === 'student'
        ? parsed.role
        : 'student';
    return {
      id: typeof parsed.id === 'number' && parsed.id < 0 ? parsed.id : -1,
      uid: typeof parsed.uid === 'string' && parsed.uid ? parsed.uid : 'direct_user',
      email: typeof parsed.email === 'string' && parsed.email ? parsed.email : 'user@campus.edu',
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName
          ? parsed.displayName
          : 'Campus User',
      role,
      driverId: null,
      emailVerified: true,
      preferredLang: parsed.preferredLang === 'hi' ? 'hi' : 'en',
    };
  } catch {
    return null;
  }
}

export function buildDirectUser(params: {
  panel: 'passenger' | 'driver' | 'admin';
  identifier?: string;
  displayName?: string;
  passengerType?: 'student' | 'faculty';
  preferredLang?: 'en' | 'hi';
}): AppUser {
  const { panel, identifier = '', displayName = '', passengerType = 'student', preferredLang = 'en' } = params;
  const cleanId = identifier.trim();
  const fallbackEmail =
    panel === 'admin'
      ? 'admin@campus.edu'
      : panel === 'driver'
        ? 'driver@campus.edu'
        : 'student@campus.edu';
  const email = cleanId
    ? cleanId.includes('@')
      ? cleanId.toLowerCase()
      : `${cleanId.toLowerCase().replace(/[^a-z0-9._-]/g, '') || panel}@campus.edu`
    : fallbackEmail;

  const derivedName = cleanId
    ? cleanId.includes('@')
      ? cleanId.split('@')[0].replace(/[._-]+/g, ' ').trim()
      : cleanId
    : panel === 'admin'
      ? 'Admin User'
      : panel === 'driver'
        ? 'Driver User'
        : 'Campus User';

  const formattedName =
    displayName.trim() ||
    derivedName
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ') ||
    'Campus User';

  const role: AppUser['role'] =
    panel === 'admin'
      ? 'admin'
      : panel === 'driver'
        ? 'driver'
        : passengerType === 'faculty'
          ? 'faculty'
          : 'student';

  return {
    id: -Math.max(1, Math.floor(Date.now() % 1000000)),
    uid: `direct_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    email,
    displayName: formattedName,
    role,
    driverId: null,
    emailVerified: true,
    preferredLang,
  };
}
