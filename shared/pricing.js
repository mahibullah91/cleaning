export const CURRENCY = 'CAD';
export const TAX_LABEL = 'HST (13%)';
export const TAX_RATE = 0.13;

export const SPACE_TYPES = {
  home: {
    label: 'Home',
    base: 99,
    includedSqft: 900,
    ratePerSqft: 0.06,
  },
  office: {
    label: 'Office',
    base: 139,
    includedSqft: 1000,
    ratePerSqft: 0.07,
  },
  shop: {
    label: 'Shop or retail',
    base: 119,
    includedSqft: 900,
    ratePerSqft: 0.06,
  },
  business: {
    label: 'Business or commercial',
    base: 149,
    includedSqft: 1200,
    ratePerSqft: 0.06,
  },
  other: {
    label: 'Something else',
    base: 129,
    includedSqft: 1000,
    ratePerSqft: 0.06,
  },
};

export const SIZE_BANDS = {
  xs: { label: 'Up to 500 sq ft', max: 500, hint: 'Studio or small apartment' },
  s: { label: '500 – 1,000 sq ft', max: 1000, hint: '1–2 bed apartment' },
  m: { label: '1,000 – 2,000 sq ft', max: 2000, hint: '2–3 bed home or small office' },
  l: { label: '2,000 – 3,500 sq ft', max: 3500, hint: '3–5 bed home or growing office' },
  xl: { label: '3,500 – 5,000 sq ft', max: 5000, hint: 'Large home, shop or commercial' },
  xxl: { label: '5,000+ sq ft', max: 6000, hint: 'We will call to confirm the details' },
};

export const CLEAN_TYPES = {
  standard: {
    label: 'Standard clean',
    multiplier: 1,
    blurb: 'Dust, vacuum, mop, kitchen and bathrooms.',
  },
  deep: {
    label: 'Deep clean',
    multiplier: 1.45,
    blurb: 'Standard, plus baseboards, edges, grout and details.',
  },
  move: {
    label: 'Move in / move out',
    multiplier: 1.7,
    blurb: 'Deep clean inside empty cabinets, closets and appliances.',
  },
};

export const EXTRAS = [
  { id: 'oven', label: 'Inside oven', price: 35 },
  { id: 'fridge', label: 'Inside fridge', price: 30 },
  { id: 'windows', label: 'Interior windows', price: 40 },
  { id: 'laundry', label: 'Laundry & fold', price: 20 },
  { id: 'carpets', label: 'Carpet shampoo', price: 55 },
  { id: 'cabinets', label: 'Inside cabinets', price: 30 },
];

export const FREQUENCIES = {
  once: { label: 'One-time', discount: 0 },
  weekly: { label: 'Every week', discount: 0.2 },
  biweekly: { label: 'Every 2 weeks', discount: 0.15 },
  monthly: { label: 'Every month', discount: 0.1 },
};

export const DEFAULT_SELECTION = {
  spaceType: 'home',
  size: 'm',
  cleanType: 'deep',
  extras: [],
  frequency: 'once',
};

export function normalizeSelection(input = {}) {
  const spaceType = SPACE_TYPES[input.spaceType] ? input.spaceType : DEFAULT_SELECTION.spaceType;
  const size = SIZE_BANDS[input.size] ? input.size : DEFAULT_SELECTION.size;
  const cleanType = CLEAN_TYPES[input.cleanType] ? input.cleanType : DEFAULT_SELECTION.cleanType;
  const frequency = FREQUENCIES[input.frequency] ? input.frequency : DEFAULT_SELECTION.frequency;
  const validExtras = new Set(EXTRAS.map((extra) => extra.id));
  const extras = Array.isArray(input.extras)
    ? [...new Set(input.extras.filter((id) => validExtras.has(id)))]
    : [];

  return { spaceType, size, cleanType, extras, frequency };
}

/**
 * Prices a clean in integer cents so the browser and the server always agree.
 * The size band's upper bound is used, so the customer never pays more than quoted.
 */
export function calculateQuote(input = {}) {
  const selection = normalizeSelection(input);
  const space = SPACE_TYPES[selection.spaceType];
  const band = SIZE_BANDS[selection.size];
  const clean = CLEAN_TYPES[selection.cleanType];
  const frequency = FREQUENCIES[selection.frequency];

  const baseCents = Math.round(space.base * 100);
  const extraAreaCents = Math.round(Math.max(0, band.max - space.includedSqft) * space.ratePerSqft * 100);
  const baseAndAreaCents = baseCents + extraAreaCents;
  const cleanAdjustmentCents = Math.round(baseAndAreaCents * (clean.multiplier - 1));

  const extraLines = selection.extras.map((id) => {
    const extra = EXTRAS.find((item) => item.id === id);
    return {
      id: extra.id,
      label: extra.label,
      amountCents: Math.round(extra.price * 100),
    };
  });
  const extrasCents = extraLines.reduce((sum, line) => sum + line.amountCents, 0);

  const beforeDiscountCents = baseAndAreaCents + cleanAdjustmentCents + extrasCents;
  const savingsCents = Math.round(beforeDiscountCents * frequency.discount);
  const subtotalCents = beforeDiscountCents - savingsCents;
  const taxCents = Math.round(subtotalCents * TAX_RATE);
  const totalCents = subtotalCents + taxCents;

  const lines = [
    { id: 'base', label: `${space.label} base clean (up to ${space.includedSqft.toLocaleString('en-CA')} sq ft)`, amountCents: baseCents },
  ];
  if (extraAreaCents > 0) {
    lines.push({ id: 'area', label: `Extra area (${band.label})`, amountCents: extraAreaCents });
  }
  if (cleanAdjustmentCents > 0) {
    lines.push({ id: 'clean', label: `${clean.label} upgrade`, amountCents: cleanAdjustmentCents });
  }
  for (const line of extraLines) lines.push(line);
  if (savingsCents > 0) {
    lines.push({ id: 'saving', label: `${frequency.label} saving`, amountCents: -savingsCents });
  }

  return {
    selection,
    lines,
    baseCents,
    extraAreaCents,
    cleanAdjustmentCents,
    extrasCents,
    beforeDiscountCents,
    savingsCents,
    subtotalCents,
    taxCents,
    totalCents,
    currency: CURRENCY,
    taxLabel: TAX_LABEL,
    taxRate: TAX_RATE,
  };
}

export function formatMoney(cents, options = {}) {
  const { compact = false } = options;
  return new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: CURRENCY,
    minimumFractionDigits: compact && cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function serviceStartingPrice(spaceType) {
  return Math.round(SPACE_TYPES[spaceType].base);
}
