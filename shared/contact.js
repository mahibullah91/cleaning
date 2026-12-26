import { BUSINESS } from './business.js';
import { cleanText } from './bookings.js';

export const CONTACT_METHODS = [
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone call' },
];

export const CONTACT_TOPICS = [
  { id: 'home', label: 'Home cleaning' },
  { id: 'office', label: 'Office cleaning' },
  { id: 'shop', label: 'Shop or retail cleaning' },
  { id: 'business', label: 'Commercial or business cleaning' },
  { id: 'other', label: 'Post-construction, event or other space' },
  { id: 'question', label: 'General question or something else' },
];

export const CONTACT_SIZES = [
  { id: 'unsure', label: 'Not sure' },
  { id: 'under-700', label: 'Under 700 sq ft' },
  { id: '700-1200', label: '700–1,200 sq ft' },
  { id: '1200-1800', label: '1,200–1,800 sq ft' },
  { id: '1800-2500', label: '1,800–2,500 sq ft' },
  { id: '2500-4000', label: '2,500–4,000 sq ft' },
  { id: '4000-plus', label: '4,000+ sq ft' },
];

export const CONTACT_FREQUENCIES = [
  { id: 'once', label: 'One-time clean' },
  { id: 'weekly', label: 'Every week' },
  { id: 'biweekly', label: 'Every two weeks' },
  { id: 'monthly', label: 'Every month' },
  { id: 'unsure', label: 'Not sure yet' },
];

export const CONTACT_TIMELINES = [
  { id: 'asap', label: 'As soon as possible' },
  { id: 'two-weeks', label: 'Within 2 weeks' },
  { id: 'this-month', label: 'This month' },
  { id: 'flexible', label: 'I am flexible' },
  { id: 'exploring', label: 'Just exploring for now' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REFERENCE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function labelFor(list, id) {
  return list.find((item) => item.id === id)?.label || '';
}

export function validateContact(body = {}) {
  const errors = {};
  const name = cleanText(body.name, 80);
  const email = cleanText(body.email, 120).toLowerCase();
  const phone = cleanText(body.phone, 30);
  const preferredContact = cleanText(body.preferredContact, 20) || 'email';
  const topic = cleanText(body.topic, 30);
  const spaceSize = cleanText(body.spaceSize, 30) || 'unsure';
  const frequency = cleanText(body.frequency, 30) || 'unsure';
  const timeline = cleanText(body.timeline, 30) || 'flexible';
  const message = cleanText(body.message, 1500);

  if (name.length < 2) errors.name = 'Please enter your full name.';
  if (!EMAIL_PATTERN.test(email)) errors.email = 'Please enter a valid email address.';

  const phoneDigits = phone.replace(/\D/g, '');
  if (preferredContact === 'phone' && phoneDigits.length < 7) {
    errors.phone = 'Please enter a phone number so we can call you.';
  } else if (phone && phoneDigits.length < 7) {
    errors.phone = 'Please enter a valid phone number.';
  }

  if (!CONTACT_METHODS.some((item) => item.id === preferredContact)) {
    errors.preferredContact = 'Please choose how you want us to reply.';
  }
  if (!CONTACT_TOPICS.some((item) => item.id === topic)) {
    errors.topic = 'Please choose what you need help with.';
  }
  if (!CONTACT_SIZES.some((item) => item.id === spaceSize)) {
    errors.spaceSize = 'Please choose a space size, or pick Not sure.';
  }
  if (!CONTACT_FREQUENCIES.some((item) => item.id === frequency)) {
    errors.frequency = 'Please choose how often you need cleaning.';
  }
  if (!CONTACT_TIMELINES.some((item) => item.id === timeline)) {
    errors.timeline = 'Please choose when you need the clean.';
  }
  if (message.length < 5) errors.message = 'Please tell us a little about what you need.';

  return {
    errors,
    contact: {
      name,
      email,
      phone,
      preferredContact,
      topic,
      spaceSize,
      frequency,
      timeline,
      message,
    },
  };
}

export function createContactReference(existing = {}) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const bytes = new Uint8Array(5);
    globalThis.crypto.getRandomValues(bytes);
    let code = '';
    for (const byte of bytes) {
      code += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
    }
    const ref = `MSG-${code}`;
    if (!existing[ref]) return ref;
  }
  throw new Error('Could not create a message reference.');
}

