import { SUPPLIER, PRICING } from './config';

// Turns linear feet into a parts list to send your supplier.
// Adjust the numbers in lib/config.js (SUPPLIER) to match your products.
export function buildSupplierOrder(linearFeet) {
  const S = SUPPLIER;
  const feet = Math.ceil(Number(linearFeet) || 0);
  const withWaste = Math.ceil(Math.round(feet * (1 + S.wastePct) * 100) / 100);
  const trackPieces = Math.ceil(withWaste / S.trackLengthFt);
  const strands = Math.ceil(withWaste / S.strandLengthFt);
  const lights = Math.ceil((withWaste * 12) / S.lightSpacingIn);
  const powerSupplies = Math.max(1, Math.ceil(feet / S.feetPerPowerSupply));
  const controllers = Math.max(1, Math.ceil(feet / S.feetPerController));

  const items = [
    { item: `Aluminum channel / track (${S.trackLengthFt} ft pieces)`, qty: trackPieces },
    { item: `LED light strands (${S.strandLengthFt} ft, lights every ${S.lightSpacingIn}")`, qty: strands },
    { item: 'Power supplies', qty: powerSupplies },
    { item: 'Controller (Wi-Fi / app)', qty: controllers },
    { item: 'Extension / jumper cables', qty: Math.ceil(strands / 2) + 2 },
    { item: 'Track end caps', qty: Math.max(4, Math.ceil(trackPieces / 4)) },
    { item: 'Mounting clips / screws', qty: trackPieces * S.clipsPerTrack },
  ];

  return {
    linearFeet: feet,
    orderFeetWithWaste: withWaste,
    totalLights: lights,
    estimatedMaterialCost: Math.round(withWaste * PRICING.materialCostPerFt * 100) / 100,
    items,
    createdAt: new Date().toISOString(),
  };
}

export function supplierOrderText(order, quote) {
  const lines = [
    `Order request — ${quote.full_address || quote.street}`,
    `Job: ${quote.name}`,
    `Measured linear feet: ${order.linearFeet} ft (ordering ${order.orderFeetWithWaste} ft incl. ${Math.round(SUPPLIER.wastePct * 100)}% extra)`,
    '',
    ...order.items.map((i) => `- ${i.qty} x ${i.item}`),
    '',
    'Thank you!',
  ];
  return lines.join('\n');
}
