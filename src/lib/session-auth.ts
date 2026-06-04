import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getUserAgentFingerprintSource } from '@/lib/request-security';

export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === 'production' ? '__Host-petlacalli_session' : 'petlacalli_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const DEV_FALLBACK_SECRET = 'petlacalli-dev-secret-change-me';

type SessionPayload = {
  uid: string;
  exp: number;
  iatMs: number;
  ua: string;
};

type PersistedUser = NonNullable<Awaited<ReturnType<typeof db.user.findUnique>>>;

export type SessionUserResult = {
  user: PersistedUser;
  sessionToken: string;
  isNew: boolean;
};

export class SessionAuthError extends Error {
  readonly status: number;

  constructor(message: string, status = 401) {
    super(message);
    this.name = 'SessionAuthError';
    this.status = status;
  }
}

export class SessionConfigError extends Error {
  readonly status: number;

  constructor(message: string, status = 503) {
    super(message);
    this.name = 'SessionConfigError';
    this.status = status;
  }
}

function getSessionSecret() {
  const configured = process.env.AUTH_SESSION_SECRET?.trim();
  if (configured) {
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new SessionConfigError('AUTH_SESSION_SECRET is required in production');
  }

  return DEV_FALLBACK_SECRET;
}

function getAllowedEmails() {
  const raw = process.env.AUTH_ALLOWED_EMAILS?.trim();
  if (!raw) {
    return null;
  }

  return new Set(
    raw
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
  );
}

function assertEmailAllowed(email: string) {
  const allowedEmails = getAllowedEmails();
  if (allowedEmails && !allowedEmails.has(email)) {
    throw new SessionAuthError('This email is not allowed for this workspace', 403);
  }
}

function canCreateNewUsers() {
  return process.env.AUTH_ALLOW_SELF_SIGNUP === 'true' || process.env.NODE_ENV !== 'production';
}

function areGuestSessionsEnabled() {
  if (process.env.AUTH_ALLOW_GUEST_SESSIONS === 'true') {
    return true;
  }

  if (process.env.AUTH_ALLOW_GUEST_SESSIONS === 'false') {
    return false;
  }

  return process.env.NODE_ENV !== 'production';
}

function base64UrlEncode(value: string) {
  return Buffer.from(value).toString('base64url');
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function signPayload(encodedPayload: string) {
  return crypto.createHmac('sha256', getSessionSecret()).update(encodedPayload).digest('base64url');
}

function hashUserAgent(userAgent: string) {
  return crypto
    .createHash('sha256')
    .update(`${getSessionSecret()}:${userAgent}`)
    .digest('base64url')
    .slice(0, 24);
}

function createSessionToken(userId: string, userAgent: string) {
  const issuedAtMs = Date.now();
  const payload: SessionPayload = {
    uid: userId,
    exp: Math.floor(issuedAtMs / 1000) + SESSION_TTL_SECONDS,
    iatMs: issuedAtMs,
    ua: hashUserAgent(userAgent),
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signPayload(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token: string, userAgent: string): SessionPayload | null {
  const [encodedPayload, signature] = token.split('.');
  if (!encodedPayload || !signature) return null;
  const expected = signPayload(encodedPayload);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;
    if (!payload.uid || !payload.exp || !payload.iatMs || !payload.ua) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (payload.ua !== hashUserAgent(userAgent)) return null;
    return payload;
  } catch {
    return null;
  }
}

async function createGuestSession(request: NextRequest) {
  const guest = await db.user.create({
    data: {
      email: `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}@petlacalli.local`,
      name: 'Guest',
    },
  });

  return {
    user: guest,
    sessionToken: createSessionToken(guest.id, getUserAgentFingerprintSource(request)),
    isNew: true,
  };
}

export async function getSessionUser(request: NextRequest): Promise<SessionUserResult | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const payload = verifySessionToken(token, getUserAgentFingerprintSource(request));
  if (!payload) {
    return null;
  }

  const existing = await db.user.findUnique({ where: { id: payload.uid } });
  if (!existing) {
    return null;
  }

  if (existing.updatedAt.getTime() > payload.iatMs) {
    return null;
  }

  return {
    user: existing,
    sessionToken: token,
    isNew: false,
  };
}

export async function requireSessionUser(request: NextRequest) {
  const session = await getSessionUser(request);
  if (!session) {
    throw new SessionAuthError('Authentication required');
  }

  return session;
}

export async function getOrCreateSessionUser(request: NextRequest) {
  const session = await getSessionUser(request);
  if (session) {
    return session;
  }

  if (areGuestSessionsEnabled()) {
    if (process.env.NODE_ENV === 'production') {
      throw new SessionConfigError('Guest sessions are disabled in production');
    }
    return createGuestSession(request);
  }

  throw new SessionAuthError('Authentication required');
}

export function applySessionCookie(response: NextResponse, sessionToken: string) {
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_SECONDS,
    path: '/',
    priority: 'high',
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 0,
    path: '/',
    priority: 'high',
  });
}

export async function createSessionForUser(request: NextRequest, email: string, name?: string | null) {
  const normalizedEmail = email.trim().toLowerCase();
  assertEmailAllowed(normalizedEmail);

  const existing = await db.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!existing && !canCreateNewUsers()) {
    throw new SessionAuthError('User provisioning is disabled for this workspace', 403);
  }

  const user = await db.user.upsert({
    where: { email: normalizedEmail },
    create: {
      email: normalizedEmail,
      name: name?.trim() || null,
    },
    update: {
      name: name?.trim() || undefined,
      updatedAt: new Date(),
    },
  });

  return {
    user,
    sessionToken: createSessionToken(user.id, getUserAgentFingerprintSource(request)),
  };
}

export async function invalidateUserSessions(userId: string) {
  await db.user.update({
    where: { id: userId },
    data: {
      updatedAt: new Date(),
    },
  });
}

export function isSessionAuthError(error: unknown): error is SessionAuthError {
  return error instanceof SessionAuthError;
}

export function isSessionConfigError(error: unknown): error is SessionConfigError {
  return error instanceof SessionConfigError;
}

export function getAuthErrorResponse(error: unknown) {
  if (isSessionAuthError(error) || isSessionConfigError(error)) {
    return {
      status: error.status,
      message: error.message,
    };
  }

  return null;
}

export function buildSanitizedUser(user: PersistedUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatar: user.avatar,
  };
}

export function getSessionRuntimeConfig() {
  return {
    allowlistConfigured: Boolean(getAllowedEmails()?.size),
    selfSignupEnabled: canCreateNewUsers(),
  };
}

export async function ensureSeedAllowed(request: NextRequest) {
  const session = await requireSessionUser(request);
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED_ROUTE !== 'true') {
    throw new SessionAuthError('Seed route is disabled in production', 403);
  }

  return session;
}
