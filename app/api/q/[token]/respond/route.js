import { NextResponse } from 'next/server';
import { getQuoteByToken, updateQuote, logEvent } from '@/lib/db';
import { notifyOwner, quoteSummaryLines } from '@/lib/notify';
import { money } from '@/lib/pricing';

// Customer pressed "Accept quote" or "Decline quote"
export async function POST(req, { params }) {
  const { token } = await params;
  const { response } = await req.json().catch(() => ({}));
  if (!['accepted', 'declined'].includes(response)) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }
  const q = await getQuoteByToken(token);
  if (!q) return NextResponse.json({ error: 'Quote not found' }, { status: 404 });

  const updated = await updateQuote(q.id, {
    customer_response: response,
    customer_responded_at: new Date().toISOString(),
    status: response,
  });
  const total = q.actual_sent_at ? q.actual_total : q.ai_total;
  const which = q.actual_sent_at ? 'verified quote' : 'AI estimate';
  await logEvent(q.id, 'customer', `Customer ${response} the ${which} (${money(total)})`);

  await notifyOwner(
    response === 'accepted'
      ? `✅ ${q.name} ACCEPTED the ${which} (${money(total)}) — call them`
      : `❌ ${q.name} declined the ${which} (${money(total)})`,
    quoteSummaryLines(updated),
    updated
  );

  return NextResponse.json({ ok: true });
}
