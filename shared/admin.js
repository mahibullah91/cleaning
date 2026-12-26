export const ADMIN_COOKIE = 'brightside_admin';
export const ADMIN_SESSION_SECONDS = 60 * 60 * 12;

export const BOOKING_STATUSES = ['confirmed', 'completed', 'cancelled'];
export const BOOKING_PAYMENT_STATUSES = ['unpaid', 'due', 'awaiting_transfer', 'paid'];
export const MESSAGE_STATUSES = ['new', 'handled'];

export function adminConfigured(env = {}) {
  return Boolean(String(env.ADMIN_PASSWORD ?? '').trim());
}

function adminPassword(env = {}) {
  return String(env.ADMIN_PASSWORD ?? '').trim();
}

function toBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value) {
  const text = String(value);
  const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export async function verifyAdminPassword(env, candidate) {
  const expected = adminPassword(env);
  if (!expected) return { ok: false, reason: 'not_configured' };

  const encoder = new TextEncoder();
  const [candidateDigest, expectedDigest] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(String(candidate ?? ''))),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const left = new Uint8Array(candidateDigest);
  const right = new Uint8Array(expectedDigest);
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];

  return difference === 0 ? { ok: true } : { ok: false, reason: 'invalid' };
}

async function sessionKey(env) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`brightside-admin-session:${adminPassword(env)}`),
  );
  return crypto.subtle.importKey('raw', digest, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function createAdminSession(env, now = Date.now()) {
  const expiresAt = Math.floor(now / 1000) + ADMIN_SESSION_SECONDS;
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify({ exp: expiresAt })));
  const signature = await crypto.subtle.sign('HMAC', await sessionKey(env), new TextEncoder().encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifyAdminSession(env, token, now = Date.now()) {
  if (!adminConfigured(env) || !token) return false;

  const parts = String(token).split('.');
  if (parts.length !== 2) return false;

  try {
    const valid = await crypto.subtle.verify(
      'HMAC',
      await sessionKey(env),
      fromBase64Url(parts[1]),
      new TextEncoder().encode(parts[0]),
    );
    if (!valid) return false;

    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[0])));
    return Number(data.exp) > Math.floor(now / 1000);
  } catch {
    return false;
  }
}

export function adminCookie(token, { secure = true } = {}) {
  return `${ADMIN_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${ADMIN_SESSION_SECONDS}${secure ? '; Secure' : ''}`;
}

export function clearAdminCookie({ secure = true } = {}) {
  return `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
}

export function readCookie(cookieHeader, name = ADMIN_COOKIE) {
  const header = String(cookieHeader || '');
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== name) continue;
    const value = part.slice(index + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return '';
}

export function sameOrigin(requestUrl, originHeader) {
  if (!originHeader) return true;
  try {
    return new URL(originHeader).origin === new URL(requestUrl).origin;
  } catch {
    return false;
  }
}

export function validateBookingUpdate(body = {}) {
  const errors = {};
  const update = {};

  if (body.status !== undefined) {
    if (BOOKING_STATUSES.includes(body.status)) update.status = body.status;
    else errors.status = 'Choose a valid booking status.';
  }

  if (body.paymentStatus !== undefined) {
    if (BOOKING_PAYMENT_STATUSES.includes(body.paymentStatus)) update.paymentStatus = body.paymentStatus;
    else errors.paymentStatus = 'Choose a valid payment status.';
  }

  if (Object.keys(update).length === 0 && Object.keys(errors).length === 0) {
    errors.status = 'Choose a status to update.';
  }

  return { errors, update };
}

export function validateMessageUpdate(body = {}) {
  if (!MESSAGE_STATUSES.includes(body.status)) {
    return { error: 'Choose a valid message status.' };
  }
  return { status: body.status };
}
