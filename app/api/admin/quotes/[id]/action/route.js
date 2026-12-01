import { NextResponse, after } from 'next/server';
import { getQuote, updateQuote, logEvent } from '@/lib/db';
import { calcQuote, money } from '@/lib/pricing';
import { buildSupplierOrder, supplierOrderText } from '@/lib/supplier';
import { sendQuoteToCustomer, sendEmail, notifyOwner, quoteSummaryLines } from '@/lib/notify';
import { processQuote } from '@/lib/pipeline';
import { BUSINESS, SUPPLIER } from '@/lib/config';

export const maxDuration = 300;

const now = () => new Date().toISOString();

// All the buttons on the employee quote page call this.
export async function POST(req, { params }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const { action } = body;
  let q = await getQuote(id);
  const feetForOrder = () => q.actual_linear_feet || q.ai_linear_feet;

  try {
    switch (action) {
      case 'approve': {
        const order = buildSupplierOrder(feetForOrder());
        q = await updateQuote(id, { admin_decision: 'approved', admin_decided_at: now(), supplier_order: order });
        await logEvent(id, 'admin', `Approved. Supplier order built for ${order.linearFeet} ft.`);
        await notifyOwner(`Supplier order ready — ${q.name}`, supplierOrderText(order, q).split('\n'), q);
        break;
      }
      case 'deny': {
        q = await updateQuote(id, { admin_decision: 'denied', admin_decided_at: now(), status: 'denied' });
        await logEvent(id, 'admin', 'Denied / closed');
        break;
      }
      case 'save_actual': {
        const feet = Number(body.actual_linear_feet);
        if (!feet || feet <= 0) throw new Error('Enter the measured linear feet');
        const p = calcQuote(feet);
        const override = body.actual_total !== '' && body.actual_total != null ? Number(body.actual_total) : null;
        const patch = {
          actual_linear_feet: p.feet,
          actual_materials: p.materials,
          actual_labor: p.labor,
          actual_total: override && override > 0 ? Math.round(override * 100) / 100 : p.total,
        };
        if (q.admin_decision === 'approved') patch.supplier_order = buildSupplierOrder(p.feet);
        q = await updateQuote(id, patch);
        await logEvent(id, 'admin', `Actual saved: ${p.feet} ft = ${money(q.actual_total)}`);
        break;
      }
      case 'send_revised': {
        if (!q.actual_total) throw new Error('Save the actual measurement first');
        const via = await sendQuoteToCustomer(q, { feet: q.actual_linear_feet, total: q.actual_total }, 'revised');
        q = await updateQuote(id, {
          actual_sent_at: now(),
          customer_response: null,
          customer_responded_at: null,
          status: 'revised_sent',
        });
        await logEvent(id, 'sent', `Verified quote ${money(q.actual_total)} sent by ${via}`);
        break;
      }
      case 'send_ai_quote': {
        if (!q.ai_total) throw new Error('No AI estimate yet');
        const via = await sendQuoteToCustomer(q, { feet: q.ai_linear_feet, total: q.ai_total }, 'estimate');
        q = await updateQuote(id, { quote_sent_at: now(), status: q.customer_response ? q.status : 'quote_sent' });
        await logEvent(id, 'sent', `AI estimate ${money(q.ai_total)} sent by ${via}`);
        break;
      }
      case 'send_payment_link': {
        if (!(q.customer_response === 'accepted' && q.actual_sent_at)) {
          throw new Error('Customer must accept the verified (actual) quote before paying');
        }
        const via = await sendQuoteToCustomer(q, { feet: q.actual_linear_feet, total: q.actual_total }, 'payment');
        await logEvent(id, 'sent', `Payment link sent by ${via}`);
        break;
      }
      case 'email_supplier': {
        if (!q.supplier_order) throw new Error('Approve the quote first to build the order');
        const to = SUPPLIER.email || BUSINESS.ownerEmail;
        const text = supplierOrderText(q.supplier_order, q);
        await sendEmail({
          to,
          subject: `Order request — ${q.full_address || q.street}`,
          html: `<pre style="font-family:Arial,sans-serif;font-size:14px">${text.replace(/</g, '&lt;')}</pre>`,
          text,
        });
        await logEvent(id, 'order', `Supplier order emailed to ${to}`);
        break;
      }
      case 'mark_ordered':
        q = await updateQuote(id, { status: 'ordered' });
        await logEvent(id, 'order', 'Marked materials ordered');
        break;
      case 'mark_completed':
        q = await updateQuote(id, { status: 'completed' });
        await logEvent(id, 'admin', 'Marked installation completed');
        break;
      case 'mark_paid':
        q = await updateQuote(id, { status: 'paid', paid_at: now(), amount_paid: q.actual_total || q.ai_total });
        await logEvent(id, 'payment', 'Marked paid (cash/check/other)');
        break;
      case 'clear_followup':
        q = await updateQuote(id, { followup_cleared_at: now() });
        await logEvent(id, 'followup', body.note ? `Followed up: ${body.note}` : 'Marked followed up');
        break;
      case 'save_notes':
        q = await updateQuote(id, { internal_notes: String(body.internal_notes || '').slice(0, 5000) });
        break;
      case 'rerun_ai':
        await updateQuote(id, { status: 'new' });
        await logEvent(id, 'ai', 'AI estimate re-run requested');
        after(() => processQuote(id).catch((e) => console.error(e)));
        break;
      default:
        throw new Error('Unknown action');
    }
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
