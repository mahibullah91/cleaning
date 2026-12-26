import { Hono } from 'hono';
import { BUSINESS } from '../shared/business.js';
import {
  CLEAN_TYPES,
  FREQUENCIES,
  SIZE_BANDS,
  SPACE_TYPES,
  calculateQuote,
} from '../shared/pricing.js';
import {
  cleanText,
  createBookingRecord,
  createReference,
  getPublicConfig,
  publicBooking,
  validateBooking,
} from '../shared/bookings.js';
import {
  createContactReference,
  sendContactNotification,
  validateContact,
} from '../shared/contact.js';

const app = new Hono();
const STRIPE_API = 'https://api.stripe.com/v1';

function stripeKey(env) {
  return String(env.STRIPE_SECRET_KEY ?? '').trim();
}

async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body : null;
  } catch {
    return null;
  }
}

async function readBooking(env, ref) {
  if (!env.BOOKINGS) return null;
  const raw = await env.BOOKINGS.get(ref);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function writeBooking(env, booking) {
  await env.BOOKINGS.put(booking.ref, JSON.stringify(booking));
}

function storageError(c) {
  return c.json({ error: 'Online booking is not set up yet. Please call us to book.' }, 503);
}

/* ---------- Stripe (REST API, so it runs on Cloudflare Workers) ---------- */

async function stripeRequest(env, path, { method = 'GET', form } = {}) {
  const response = await fetch(`${STRIPE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${stripeKey(env)}`,
      ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: form ? form.toString() : undefined,
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data?.error?.message || `Stripe request failed (${response.status}).`);
  }
  return data;
}

async function createStripeCheckout(c, booking) {
  const { quote } = booking;
  const selection = quote.selection;
  const baseUrl =
    String(c.env.PUBLIC_URL ?? '').trim().replace(/\/+$/, '') || new URL(c.req.url).origin;
  const summary = [
    FREQUENCIES[selection.frequency].label,
    SIZE_BANDS[selection.size].label,
    'taxes included',
  ].join(' · ');

  const form = new URLSearchParams();
  form.set('mode', 'payment');
  form.set('payment_method_types[0]', 'card');
  form.set('customer_email', booking.customer.email);
  form.set('line_items[0][quantity]', '1');
  form.set('line_items[0][price_data][currency]', quote.currency.toLowerCase());
  form.set('line_items[0][price_data][unit_amount]', String(quote.totalCents));
  form.set(
    'line_items[0][price_data][product_data][name]',
    `${BUSINESS.legalName} — ${CLEAN_TYPES[selection.cleanType].label}`,
  );
  form.set(
    'line_items[0][price_data][product_data][description]',
    `${SPACE_TYPES[selection.spaceType].label} clean · ${summary}`,
  );
  form.set('metadata[bookingRef]', booking.ref);
  form.set('payment_intent_data[metadata][bookingRef]', booking.ref);
  form.set('success_url', `${baseUrl}/booking/${booking.ref}?paid=1`);
  form.set('cancel_url', `${baseUrl}/quote?booking=${booking.ref}&cancelled=1`);

  const session = await stripeRequest(c.env, '/checkout/sessions', { method: 'POST', form });
  return { sessionId: session.id, url: session.url };
}

async function syncStripePayment(c, booking) {
  if (
    !stripeKey(c.env) ||
    booking.paymentMethod !== 'card' ||
    booking.paymentStatus === 'paid' ||
    !booking.stripeSessionId
  ) {
    return booking;
  }

  try {
    const session = await stripeRequest(
      c.env,
      `/checkout/sessions/${encodeURIComponent(booking.stripeSessionId)}`,
    );
    if (session.payment_status === 'paid' || session.payment_status === 'no_payment_required') {
      const stored = await readBooking(c.env, booking.ref);
      if (stored && stored.paymentStatus !== 'paid') {
        stored.paymentStatus = 'paid';
        stored.paidAt = new Date().toISOString();
        stored.paymentReference = session.payment_intent || session.id;
        await writeBooking(c.env, stored);
        return stored;
      }
    }
  } catch (error) {
    console.error(`Could not check Stripe session for ${booking.ref}:`, error.message);
  }

  return booking;
}

