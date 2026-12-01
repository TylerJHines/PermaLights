import { getQuoteByToken } from '@/lib/db';
import { money } from '@/lib/pricing';
import { BUSINESS, PRICING } from '@/lib/config';
import CustomerActions from './CustomerActions';

export const dynamic = 'force-dynamic';

// The page the customer sees when they click the link in their email/text.
export default async function CustomerQuotePage({ params }) {
  const { token } = await params;
  const q = await getQuoteByToken(token);

  if (!q) {
    return (
      <div className="wrap narrow">
        <div className="card">
          <h1>Quote not found</h1>
          <p>Please check your link or call us{BUSINESS.phone ? ` at ${BUSINESS.phone}` : ''}.</p>
        </div>
      </div>
    );
  }

  const verified = !!q.actual_sent_at;
  const feet = verified ? q.actual_linear_feet : q.ai_linear_feet;
  const total = verified ? q.actual_total : q.ai_total;
  const payNow = verified && q.customer_response === 'accepted' && !q.paid_at && !!process.env.STRIPE_SECRET_KEY;
  const dueOnline = total ? Math.round(total * PRICING.onlinePaymentPercent) / 100 : 0;

  return (
    <>
      <div className="topbar">
        <b>{BUSINESS.name}</b>
        {BUSINESS.phone && <a href={`tel:${BUSINESS.phone}`}>{BUSINESS.phone}</a>}
      </div>
      <div className="wrap narrow">
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Quote for</p>
          <h2 style={{ margin: '4px 0' }}>{q.name}</h2>
          <p className="muted">{q.full_address || [q.street, q.city, q.state, q.zip].join(', ')}</p>

          {!total ? (
            <p>We're still working on your quote — you'll get a message as soon as it's ready.</p>
          ) : (
            <>
              <p style={{ marginBottom: 0 }}>
                {verified ? <span className="pill green">Verified measurement</span> : <span className="pill blue">Estimate</span>}
              </p>
              <div className="price">{money(total)}</div>
              <table className="kv">
                <tbody>
                  <tr><td>Roofline</td><td>{feet} linear ft</td></tr>
                  <tr><td>Lights, track &amp; controller</td><td>included</td></tr>
                  <tr><td>Professional installation</td><td>included</td></tr>
                  <tr><td>Year-round, app-controlled</td><td>✓</td></tr>
                </tbody>
              </table>
              {!verified && (
                <p className="muted">
                  This estimate is based on property records and maps. We'll confirm the exact measurement with you before
                  installation.
                </p>
              )}

              {q.paid_at ? (
                <div className="success">Paid {money(q.amount_paid)} — thank you! We'll be in touch to schedule.</div>
              ) : (
                <CustomerActions
                  token={q.token}
                  response={q.customer_response}
                  payNow={payNow}
                  payLabel={PRICING.onlinePaymentPercent < 100 ? `Pay ${money(dueOnline)} deposit online` : `Pay ${money(dueOnline)} online`}
                />
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
