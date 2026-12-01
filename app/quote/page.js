'use client';
import { useState } from 'react';

export default function QuotePage() {
  const [pref, setPref] = useState('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const data = Object.fromEntries(new FormData(e.target).entries());
    data.sms_consent = data.sms_consent === 'on';
    try {
      const res = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Something went wrong');
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="topbar">
        <b>PermaLights DM</b>
        <span style={{ color: '#fff', fontSize: 14 }}>Permanent LED Exterior Lighting</span>
      </div>
      <div className="wrap narrow">
        {done ? (
          <div className="card">
            <h1>Thanks! 🎄</h1>
            <p>
              We're measuring your roofline now. Your quote will arrive by{' '}
              <b>{pref === 'text' ? 'text message' : 'email'}</b> in a few minutes.
            </p>
          </div>
        ) : (
          <form className="card" onSubmit={submit}>
            <h1 style={{ marginTop: 0 }}>Get your free quote</h1>
            <p className="muted">Tell us where the lights are going and we'll send you a price — usually within minutes.</p>

            <input className="hp" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" />

            <label htmlFor="name">Full name</label>
            <input id="name" name="name" required autoComplete="name" />

            <div className="row">
              <div>
                <label htmlFor="email">Email</label>
                <input id="email" name="email" type="email" required autoComplete="email" />
              </div>
              <div>
                <label htmlFor="phone">Phone</label>
                <input id="phone" name="phone" type="tel" required autoComplete="tel" placeholder="515-555-1234" />
              </div>
            </div>

            <label htmlFor="street">Installation address (street)</label>
            <input id="street" name="street" required autoComplete="address-line1" placeholder="123 Main St" />
            <div className="row3">
              <div>
                <label htmlFor="city">City</label>
                <input id="city" name="city" required autoComplete="address-level2" placeholder="Des Moines" />
              </div>
              <div>
                <label htmlFor="state">State</label>
                <input id="state" name="state" required defaultValue="IA" autoComplete="address-level1" />
              </div>
              <div>
                <label htmlFor="zip">ZIP</label>
                <input id="zip" name="zip" required inputMode="numeric" pattern="\d{5}(-\d{4})?" autoComplete="postal-code" />
              </div>
            </div>

            <label>How should we send your quote?</label>
            <div className="choice">
              <label>
                <input type="radio" name="contact_pref" value="email" checked={pref === 'email'} onChange={() => setPref('email')} /> Email
              </label>
              <label>
                <input type="radio" name="contact_pref" value="text" checked={pref === 'text'} onChange={() => setPref('text')} /> Text message
              </label>
            </div>
            {pref === 'text' && (
              <label className="check">
                <input type="checkbox" name="sms_consent" required /> I agree to receive text messages from PermaLights DM about my quote. Msg &amp; data rates may apply. Reply STOP to opt out.
              </label>
            )}

            <label htmlFor="message">Anything else? (optional)</label>
            <textarea id="message" name="message" placeholder="e.g. front of house only, 2-story, etc." />

            {error && <div className="error">{error}</div>}
            <div className="btns">
              <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Get My Quote'}</button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
