import { requestJson } from '@/lib/http';
import type { ApiResponse, AuthSession } from '@/types';

export async function fetchAuthSession() {
  return requestJson<ApiResponse<AuthSession>>('/api/auth/session');
}

export async function loginWithEmail(payload: { email: string; name?: string; accessCode?: string }) {
  return requestJson<ApiResponse<{ authenticated: boolean; user: AuthSession['user'] }>>('/api/auth/login', {
    method: 'POST',
    body: payload,
  });
}

export async function logoutSession() {
  return requestJson<ApiResponse<{ success?: boolean }>>('/api/auth/logout', {
    method: 'POST',
  });
}
