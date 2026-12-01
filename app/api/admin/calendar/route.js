import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { followupTasks } from '@/lib/followups';
import { dayKey, addDays } from '@/lib/dates';

export const dynamic = 'force-dynamic';

const slim = (q) => ({
  id: q.id,
  name: q.name,
  phone: q.phone,
  email: q.email,
  address: q.full_address || [q.street, q.city, q.state, q.zip].filter(Boolean).join(', '),
  status: q.status,
  contact_pref: q.contact_pref,
  customer_response: q.customer_response,
  admin_decision: q.admin_decision,
  ai_linear_feet: q.ai_linear_feet,
  ai_total: q.ai_total,
  actual_total: q.actual_total,
  created_at: q.created_at,
});

// GET /api/admin/calendar?month=2026-12
export async function GET(req) {
  const month = new URL(req.url).searchParams.get('month') || dayKey(new Date()).slice(0, 7);
  const monthStart = new Date(`${month}-01T12:00:00Z`);
  const from = addDays(monthStart, -120).toISOString(); // older quotes can have follow-ups this month
  const to = addDays(monthStart, 40).toISOString();

  const { data, error } = await db().from('quotes').select('*').gte('created_at', from).lte('created_at', to).order('created_at');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const today = dayKey(new Date());
  const days = {};
  const ensure = (k) => (days[k] ||= { submissions: [], tasks: [] });
  const dueNow = [];

  for (const q of data) {
    const k = dayKey(q.created_at);
    if (k.startsWith(month)) ensure(k).submissions.push(slim(q));
    for (const t of followupTasks(q)) {
      const dk = dayKey(t.due);
      const task = { kind: t.kind, label: t.label, due: dk, quote: slim(q) };
      if (dk.startsWith(month)) ensure(dk).tasks.push(task);
      if (dk <= today) dueNow.push({ ...task, overdue: dk < today });
    }
  }

  return NextResponse.json({ month, today, days, dueNow });
}
