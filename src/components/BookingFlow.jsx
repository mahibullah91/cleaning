import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  CalendarDays,
  Check,
  CircleAlert,
  CircleCheck,
  Clock,
  Copy,
  CreditCard,
  FlaskConical,
  Info,
  LoaderCircle,
  Lock,
  MapPin,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { BUSINESS } from '../../shared/business.js';
import {
  CLEAN_TYPES,
  FREQUENCIES,
  SIZE_BANDS,
  SPACE_TYPES,
  formatMoney,
} from '../../shared/pricing.js';
import { requestJson } from '../lib/api.js';
import Brand from './Brand.jsx';

const TIME_WINDOWS = [
  'Morning (8am–12pm)',
  'Afternoon (12pm–4pm)',
  'Evening (4pm–8pm)',
  'I am flexible',
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateInput(date);
}

function formatLongDate(value) {
  if (!value) return '';
  return new Date(`${value}T12:00:00`).toLocaleDateString('en-CA', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function selectionLine(quote) {
  const { selection } = quote;
  return [
    CLEAN_TYPES[selection.cleanType].label,
    SPACE_TYPES[selection.spaceType].label,
    SIZE_BANDS[selection.size].label,
    FREQUENCIES[selection.frequency].label,
  ].join(' · ');
}

function methodLabel(method) {
  if (method === 'cash') return 'Cash';
  if (method === 'etransfer') return 'Interac e-Transfer';
  return 'Debit or credit card';
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(field);
      return ok;
    } catch {
      return false;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Booking modal                                                       */
/* ------------------------------------------------------------------ */

export function BookingModal({ quote, config, onClose, onBooked }) {
  const fallbackConfig = { businessEmail: BUSINESS.email, cardMode: 'demo' };
  const { cardMode, businessEmail } = config || fallbackConfig;

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    date: addDays(2),
    timeWindow: TIME_WINDOWS[0],
    notes: '',
    paymentMethod: 'card',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKeyDown);

    const firstField = dialogRef.current?.querySelector('input');
    firstField?.focus({ preventScroll: true });

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  const update = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setServerError('');
  };

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Please enter your full name.';
    if (!EMAIL_PATTERN.test(form.email.trim())) next.email = 'Please enter a valid email address.';
    if (form.phone.replace(/\D/g, '').length < 7) next.phone = 'Please enter a phone number we can reach you at.';
    if (form.address.trim().length < 5) next.address = 'Please enter the service address.';
    if (!form.date) next.date = 'Please choose a date.';
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setServerError('Please check the highlighted details.');
      return;
    }

    setSubmitting(true);
    setServerError('');
    setErrors({});

    try {
      const data = await requestJson('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          selection: quote.selection,
          paymentMethod: form.paymentMethod,
          customer: { name: form.name, email: form.email, phone: form.phone },
          address: form.address,
          date: form.date,
          timeWindow: form.timeWindow,
          notes: form.notes,
        }),
      });

      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      onBooked(data.booking.ref);
    } catch (error) {
      setErrors(error.fields || {});
      setServerError(error.message);
      setSubmitting(false);
    }
  };

  const cardAction =
    form.paymentMethod === 'card'
      ? cardMode === 'stripe'
        ? 'Continue to secure payment'
        : 'Continue to test payment'
      : 'Confirm booking';

  let payHint = '';
  if (form.paymentMethod === 'cash') {
    payHint = 'Pay your cleaner in cash on the day of your clean. No card or deposit needed now.';
  } else if (form.paymentMethod === 'etransfer') {
    payHint = `We will show the auto-deposit email (${businessEmail}) and your booking code after you confirm. No security question is needed.`;
  } else if (cardMode === 'stripe') {
    payHint = 'You will finish on Stripe’s secure checkout page. Debit and credit cards are accepted.';
  } else {
    payHint = 'Card checkout is in test mode right now. You will enter a test card on the next step. No real charge is made.';
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="booking-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-title"
        ref={dialogRef}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <p className="modal-eyebrow">Reserve your spot</p>
            <h2 id="booking-title">Book your clean</h2>
            <p className="modal-sub">It takes about 30 seconds. Your price is locked when you confirm.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close booking form">
            <X size={20} />
          </button>
        </header>

        <div className="modal-body">
          <div className="booking-recap">
            <div>
              <span className="recap-label">Your clean</span>
              <p>{selectionLine(quote)}</p>
            </div>
            <div className="recap-price">
              <span>Total incl. tax</span>
              <strong>{formatMoney(quote.totalCents)}</strong>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="booking-name">Full name</label>
                <input
                  id="booking-name"
                  name="name"
                  autoComplete="name"
                  placeholder="Alex Morgan"
                  value={form.name}
                  onChange={(event) => update('name', event.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'err-name' : undefined}
                />
                {errors.name ? (
                  <span className="field-error" id="err-name">
                    {errors.name}
                  </span>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="booking-email">Email</label>
                <input
                  id="booking-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="alex@example.com"
                  value={form.email}
                  onChange={(event) => update('email', event.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'err-email' : undefined}
                />
                {errors.email ? (
                  <span className="field-error" id="err-email">
                    {errors.email}
                  </span>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="booking-phone">Phone</label>
                <input
                  id="booking-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="(416) 555-0123"
                  value={form.phone}
                  onChange={(event) => update('phone', event.target.value)}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'err-phone' : undefined}
                />
                {errors.phone ? (
                  <span className="field-error" id="err-phone">
                    {errors.phone}
                  </span>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="booking-date">Preferred date</label>
                <input
                  id="booking-date"
                  name="date"
                  type="date"
                  min={addDays(0)}
                  max={addDays(120)}
                  value={form.date}
                  onChange={(event) => update('date', event.target.value)}
                  aria-invalid={Boolean(errors.date)}
                  aria-describedby={errors.date ? 'err-date' : undefined}
                />
                {errors.date ? (
                  <span className="field-error" id="err-date">
                    {errors.date}
                  </span>
                ) : null}
              </div>

              <div className="field field-full">
                <label htmlFor="booking-address">Service address</label>
                <input
                  id="booking-address"
                  name="address"
                  autoComplete="street-address"
                  placeholder="Street, unit, city, postal code"
                  value={form.address}
                  onChange={(event) => update('address', event.target.value)}
                  aria-invalid={Boolean(errors.address)}
                  aria-describedby={errors.address ? 'err-address' : undefined}
                />
                {errors.address ? (
                  <span className="field-error" id="err-address">
                    {errors.address}
                  </span>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="booking-time">Arrival window</label>
                <select
                  id="booking-time"
                  name="timeWindow"
                  value={form.timeWindow}
                  onChange={(event) => update('timeWindow', event.target.value)}
                >
                  {TIME_WINDOWS.map((window) => (
                    <option key={window} value={window}>
                      {window}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="booking-notes">Anything we should know? (optional)</label>
                <input
                  id="booking-notes"
                  name="notes"
                  placeholder="Pets, parking, gate code…"
                  maxLength={500}
                  value={form.notes}
                  onChange={(event) => update('notes', event.target.value)}
                />
              </div>
            </div>

            <fieldset className="pay-fieldset">
              <legend>How would you like to pay?</legend>
              <div className="pay-methods" role="group" aria-label="Payment method">
                {[
                  { id: 'cash', icon: Banknote, label: 'Cash', sub: 'Pay on the day' },
                  { id: 'etransfer', icon: Send, label: 'Interac e-Transfer', sub: 'Email · auto-deposit' },
                  { id: 'card', icon: CreditCard, label: 'Debit or credit card', sub: 'Secure online checkout' },
                ].map(({ id, icon: Icon, label, sub }) => {
                  const active = form.paymentMethod === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`choice pay-choice${active ? ' is-selected' : ''}`}
                      aria-pressed={active}
                      onClick={() => update('paymentMethod', id)}
                    >
                      <span className="pay-choice-top">
                        <span className="pay-icon">
                          <Icon size={19} aria-hidden="true" />
                        </span>
                        <span className="radio-mark" aria-hidden="true">
                          {active ? <Check size={12} strokeWidth={3} /> : null}
                        </span>
                      </span>
                      <strong>{label}</strong>
                      <small>{sub}</small>
                    </button>
                  );
                })}
              </div>
              <p className="pay-hint">
                <Info size={15} aria-hidden="true" />
                <span>{payHint}</span>
              </p>
            </fieldset>

            {serverError ? (
              <div className="form-error" role="alert">
                <CircleAlert size={17} aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            ) : null}

            <div className="modal-submit-row">
              <div className="modal-total">
                <span>Total incl. tax</span>
                <strong>{formatMoney(quote.totalCents)}</strong>
              </div>
              <button type="submit" className="btn btn-primary modal-submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <LoaderCircle size={18} className="spin" aria-hidden="true" />
                    {form.paymentMethod === 'card' ? 'Opening checkout…' : 'Confirming…'}
                  </>
                ) : (
                  <>
                    {cardAction}
                    {form.paymentMethod === 'card' ? (
                      <Lock size={16} aria-hidden="true" />
                    ) : (
                      <CircleCheck size={17} aria-hidden="true" />
                    )}
                  </>
                )}
              </button>
            </div>
            <p className="modal-fine">Free cancellation up to 24 hours before your clean.</p>
          </form>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Booking confirmation page                                           */
/* ------------------------------------------------------------------ */

function CopyRow({ label, display, value, copied, onCopy }) {
  return (
    <div className="copy-row">
      <div className="copy-text">
        <span>{label}</span>
        <strong>{display}</strong>
      </div>
      <button type="button" className="copy-btn" onClick={onCopy} aria-label={`Copy ${label.toLowerCase()}`}>
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? `${display} copied` : ''}
      </span>
    </div>
  );
}

function PaymentPanel({ booking, config, copied, onCopy, onPay, paying, payError, justPaid }) {
  const total = formatMoney(booking.quote.totalCents);
  const isTestPayment = booking.paymentReference?.startsWith('TEST-');
  const email = config?.businessEmail || BUSINESS.email;

  if (booking.paymentMethod === 'cash') {
    return (
      <div className="payment-panel is-cash">
        <span className="panel-icon">
          <Banknote size={24} aria-hidden="true" />
        </span>
        <h2>Pay {total} in cash on the day</h2>
        <p>
          Your cleaner will collect payment when the clean is finished. Please have the exact amount ready. No deposit
          or card is needed.
        </p>
        <div className="panel-line">
          <span>Amount due</span>
          <strong>{total}</strong>
        </div>
        <div className="panel-line">
          <span>When</span>
          <strong>On the day of your clean</strong>
        </div>
      </div>
    );
  }

  if (booking.paymentMethod === 'etransfer') {
    return (
      <div className="payment-panel is-etransfer">
        <div className="panel-head">
          <span className="panel-icon">
            <Send size={24} aria-hidden="true" />
          </span>
          <span className="auto-pill">
            <Check size={12} strokeWidth={3} aria-hidden="true" />
            Auto-deposit on
          </span>
        </div>
        <h2>Send {total} by Interac e-Transfer</h2>
        <p>
          Send the transfer from your bank app before your clean. Auto-deposit is on, so we do not need a security
          question or password.
        </p>
        <div className="copy-list">
          <CopyRow
            label="Send to"
            display={email}
            value={email}
            copied={copied === 'email'}
            onCopy={() => onCopy('email', email)}
          />
          <CopyRow
            label="Amount"
            display={total}
            value={(booking.quote.totalCents / 100).toFixed(2)}
            copied={copied === 'amount'}
            onCopy={() => onCopy('amount', (booking.quote.totalCents / 100).toFixed(2))}
          />
          <CopyRow
            label="Message"
            display={booking.ref}
            value={booking.ref}
            copied={copied === 'ref'}
            onCopy={() => onCopy('ref', booking.ref)}
          />
        </div>
        <p className="panel-fine">
          Tip: Send at least 24 hours before your visit so we can match your payment in time.
        </p>
      </div>
    );
  }

  if (booking.paymentStatus === 'paid') {
    return (
      <div className="payment-panel is-paid">
        <span className="panel-icon">
          <CircleCheck size={24} aria-hidden="true" />
        </span>
        <h2>Paid by debit or credit card</h2>
        <p>
          {isTestPayment
            ? 'This was a test payment in demo mode. No real money moved. Connect Stripe to accept real cards.'
            : 'Your payment is confirmed. Keep this booking code handy for your records.'}
        </p>
        <div className="panel-line">
          <span>Amount paid</span>
          <strong>{total}</strong>
        </div>
        <div className="panel-line">
          <span>{isTestPayment ? 'Test reference' : 'Payment reference'}</span>
          <strong className="mono">{booking.paymentReference}</strong>
        </div>
        {booking.paidAt ? (
          <div className="panel-line">
            <span>Paid on</span>
            <strong>{formatLongDate(toDateInput(new Date(booking.paidAt)))}</strong>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="payment-panel is-card">
      <span className="panel-icon">
        <CreditCard size={24} aria-hidden="true" />
      </span>
      <h2>{justPaid ? 'Finishing your payment…' : 'Complete your card payment'}</h2>
      <p>
        {justPaid
          ? 'We are checking with our payment provider. This page will update in a moment.'
          : 'Your spot is saved, but it is not confirmed until the card payment goes through.'}
      </p>
      {config?.cardMode === 'demo' ? (
        <div className="demo-note">
          <FlaskConical size={16} aria-hidden="true" />
          <span>Test mode is on: the next step simulates payment. No real charge is made.</span>
        </div>
      ) : null}
      {payError ? (
        <div className="form-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>{payError}</span>
        </div>
      ) : null}
      <button type="button" className="btn btn-primary btn-block" onClick={onPay} disabled={paying || justPaid}>
        {paying || justPaid ? (
          <>
            <LoaderCircle size={18} className="spin" aria-hidden="true" />
            Opening checkout…
          </>
        ) : (
          <>
            <Lock size={16} aria-hidden="true" />
            Pay {total} by card
          </>
        )}
      </button>
      <p className="panel-fine">Debit and credit cards accepted. You will finish on a secure checkout page.</p>
    </div>
  );
}

export function BookingPage({ refCode, navigate, initialPaid = false }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [copied, setCopied] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer;

    async function load(attempt = 0) {
      if (!refCode) {
        setLoadError('This booking link is missing a reference code.');
        setLoading(false);
        return;
      }
      try {
        const result = await requestJson(`/api/bookings/${encodeURIComponent(refCode)}`);
        if (cancelled) return;
        setData(result);
        setLoadError('');
        setLoading(false);
        const needsSync =
          initialPaid &&
          result.booking.paymentMethod === 'card' &&
          result.booking.paymentStatus !== 'paid' &&
          result.config.cardMode === 'stripe';
        if (needsSync && attempt < 2) {
          setSyncing(true);
          timer = setTimeout(() => load(attempt + 1), 1600);
        } else {
          setSyncing(false);
        }
      } catch (error) {
        if (cancelled) return;
        setLoadError(error.message);
        setLoading(false);
        setSyncing(false);
      }
    }

    setLoading(true);
    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [refCode, initialPaid]);

  const handleCopy = async (key, value) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(key);
      setTimeout(() => setCopied((current) => (current === key ? '' : current)), 1800);
    }
  };

  const handlePay = async () => {
    setPaying(true);
    setPayError('');
    try {
      const result = await requestJson(`/api/bookings/${encodeURIComponent(refCode)}/checkout`, {
        method: 'POST',
      });
      window.location.assign(result.checkoutUrl);
    } catch (error) {
      setPayError(error.message);
      setPaying(false);
    }
  };

  const header = (
    <header className="subpage-header">
      <div className="container subpage-header-inner">
        <Brand onClick={(event) => { event.preventDefault(); navigate('/'); }} />
        <button type="button" className="link-btn" onClick={() => navigate('/')}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to home
        </button>
      </div>
    </header>
  );

  if (loading) {
    return (
      <div className="booking-page">
        {header}
        <main className="booking-wrap">
          <div className="booking-card state-card" role="status">
            <LoaderCircle size={30} className="spin" aria-hidden="true" />
            <h1>Fetching your booking…</h1>
            <p>Just a moment while we pull up the details.</p>
          </div>
        </main>
      </div>
    );
  }

  if (!data?.booking) {
    return (
      <div className="booking-page">
        {header}
        <main className="booking-wrap">
          <div className="booking-card state-card">
            <span className="status-icon is-card">
              <CircleAlert size={30} aria-hidden="true" />
            </span>
            <h1>We could not find that booking.</h1>
            <p>
              {loadError && !/could not find that booking/i.test(loadError)
                ? loadError
                : 'Double-check the booking link, or contact us and we will track it down.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
              Back to home
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
          </div>
        </main>
      </div>
    );
  }

  const { booking, config } = data;
  const quote = booking.quote;
  const { selection } = quote;
  const total = formatMoney(quote.totalCents);
  const isCard = booking.paymentMethod === 'card';
  const isPaid = booking.paymentStatus === 'paid';
  const space = SPACE_TYPES[selection.spaceType];
  const clean = CLEAN_TYPES[selection.cleanType];
  const band = SIZE_BANDS[selection.size];
  const frequency = FREQUENCIES[selection.frequency];

  let title = 'You’re booked!';
  let lead = '';
  let StatusIcon = CircleCheck;
  let statusLabel = 'Confirmed';
  let statusClass = 'is-paid';

  if (isCard && !isPaid) {
    StatusIcon = CreditCard;
    statusLabel = syncing ? 'Confirming payment' : 'Payment pending';
    statusClass = 'is-card';
    title = syncing ? 'Checking your payment…' : 'One last step: complete payment.';
    lead = syncing
      ? 'We are waiting for the payment provider to confirm your card payment.'
      : initialPaid
        ? 'We have not received the payment yet. If you just paid, wait a moment and refresh this page.'
        : 'Your spot is saved. Finish the card payment to lock it in.';
  } else if (isCard && isPaid) {
    const isTest = booking.paymentReference?.startsWith('TEST-');
    title = isTest ? 'Test payment approved. You’re booked!' : 'Payment received. You’re booked!';
    lead = isTest
      ? 'This was a demo payment, so no real money moved. In live mode, your card payment would be confirmed here.'
      : 'Thank you! Your payment is confirmed and your clean is on the calendar.';
  } else if (booking.paymentMethod === 'cash') {
    StatusIcon = Banknote;
    title = 'You’re booked! Pay cash on the day.';
    lead = 'Your spot is reserved. No deposit is needed — pay your cleaner when the job is done.';
  } else {
    StatusIcon = Send;
    title = 'You’re booked! Send your e-Transfer.';
    lead = 'Your spot is reserved. Send the Interac e-Transfer below and you are all set.';
  }

  return (
    <div className="booking-page">
      {header}
      <main className="booking-wrap">
        <article className="booking-card">
          <div className="booking-hero">
            <span className={`status-icon ${isPaid ? 'is-paid' : statusClass}`}>
              <StatusIcon size={30} aria-hidden="true" />
            </span>
            <div>
              <h1>{title}</h1>
              <p className="booking-lead">{lead}</p>
              <div className="booking-pills">
                <span className="ref-pill">
                  Booking <strong>{booking.ref}</strong>
                </span>
                <span className={`status-badge ${isPaid ? 'is-paid' : statusClass}`}>{statusLabel}</span>
              </div>
            </div>
          </div>

          <section className="booking-section" aria-labelledby="booking-clean-title">
            <h2 id="booking-clean-title">Your clean</h2>
            <div className="booking-details">
              <div className="booking-detail">
                <span>
                  <CalendarDays size={15} aria-hidden="true" />
                  Date
                </span>
                <strong>{formatLongDate(booking.date)}</strong>
              </div>
              <div className="booking-detail">
                <span>
                  <Clock size={15} aria-hidden="true" />
                  Arrival window
                </span>
                <strong>{booking.timeWindow}</strong>
              </div>
              <div className="booking-detail">
                <span>
                  <MapPin size={15} aria-hidden="true" />
                  Service address
                </span>
                <strong>{booking.address}</strong>
              </div>
              <div className="booking-detail">
                <span>
                  <Sparkles size={15} aria-hidden="true" />
                  Clean details
                </span>
                <strong>{clean.label}</strong>
                <small>
                  {space.label} · {band.label} · {frequency.label}
                </small>
              </div>
            </div>
            {booking.notes ? (
              <p className="booking-notes">
                <strong>Notes:</strong> {booking.notes}
              </p>
            ) : null}
          </section>

          <section className="booking-section booking-two-col" aria-labelledby="booking-payment-title">
            <div>
              <h2 id="booking-payment-title">Price breakdown</h2>
              <div className="receipt-lines">
                {quote.lines.map((line) => (
                  <div key={line.id} className={`receipt-line${line.amountCents < 0 ? ' is-saving' : ''}`}>
                    <span>{line.label}</span>
                    <strong>
                      {line.amountCents < 0 ? '−' : ''}
                      {formatMoney(Math.abs(line.amountCents))}
                    </strong>
                  </div>
                ))}
                <div className="receipt-line is-sub">
                  <span>Subtotal</span>
                  <strong>{formatMoney(quote.subtotalCents)}</strong>
                </div>
                <div className="receipt-line is-sub">
                  <span>{quote.taxLabel}</span>
                  <strong>{formatMoney(quote.taxCents)}</strong>
                </div>
                <div className="receipt-line is-total">
                  <span>Total</span>
                  <strong>{total}</strong>
                </div>
              </div>
              <p className="receipt-fine">
                All amounts in CAD. Paid to {BUSINESS.legalName} Paying by {methodLabel(booking.paymentMethod)}.
              </p>
            </div>

            <div>
              <h2 className="sr-only">Payment</h2>
              <PaymentPanel
                booking={booking}
                config={config}
                copied={copied}
                onCopy={handleCopy}
                onPay={handlePay}
                paying={paying}
                payError={payError}
                justPaid={syncing}
              />
            </div>
          </section>

          <div className="booking-footer">
            <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
              Back to home
            </button>
            <p>
              Need to change something? Call{' '}
              <a href={BUSINESS.phoneHref}>{BUSINESS.phone}</a> or email{' '}
              <a href={`mailto:${config?.businessEmail || BUSINESS.email}`}>
                {config?.businessEmail || BUSINESS.email}
              </a>
              . Have your booking code ready.
            </p>
          </div>
        </article>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Test-mode card checkout                                             */
/* ------------------------------------------------------------------ */

function formatCardNumber(value) {
  return value
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

function formatExpiry(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function DemoCheckout({ refCode, navigate }) {
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState({
    cardName: '',
    cardNumber: '4242 4242 4242 4242',
    expiry: '12/29',
    cvc: '123',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!refCode) {
        setLoadError('This checkout link is missing a booking reference.');
        setLoading(false);
        return;
      }
      try {
        const data = await requestJson(`/api/bookings/${encodeURIComponent(refCode)}`);
        if (cancelled) return;

        if (data.config.cardMode !== 'demo') {
          setLoadError('Test checkout is off because live card payments are enabled. Go back to your booking to pay by card.');
        } else if (data.booking.paymentMethod !== 'card') {
          setLoadError('This booking is not set up for card payment.');
        } else if (data.booking.paymentStatus === 'paid') {
          navigate(`/booking/${encodeURIComponent(refCode)}`);
          return;
        } else {
          setBooking(data.booking);
          setForm((previous) => ({ ...previous, cardName: data.booking.customer.name }));
        }
      } catch (error) {
        if (!cancelled) setLoadError(error.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [refCode, navigate]);

  const update = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setServerError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const next = {};
    if (form.cardName.trim().length < 2) next.cardName = 'Enter the name on the card.';
    if (form.cardNumber.replace(/\D/g, '').length !== 16) next.cardNumber = 'Enter the 16-digit test card number.';
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(form.expiry)) next.expiry = 'Use MM/YY.';
    if (!/^\d{3,4}$/.test(form.cvc)) next.cvc = '3 digits.';

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    setSubmitting(true);
    setServerError('');
    try {
      await requestJson('/api/demo-pay', {
        method: 'POST',
        body: JSON.stringify({
          ref: booking.ref,
          cardName: form.cardName,
          cardNumber: form.cardNumber,
          expiry: form.expiry,
          cvc: form.cvc,
        }),
      });
      navigate(`/booking/${encodeURIComponent(booking.ref)}?paid=1`);
    } catch (error) {
      setServerError(error.message);
      setSubmitting(false);
    }
  };

  const header = (
    <header className="subpage-header">
      <div className="container subpage-header-inner">
        <Brand onClick={(event) => { event.preventDefault(); navigate('/'); }} />
        {booking ? (
          <button
            type="button"
            className="link-btn"
            onClick={() => navigate(`/booking/${encodeURIComponent(booking.ref)}`)}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to booking
          </button>
        ) : null}
      </div>
    </header>
  );

  if (loading) {
    return (
      <div className="checkout-page">
        {header}
        <main className="checkout-wrap">
          <div className="booking-card state-card" role="status">
            <LoaderCircle size={30} className="spin" aria-hidden="true" />
            <h1>Loading checkout…</h1>
          </div>
        </main>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="checkout-page">
        {header}
        <main className="checkout-wrap">
          <div className="booking-card state-card">
            <span className="status-icon is-card">
              <CircleAlert size={30} aria-hidden="true" />
            </span>
            <h1>Checkout is not available.</h1>
            <p>{loadError || 'Go back to your booking and try again.'}</p>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
              Back to home
            </button>
          </div>
        </main>
      </div>
    );
  }

  const quote = booking.quote;
  const { selection } = quote;
  const total = formatMoney(quote.totalCents);

  return (
    <div className="checkout-page">
      {header}
      <main className="checkout-wrap">
        <div className="checkout-shell">
          <aside className="checkout-summary" aria-label="Order summary">
            <span className="checkout-eyebrow">Order summary</span>
            <h1>{CLEAN_TYPES[selection.cleanType].label}</h1>
            <p className="checkout-summary-sub">
              {SPACE_TYPES[selection.spaceType].label} · {SIZE_BANDS[selection.size].label} ·{' '}
              {FREQUENCIES[selection.frequency].label}
            </p>

            <div className="checkout-lines">
              {quote.lines.map((line) => (
                <div key={line.id} className={`checkout-line${line.amountCents < 0 ? ' is-saving' : ''}`}>
                  <span>{line.label}</span>
                  <strong>
                    {line.amountCents < 0 ? '−' : ''}
                    {formatMoney(Math.abs(line.amountCents))}
                  </strong>
                </div>
              ))}
              <div className="checkout-line is-sub">
                <span>Subtotal</span>
                <strong>{formatMoney(quote.subtotalCents)}</strong>
              </div>
              <div className="checkout-line is-sub">
                <span>{quote.taxLabel}</span>
                <strong>{formatMoney(quote.taxCents)}</strong>
              </div>
            </div>

            <div className="checkout-total">
              <span>Total due</span>
              <strong>{total}</strong>
            </div>

            <div className="checkout-meta">
              <span>
                <CalendarDays size={15} aria-hidden="true" />
                {formatLongDate(booking.date)} · {booking.timeWindow}
              </span>
              <span>
                <MapPin size={15} aria-hidden="true" />
                {booking.address}
              </span>
              <span>
                <Sparkles size={15} aria-hidden="true" />
                Booking {booking.ref}
              </span>
            </div>
          </aside>

          <section className="checkout-panel" aria-labelledby="checkout-title">
            <div className="test-banner" role="note">
              <FlaskConical size={19} aria-hidden="true" />
              <div>
                <strong>Test mode — no real charge</strong>
                <p>
                  This page simulates card checkout because Stripe is not connected yet. Do not enter a real card
                  number.
                </p>
              </div>
            </div>

            <h2 id="checkout-title">Pay by debit or credit card</h2>
            <p className="checkout-panel-sub">Enter the test card below to see the full payment flow.</p>

            <form onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label htmlFor="card-name">Name on card</label>
                <input
                  id="card-name"
                  name="cardName"
                  autoComplete="off"
                  value={form.cardName}
                  onChange={(event) => update('cardName', event.target.value)}
                  aria-invalid={Boolean(errors.cardName)}
                  aria-describedby={errors.cardName ? 'err-card-name' : undefined}
                />
                {errors.cardName ? (
                  <span className="field-error" id="err-card-name">
                    {errors.cardName}
                  </span>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="card-number">Card number</label>
                <div className="input-with-icon">
                  <CreditCard size={18} aria-hidden="true" />
                  <input
                    id="card-number"
                    name="cardNumber"
                    inputMode="numeric"
                    autoComplete="off"
                    value={form.cardNumber}
                    onChange={(event) => update('cardNumber', formatCardNumber(event.target.value))}
                    aria-invalid={Boolean(errors.cardNumber)}
                    aria-describedby={errors.cardNumber ? 'err-card-number' : 'card-hint'}
                  />
                </div>
                {errors.cardNumber ? (
                  <span className="field-error" id="err-card-number">
                    {errors.cardNumber}
                  </span>
                ) : (
                  <span className="field-hint" id="card-hint">
                    Success test card: 4242 4242 4242 4242. Declined test card: 4000 0000 0000 0002.
                  </span>
                )}
              </div>

              <div className="form-grid form-grid-expiry">
                <div className="field">
                  <label htmlFor="card-expiry">Expiry</label>
                  <input
                    id="card-expiry"
                    name="expiry"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="MM/YY"
                    maxLength={5}
                    value={form.expiry}
                    onChange={(event) => update('expiry', formatExpiry(event.target.value))}
                    aria-invalid={Boolean(errors.expiry)}
                    aria-describedby={errors.expiry ? 'err-card-expiry' : undefined}
                  />
                  {errors.expiry ? (
                    <span className="field-error" id="err-card-expiry">
                      {errors.expiry}
                    </span>
                  ) : null}
                </div>
                <div className="field">
                  <label htmlFor="card-cvc">Security code</label>
                  <input
                    id="card-cvc"
                    name="cvc"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="CVC"
                    maxLength={4}
                    value={form.cvc}
                    onChange={(event) => update('cvc', event.target.value.replace(/\D/g, '').slice(0, 4))}
                    aria-invalid={Boolean(errors.cvc)}
                    aria-describedby={errors.cvc ? 'err-card-cvc' : undefined}
                  />
                  {errors.cvc ? (
                    <span className="field-error" id="err-card-cvc">
                      {errors.cvc}
                    </span>
                  ) : null}
                </div>
              </div>

              {serverError ? (
                <div className="form-error" role="alert">
                  <CircleAlert size={17} aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              ) : null}

              <button type="submit" className="btn btn-primary btn-block checkout-pay" disabled={submitting}>
                {submitting ? (
                  <>
                    <LoaderCircle size={18} className="spin" aria-hidden="true" />
                    Processing test payment…
                  </>
                ) : (
                  <>
                    <Lock size={16} aria-hidden="true" />
                    Pay {total} in test mode
                  </>
                )}
              </button>
              <p className="checkout-fine">
                <Lock size={13} aria-hidden="true" />
                This test page does not store card details.
              </p>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
