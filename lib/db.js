import { createClient } from '@supabase/supabase-js';

let client;

// Server-only database client. Uses the secret "service_role" key,
// so this file must never be imported by a browser ("use client") component.
export function db() {
  if (!client) {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable');
    }
    client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });
  }
  return client;
}

export async function getQuote(id) {
  const { data, error } = await db().from('quotes').select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}

export async function getQuoteByToken(token) {
  const { data, error } = await db().from('quotes').select('*').eq('token', token).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateQuote(id, patch) {
  const { data, error } = await db().from('quotes').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function logEvent(quoteId, type, message) {
  const { error } = await db().from('quote_events').insert({ quote_id: quoteId, type, message });
  if (error) console.error('logEvent failed', error);
}

export async function getEvents(quoteId) {
  const { data, error } = await db()
    .from('quote_events')
    .select('*')
    .eq('quote_id', quoteId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
