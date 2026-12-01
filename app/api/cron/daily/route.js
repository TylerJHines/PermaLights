import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { processQuote } from '@/lib/pipeline';
import { followupTasks } from '@/lib/followups';
import { sendEmail, esc } from '@/lib/notify';
import { dayKey, addDays } from '@/lib/dates';
import { BUSINESS } from '@/lib/config';

export const maxDuration = 300;

// Runs every morning (see vercel.json). Emails you today's follow-up list
// and retries any quote the AI never finished.
export async function GET(req) {
  if (process.env.CRON_SECRET && req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // 1. Retry stuck quotes
  const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: stuck } = await db().from('quotes').select('id').eq('status', 'new').lt('created_at', tenMinAgo).limit(5);
  for (const s of stuck || []) {
    try {
      await processQuote(s.id);
    } catch (e) {
      console.error(e);
    }
  }

  // 2. Follow-up digest
  const since = addDays(new Date(), -180).toISOString();
  const { data: quotes } = await db().from('quotes').select('*').gte('created_at', since);
  const today = dayKey(new Date());
  const yesterday = dayKey(addDays(new Date(), -1));
  const due = [];
  for (const q of quotes || []) {
    for (const t of followupTasks(q)) {
      if (dayKey(t.due) <= today) due.push({ q, t, overdue: dayKey(t.due) < today });
    }
  }
  const newYesterday = (quotes || []).filter((q) => dayKey(q.created_at) === yesterday).length;

  if (due.length || newYesterday) {
    const rows = due
      .map(
        ({ q, t, overdue }) =>
          `<li style="margin:6px 0">${overdue ? '<b style="color:#c0392b">OVERDUE</b> ' : ''}${esc(t.label)} — ${esc(q.phone)} · <a href="${BUSINESS.siteUrl}/admin/quotes/${q.id}">open</a></li>`
      )
      .join('');
    await sendEmail({
      to: BUSINESS.ownerEmail,
      subject: `[${BUSINESS.name}] Today: ${due.length} follow-up(s), ${newYesterday} new yesterday`,
      html: `<h2>Good morning!</h2><p>New quote requests yesterday: <b>${newYesterday}</b></p><h3>Follow-ups due</h3><ul>${rows || '<li>None 🎉</li>'}</ul><p><a href="${BUSINESS.siteUrl}/admin">Open the calendar</a></p>`,
      text: due.map(({ t, q }) => `${t.label} — ${q.phone}`).join('\n'),
    });
  }

  return NextResponse.json({ ok: true, retried: stuck?.length || 0, due: due.length });
}
