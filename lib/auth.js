// Employee login. Works in middleware (edge) and normal server code.
import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE = 'pl_session';

const secret = () => {
  const s = process.env.SESSION_SECRET || '';
  if (s.length < 16) throw new Error('SESSION_SECRET must be at least 16 characters');
  return new TextEncoder().encode(s);
};

export async function createSession(email) {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret());
}

export async function verifySession(token) {
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload;
  } catch {
    return null;
  }
}

// EMPLOYEE_LOGINS looks like:  tj@example.com:MyPassword1,mike@example.com:OtherPass2
export function checkLogin(email, password) {
  const entries = (process.env.EMPLOYEE_LOGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return entries.some((entry) => {
    const i = entry.indexOf(':');
    if (i < 1) return false;
    return (
      entry.slice(0, i).trim().toLowerCase() === String(email).trim().toLowerCase() &&
      entry.slice(i + 1) === String(password)
    );
  });
}
