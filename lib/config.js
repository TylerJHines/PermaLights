// ============================================================
//  BUSINESS SETTINGS — the numbers you are most likely to change.
//  Most of these can also be changed WITHOUT touching code by
//  adding an "Environment Variable" in Vercel (name shown in caps).
// ============================================================

const num = (v, fallback) =>
  v !== undefined && v !== null && v !== '' && !isNaN(Number(v)) ? Number(v) : fallback;

// ---- Pricing (per linear foot) ----
// Materials: $3.00/ft cost + 15% upcharge  = $3.45/ft to customer
// Labor:     $5.00/ft cost + 30% upcharge  = $6.50/ft to customer
// Customer price = $9.95 per linear foot
export const PRICING = {
  materialCostPerFt: num(process.env.MATERIAL_COST_PER_FT, 3),
  materialMarkup: num(process.env.MATERIAL_MARKUP, 0.15), // 0.15 = 15%
  laborCostPerFt: num(process.env.LABOR_COST_PER_FT, 5),
  laborMarkup: num(process.env.LABOR_MARKUP, 0.3), // 0.30 = 30%
  // Percent of the total the customer pays online (100 = pay in full, 50 = 50% deposit)
  onlinePaymentPercent: num(process.env.ONLINE_PAYMENT_PERCENT, 100),
};

// ---- Business info ----
export const BUSINESS = {
  name: process.env.BUSINESS_NAME || 'PermaLights DM',
  phone: process.env.BUSINESS_PHONE || '',
  ownerEmail: process.env.OWNER_EMAIL || 'tjames4357@gmail.com',
  // Until your domain is verified in Resend, leave this as onboarding@resend.dev
  fromEmail: process.env.FROM_EMAIL || 'PermaLights DM <onboarding@resend.dev>',
  siteUrl: (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  timezone: 'America/Chicago',
};

// ---- Automation switches ----
export const AUTOMATION = {
  // true  = the AI quote is sent to the customer automatically
  // false = you get the AI quote first and press "Send quote to customer" yourself
  autoSendQuotes: (process.env.AUTO_SEND_QUOTES || 'true').toLowerCase() === 'true',
  // "full"  = all eaves around the house (incl. attached garage)
  // "front" = only the front-facing roofline
  estimateCoverage: process.env.ESTIMATE_COVERAGE === 'front' ? 'front' : 'full',
  anthropicModel: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
};

// ---- Follow-up rules shown on the calendar ----
export const FOLLOWUP = {
  noResponseDays: num(process.env.FOLLOWUP_NO_RESPONSE_DAYS, 3), // no accept/decline → call on day 3
  acceptedCallDays: num(process.env.FOLLOWUP_ACCEPTED_DAYS, 1), // accepted → call next day
};

// ---- Supplier order math ----
// EDIT THESE to match the exact products your supplier sells.
export const SUPPLIER = {
  email: process.env.SUPPLIER_EMAIL || '',
  name: process.env.SUPPLIER_NAME || 'Supplier',
  wastePct: 0.1, // order 10% extra for corners, cuts and mistakes
  trackLengthFt: 8, // length of one piece of aluminum channel/track
  strandLengthFt: 50, // length of one LED strand
  lightSpacingIn: 12, // inches between lights
  feetPerPowerSupply: 150, // one power supply per this many feet of lights
  feetPerController: 600, // one controller per this many feet
  clipsPerTrack: 4, // mounting clips/screws per track piece
};
