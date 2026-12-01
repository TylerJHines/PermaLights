'use client';

export default function AdminBar() {
  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    window.location.href = '/admin/login';
  }
  return (
    <div className="topbar">
      <a href="/admin" style={{ color: 'var(--gold)', textDecoration: 'none' }}><b>PermaLights DM — Employee</b></a>
      <span style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <a href="/quote" target="_blank">Quote form ↗</a>
        <button className="btn small ghost" style={{ color: '#fff', borderColor: '#56607a' }} onClick={logout}>Log out</button>
      </span>
    </div>
  );
}
