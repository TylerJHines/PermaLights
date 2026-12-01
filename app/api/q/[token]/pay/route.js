import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getQuoteByToken, updateQuote, logEvent } from '@/lib/db';
import { BUSINESS, PRICING } from '@/lib/config';

// Customer pressed "Pay online" → send them to Stripe's secure checkout page
export async function POST(req, { params }) {
  const { token } = await params;
  if (!process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: 'Online payment is not set up yet. Please call us.' }, { status: 400 });
  }
  const q = await getQuoteByToken(token);
  if (!q) return NextResponse.json({ error: 'Quote not found' }, { status: 404 });
  if (q.paid_at) return NextResponse.json({ error: 'This quote is already paid. Thank you!' }, { status: 400 });
  if (!(q.customer_response === 'accepted' && q.actual_sent_at && q.actual_total)) {
    return NextResponse.json({ error: 'Payment opens after your measurement is verified and accepted.' }, { status: 400 });
  }

  const amount = Math.round(Number(q.actual_total) * (PRICING.onlinePaymentPercent / 100) * 100); // cents
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: q.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: amount,
          product_data: {
            name: `Permanent lighting installation — ${q.actual_linear_feet} linear ft`,
            description: q.full_address || q.street,
          },
        },
      },
    ],
    metadata: { quote_id: q.id },
    success_url: `${BUSINESS.siteUrl}/pay/success?t=${q.token}`,
    cancel_url: `${BUSINESS.siteUrl}/q/${q.token}`,
  });

  await updateQuote(q.id, { stripe_session_id: session.id });
  await logEvent(q.id, 'payment', 'Customer opened the payment page');
  return NextResponse.json({ url: session.url });
}
