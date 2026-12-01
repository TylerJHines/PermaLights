import { NextResponse, after } from 'next/server';
import { db, logEvent } from '@/lib/db';
import { processQuote } from '@/lib/pipeline';
import { notifyOwner, quoteSummaryLines } from '@/lib/notify';

export const maxDuration = 300; // seconds — AI lookup can take a minute

// Lets your Webflow site send the form here.
function cors(req) {
  const origin = req.headers.get('origin') || '';
  const allowed = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const ok = allowed.includes('*') || allowed.includes(origin);
  return ok
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      }
    : {};
}

export async function OPTIONS(req) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

const clean = (v, max = 200) => String(v ?? '').trim().slice(0, max);

export async function POST(req) {
  const headers = cors(req);
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Bad request' }, { status: 400, headers });
  }

  // Spam trap: real people never fill in the hidden "company" field
  if (body.company) return NextResponse.json({ ok: true }, { headers });

  const q = {
    name: clean(body.name, 120),
    email: clean(body.email, 200).toLowerCase(),
    phone: clean(body.phone, 40),
    street: clean(body.street, 200),
    city: clean(body.city, 100),
    state: clean(body.state || 'IA', 40),
    zip: clean(body.zip, 15),
    contact_pref: body.contact_pref === 'text' ? 'text' : 'email',
    sms_consent: !!body.sms_consent,
    message: clean(body.message, 1000) || null,
  };

  const missing = ['name', 'email', 'phone', 'street', 'city', 'state', 'zip'].filter((k) => !q[k]);
  if (missing.length) {
    return NextResponse.json({ error: `Please fill in: ${missing.join(', ')}` }, { status: 400, headers });
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(q.email)) {
    return NextResponse.json({ error: 'Please enter a valid email' }, { status: 400, headers });
  }
  if (q.phone.replace(/\D/g, '').length < 10) {
    return NextResponse.json({ error: 'Please enter a valid phone number' }, { status: 400, headers });
  }
  if (!/^\d{5}(-\d{4})?$/.test(q.zip)) {
    return NextResponse.json({ error: 'Please enter a 5-digit ZIP code' }, { status: 400, headers });
  }
  if (q.contact_pref === 'text' && !q.sms_consent) {
    return NextResponse.json({ error: 'Please check the box to agree to text messages, or choose email.' }, { status: 400, headers });
  }

  const { data, error } = await db().from('quotes').insert(q).select().single();
  if (error) {
    console.error(error);
    return NextResponse.json({ error: 'Something went wrong. Please call us.' }, { status: 500, headers });
  }

  await logEvent(data.id, 'submitted', 'Quote form submitted');

  // Runs after the customer already sees "Thanks!"
  after(async () => {
    await notifyOwner(`New quote request from ${data.name}`, quoteSummaryLines(data), data);
    try {
      await processQuote(data.id);
    } catch (e) {
      console.error('processQuote failed', e);
    }
  });

  return NextResponse.json({ ok: true }, { headers });
}
