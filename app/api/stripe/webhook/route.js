import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getQuote, updateQuote, logEvent } from '@/lib/db';
import { notifyOwner, quoteSummaryLines, sendEmail, esc } from '@/lib/notify';
import { money } from '@/lib/pricing';
import { BUSINESS } from '@/lib/config';

// Stripe calls this automatically when a payment goes through.
export async function POST(req) {
  const body = await req.text();
  const sig = req.headers.get('stripe-signature');
  let event;
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    console.error('Stripe signature check failed', e.message);
    return NextResponse.json({ error: 'Bad signature' }, { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    const s = event.data.object;
    const id = s.metadata?.quote_id;
    if (id && s.payment_status === 'paid') {
      const q = await getQuote(id);
      if (!q.paid_at) {
        const amount = (s.amount_total || 0) / 100;
        const updated = await updateQuote(id, { paid_at: new Date().toISOString(), amount_paid: amount, status: 'paid' });
        await logEvent(id, 'payment', `Paid online: ${money(amount)}`);
        await notifyOwner(`💵 ${q.name} paid ${money(amount)}`, quoteSummaryLines(updated), updated);
        try {
          await sendEmail({
            to: q.email,
            subject: `Payment received — ${BUSINESS.name}`,
            html: `<p>Hi ${esc(q.name)},</p><p>We received your payment of <b>${money(amount)}</b>. Thank you! We'll be in touch to confirm your installation date.</p><p>— ${esc(BUSINESS.name)}</p>`,
            text: `We received your payment of ${money(amount)}. Thank you!`,
          });
        } catch (e) {
          console.error(e);
        }
      }
    }
  }
  return NextResponse.json({ received: true });
}
