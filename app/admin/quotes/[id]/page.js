'use client';
import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import AdminBar from '../../AdminBar';
import StatusPill from '../../StatusPill';

const money = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' }));
const when = (d) =>
  d ? new Date(d).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';

export default function QuoteDetail() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [feet, setFeet] = useState('');
  const [override, setOverride] = useState('');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/quotes/${id}`);
    if (res.status === 401) return (window.location.href = '/admin/login');
    const json = await res.json();
    if (!res.ok) return setMsg({ type: 'error', text: json.error });
    setD(json);
    setFeet(json.quote.actual_linear_feet ?? json.quote.ai_linear_feet ?? '');
    setOverride(json.quote.actual_total && json.actualBreakdown && Number(json.quote.actual_total) !== json.actualBreakdown.total ? json.quote.actual_total : '');
    setNotes(json.quote.internal_notes || '');
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(action, extra = {}, confirmText) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    setMsg({ type: '', text: '' });
    const res = await fetch(`/api/admin/quotes/${id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...extra }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return setMsg({ type: 'error', text: json.error || 'Failed' });
    setMsg({ type: 'success', text: 'Done ✓' });
    load();
  }

  if (!d) return (<><AdminBar /><div className="wrap">{msg.text ? <div className="error">{msg.text}</div> : 'Loading…'}</div></>);

  const q = d.quote;
  const p = d.pricing;
  const ft = Number(feet) || 0;
  const live = {
    materials: Math.round(ft * p.materialCostPerFt * (1 + p.materialMarkup) * 100) / 100,
    labor: Math.round(ft * p.laborCostPerFt * (1 + p.laborMarkup) * 100) / 100,
  };
  live.total = Math.round((live.materials + live.labor) * 100) / 100;
  live.cost = ft * (p.materialCostPerFt + p.laborCostPerFt);
  const finalTotal = override !== '' && Number(override) > 0 ? Number(override) : live.total;

  return (
    <>
      <AdminBar />
      <div className="wrap">
        <p><a href="/admin">← Back to calendar</a></p>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h1 style={{ margin: 0 }}>{q.name}</h1>
              <div className="muted">Submitted {when(q.created_at)}</div>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <StatusPill status={q.status} />
              {q.customer_response && <span className={`pill ${q.customer_response === 'accepted' ? 'green' : 'red'}`}>Customer {q.customer_response}</span>}
              {q.admin_decision && <span className={`pill ${q.admin_decision === 'approved' ? 'green' : 'red'}`}>You {q.admin_decision}</span>}
            </div>
          </div>
          <table className="kv" style={{ marginTop: 12 }}>
            <tbody>
              <tr><td>Phone</td><td><a href={`tel:${q.phone}`}>{q.phone}</a></td></tr>
              <tr><td>Email</td><td><a href={`mailto:${q.email}`}>{q.email}</a></td></tr>
              <tr><td>Prefers</td><td>{q.contact_pref === 'text' ? 'Text message' : 'Email'}</td></tr>
              <tr><td>Address typed</td><td>{[q.street, q.city, q.state, q.zip].filter(Boolean).join(', ')}</td></tr>
              <tr>
                <td>Verified address</td>
                <td>
                  {q.full_address || '—'}{' '}
                  {q.full_address && (
                    <a target="_blank" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q.full_address)}`}>map ↗</a>
                  )}
                </td>
              </tr>
              {q.message && <tr><td>Customer notes</td><td>{q.message}</td></tr>}
            </tbody>
          </table>
          {d.tasks.map((t, i) => (
            <div className="task-box" key={i}>
              📞 <b>Due {when(t.due)}:</b> {t.label}
              <div className="btns" style={{ marginTop: 8 }}>
                <button className="btn small dark" disabled={busy} onClick={() => act('clear_followup', { note: prompt('Note about this follow-up (optional):') || '' })}>
                  Mark followed up
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="grid2">
          {/* AI ESTIMATE BOX */}
          <div className="card box-ai">
            <h3 style={{ marginTop: 0 }}>🤖 AI estimate</h3>
            {q.ai_linear_feet ? (
              <>
                <div className="price" style={{ fontSize: 30 }}>{money(q.ai_total)}</div>
                <table className="kv">
                  <tbody>
                    <tr><td>Linear feet</td><td>{q.ai_linear_feet} ft</td></tr>
                    <tr><td>Confidence</td><td>{q.ai_confidence}</td></tr>
                    <tr><td>Materials (w/ {Math.round(p.materialMarkup * 100)}%)</td><td>{money(q.ai_materials)}</td></tr>
                    <tr><td>Labor (w/ {Math.round(p.laborMarkup * 100)}%)</td><td>{money(q.ai_labor)}</td></tr>
                    <tr><td>Your cost</td><td>{money(d.aiBreakdown?.ourCost)}</td></tr>
                    <tr><td>Profit</td><td>{money(d.aiBreakdown?.profit)}</td></tr>
                    {q.footprint_perimeter_ft && <tr><td>Map outline perimeter</td><td>{q.footprint_perimeter_ft} ft</td></tr>}
                    {q.ai_details?.stories && <tr><td>Stories</td><td>{q.ai_details.stories}</td></tr>}
                    {q.ai_details?.living_area_sqft && <tr><td>Living area</td><td>{q.ai_details.living_area_sqft} sq ft</td></tr>}
                  </tbody>
                </table>
                <p className="muted">{q.ai_notes}</p>
                {Array.isArray(q.ai_sources) && q.ai_sources.length > 0 && (
                  <p className="muted">Sources: {q.ai_sources.map((s, i) => <a key={i} href={s} target="_blank" style={{ marginRight: 8 }}>[{i + 1}]</a>)}</p>
                )}
                <p className="muted">{q.quote_sent_at ? `Sent to customer ${when(q.quote_sent_at)}` : 'Not sent to customer yet'}</p>
              </>
            ) : (
              <p className="muted">{q.status === 'new' ? 'AI is working on it… refresh in a minute.' : q.ai_notes || 'No estimate.'}</p>
            )}
            <div className="btns">
              {q.ai_total && <button className="btn small" disabled={busy} onClick={() => act('send_ai_quote', {}, 'Send the AI estimate to the customer?')}>{q.quote_sent_at ? 'Re-send AI quote' : 'Send AI quote to customer'}</button>}
              <button className="btn small ghost" disabled={busy} onClick={() => act('rerun_ai')}>Re-run AI</button>
            </div>
          </div>

          {/* ACTUAL BOX */}
          <div className="card box-actual">
            <h3 style={{ marginTop: 0 }}>📏 Actual (after you measure)</h3>
            <label>Measured linear feet</label>
            <input type="number" min="1" value={feet} onChange={(e) => setFeet(e.target.value)} />
            <table className="kv" style={{ marginTop: 10 }}>
              <tbody>
                <tr><td>Materials</td><td>{money(live.materials)}</td></tr>
                <tr><td>Labor</td><td>{money(live.labor)}</td></tr>
                <tr><td>Calculated price</td><td>{money(live.total)}</td></tr>
                <tr><td>Your cost</td><td>{money(live.cost)}</td></tr>
              </tbody>
            </table>
            <label>Custom final price (optional — overrides calculated)</label>
            <input type="number" min="0" step="0.01" placeholder={String(live.total)} value={override} onChange={(e) => setOverride(e.target.value)} />
            <p><b>Final price: {money(finalTotal)}</b> · profit {money(finalTotal - live.cost)}</p>
            {q.actual_total && <p className="muted">Saved: {q.actual_linear_feet} ft = {money(q.actual_total)}{q.actual_sent_at ? ` · sent ${when(q.actual_sent_at)}` : ' · not sent yet'}</p>}
            <div className="btns">
              <button className="btn small dark" disabled={busy} onClick={() => act('save_actual', { actual_linear_feet: feet, actual_total: override })}>Save actual</button>
              <button className="btn small green" disabled={busy || !q.actual_total} onClick={() => act('send_revised', {}, `Send the verified quote (${money(q.actual_total)}) to the customer?`)}>Send to customer</button>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Decision & job steps</h3>
          <div className="btns">
            <button className="btn green" disabled={busy} onClick={() => act('approve')}>✓ Approve (build supplier order)</button>
            <button className="btn red" disabled={busy} onClick={() => act('deny', {}, 'Deny / close this quote?')}>✗ Deny / close</button>
          </div>
          <div className="btns">
            <button className="btn small ghost" disabled={busy} onClick={() => act('send_payment_link')}>Send payment link</button>
            <button className="btn small ghost" disabled={busy} onClick={() => act('mark_paid', {}, 'Mark as paid (cash/check)?')}>Mark paid (cash/check)</button>
            <button className="btn small ghost" disabled={busy} onClick={() => act('mark_ordered')}>Mark materials ordered</button>
            <button className="btn small ghost" disabled={busy} onClick={() => act('mark_completed')}>Mark installed</button>
          </div>
          {q.paid_at && <div className="success">Paid {money(q.amount_paid)} on {when(q.paid_at)}</div>}
          {msg.text && <div className={msg.type}>{msg.text}</div>}
        </div>

        {q.supplier_order && (
          <div className="card">
            <h3 style={{ marginTop: 0 }}>📦 Supplier order</h3>
            <p className="muted">
              Based on {q.supplier_order.linearFeet} ft (+ extra = {q.supplier_order.orderFeetWithWaste} ft). Est. material cost {money(q.supplier_order.estimatedMaterialCost)}.
              Re-save the actual feet to update this.
            </p>
            <pre className="order">{d.supplierText}</pre>
            <div className="btns">
              <button className="btn small" onClick={() => navigator.clipboard.writeText(d.supplierText)}>Copy</button>
              <button className="btn small dark" disabled={busy} onClick={() => act('email_supplier', {}, `Email this order to ${d.supplier.email || 'yourself (no SUPPLIER_EMAIL set)'}?`)}>
                Email to {d.supplier.email ? d.supplier.name : 'myself'}
              </button>
            </div>
          </div>
        )}

        <div className="grid2">
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Internal notes</h3>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Call notes, gate code, color preferences…" />
            <div className="btns"><button className="btn small dark" disabled={busy} onClick={() => act('save_notes', { internal_notes: notes })}>Save notes</button></div>
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>History</h3>
            <div className="events">
              {d.events.map((e) => (
                <div key={e.id}><span className="muted">{when(e.created_at)}</span> — {e.message}</div>
              ))}
            </div>
            <p className="muted">Customer link: <a href={`/q/${q.token}`} target="_blank">/q/{q.token.slice(0, 8)}…</a></p>
          </div>
        </div>
      </div>
    </>
  );
}
