import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import Stripe from 'stripe';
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
import {
  ADMIN_COOKIE,
  adminConfigured,
  adminCookie,
  clearAdminCookie,
  createAdminSession,
  readCookie,
  validateBookingUpdate,
  validateMessageUpdate,
  verifyAdminPassword,
  verifyAdminSession,
} from '../shared/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const bookingsFile = path.join(dataDir, 'bookings.json');
const contactsFile = path.join(dataDir, 'contact-messages.json');

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
const stripe = stripeKey ? new Stripe(stripeKey) : null;
const publicUrl = process.env.PUBLIC_URL?.trim().replace(/\/$/, '') || '';

function publicConfig() {
  return getPublicConfig(process.env);
}

/* ---------- Tiny JSON store ---------- */

function readBookings() {
  try {
    return JSON.parse(fs.readFileSync(bookingsFile, 'utf8'));
  } catch {
    return {};
  }
}

function writeBookings(bookings) {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(bookingsFile, JSON.stringify(bookings, null, 2));
}

function readContacts() {
  try {
    return JSON.parse(fs.readFileSync(contactsFile, 'utf8'));
  } catch {
    return {};
  }
}

function writeContacts(contacts) {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(contactsFile, JSON.stringify(contacts, null, 2));
}

const BOOKING_REF_PATTERN = /^BS-[A-Z0-9]{4,12}$/;
const MESSAGE_REF_PATTERN = /^MSG-[A-Z0-9]{4,12}$/;

function isSecureRequest(req) {
  const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol;
  return req.secure || proto === 'https';
}

function originAllowed(req) {
  // Local dev and the preview proxy use a different scheme and host from the browser origin.
  if (!isProduction) return true;
  const origin = req.get('origin');
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const host = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host');
    return Boolean(host) && originUrl.host === host;
  } catch {
    return false;
  }
}

async function adminGuard(req, res) {
  if (!adminConfigured(process.env)) {
    res.status(503).json({ error: 'Admin access is not set up yet. Add ADMIN_PASSWORD to the site secrets.' });
    return false;
  }
  const token = readCookie(req.headers.cookie || '', ADMIN_COOKIE);
  if (!(await verifyAdminSession(process.env, token))) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return false;
  }
  return true;
}

/* ---------- Stripe helpers ---------- */

function getBaseUrl(req) {
  if (publicUrl) return publicUrl;
  const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol;
  const host = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host');
  return `${proto}://${host}`;
}

async function createStripeCheckout(req, booking) {
  const { quote } = booking;
  const selection = quote.selection;
  const baseUrl = getBaseUrl(req);
  const summary = [
    FREQUENCIES[selection.frequency].label,
    SIZE_BANDS[selection.size].label,
    'taxes included',
  ].join(' · ');

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    customer_email: booking.customer.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: quote.currency.toLowerCase(),
          unit_amount: quote.totalCents,
          product_data: {
            name: `${BUSINESS.legalName} — ${CLEAN_TYPES[selection.cleanType].label}`,
            description: `${SPACE_TYPES[selection.spaceType].label} clean · ${summary}`,
          },
        },
      },
    ],
    metadata: { bookingRef: booking.ref },
    payment_intent_data: { metadata: { bookingRef: booking.ref } },
    success_url: `${baseUrl}/booking/${booking.ref}?paid=1`,
    cancel_url: `${baseUrl}/quote?booking=${booking.ref}&cancelled=1`,
  });

  return { sessionId: session.id, url: session.url };
}

async function syncStripePayment(booking) {
  if (
    !stripe ||
    booking.paymentMethod !== 'card' ||
    booking.paymentStatus === 'paid' ||
    !booking.stripeSessionId
  ) {
    return booking;
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(booking.stripeSessionId);
    if (session.payment_status === 'paid' || session.payment_status === 'no_payment_required') {
      const bookings = readBookings();
      const stored = bookings[booking.ref];
      if (stored && stored.paymentStatus !== 'paid') {
        stored.paymentStatus = 'paid';
        stored.paidAt = new Date().toISOString();
        stored.paymentReference = session.payment_intent || session.id;
        writeBookings(bookings);
        return stored;
      }
    }
  } catch (error) {
    console.error(`Could not check Stripe session for ${booking.ref}:`, error.message);
  }

  return booking;
}

/* ---------- App ---------- */

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

app.get('/api/config', (_req, res) => {
  res.json(publicConfig());
});

