import { NextApiRequest, NextApiResponse } from 'next';
import { serialize, parse } from 'cookie';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { IncomingMessage } from 'http';
import type { StaffRole } from './staffRoles';
import { isMasterAdminEmail } from './adminEmail';

export interface Session {
  userId: number;
  username: string;
  email: string;
  tier: string;
  staffRole?: StaffRole;
  realStaffRole?: StaffRole;
  staffViewOnly?: boolean;
  passwordResetRequired?: boolean;
  staffProvisional?: boolean;
  staffAllowedPermissions?: string[];
  staffDeniedPermissions?: string[];
  roleAllowedPermissions?: string[];
  roleDeniedPermissions?: string[];
  createdAt: number;
  expiresAt: number;
  lastActivity: number;
}

const SESSION_COOKIE_NAME = 'migistus_session';
const SESSION_DURATION = 30 * 24 * 60 * 60 * 1000; // 30 days in milliseconds
export const ADMIN_SESSION_DURATION = 8 * 60 * 60 * 1000;

// Environment detection
const isProduction = () => {
  return process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
};

// File-based storage for development
const SESSIONS_FILE = path.join(process.cwd(), '.cache', 'sessions.json');

/**
 * Database functions (lazy-loaded to avoid circular dependencies)
 */
let dbModule: any = null;
async function getDb() {
  if (!dbModule) {
    dbModule = await import('./db');
  }
  return dbModule.db;
}

/**
 * Ensure sessions file exists (dev only)
 */
function ensureSessionsFile(): void {
  if (isProduction()) return;
  
  if (!fs.existsSync(SESSIONS_FILE)) {
    const dir = path.dirname(SESSIONS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(SESSIONS_FILE, '{}');
  }
}

/**
 * Read sessions from file (dev only)
 */
function readSessionsFile(): Record<string, Session> {
  try {
    ensureSessionsFile();
    const data = fs.readFileSync(SESSIONS_FILE, 'utf-8');
    const sessions = JSON.parse(data) as Record<string, Session>;
    
    // Clean expired sessions
    const now = Date.now();
    const activeSessions: Record<string, Session> = {};
    
    for (const [token, session] of Object.entries(sessions)) {
      if (session && typeof session === 'object' && session.expiresAt > now) {
        activeSessions[token] = session;
      }
    }
    
    return activeSessions;
  } catch (error) {
    console.error('Error reading sessions:', error);
    return {};
  }
}

/**
 * Write sessions to file (dev only)
 */
function writeSessionsFile(sessions: Record<string, Session>): void {
  try {
    ensureSessionsFile();
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions, null, 2));
  } catch (error) {
    console.error('Error writing sessions:', error);
  }
}

/**
 * Generate a secure random session token
 */
function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Create a new session for a user
 */
export async function createSession(
  userId: number, 
  username: string, 
  email: string, 
  tier: string,
  metadata?: { ipAddress?: string; userAgent?: string; expectedAuthVersion?: number }
): Promise<string> {
  const token = generateSessionToken();
  const now = Date.now();
  const expiresAt = now + (tier === 'Admin' ? ADMIN_SESSION_DURATION : SESSION_DURATION);
  
  const session: Session = {
    userId,
    username,
    email,
    tier,
    createdAt: now,
    expiresAt,
    lastActivity: now,
  };
  
  if (isProduction()) {
    // Production: Store in database
    try {
      const db = await getDb();
      const created = await db.createSession(userId, token, new Date(expiresAt), metadata);
      if (!created) throw new Error('Session creation rejected after credential change');
      console.log('✅ Session created in database:', token.substring(0, 8) + '...');
    } catch (error) {
      console.error('❌ Failed to create session in database:', error);
      throw error;
    }
  } else {
    // Development: Store in file
    const sessions = readSessionsFile();
    sessions[token] = session;
    writeSessionsFile(sessions);
    console.log('✅ Session created in file:', token.substring(0, 8) + '...');
  }
  
  return token;
}

