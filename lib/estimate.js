// ============================================================
//  AI LINEAR-FOOT ESTIMATE
//  1. Google Maps confirms the full address (street, city, state, ZIP)
//  2. OpenStreetMap gives the house outline (building footprint) if mapped
//  3. Claude searches the county assessor page (sq ft, stories, garage…)
//     and combines everything into a roofline linear-foot estimate
//  If Claude is unavailable, a simple formula is used as a backup.
// ============================================================
import { AUTOMATION } from './config';

const FT_PER_M = 3.28084;

// ---------- 1. Google Maps geocoding ----------
export async function geocodeAddress(q) {
  const typed = [q.street, q.city, q.state, q.zip].filter(Boolean).join(', ');
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) {
    return { fullAddress: typed, city: q.city, state: q.state, zip: q.zip, county: null, lat: null, lng: null, verified: false };
  }
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(typed)}&key=${key}`;
  const res = await fetch(url);
  const json = await res.json();
  if (json.status !== 'OK' || !json.results?.length) {
    throw new Error(`Google Maps could not find "${typed}" (${json.status}${json.error_message ? ': ' + json.error_message : ''})`);
  }
  const r = json.results[0];
  const part = (type, short = false) => {
    const c = r.address_components.find((c) => c.types.includes(type));
    return c ? (short ? c.short_name : c.long_name) : null;
  };
  return {
    fullAddress: r.formatted_address,
    city: part('locality') || part('sublocality') || part('postal_town') || q.city,
    state: part('administrative_area_level_1', true) || q.state,
    zip: part('postal_code') || q.zip,
    county: part('administrative_area_level_2'),
    lat: r.geometry.location.lat,
    lng: r.geometry.location.lng,
    verified: !r.partial_match,
  };
}

// ---------- 2. Building footprint from OpenStreetMap ----------
function toLocalFeet(points, lat0, lng0) {
  const cos = Math.cos((lat0 * Math.PI) / 180);
  return points.map((p) => ({
    x: (p.lon - lng0) * 111320 * cos * FT_PER_M,
    y: (p.lat - lat0) * 110540 * FT_PER_M,
  }));
}

function perimeterAndArea(pts) {
  let per = 0;
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    per += Math.hypot(b.x - a.x, b.y - a.y);
    area += a.x * b.y - b.x * a.y;
  }
  return { perimeter: per, area: Math.abs(area) / 2 };
}

function containsOrigin(pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > 0 !== b.y > 0 && 0 < ((b.x - a.x) * (0 - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export async function buildingFootprint(lat, lng) {
  if (lat == null || lng == null) return null;
  try {
    const query = `[out:json][timeout:20];way(around:45,${lat},${lng})["building"];out geom;`;
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'PermaLightsDM-Quote/1.0' },
      body: 'data=' + encodeURIComponent(query),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const small = ['shed', 'garage', 'carport', 'greenhouse', 'roof'];
    const candidates = (json.elements || [])
      .filter((e) => e.geometry && e.geometry.length >= 4)
      .map((e) => {
        let pts = toLocalFeet(e.geometry, lat, lng);
        if (pts.length > 1 && pts[0].x === pts[pts.length - 1].x && pts[0].y === pts[pts.length - 1].y) pts = pts.slice(0, -1);
        const { perimeter, area } = perimeterAndArea(pts);
        const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
        const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
        return {
          type: e.tags?.building,
          levels: e.tags?.['building:levels'] ? Number(e.tags['building:levels']) : null,
          perimeterFt: Math.round(perimeter),
          areaSqFt: Math.round(area),
          containsPoint: containsOrigin(pts),
          distanceFt: Math.round(Math.hypot(cx, cy)),
        };
      })
      .filter((b) => b.areaSqFt > 300 && !small.includes(b.type));
    if (!candidates.length) return null;
    candidates.sort((a, b) => (b.containsPoint - a.containsPoint) || (a.distanceFt - b.distanceFt));
    return candidates[0];
  } catch (e) {
    console.error('Footprint lookup failed', e);
    return null;
  }
}

// ---------- 3. Claude estimate (with web search of assessor page) ----------
async function askClaude(geo, footprint) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;

  const coverageText =
    AUTOMATION.estimateCoverage === 'front'
      ? 'ONLY the front-facing roofline (front eaves plus front gable rakes, as seen from the street).'
      : 'the FULL roofline: every eave/fascia edge around the house including an attached garage, plus gable rakes.';

  const prompt = `You estimate linear feet of roofline for PERMANENT year-round LED lighting (track-mounted under the eaves).