app.post('/api/bookings', async (req, res) => {
  const body = req.body || {};
  const input = validateBooking(body);
  if (Object.keys(input.errors).length > 0) {
    return res.status(400).json({ error: 'Please check the highlighted details.', errors: input.errors });
  }

  const quote = calculateQuote(body.selection);
  const bookings = readBookings();
  const ref = createReference(bookings);
  const booking = createBookingRecord({ ref, input, quote });
  const { paymentMethod } = input;

  bookings[ref] = booking;

  if (paymentMethod !== 'card') {
    writeBookings(bookings);
    return res.status(201).json({ booking: publicBooking(booking) });
  }

  if (!stripe) {
    writeBookings(bookings);
    return res.status(201).json({
      booking: publicBooking(booking),
      checkoutUrl: `/demo-checkout?ref=${encodeURIComponent(ref)}`,
      demoCheckout: true,
    });
  }

  try {
    const checkout = await createStripeCheckout(req, booking);
    booking.stripeSessionId = checkout.sessionId;
    writeBookings(bookings);
    return res.status(201).json({
      booking: publicBooking(booking),
      checkoutUrl: checkout.url,
    });
  } catch (error) {
    delete bookings[ref];
    console.error('Stripe Checkout could not be created:', error.message);
    return res.status(502).json({
      error: 'Card checkout is not available right now. Please choose cash or Interac e-Transfer, or try again in a moment.',
    });
  }
});

app.get('/api/bookings/:ref', async (req, res) => {
  const bookings = readBookings();
  const booking = bookings[String(req.params.ref).toUpperCase()];
  if (!booking) return res.status(404).json({ error: 'We could not find that booking.' });

  const synced = await syncStripePayment(booking);
  return res.json({ booking: publicBooking(synced), config: publicConfig() });
});

app.post('/api/bookings/:ref/checkout', async (req, res) => {
  const bookings = readBookings();
  const ref = String(req.params.ref).toUpperCase();
  const booking = bookings[ref];

  if (!booking) return res.status(404).json({ error: 'We could not find that booking.' });
  if (booking.paymentMethod !== 'card') {
    return res.status(400).json({ error: 'This booking is not set up for card payment.' });
  }
  if (booking.paymentStatus === 'paid') {
    return res.status(409).json({ error: 'This booking is already paid.' });
  }

  if (!stripe) {
    return res.json({ checkoutUrl: `/demo-checkout?ref=${encodeURIComponent(ref)}`, demoCheckout: true });
  }

  try {
    const checkout = await createStripeCheckout(req, booking);
    booking.stripeSessionId = checkout.sessionId;
    bookings[ref] = booking;
    writeBookings(bookings);
    return res.json({ checkoutUrl: checkout.url });
  } catch (error) {
    console.error(`Stripe Checkout retry failed for ${ref}:`, error.message);
    return res.status(502).json({
      error: 'Card checkout is not available right now. Please try again in a moment.',
    });
  }
});

