'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function CustomerActions({ token, response, payNow, payLabel }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function respond(answer) {
    if (answer === 'declined' && !confirm('Decline this quote?')) return;
    setBusy(true);
    setError('');
    const res = await fetch(`/api/q/${token}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ response: answer }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return setError(json.error || 'Something went wrong');
    router.refresh();
  }

  async function pay() {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/q/${token}/pay`, { method: 'POST' });
    const json = await res.json();
    if (!res.ok) {
      setBusy(false);
      return setError(json.error || 'Something went wrong');
    }
    window.location.href = json.url;
  }

  return (
    <>
      {response === 'accepted' && <div className="success">You accepted this quote — we'll call you shortly!</div>}
      {response === 'declined' && <div className="error">You declined this quote. Changed your mind? Accept below.</div>}
      <div className="btns">
        {response !== 'accepted' && (
          <button className="btn green" disabled={busy} onClick={() => respond('accepted')}>Accept quote</button>
        )}
        {!response && (
          <button className="btn ghost" disabled={busy} onClick={() => respond('declined')}>Decline quote</button>
        )}
        {payNow && (
          <button className="btn" disabled={busy} onClick={pay}>{payLabel}</button>
        )}
      </div>
      {error && <div className="error">{error}</div>}
    </>
  );
}
