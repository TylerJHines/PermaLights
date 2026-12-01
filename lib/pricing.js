import { PRICING } from './config';

const round2 = (n) => Math.round(n * 100) / 100;

export function calcQuote(linearFeet) {
  const feet = Math.max(0, Math.round(Number(linearFeet) || 0));
  const p = PRICING;
  const materialsCost = feet * p.materialCostPerFt;
  const laborCost = feet * p.laborCostPerFt;
  const materials = round2(materialsCost * (1 + p.materialMarkup));
  const labor = round2(laborCost * (1 + p.laborMarkup));
  const total = round2(materials + labor);
  const ourCost = round2(materialsCost + laborCost);
  return {
    feet,
    materials,
    labor,
    total,
    ourCost,
    profit: round2(total - ourCost),
    perFt: feet ? round2(total / feet) : 0,
  };
}

export const money = (n) =>
  Number(n || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
