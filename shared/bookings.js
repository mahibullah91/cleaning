import { BUSINESS } from './business.js';

export const TIME_WINDOWS = [
  'Morning (8am–12pm)',
  'Afternoon (12pm–4pm)',
  'Evening (4pm–8pm)',
  'I am flexible',
];
export const PAYMENT_METHODS = ['cash', 'etransfer', 'card'];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REFERENCE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function cleanText(value, maxLength) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validateBooking(body = {}) {
  const errors = {};
  const contact = body.customer || {};
  const name = cleanText(contact.name, 80);
  const email = cleanText(contact.email, 120).toLowerCase();
  const phone = cleanText(contact.phone, 30);
  const address = cleanText(body.address, 180);
  const date = cleanText(body.date, 10);
  const timeWindow = cleanText(body.timeWindow, 40);
  const paymentMethod = cleanText(body.paymentMethod, 20);
  const notes = cleanText(body.notes, 500);

  if (name.length < 2) errors.name = 'Please enter your full name.';
  if (!EMAIL_PATTERN.test(email)) errors.email = 'Please enter a valid email address.';
  if (phone.replace(/\D/g, '').length < 7) errors.phone = 'Please enter a phone number we can reach you at.';
  if (address.length < 5) errors.address = 'Please enter the service address.';

  const today = localDateString();
  const latest = new Date();
  latest.setDate(latest.getDate() + 120);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T12:00:00`))) {
    errors.date = 'Please choose a date.';
  } else if (date < today) {
    errors.date = 'Please choose today or a later date.';
  } else if (date > localDateString(latest)) {
    errors.date = 'Please choose a date within the next 4 months.';
  }

  if (!TIME_WINDOWS.includes(timeWindow)) errors.timeWindow = 'Please choose a time window.';
  if (!PAYMENT_METHODS.includes(paymentMethod)) errors.paymentMethod = 'Please choose a payment method.';

  return {
    errors,
    customer: { name, email, phone },
    address,
    date,
    timeWindow,
    paymentMethod,
    notes,
  };
}

export function paymentStatusFor(paymentMethod) {
  if (paymentMethod === 'cash') return 'due';
  if (paymentMethod === 'etransfer') return 'awaiting_transfer';
  return 'unpaid';
}

export function createBookingRecord({ ref, input, quote, now = new Date().toISOString() }) {
  return {
    ref,
    createdAt: now,
    status: 'confirmed',
    paymentMethod: input.paymentMethod,
    paymentStatus: paymentStatusFor(input.paymentMethod),
    customer: input.customer,
    address: input.address,
    date: input.date,
    timeWindow: input.timeWindow,
    notes: input.notes,
    quote,
  };
}

export function publicBooking(booking) {
  const { stripeSessionId, ...safe } = booking;
  return safe;
}

export function getPublicConfig(env = {}) {
  const businessEmail = String(env.BUSINESS_EMAIL ?? '').trim() || BUSINESS.email;
  const hasStripeKey = Boolean(String(env.STRIPE_SECRET_KEY ?? '').trim());
  return {
    businessEmail,
    autoDeposit: true,
    cardMode: hasStripeKey ? 'stripe' : 'demo',
  };
}

export function createReference(existing = {}) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const bytes = new Uint8Array(6);
    globalThis.crypto.getRandomValues(bytes);
    let code = '';
    for (const byte of bytes) {
      code += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
    }
    const ref = `BS-${code}`;
    if (!existing[ref]) return ref;
  }
  throw new Error('Could not create a booking reference.');
}
