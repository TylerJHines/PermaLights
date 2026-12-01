// Email (Resend) and text messages (Twilio).
import { BUSINESS } from './config';
import { money } from './pricing';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function sendEmail({ to, subject, html, text }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log('[email skipped — no RESEND_API_KEY]', to, subject);
    return { skipped: true };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: BUSINESS.fromEmail,
      to: Array.isArray(to) ? to : [to],
      reply_to: BUSINESS.ownerEmail,
      subject,
      html,
      text,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Email failed: ${json.message || res.status}`);
  return json;
}

export function toE164(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return '+1' + digits;
  if (digits.length === 11 && digits.startsWith('1')) return '+' + digits;
  return digits ? '+' + digits : '';
}

export async function sendSms({ to, body }) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) {
    console.log('[sms skipped — Twilio not set up]', to, body);
    return { skipped: true };
  }
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: toE164(to), From: from, Body: body }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Text failed: ${json.message || res.status}`);
  return json;
}

const wrap = (inner) => `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;color:#1a1f2e">
  <div style="background:#0f1a2e;color:#f5c451;padding:16px 20px;font-size:20px;font-weight:bold;border-radius:8px 8px 0 0">${esc(BUSINESS.name)}</div>
  <div style="border:1px solid #e3e6ee;border-top:none;padding:20px;border-radius:0 0 8px 8px">${inner}</div>
</div>`;

const button = (href, label) =>
  `<p style="margin:24px 0"><a href="${href}" style="background:#f5c451;color:#0f1a2e;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:bold">${esc(label)}</a></p>`;

// ---------- To the owner ----------
export async function notifyOwner(subject, lines, quote) {
  const adminLink = quote ? `${BUSINESS.siteUrl}/admin/quotes/${quote.id}` : `${BUSINESS.siteUrl}/admin`;
  const html = wrap(
    `<h2 style="margin-top:0">${esc(subject)}</h2>` +
      lines.map((l) => `<p style="margin:6px 0">${esc(l)}</p>`).join('') +
      button(adminLink, 'Open in employee dashboard')
  );
  try {
    await sendEmail({ to: BUSINESS.ownerEmail, subject: `[${BUSINESS.name}] ${subject}`, html, text: lines.join('\n') + '\n\n' + adminLink });
  } catch (e) {
    console.error('Owner email failed', e);
  }
}

export function quoteSummaryLines(q) {
  return [
    `Name: ${q.name}`,
    `Phone: ${q.phone}`,
    `Email: ${q.email}`,
    `Address: ${q.full_address || [q.street, q.city, q.state, q.zip].filter(Boolean).join(', ')}`,
    `Prefers: ${q.contact_pref === 'text' ? 'Text message' : 'Email'}`,
    q.message ? `Notes: ${q.message}` : null,
  ].filter(Boolean);
}

// ---------- To the customer ----------
// kind: 'estimate' (AI quote) | 'revised' (your verified price) | 'payment'
export async function sendQuoteToCustomer(q, { feet, total }, kind = 'estimate') {
  const link = `${BUSINESS.siteUrl}/q/${q.token}`;
  const first = (q.name || '').split(' ')[0] || 'there';
  const phoneLine = BUSINESS.phone ? ` Questions? Call ${BUSINESS.phone}.` : '';

  let smsBody;
  let subject;
  let inner;
  if (kind === 'payment') {
    subject = `Your ${BUSINESS.name} installation — pay online`;
    smsBody = `${BUSINESS.name}: Hi ${first}, your install total is ${money(total)}. Pay securely here: ${link}${phoneLine} Reply STOP to opt out.`;
    inner = `<p>Hi ${esc(first)},</p><p>Your permanent lighting installation total is <b>${money(total)}</b>. You can pay securely online:</p>${button(link, 'View & pay')}`;
  } else {
    const label = kind === 'revised' ? 'updated (verified) quote' : 'estimate';
    subject = kind === 'revised' ? `Your updated ${BUSINESS.name} quote` : `Your ${BUSINESS.name} permanent lighting estimate`;
    smsBody = `${BUSINESS.name}: Hi ${first}, your ${label} for permanent lights is ${money(total)} (${feet} linear ft). Accept or decline here: ${link}${phoneLine} Reply STOP to opt out.`;
    inner = `<p>Hi ${esc(first)},</p>
      <p>Thanks for your interest in year-round permanent lighting! Here is your ${label}:</p>
      <table style="width:100%;border-collapse:collapse;margin:12px 0">
        <tr><td style="padding:6px 0">Roofline</td><td style="text-align:right">${feet} linear ft</td></tr>
        <tr><td style="padding:6px 0;border-top:1px solid #e3e6ee"><b>Total installed price</b></td><td style="text-align:right;border-top:1px solid #e3e6ee"><b>${money(total)}</b></td></tr>
      </table>
      ${kind === 'estimate' ? '<p style="color:#5b6275;font-size:13px">This estimate is based on public property records and maps. We confirm the exact measurement before installation.</p>' : ''}
      ${button(link, 'View quote — Accept or Decline')}
      ${BUSINESS.phone ? `<p>Questions? Call us at ${esc(BUSINESS.phone)}.</p>` : ''}`;
  }

  if (q.contact_pref === 'text' && q.phone) {
    try {
      await sendSms({ to: q.phone, body: smsBody });
      return 'text';
    } catch (e) {
      console.error('SMS failed, falling back to email', e);
    }
  }
  await sendEmail({ to: q.email, subject, html: wrap(inner), text: smsBody });
  return 'email';
}
