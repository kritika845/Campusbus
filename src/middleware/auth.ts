import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import {
  hashPasswordLocal,
  loadDb,
  saveDb,
  verifyPasswordLocal,
  type DbUser,
} from '../data/store.ts';
import { decodeDirectToken, encodeDirectToken } from '../lib/directToken.ts';

export interface AppUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: 'student' | 'faculty' | 'driver' | 'admin';
  driverId: number | null;
  emailVerified?: boolean;
  preferredLang: 'en' | 'hi';
}

export interface AuthRequest extends Request {
  appUser?: AppUser;
  sessionTokenHash?: string;
}

export const hashPassword = hashPasswordLocal;
export const verifyPassword = verifyPasswordLocal;

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSessionForUser(userId: number): string {
  const db = loadDb();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 7); // 7 days

  // Purge expired sessions
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt) > now);
  db.sessions.push({
    tokenHash,
    userId,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  });
  saveDb(db);
  return rawToken;
}

export function createDirectSession(user: AppUser): string {
  return encodeDirectToken(user);
}

export function revokeSession(token: string): void {
  if (!token || token.startsWith('direct.')) return;
  const db = loadDb();
  const tokenHash = hashSessionToken(token);
  const before = db.sessions.length;
  db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
  if (db.sessions.length !== before) {
    saveDb(db);
  }
}

export function toAppUser(row: DbUser): AppUser {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    driverId: row.driverId,
    emailVerified: Boolean(row.emailVerified),
    preferredLang: row.preferredLang === 'hi' ? 'hi' : 'en',
  };
}

export const requireAuth = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please log in to continue.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing session token. Please log in.' });
    return;
  }

  // Stateless direct token fallback support
  const directUser = decodeDirectToken(token);
  if (directUser) {
    req.appUser = directUser;
    req.sessionTokenHash = hashSessionToken(token);
    next();
    return;
  }

  const db = loadDb();
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const session = db.sessions.find(
    (s) => s.tokenHash === tokenHash && new Date(s.expiresAt) > now,
  );
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
    return;
  }

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found. Please log in again.' });
    return;
  }

  req.appUser = toAppUser(user);
  req.sessionTokenHash = tokenHash;
  next();
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (!req.appUser || req.appUser.role !== 'admin') {
    res.status(403).json({ error: 'Admin login required for this action.' });
    return;
  }
  next();
};

export const requireDriverOrAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (!req.appUser || (req.appUser.role !== 'driver' && req.appUser.role !== 'admin')) {
    res.status(403).json({ error: 'Driver or Admin login required.' });
    return;
  }
  next();
};
