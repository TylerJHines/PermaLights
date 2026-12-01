'use client';
import { useState } from 'react';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const data = Object.fromEntries(new FormData(e.target).entries());
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return setError(json.error || 'Login failed');
    window.location.href = '/admin';
  }

  return (
    <>
      <div className="topbar"><b>PermaLights DM — Employee Login</b></div>
      <div className="wrap narrow">
        <form className="card" onSubmit={submit}>
          <h1 style={{ marginTop: 0 }}>Employee login</h1>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="username" />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" />
          {error && <div className="error">{error}</div>}
          <div className="btns"><button className="btn dark" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button></div>
        </form>
      </div>
    </>
  );
}
