// Client-side in-memory Bearer token helper (never stores raw tokens in localStorage/sessionStorage)
let currentToken: string | null = null;

export function setSessionToken(token: string | null) {
  currentToken = token;
}

export function getSessionToken(): string | null {
  return currentToken;
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (currentToken) {
    headers.set('Authorization', `Bearer ${currentToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
