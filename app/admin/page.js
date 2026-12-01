'use client';
import { useEffect, useState, useCallback } from 'react';
import AdminBar from './AdminBar';
import StatusPill from './StatusPill';

const money = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' }));
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function shiftMonth(month, delta) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export default function CalendarPage() {
  const [month, setMonth] = useState(null);
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async (m) => {
    setError('');
    const res = await fetch(`/api/admin/calendar${m ? `?month=${m}` : ''}`);
    if (res.status === 401) return (window.location.href = '/admin/login');
    const json = await res.json();
    if (!res.ok) return setError(json.error || 'Could not load');
    setData(json);
    setMonth(json.month);
    setSelected((s) => s || json.today);
  }, []);

  useEffect(() => {
    load(null);
  }, [load]);

  if (!data) return (<><AdminBar /><div className="wrap">{error ? <div className="error">{error}</div> : 'Loading…'}</div></>);

  const [y, m] = month.split('-').map(Number);
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);

  const sel = selected && data.days[selected];
  const monthName = new Date(Date.UTC(y, m - 1, 15)).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <>
      <AdminBar />
      <div className="wrap">
        {data.dueNow.length > 0 && (
          <div className="card" style={{ borderColor: 'var(--gold)' }}>
            <h3 style={{ marginTop: 0 }}>📞 Follow-ups due now ({data.dueNow.length})</h3>
            {data.dueNow.map((t, i) => (
              <div className="list-item" key={i}>
                <div>
                  {t.overdue && <span className="pill red">Overdue</span>} {t.label}
                  <div className="muted">{t.quote.phone} · due {t.due}</div>
                </div>
                <a className="btn small" href={`/admin/quotes/${t.quote.id}`}>Open</a>
              </div>
            ))}
          </div>
        )}

        <div className="card">
          <div className="cal-head">
            <button className="btn small ghost" onClick={() => load(shiftMonth(month, -1))}>← Prev</button>
            <h2 style={{ margin: 0 }}>{monthName}</h2>
            <button className="btn small ghost" onClick={() => load(shiftMonth(month, 1))}>Next →</button>
          </div>
          <p className="muted" style={{ marginTop: 0 }}>
            <span className="badge sub" style={{ display: 'inline' }}>blue = new submissions</span>{' '}
            <span className="badge task" style={{ display: 'inline' }}>yellow = follow-ups</span>{' '}
            <span className="badge hot" style={{ display: 'inline' }}>green = accepted, call</span>
          </p>
          <div className="cal">
            {DOW.map((d) => <div className="dow" key={d}>{d}</div>)}
            {cells.map((k, i) => {
              if (!k) return <div className="day other" key={`e${i}`} />;
              const day = data.days[k];
              const subs = day?.submissions.length || 0;
              const calls = day?.tasks.filter((t) => t.kind === 'call_accepted').length || 0;
              const tasks = (day?.tasks.length || 0) - calls;
              return (
                <button
                  key={k}
                  className={`day ${k === data.today ? 'today' : ''} ${k === selected ? 'selected' : ''}`}
                  onClick={() => setSelected(k)}
                >
                  <span className="n">{Number(k.slice(8))}</span>
                  {subs > 0 && <span className="badge sub">{subs} new</span>}
                  {tasks > 0 && <span className="badge task">{tasks} follow-up</span>}
                  {calls > 0 && <span className="badge hot">{calls} call</span>}
                </button>
              );
            })}
          </div>
        </div>

        {selected && (
          <div className="card">
            <h3 style={{ marginTop: 0 }}>{new Date(selected + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })}</h3>

            {sel?.tasks?.length > 0 && (
              <>
                <h4>To do this day</h4>
                {sel.tasks.map((t, i) => (
                  <div className="task-box" key={i}>
                    <a href={`/admin/quotes/${t.quote.id}`}>{t.label}</a>
                    <div className="muted">{t.quote.phone} · {t.quote.address}</div>
                  </div>
                ))}
              </>
            )}

            <h4>Submitted this day ({sel?.submissions?.length || 0})</h4>
            {!sel?.submissions?.length && <p className="muted">No quote requests.</p>}
            {sel?.submissions?.map((q) => (
              <div className="list-item" key={q.id}>
                <div>
                  <b>{q.name}</b> <StatusPill status={q.status} />
                  <div className="muted">{q.address}</div>
                  <div className="muted">{q.phone} · {q.email} · prefers {q.contact_pref === 'text' ? 'text' : 'email'}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div><b>{money(q.actual_total ?? q.ai_total)}</b></div>
                  <div className="muted">{q.ai_linear_feet ? `${q.ai_linear_feet} ft (AI)` : ''}</div>
                  <a className="btn small" href={`/admin/quotes/${q.id}`}>Open</a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
