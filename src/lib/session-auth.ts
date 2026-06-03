import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const SESSION_COOKIE_NAME = 'petlacalli_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

type SessionPayload = {
  uid: string;
  exp: number;
};

function getSessionSecret() {
  return process.env.AUTH_SESSION_SECRET || 'petlacalli-dev-secret-change-me';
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

function createSessionToken(userId: string) {
  const payload: SessionPayload = {
    uid: userId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signPayload(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token: string): SessionPayload | null {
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
    if (!payload.uid || !payload.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getOrCreateSessionUser(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const existing = await db.user.findUnique({ where: { id: payload.uid } });
      if (existing) {
        return { user: existing, sessionToken: token, isNew: false };
      }
    }
  }

  const guest = await db.user.create({
    data: {
      email: `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}@petlacalli.local`,
      name: 'Guest',
    },
  });
  const sessionToken = createSessionToken(guest.id);
  return { user: guest, sessionToken, isNew: true };
}

export function applySessionCookie(response: NextResponse, sessionToken: string) {
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_SECONDS,
    path: '/',
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 0,
    path: '/',
  });
}

export async function createSessionForUser(email: string, name?: string | null) {
  const normalizedEmail = email.trim().toLowerCase();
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

  return { user, sessionToken: createSessionToken(user.id) };
}