export function contactEmailSettings(env = {}) {
  const apiKey = String(env.RESEND_API_KEY ?? '').trim();
  const to =
    String(env.CONTACT_TO_EMAIL ?? '').trim() ||
    String(env.BUSINESS_EMAIL ?? '').trim() ||
    BUSINESS.email;
  const from =
    String(env.CONTACT_FROM_EMAIL ?? '').trim() ||
    `${BUSINESS.legalName} <onboarding@resend.dev>`;
  return { apiKey, to, from, enabled: Boolean(apiKey) };
}

export function telegramSettings(env = {}) {
  const botToken = String(env.TELEGRAM_BOT_TOKEN ?? '').trim();
  const chatId = String(env.TELEGRAM_CHAT_ID ?? '').trim();
  const threadId = String(env.TELEGRAM_THREAD_ID ?? '').trim();
  return { botToken, chatId, threadId, enabled: Boolean(botToken && chatId) };
}

export function buildContactMessage(contact, ref) {
  const topicLabel = labelFor(CONTACT_TOPICS, contact.topic);
  const methodLabel = labelFor(CONTACT_METHODS, contact.preferredContact);
  const sizeLabel = labelFor(CONTACT_SIZES, contact.spaceSize);
  const frequencyLabel = labelFor(CONTACT_FREQUENCIES, contact.frequency);
  const timelineLabel = labelFor(CONTACT_TIMELINES, contact.timeline);

  return [
    'New message from the Brightside Cleaning website',
    `Reference: ${ref}`,
    '',
    `Name: ${contact.name}`,
    `Email: ${contact.email}`,
    `Phone: ${contact.phone || 'Not provided'}`,
    `Preferred reply: ${methodLabel}`,
    `Topic: ${topicLabel}`,
    `Space size: ${sizeLabel}`,
    `Frequency: ${frequencyLabel}`,
    `Timeline: ${timelineLabel}`,
    '',
    'Message:',
    contact.message,
  ].join('\n');
}

export function buildContactEmail(contact, ref) {
  return {
    subject: `New website message: ${labelFor(CONTACT_TOPICS, contact.topic)} — ${contact.name}`,
    text: buildContactMessage(contact, ref),
  };
}

export async function sendContactEmail(env, contact, ref) {
  const settings = contactEmailSettings(env);
  if (!settings.enabled) return { delivered: false, reason: 'not_configured' };

  const { subject, text } = buildContactEmail(contact, ref);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${settings.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: settings.from,
      to: [settings.to],
      reply_to: [contact.email],
      subject,
      text,
    }),
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data?.message || data?.error?.message || `Email service failed (${response.status}).`);
  }

  return { delivered: true, id: data?.id || '' };
}

export async function sendContactTelegram(env, contact, ref) {
  const settings = telegramSettings(env);
  if (!settings.enabled) return { delivered: false, channel: 'telegram', reason: 'not_configured' };

  const payload = {
    chat_id: settings.chatId,
    text: buildContactMessage(contact, ref),
    disable_web_page_preview: true,
  };
  if (settings.threadId) {
    payload.message_thread_id = /^\d+$/.test(settings.threadId) ? Number(settings.threadId) : settings.threadId;
  }

  let response;
  try {
    response = await fetch(`https://api.telegram.org/bot${settings.botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    const message = String(error?.message || error).replaceAll(settings.botToken, '[redacted]');
    throw new Error(`Telegram request failed: ${message}`);
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok || data?.ok === false) {
    throw new Error(data?.description || `Telegram request failed (${response.status}).`);
  }

  return { delivered: true, channel: 'telegram', id: data?.result?.message_id ?? null };
}

export async function sendContactNotification(env, contact, ref) {
  if (telegramSettings(env).enabled) return sendContactTelegram(env, contact, ref);
  if (contactEmailSettings(env).enabled) {
    const result = await sendContactEmail(env, contact, ref);
    return { ...result, channel: 'email' };
  }
  return { delivered: false, channel: 'none', reason: 'not_configured' };
}