/**
 * Get session from token
 */
export async function getSession(token: string): Promise<Session | null> {
  if (isProduction()) {
    // Production: Get from database
    try {
      const db = await getDb();
      const dbSession = await db.getSession(token);
      
      if (!dbSession) {
        return null;
      }
      
      // Convert database session to Session interface
      return {
        userId: dbSession.user_id || dbSession.id,
        username: dbSession.username,
        email: dbSession.email,
        tier: dbSession.tier || 'Initiate',
        staffRole: dbSession.staff_role || (
          dbSession.tier === 'Admin' && isMasterAdminEmail(dbSession.email)
            ? 'super_admin'
            : undefined
        ),
        staffAllowedPermissions: dbSession.staff_allowed_permissions || [],
        staffDeniedPermissions: dbSession.staff_denied_permissions || [],
        roleAllowedPermissions: dbSession.role_allowed_permissions || [],
        roleDeniedPermissions: dbSession.role_denied_permissions || [],
        passwordResetRequired: dbSession.password_reset_required === true,
        staffProvisional: dbSession.staff_provisional === true,
        createdAt: new Date(dbSession.created_at).getTime(),
        expiresAt: new Date(dbSession.expires_at).getTime(),
        lastActivity: Date.now(),
      };
    } catch (error) {
      console.error('Error getting session from database:', error);
      return null;
    }
  } else {
    // Development: Get from file
    const sessions = readSessionsFile();
    const session = sessions[token];
    
    if (!session) {
      return null;
    }
    
    // Check if expired
    if (Date.now() > session.expiresAt) {
      await deleteSession(token);
      return null;
    }
    
    return session;
  }
}

/**
 * Delete a session (logout)
 */
export async function deleteSession(token: string): Promise<void> {
  if (isProduction()) {
    // Production: Delete from database
    try {
      const db = await getDb();
      await db.deleteSession(token);
      console.log('✅ Session deleted from database');
    } catch (error) {
      console.error('Error deleting session from database:', error);
    }
  } else {
    // Development: Delete from file
    const sessions = readSessionsFile();
    delete sessions[token];
    writeSessionsFile(sessions);
    console.log('✅ Session deleted from file');
  }
}

/**
 * Get session token from request cookies
 */
export function getSessionToken(req: Pick<IncomingMessage, 'headers'>): string | null {
  const cookies = parse(req.headers.cookie || '');
  return cookies[SESSION_COOKIE_NAME] || null;
}

/**
 * Get session from request
 */
export async function getSetupSessionFromRequest(req: Pick<IncomingMessage, 'headers'>): Promise<Session | null> {
  const token = getSessionToken(req);
  if (!token) {
    return null;
  }
  return await getSession(token);
}

export async function getSessionFromRequest(req: Pick<IncomingMessage, 'headers'>): Promise<Session | null> {
  const session = await getSetupSessionFromRequest(req);
  if (!session || session.passwordResetRequired || session.staffProvisional) {
    return null;
  }
  return session;
}

/**
 * Set session cookie in response
 */
export function setSessionCookie(res: NextApiResponse, token: string, tier?: string): void {
  const cookie = serialize(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'lax',
    maxAge: (tier === 'Admin' ? ADMIN_SESSION_DURATION : SESSION_DURATION) / 1000,
    path: '/',
  });
  
  res.setHeader('Set-Cookie', cookie);
}

/**
 * Clear session cookie
 */