// Test-mode card checkout. No real card details are sent or stored.
app.post('/api/demo-pay', (req, res) => {
  const bookings = readBookings();
  const ref = cleanText(req.body?.ref, 20).toUpperCase();
  const booking = bookings[ref];

  if (!booking) return res.status(404).json({ error: 'We could not find that booking.' });
  if (booking.paymentMethod !== 'card' || booking.paymentStatus === 'paid') {
    return res.status(409).json({ error: 'This booking does not need a card payment.' });
  }
  if (stripe) {
    return res.status(409).json({ error: 'Test payments are off because live card checkout is enabled.' });
  }

  const digits = String(req.body?.cardNumber ?? '').replace(/\D/g, '');
  const name = cleanText(req.body?.cardName, 80);
  const expiry = cleanText(req.body?.expiry, 7);
  const cvc = String(req.body?.cvc ?? '').trim();

  if (name.length < 2) return res.status(400).json({ error: 'Enter the name on the card.' });
  if (digits.length !== 16) return res.status(400).json({ error: 'Use the 16-digit test card number.' });
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) return res.status(400).json({ error: 'Use an expiry date in MM/YY format.' });
  if (!/^\d{3,4}$/.test(cvc)) return res.status(400).json({ error: 'Enter a 3-digit security code.' });

  if (digits.endsWith('0002')) {
    return res.status(402).json({
      error: 'Test card declined. Use 4242 4242 4242 4242 to see a successful payment.',
    });
  }

  booking.paymentStatus = 'paid';
  booking.paidAt = new Date().toISOString();
  booking.paymentReference = `TEST-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  bookings[ref] = booking;
  writeBookings(bookings);

  return res.json({ booking: publicBooking(booking) });
});

app.post('/api/contact', async (req, res) => {
  const body = req.body || {};

  // Hidden honeypot field: quietly accept bot submissions without storing or emailing them.
  if (cleanText(body.website, 200)) {
    return res.status(201).json({ ok: true, reference: '', delivered: false });
  }

  const input = validateContact(body);
  if (Object.keys(input.errors).length > 0) {
    return res.status(400).json({ error: 'Please check the highlighted details.', errors: input.errors });
  }

  const contacts = readContacts();
  const ref = createContactReference(contacts);
  const record = {
    ref,
    createdAt: new Date().toISOString(),
    status: 'new',
    ...input.contact,
  };

  let delivered = false;
  let channel = 'none';
  try {
    const result = await sendContactNotification(process.env, input.contact, ref);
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
  contacts[ref] = record;
  writeContacts(contacts);
  return res.status(201).json({ ok: true, reference: ref, delivered, channel });
});

/* ---------- Owner dashboard ---------- */

app.use('/api/admin', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.get('/api/admin/me', async (req, res) => {
  const configured = adminConfigured(process.env);
  const token = readCookie(req.headers.cookie || '', ADMIN_COOKIE);
  const authenticated = configured ? await verifyAdminSession(process.env, token) : false;
  res.json({ configured, authenticated });
});

app.post('/api/admin/login', async (req, res) => {
  if (!adminConfigured(process.env)) {
    return res.status(503).json({ error: 'Admin access is not set up yet. Add ADMIN_PASSWORD to the site secrets.' });
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) return res.status(400).json({ error: 'Enter the admin password.' });
  const check = await verifyAdminPassword(process.env, password);
  if (!check.ok) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return res.status(401).json({ error: 'Incorrect password.' });
  }
  const token = await createAdminSession(process.env);
  res.setHeader('Set-Cookie', adminCookie(token, { secure: isSecureRequest(req) }));
  return res.json({ ok: true });
});

app.post('/api/admin/logout', (req, res) => {
  res.setHeader('Set-Cookie', clearAdminCookie({ secure: isSecureRequest(req) }));
  res.json({ ok: true });
});

app.get('/api/admin/bookings', async (req, res) => {
  if (!(await adminGuard(req, res))) return;
  const bookings = Object.values(readBookings())
    .filter(Boolean)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .map(publicBooking);
  res.json({ bookings });
});

app.get('/api/admin/messages', async (req, res) => {
  if (!(await adminGuard(req, res))) return;
  const messages = Object.values(readContacts())
    .filter(Boolean)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  res.json({ messages });
});

app.patch('/api/admin/bookings/:ref', async (req, res) => {
  if (!(await adminGuard(req, res))) return;
  if (!originAllowed(req)) return res.status(403).json({ error: 'Request blocked.' });

  const ref = String(req.params.ref || '').toUpperCase();
  if (!BOOKING_REF_PATTERN.test(ref)) return res.status(400).json({ error: 'Invalid booking reference.' });
  const { errors, update } = validateBookingUpdate(req.body || {});
  if (Object.keys(errors).length > 0) return res.status(400).json({ error: 'Please check the update.', errors });

  const bookings = readBookings();
  const booking = bookings[ref];
  if (!booking) return res.status(404).json({ error: 'We could not find that booking.' });

  const now = new Date().toISOString();
  if (update.status !== undefined) booking.status = update.status;
  if (update.paymentStatus !== undefined) {
    booking.paymentStatus = update.paymentStatus;
    if (update.paymentStatus === 'paid') {
      if (!booking.paidAt) booking.paidAt = now;
    } else {
      delete booking.paidAt;
    }
  }
  booking.updatedAt = now;
  bookings[ref] = booking;
  writeBookings(bookings);
  return res.json({ booking: publicBooking(booking) });
});

app.patch('/api/admin/messages/:ref', async (req, res) => {
  if (!(await adminGuard(req, res))) return;
  if (!originAllowed(req)) return res.status(403).json({ error: 'Request blocked.' });

  const ref = String(req.params.ref || '').toUpperCase();
  if (!MESSAGE_REF_PATTERN.test(ref)) return res.status(400).json({ error: 'Invalid message reference.' });
  const { status, error } = validateMessageUpdate(req.body || {});
  if (error) return res.status(400).json({ error });

  const contacts = readContacts();
  const message = contacts[ref];
  if (!message) return res.status(404).json({ error: 'We could not find that message.' });

  message.status = status;
  message.updatedAt = new Date().toISOString();
  contacts[ref] = message;
  writeContacts(contacts);
  return res.json({ message });
});

app.delete('/api/admin/messages/:ref', async (req, res) => {
  if (!(await adminGuard(req, res))) return;
  if (!originAllowed(req)) return res.status(403).json({ error: 'Request blocked.' });

  const ref = String(req.params.ref || '').toUpperCase();
  if (!MESSAGE_REF_PATTERN.test(ref)) return res.status(400).json({ error: 'Invalid message reference.' });

  const contacts = readContacts();
  if (!contacts[ref]) return res.status(404).json({ error: 'We could not find that message.' });
  delete contacts[ref];
  writeContacts(contacts);
  return res.json({ ok: true });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

/* ---------- Frontend ---------- */

if (isProduction) {
  const distDir = path.join(rootDir, 'dist');
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    return res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    root: rootDir,
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid request body.' });
  }
  console.error(error);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.listen(PORT, '0.0.0.0', () => {
  const cardMode = stripe ? 'Stripe live/test checkout' : 'demo card checkout (no Stripe key)';
  console.log(`Brightside is running at http://localhost:${PORT} — ${cardMode}`);
});

