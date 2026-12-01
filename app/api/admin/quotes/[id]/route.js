import { NextResponse } from 'next/server';
import { getQuote, getEvents } from '@/lib/db';
import { calcQuote } from '@/lib/pricing';
import { followupTasks } from '@/lib/followups';
import { PRICING, SUPPLIER } from '@/lib/config';
import { supplierOrderText } from '@/lib/supplier';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const { id } = await params;
  try {
    const q = await getQuote(id);
    const events = await getEvents(id);
    return NextResponse.json({
      quote: q,
      events,
      tasks: followupTasks(q),
      aiBreakdown: q.ai_linear_feet ? calcQuote(q.ai_linear_feet) : null,
      actualBreakdown: q.actual_linear_feet ? calcQuote(q.actual_linear_feet) : null,
      pricing: PRICING,
      supplier: { email: SUPPLIER.email, name: SUPPLIER.name },
      supplierText: q.supplier_order ? supplierOrderText(q.supplier_order, q) : null,
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 404 });
  }
}