export function clearSessionCookie(res: NextApiResponse): void {
  const cookie = serialize(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
  
  res.setHeader('Set-Cookie', cookie);
}

/**
 * Require authentication middleware
 * Returns the session or sends 401 response
 */
export async function requireAuth(req: NextApiRequest, res: NextApiResponse): Promise<Session | null> {
  const session = await getSessionFromRequest(req);
  
  if (!session) {
    res.status(401).json({ 
      success: false,
      error: 'Unauthorized - Please log in',
      code: 'AUTH_REQUIRED'
    });
    return null;
  }
  
  return session;
}

/**
 * Require admin authentication
 */
export async function requireAdmin(req: NextApiRequest, res: NextApiResponse): Promise<Session | null> {
  const session = await requireAuth(req, res);
  
  if (!session) {
    return null;
  }
  if (session.passwordResetRequired || session.staffProvisional) {
    res.status(403).json({
      success: false,
      error: 'Complete first-login password setup before accessing staff APIs',
      code: 'STAFF_FIRST_LOGIN_REQUIRED',
    });
    return null;
  }
  
  if (session.tier !== 'Admin') {
    res.status(403).json({ 
      success: false,
      error: 'Forbidden - Admin access required',
      code: 'ADMIN_REQUIRED'
    });
    return null;
  }

  const { hasStaffPermission, requiredPermissionForApi } = await import('./staffRoles');
  const { getStaffViewRole } = await import('./staffViewMode');
  const realRole = session.staffRole;
  if (!realRole) {
    res.status(403).json({
      success: false,
      error: 'This staff account has no authorized role',
      code: 'STAFF_ROLE_REQUIRED',
    });
    return null;
  }
  const viewRole = realRole === 'super_admin' && isMasterAdminEmail(session.email)
    ? getStaffViewRole(req)
    : null;
  const role = viewRole || realRole;
  if (viewRole && req.method && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    res.status(403).json({
      error: 'Staff view mode is read-only',
      code: 'STAFF_VIEW_READ_ONLY',
    });
    return null;
  }
  const permission = requiredPermissionForApi(req.url || '', req.method);
  if (!hasStaffPermission(role, permission, {
    allowed: session.staffAllowedPermissions,
    denied: session.staffDeniedPermissions,
    roleAllowed: session.roleAllowedPermissions,
    roleDenied: session.roleDeniedPermissions,
  })) {
    res.status(403).json({
      success: false,
      error: `Forbidden - ${role} cannot perform this operation`,
      code: 'STAFF_PERMISSION_REQUIRED',
    });
    return null;
  }

  const mutableRequest = req as NextApiRequest & { __staffAuditAttached?: boolean };
  if (!mutableRequest.__staffAuditAttached && req.method && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    mutableRequest.__staffAuditAttached = true;
    const requestBody = req.body && typeof req.body === 'object'
      ? { ...req.body }
      : undefined;
    if (requestBody) {
      delete requestBody.password;
      delete requestBody.currentPassword;
      delete requestBody.newPassword;
      delete requestBody.token;
      if (String(req.url || '').includes('/api/admin/staff-chat')) {
        delete requestBody.content;
        requestBody.contentRedacted = true;
      }
    }

    res.once('finish', () => {
      void getDb()
        .then((db) => db.logAdminAction({
          adminId: session.userId,
          action: `staff_${req.method!.toLowerCase()}_api`,
          targetType: 'api',
          targetId: String(req.url || '').slice(0, 100),
          details: {
            role,
            permission,
            method: req.method,
            path: req.url,
            status: res.statusCode,
            request: requestBody,
          },
          ipAddress: String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || ''),
          userAgent: String(req.headers['user-agent'] || ''),
        }))
        .catch((error) => console.error('Failed to record staff audit event:', error));
    });
  }

  return {
    ...session,
    realStaffRole: realRole,
    staffRole: role,
    staffViewOnly: Boolean(viewRole),
  };
}

export async function requireStaffPermission(
  req: NextApiRequest,
  res: NextApiResponse,
  permission: import('./staffRoles').StaffPermission
): Promise<Session | null> {
  const session = await requireAdmin(req, res);
  if (!session) return null;

  const { hasStaffPermission } = await import('./staffRoles');
  const role = session.staffRole || 'super_admin';
  if (!hasStaffPermission(role, permission)) {
    res.status(403).json({
      success: false,
      error: `Forbidden - ${role} cannot perform this operation`,
      code: 'STAFF_PERMISSION_REQUIRED',
    });
    return null;
  }

  return session;
}

