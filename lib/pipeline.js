// The automation that runs right after someone submits the quote form.
import { AUTOMATION } from './config';
import { getQuote, updateQuote, logEvent } from './db';
import { estimateLinearFeet } from './estimate';
import { calcQuote, money } from './pricing';
import { notifyOwner, sendQuoteToCustomer, quoteSummaryLines } from './notify';

export async function processQuote(id) {
  let q = await getQuote(id);

  let est;
  try {
    await logEvent(id, 'ai', 'AI estimate started');
    est = await estimateLinearFeet(q);
  } catch (e) {
    console.error(e);
    await updateQuote(id, { status: 'needs_review', ai_notes: String(e.message || e) });
    await logEvent(id, 'ai', `AI estimate failed: ${e.message || e}`);
    await notifyOwner('AI could not estimate a quote — please measure manually', [...quoteSummaryLines(q), `Reason: ${e.message || e}`], q);
    return;
  }

  const price = calcQuote(est.linearFeet);
  q = await updateQuote(id, {
    full_address: est.geo.fullAddress,
    city: est.geo.city,
    state: est.geo.state,
    zip: est.geo.zip,
    county: est.geo.county,
    lat: est.geo.lat,
    lng: est.geo.lng,
    footprint_perimeter_ft: est.footprint?.perimeterFt ?? null,
    ai_linear_feet: price.feet,
    ai_confidence: est.confidence,
    ai_notes: est.notes,
    ai_details: est.details,
    ai_sources: est.sources,
    ai_materials: price.materials,
    ai_labor: price.labor,
    ai_total: price.total,
    estimated_at: new Date().toISOString(),
    status: 'estimated',
  });
  await logEvent(id, 'ai', `AI estimate: ${price.feet} ft (${est.confidence} confidence) = ${money(price.total)}`);

  const ownerLines = [
    ...quoteSummaryLines(q),
    `AI linear feet: ${price.feet} ft (${est.confidence} confidence)`,
    `Quote: ${money(price.total)}  (materials ${money(price.materials)} + labor ${money(price.labor)})`,
    `Your cost: ${money(price.ourCost)}  •  Profit: ${money(price.profit)}`,
    `AI notes: ${est.notes}`,
  ];

  if (AUTOMATION.autoSendQuotes && est.confidence !== 'low') {
    try {
      const via = await sendQuoteToCustomer(q, price, 'estimate');
      await updateQuote(id, { status: 'quote_sent', quote_sent_at: new Date().toISOString() });
      await logEvent(id, 'sent', `AI estimate sent to customer by ${via}`);
      await notifyOwner(`Quote sent to ${q.name}: ${money(price.total)}`, ownerLines, q);
    } catch (e) {
      await logEvent(id, 'error', `Could not send quote: ${e.message}`);
      await notifyOwner(`Quote ready but sending FAILED for ${q.name}`, [...ownerLines, `Error: ${e.message}`], q);
    }
  } else {
    const why = est.confidence === 'low' ? ' (LOW confidence — check before sending)' : '';
    await notifyOwner(`Quote ready for review: ${q.name}${why}`, ownerLines, q);
  }
}
