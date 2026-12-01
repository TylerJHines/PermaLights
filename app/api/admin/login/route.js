import { NextResponse } from 'next/server';
import { checkLogin, createSession, SESSION_COOKIE } from '@/lib/auth';

export async function POST(req) {
  const { email, password } = await req.json().catch(() => ({}));
  if (!process.env.SESSION_SECRET || !process.env.EMPLOYEE_LOGINS) {
    return NextResponse.json({ error: 'Login is not set up: add SESSION_SECRET and EMPLOYEE_LOGINS in Vercel.' }, { status: 500 });
  }
  if (!checkLogin(email || '', password || '')) {
    await new Promise((r) => setTimeout(r, 800)); // slow down password guessing
    return NextResponse.json({ error: 'Wrong email or password' }, { status: 401 });
  }
  const token = await createSession(email.toLowerCase());
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