Property: ${geo.fullAddress}
County: ${geo.county || 'unknown'}
Coordinates: ${geo.lat ?? 'unknown'}, ${geo.lng ?? 'unknown'}
${footprint
    ? `Building outline from OpenStreetMap: perimeter about ${footprint.perimeterFt} ft, footprint about ${footprint.areaSqFt} sq ft${footprint.levels ? `, ${footprint.levels} levels` : ''}.`
    : 'No building outline was available from the map.'}

Steps:
1. Search the web for the county assessor / property record for this exact address (for Polk County, Iowa use the Polk County Assessor; for other Iowa counties use that county's assessor or Beacon/Schneider). Find: above-grade living area, number of stories, building style (ranch, 1.5 story, 2 story, split level), attached garage size, year built. Real-estate listing sites (Zillow, Redfin, Realtor.com) are acceptable backups.
2. Estimate the linear feet for ${coverageText}
   Rules of thumb: a ranch home's eave line is close to the footprint perimeter plus ~10% for overhangs and gable rakes.
   For a 2-story home, the upper eave line is roughly the 2nd-floor perimeter; add any lower roofs (porch, garage) separately.
   If the footprint isn't known, approximate it from main-floor square footage (sq ft ÷ stories) assuming a rectangle about 1.6x longer than wide.
3. Round to the nearest 5 feet.

Reply with ONLY this JSON (no other text):
{"linear_feet": number, "confidence": "high" | "medium" | "low", "stories": number | null, "living_area_sqft": number | null, "garage_sqft": number | null, "style": string | null, "reasoning": "2-4 short sentences", "sources": ["url", ...]}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: AUTOMATION.anthropicModel,
      max_tokens: 2000,
      tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 4 }],
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(120000),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Claude API error: ${json?.error?.message || res.status}`);

  const text = (json.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n');
  const matches = text.match(/\{[\s\S]*\}/g);
  if (!matches) throw new Error('Claude did not return an estimate');
  const parsed = JSON.parse(matches[matches.length - 1]);
  if (!parsed.linear_feet || isNaN(Number(parsed.linear_feet))) throw new Error('Claude returned no linear_feet');
  return parsed;
}

// ---------- Backup formula ----------
function formulaEstimate(footprint) {
  if (!footprint) return null;
  const factor = AUTOMATION.estimateCoverage === 'front' ? 0.4 : 1.1;
  return {
    linear_feet: Math.round((footprint.perimeterFt * factor) / 5) * 5,
    confidence: 'low',
    reasoning: `Backup formula: map outline perimeter ${footprint.perimeterFt} ft × ${factor}.`,
    sources: ['https://www.openstreetmap.org'],
  };
}

// ---------- Main entry ----------
export async function estimateLinearFeet(quote) {
  const geo = await geocodeAddress(quote);
  const footprint = await buildingFootprint(geo.lat, geo.lng);

  let result = null;
  let source = 'claude';
  try {
    result = await askClaude(geo, footprint);
  } catch (e) {
    console.error('Claude estimate failed', e);
  }
  if (!result) {
    result = formulaEstimate(footprint);
    source = 'formula';
  }
  if (!result) {
    throw new Error('Could not estimate: no AI answer and no building outline on the map.');
  }

  let feet = Math.round(Number(result.linear_feet));
  let confidence = result.confidence || 'medium';
  if (feet < 40 || feet > 2000) confidence = 'low';

  return {
    geo,
    footprint,
    linearFeet: feet,
    confidence,
    notes: result.reasoning || '',
    details: {
      stories: result.stories ?? null,
      living_area_sqft: result.living_area_sqft ?? null,
      garage_sqft: result.garage_sqft ?? null,
      style: result.style ?? null,
      method: source,
    },
    sources: result.sources || [],
  };
}