function testPaymentReference() {
  const bytes = new Uint8Array(5);
  globalThis.crypto.getRandomValues(bytes);
  return `TEST-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/* ---------- Routes ---------- */

app.get('/api/config', (c) => c.json(getPublicConfig(c.env)));

app.post('/api/bookings', async (c) => {
  if (!c.env.BOOKINGS) return storageError(c);

  const body = await readJson(c.req.raw);
  if (!body) return c.json({ error: 'Invalid request body.' }, 400);

  const input = validateBooking(body);
  if (Object.keys(input.errors).length > 0) {
    return c.json({ error: 'Please check the highlighted details.', errors: input.errors }, 400);
  }

  const quote = calculateQuote(body.selection);
  let ref = '';
  for (let attempt = 0; attempt < 10; attempt += 1) {
    ref = createReference();
    if (!(await c.env.BOOKINGS.get(ref))) break;
    ref = '';
  }
  if (!ref) {
    return c.json({ error: 'Could not create a booking reference. Please try again.' }, 503);
  }

  const booking = createBookingRecord({ ref, input, quote });

  if (input.paymentMethod !== 'card') {
    await writeBooking(c.env, booking);
    return c.json({ booking: publicBooking(booking) }, 201);
  }

  if (!stripeKey(c.env)) {
    await writeBooking(c.env, booking);
    return c.json(
      {
        booking: publicBooking(booking),
        checkoutUrl: `/demo-checkout?ref=${encodeURIComponent(ref)}`,
        demoCheckout: true,
      },
      201,
    );
  }

  try {
    const checkout = await createStripeCheckout(c, booking);
    booking.stripeSessionId = checkout.sessionId;
    await writeBooking(c.env, booking);
    return c.json({ booking: publicBooking(booking), checkoutUrl: checkout.url }, 201);
  } catch (error) {
    console.error('Stripe Checkout could not be created:', error.message);
    return c.json(
      {
        error:
          'Card checkout is not available right now. Please choose cash or Interac e-Transfer, or try again in a moment.',
      },
      502,
    );
  }
});

app.get('/api/bookings/:ref', async (c) => {
  if (!c.env.BOOKINGS) return storageError(c);

  const ref = String(c.req.param('ref')).toUpperCase();
  const booking = await readBooking(c.env, ref);
  if (!booking) return c.json({ error: 'We could not find that booking.' }, 404);

  const synced = await syncStripePayment(c, booking);
  return c.json({ booking: publicBooking(synced), config: getPublicConfig(c.env) });
});

app.post('/api/bookings/:ref/checkout', async (c) => {
  if (!c.env.BOOKINGS) return storageError(c);

  const ref = String(c.req.param('ref')).toUpperCase();
  const booking = await readBooking(c.env, ref);

  if (!booking) return c.json({ error: 'We could not find that booking.' }, 404);
  if (booking.paymentMethod !== 'card') {
    return c.json({ error: 'This booking is not set up for card payment.' }, 400);
  }
  if (booking.paymentStatus === 'paid') {
    return c.json({ error: 'This booking is already paid.' }, 409);
  }

  if (!stripeKey(c.env)) {
    return c.json({ checkoutUrl: `/demo-checkout?ref=${encodeURIComponent(ref)}`, demoCheckout: true });
  }

  try {
    const checkout = await createStripeCheckout(c, booking);
    booking.stripeSessionId = checkout.sessionId;
    await writeBooking(c.env, booking);
    return c.json({ checkoutUrl: checkout.url });
  } catch (error) {
    console.error(`Stripe Checkout retry failed for ${ref}:`, error.message);
    return c.json({ error: 'Card checkout is not available right now. Please try again in a moment.' }, 502);
  }
});

// Test-mode card checkout. No real card details are sent or stored.
app.post('/api/demo-pay', async (c) => {
  if (!c.env.BOOKINGS) return storageError(c);

  const body = await readJson(c.req.raw);
  if (!body) return c.json({ error: 'Invalid request body.' }, 400);

  const ref = cleanText(body.ref, 20).toUpperCase();
  const booking = await readBooking(c.env, ref);

  if (!booking) return c.json({ error: 'We could not find that booking.' }, 404);
  if (booking.paymentMethod !== 'card' || booking.paymentStatus === 'paid') {
    return c.json({ error: 'This booking does not need a card payment.' }, 409);
  }
  if (stripeKey(c.env)) {
    return c.json({ error: 'Test payments are off because live card checkout is enabled.' }, 409);
  }

  const digits = String(body.cardNumber ?? '').replace(/\D/g, '');
  const name = cleanText(body.cardName, 80);
  const expiry = cleanText(body.expiry, 7);
  const cvc = String(body.cvc ?? '').trim();

  if (name.length < 2) return c.json({ error: 'Enter the name on the card.' }, 400);
  if (digits.length !== 16) {
    return c.json({ error: 'Use the 16-digit test card number.' }, 400);
  }
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
    return c.json({ error: 'Use an expiry date in MM/YY format.' }, 400);
  }
  if (!/^\d{3,4}$/.test(cvc)) {
    return c.json({ error: 'Enter a 3-digit security code.' }, 400);
  }

  if (digits.endsWith('0002')) {
    return c.json(
      { error: 'Test card declined. Use 4242 4242 4242 4242 to see a successful payment.' },
      402,
    );
  }

  booking.paymentStatus = 'paid';
  booking.paidAt = new Date().toISOString();
  booking.paymentReference = testPaymentReference();
  await writeBooking(c.env, booking);

  return c.json({ booking: publicBooking(booking) });
});

app.post('/api/contact', async (c) => {
  if (!c.env.BOOKINGS) return storageError(c);

  const body = await readJson(c.req.raw);
  if (!body) return c.json({ error: 'Invalid request body.' }, 400);

  // Hidden honeypot field: quietly accept bot submissions without storing or emailing them.
  if (cleanText(body.website, 200)) {
    return c.json({ ok: true, reference: '', delivered: false }, 201);
  }

  const input = validateContact(body);
  if (Object.keys(input.errors).length > 0) {
    return c.json({ error: 'Please check the highlighted details.', errors: input.errors }, 400);
  }

  const ref = createContactReference();
  const record = {
    ref,
    createdAt: new Date().toISOString(),
    status: 'new',
    ...input.contact,
  };

  let delivered = false;
  let channel = 'none';
  try {
    const result = await sendContactNotification(c.env, input.contact, ref);
    delivered = result.delivered;
    channel = result.channel || 'none';
    record.deliveryChannel = channel;
    record.deliveryStatus = result.delivered ? 'sent' : result.reason || 'not_configured';
  } catch (error) {
    record.deliveryStatus = 'failed';
    record.deliveryError = error.message;
    console.error(`Contact notification failed for ${ref}:`, error.message);
  }

  record.delivered = delivered;
  try {
    await c.env.BOOKINGS.put(`contact:${ref}`, JSON.stringify(record));
  } catch (error) {
    console.error(`Could not save contact message ${ref}:`, error.message);
    if (!delivered) {
      return c.json({ error: 'We could not send your message. Please call us instead.' }, 503);
    }
  }

  return c.json({ ok: true, reference: ref, delivered, channel }, 201);
});

app.all('/api/*', (c) => c.json({ error: 'API route not found.' }, 404));

app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: 'API route not found.' }, 404);
  }
  return c.env.ASSETS ? c.env.ASSETS.fetch(c.req.raw) : new Response('Not found', { status: 404 });
});

app.onError((error, c) => {
  console.error(error);
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: 'Something went wrong. Please try again.' }, 500);
  }
  return c.env.ASSETS
    ? c.env.ASSETS.fetch(c.req.raw)
    : new Response('Something went wrong.', { status: 500 });
});

export default app;