/**
 * Extend session expiration (refresh on activity)
 */
export async function extendSession(token: string): Promise<void> {
  const session = await getSession(token);
  if (!session) return;
  
  const newExpiresAt = Date.now() + SESSION_DURATION;
  
  if (isProduction()) {
    // Production: Update in database
    try {
      const db = await getDb();
      await db.extendSession(token, new Date(newExpiresAt));
    } catch (error) {
      console.error('Error extending session:', error);
    }
  } else {
    // Development: Update in file
    const sessions = readSessionsFile();
    if (sessions[token]) {
      sessions[token].expiresAt = newExpiresAt;
      sessions[token].lastActivity = Date.now();
      writeSessionsFile(sessions);
    }
  }
}

/**
 * Update session activity (for online status tracking)
 */
export async function updateSessionActivity(userId: number, currentPage?: string): Promise<void> {
  if (isProduction()) {
    // Production: Update in database
    try {
      const db = await getDb();
      await db.updateSessionActivity(userId, currentPage);
    } catch (error) {
      console.error('Error updating session activity:', error);
    }
  } else {
    // Development: Update in file
    const sessions = readSessionsFile();
    const now = Date.now();
    
    for (const [token, session] of Object.entries(sessions)) {
      if (session.userId === userId && session.expiresAt > now) {
        session.lastActivity = now;
        sessions[token] = session;
      }
    }
    
    writeSessionsFile(sessions);
  }
}

/**
 * Cleanup expired sessions (for maintenance tasks)
 */
export async function cleanupExpiredSessions(): Promise<void> {
  if (isProduction()) {
    try {
      const db = await getDb();
      await db.cleanupExpiredSessions();
      console.log('✅ Cleaned up expired sessions from database');
    } catch (error) {
      console.error('Error cleaning up sessions:', error);
    }
  } else {
    const sessions = readSessionsFile();
    const now = Date.now();
    const activeSessions: Record<string, Session> = {};
    
    for (const [token, session] of Object.entries(sessions)) {
      if (session && session.expiresAt > now) {
        activeSessions[token] = session;
      }
    }
    
    writeSessionsFile(activeSessions);
    console.log('✅ Cleaned up expired sessions from file');
  }
}

/**
 * Check if a user is currently online (compatibility function)
 * Only works in development mode
 */
export function isUserOnline(userId: number): boolean {
  if (isProduction()) {
    console.warn('isUserOnline called in production - not supported with database sessions');
    return false;
  }
  
  const sessions = readSessionsFile();
  const now = Date.now();
  
  for (const session of Object.values(sessions)) {
    if (session.userId === userId && session.expiresAt > now) {
      return true;
    }
  }
  
  return false;
}

/**
 * Get all currently online users (compatibility function)
 * Only works in development mode
 */
export function getOnlineUsers(): Array<{ userId: number; username: string; tier: string; lastActivity: number }> {
  if (isProduction()) {
    console.warn('getOnlineUsers called in production - not supported with database sessions');
    return [];
  }
  
  const sessions = readSessionsFile();
  const now = Date.now();
  
  const onlineUsers = new Map<number, { userId: number; username: string; tier: string; lastActivity: number }>();
  
  for (const session of Object.values(sessions)) {
    if (session.expiresAt > now) {
      const activityTime = session.lastActivity || session.createdAt;
      
      const existing = onlineUsers.get(session.userId);
      if (!existing || activityTime > existing.lastActivity) {
        onlineUsers.set(session.userId, {
          userId: session.userId,
          username: session.username,
          tier: session.tier,
          lastActivity: activityTime
        });
      }
    }
  }
  
  return Array.from(onlineUsers.values());
}
