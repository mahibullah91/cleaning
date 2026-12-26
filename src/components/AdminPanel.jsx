import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CircleAlert,
  CircleCheck,
  Clock,
  CreditCard,
  LoaderCircle,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import Brand from './Brand.jsx';
import {
  CONTACT_FREQUENCIES,
  CONTACT_METHODS,
  CONTACT_SIZES,
  CONTACT_TIMELINES,
  CONTACT_TOPICS,
} from '../../shared/contact.js';
import {
  CLEAN_TYPES,
  FREQUENCIES,
  SIZE_BANDS,
  SPACE_TYPES,
  formatMoney,
} from '../../shared/pricing.js';
import { requestJson } from '../lib/api.js';

const BOOKING_STATUS_LABELS = {
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const PAYMENT_STATUS_LABELS = {
  unpaid: 'Unpaid',
  due: 'Due',
  awaiting_transfer: 'Awaiting e-Transfer',
  paid: 'Paid',
};

const PAYMENT_METHOD_LABELS = {
  cash: 'Cash',
  etransfer: 'Interac e-Transfer',
  card: 'Card',
};

const MESSAGE_STATUS_LABELS = {
  new: 'New',
  handled: 'Handled',
};

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' });
}

function labelFor(list, id) {
  return list.find((item) => item.id === id)?.label || '—';
}

function quoteSummary(quote) {
  const selection = quote?.selection || {};
  return [
    SPACE_TYPES[selection.spaceType]?.label,
    CLEAN_TYPES[selection.cleanType]?.label,
    SIZE_BANDS[selection.size]?.label,
    FREQUENCIES[selection.frequency]?.label,
  ]
    .filter(Boolean)
    .join(' · ');
}

function deliveryLabel(message) {
  if (message.delivered) {
    if (message.deliveryChannel === 'telegram') return 'Sent to Telegram';
    if (message.deliveryChannel === 'email') return 'Sent by email';
    return 'Sent';
  }
  if (message.deliveryStatus === 'failed') return 'Not sent (delivery failed)';
  if (message.deliveryStatus === 'not_configured') return 'Saved only (no notification set up)';
  return 'Saved only';
}

function phoneHref(phone) {
  return `tel:${String(phone || '').replace(/[^\d+]/g, '')}`;
}

function AdminHeader({ navigate, authenticated, onLogout }) {
  return (
    <header className="admin-header">
      <div className="container admin-header-inner">
        <Brand
          href="/"
          onClick={(event) => {
            event.preventDefault();
            navigate('/');
          }}
        />
        <div className="admin-header-actions">
          <button type="button" className="admin-link-btn" onClick={() => navigate('/')}>
            View website
          </button>
          {authenticated ? (
            <button type="button" className="btn btn-outline btn-sm" onClick={onLogout}>
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export default function AdminPanel({ navigate }) {
  const [checking, setChecking] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [tab, setTab] = useState('messages');
  const [bookings, setBookings] = useState([]);
  const [messages, setMessages] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [messageFilter, setMessageFilter] = useState('all');
  const [bookingFilter, setBookingFilter] = useState('all');
  const [busyKey, setBusyKey] = useState('');

  useEffect(() => {
    let active = true;
    requestJson('/api/admin/me')
      .then((data) => {
        if (!active) return;
        setConfigured(Boolean(data.configured));
        setAuthenticated(Boolean(data.authenticated));
      })
      .catch(() => {
        if (active) {
          setConfigured(true);
          setAuthenticated(false);
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    setDataLoading(true);
    setDataError('');
    try {
      const [bookingData, messageData] = await Promise.all([
        requestJson('/api/admin/bookings'),
        requestJson('/api/admin/messages'),
      ]);
      setBookings(Array.isArray(bookingData.bookings) ? bookingData.bookings : []);
      setMessages(Array.isArray(messageData.messages) ? messageData.messages : []);
    } catch (error) {
      if (error.status === 401) {
        setAuthenticated(false);
        setLoginError('Your session ended. Please sign in again.');
      } else {
        setDataError(error.message || 'Could not load the dashboard data.');
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) loadData();
  }, [authenticated, loadData]);

  const handleLogin = async (event) => {
    event.preventDefault();
    if (!password) {
      setLoginError('Enter the admin password.');
      return;
    }
    setLoginBusy(true);
    setLoginError('');
    try {
      await requestJson('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password }),
      });
      setPassword('');
      setDataLoading(true);
      setAuthenticated(true);
    } catch (error) {
      if (error.status === 503) setConfigured(false);
      setLoginError(error.message || 'Could not sign in.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await requestJson('/api/admin/logout', { method: 'POST' });
    } catch {
      // Sign out locally even if the request fails.
    }
    setAuthenticated(false);
    setBookings([]);
    setMessages([]);
    setDataError('');
    setNotice('');
    setPassword('');
    setLoginError('');
  };

  const handleAuthError = (error, fallback) => {
    if (error.status === 401) {
      setAuthenticated(false);
      setLoginError('Your session ended. Please sign in again.');
      return;
    }
    setDataError(error.message || fallback);
  };

  const updateBooking = async (ref, patch) => {
    setBusyKey(`booking:${ref}`);
    setDataError('');
    setNotice('');
    try {
      const data = await requestJson(`/api/admin/bookings/${encodeURIComponent(ref)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setBookings((previous) => previous.map((item) => (item.ref === ref ? data.booking : item)));
      setNotice(`Booking ${ref} updated.`);
    } catch (error) {
      handleAuthError(error, 'Could not update the booking.');
    } finally {
      setBusyKey('');
    }
  };

  const updateMessageStatus = async (ref, status) => {
    setBusyKey(`message:${ref}`);
    setDataError('');
    setNotice('');
    try {
      const data = await requestJson(`/api/admin/messages/${encodeURIComponent(ref)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMessages((previous) => previous.map((item) => (item.ref === ref ? data.message : item)));
      setNotice(`Message ${ref} marked ${status === 'handled' ? 'handled' : 'new'}.`);
    } catch (error) {
      handleAuthError(error, 'Could not update the message.');
    } finally {
      setBusyKey('');
    }
  };

  const deleteMessage = async (ref) => {
    if (!window.confirm(`Delete message ${ref}? This cannot be undone.`)) return;
    setBusyKey(`message:${ref}`);
    setDataError('');
    setNotice('');
    try {
      await requestJson(`/api/admin/messages/${encodeURIComponent(ref)}`, { method: 'DELETE' });
      setMessages((previous) => previous.filter((item) => item.ref !== ref));
      setNotice(`Message ${ref} deleted.`);
    } catch (error) {
      handleAuthError(error, 'Could not delete the message.');
    } finally {
      setBusyKey('');
    }
  };

  const normalizedQuery = query.trim().toLowerCase();
  const newMessageCount = messages.filter((message) => (message.status || 'new') === 'new').length;

  const filteredMessages = useMemo(() => {
    return messages.filter((message) => {
      const status = message.status || 'new';
      if (messageFilter !== 'all' && status !== messageFilter) return false;
      if (!normalizedQuery) return true;
      return [message.ref, message.name, message.email, message.phone, message.message, message.topic]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalizedQuery));
    });
  }, [messages, messageFilter, normalizedQuery]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((booking) => {
      const status = booking.status || 'confirmed';
      if (bookingFilter !== 'all' && status !== bookingFilter) return false;
      if (!normalizedQuery) return true;
      const customer = booking.customer || {};
      return [booking.ref, customer.name, customer.email, customer.phone, booking.address, booking.notes]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalizedQuery));
    });
  }, [bookings, bookingFilter, normalizedQuery]);

  if (checking) {
    return (
      <div className="admin-page">
        <AdminHeader navigate={navigate} authenticated={false} onLogout={handleLogout} />
        <div className="container admin-loading">
          <LoaderCircle size={22} className="spin" aria-hidden="true" />
          Checking admin access…
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="admin-page">
        <AdminHeader navigate={navigate} authenticated={false} onLogout={handleLogout} />
        <main className="container admin-login-wrap">
          <div className="admin-login-card">
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              Owner access
            </p>
            <h1 className="section-title">
              Sign in to manage <em>your business.</em>
            </h1>
            <p className="section-lead">View bookings, read contact messages and update what is done.</p>

            {!configured ? (
              <div className="form-error" role="alert">
                <CircleAlert size={17} aria-hidden="true" />
                <span>
                  Admin access is not set up yet. Add <strong>ADMIN_PASSWORD</strong> to the site secrets, then reload
                  this page.
                </span>
              </div>
            ) : (
              <form className="admin-login-form" onSubmit={handleLogin} noValidate>
                <div className="field">
                  <label htmlFor="admin-password">Admin password</label>
                  <input
                    id="admin-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    aria-invalid={Boolean(loginError)}
                    autoFocus
                  />
                </div>
                {loginError ? (
                  <div className="form-error" role="alert">
                    <CircleAlert size={17} aria-hidden="true" />
                    <span>{loginError}</span>
                  </div>
                ) : null}
                <button type="submit" className="btn btn-primary btn-block" disabled={loginBusy}>
                  {loginBusy ? (
                    <>
                      <LoaderCircle size={18} className="spin" aria-hidden="true" />
                      Signing in…
                    </>
                  ) : (
                    <>
                      <Lock size={17} aria-hidden="true" />
                      Sign in
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </main>
      </div>
    );
  }

  const hasAnyData = bookings.length > 0 || messages.length > 0;

  return (
    <div className="admin-page">
      <AdminHeader navigate={navigate} authenticated onLogout={handleLogout} />
      <main className="container admin-main">
        <div className="admin-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              Owner dashboard
            </p>
            <h1 className="section-title">
              Bookings and <em>messages.</em>
            </h1>
            <p className="section-lead">Everything customers send through the website, in one place.</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadData} disabled={dataLoading}>
            <RefreshCw size={16} className={dataLoading ? 'spin' : ''} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {notice ? (
          <div className="admin-notice" role="status">
            <CircleCheck size={17} aria-hidden="true" />
            {notice}
          </div>
        ) : null}

        {dataError ? (
          <div className="form-error" role="alert">
            <CircleAlert size={17} aria-hidden="true" />
            <span>{dataError}</span>
          </div>
        ) : null}

        <div className="admin-tabs" role="tablist" aria-label="Management sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'messages'}
            className={`admin-tab${tab === 'messages' ? ' is-active' : ''}`}
            onClick={() => {
              setTab('messages');
              setQuery('');
              setNotice('');
            }}
          >
            <MessageSquare size={18} aria-hidden="true" />
            Messages
            <span className="admin-tab-count">{messages.length}</span>
            {newMessageCount > 0 ? <span className="admin-new-dot">{newMessageCount} new</span> : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'bookings'}
            className={`admin-tab${tab === 'bookings' ? ' is-active' : ''}`}
            onClick={() => {
              setTab('bookings');
              setQuery('');
              setNotice('');
            }}
          >
            <CalendarDays size={18} aria-hidden="true" />
            Bookings
            <span className="admin-tab-count">{bookings.length}</span>
          </button>
        </div>

        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Search</span>
            <input
              type="search"
              placeholder={
                tab === 'messages'
                  ? 'Search messages by name, email or reference…'
                  : 'Search bookings by name, email or reference…'
              }
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {tab === 'messages' ? (
            <select
              className="admin-filter"
              aria-label="Filter messages by status"
              value={messageFilter}
              onChange={(event) => setMessageFilter(event.target.value)}
            >
              <option value="all">All messages</option>
              <option value="new">New</option>
              <option value="handled">Handled</option>
            </select>
          ) : (
            <select
              className="admin-filter"
              aria-label="Filter bookings by status"
              value={bookingFilter}
              onChange={(event) => setBookingFilter(event.target.value)}
            >
              <option value="all">All bookings</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          )}
        </div>

        {dataLoading && !hasAnyData ? (
          <div className="admin-empty">
            <LoaderCircle size={24} className="spin" aria-hidden="true" />
            <p>Loading the latest data…</p>
          </div>
        ) : tab === 'messages' ? (
          filteredMessages.length === 0 ? (
            <div className="admin-empty">
              <MessageSquare size={26} aria-hidden="true" />
              <h2>{messages.length ? 'No messages match this view.' : 'No messages yet.'}</h2>
              <p>
                {messages.length
                  ? 'Try another search or filter.'
                  : 'New contact form messages will appear here.'}
              </p>
            </div>
          ) : (
            <div className="admin-list">
              {filteredMessages.map((message) => {
                const status = message.status || 'new';
                const busy = busyKey === `message:${message.ref}`;
                return (
                  <article className="admin-card" key={message.ref}>
                    <div className="admin-card-head">
                      <div className="admin-card-title">
                        <span className="admin-ref">{message.ref}</span>
                        <span className={`admin-badge is-${status}`}>{MESSAGE_STATUS_LABELS[status] || status}</span>
                      </div>
                      <span className="admin-date">
                        <Clock size={14} aria-hidden="true" />
                        {formatDate(message.createdAt)}
                      </span>
                    </div>
                    <div className="admin-card-body">
                      <div className="admin-contact-row">
                        <strong>{message.name || 'No name'}</strong>
                        <div className="admin-contact-links">
                          {message.email ? (
                            <a href={`mailto:${message.email}`}>
                              <Mail size={15} aria-hidden="true" />
                              {message.email}
                            </a>
                          ) : null}
                          {message.phone ? (
                            <a href={phoneHref(message.phone)}>
                              <Phone size={15} aria-hidden="true" />
                              {message.phone}
                            </a>
                          ) : null}
                        </div>
                      </div>
                      <dl className="admin-details">
                        <div>
                          <dt>Topic</dt>
                          <dd>{labelFor(CONTACT_TOPICS, message.topic)}</dd>
                        </div>
                        <div>
                          <dt>Preferred reply</dt>
                          <dd>{labelFor(CONTACT_METHODS, message.preferredContact)}</dd>
                        </div>
                        <div>
                          <dt>Space size</dt>
                          <dd>{labelFor(CONTACT_SIZES, message.spaceSize)}</dd>
                        </div>
                        <div>
                          <dt>Frequency</dt>
                          <dd>{labelFor(CONTACT_FREQUENCIES, message.frequency)}</dd>
                        </div>
                        <div>
                          <dt>Timeline</dt>
                          <dd>{labelFor(CONTACT_TIMELINES, message.timeline)}</dd>
                        </div>
                        <div>
                          <dt>Delivery</dt>
                          <dd>{deliveryLabel(message)}</dd>
                        </div>
                      </dl>
                      <div className="admin-message">{message.message}</div>
                    </div>
                    <div className="admin-card-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busy}
                        onClick={() => updateMessageStatus(message.ref, status === 'new' ? 'handled' : 'new')}
                      >
                        {status === 'new' ? 'Mark handled' : 'Move back to new'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm admin-delete-btn"
                        disabled={busy}
                        onClick={() => deleteMessage(message.ref)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : filteredBookings.length === 0 ? (
          <div className="admin-empty">
            <CalendarDays size={26} aria-hidden="true" />
            <h2>{bookings.length ? 'No bookings match this view.' : 'No bookings yet.'}</h2>
            <p>
              {bookings.length
                ? 'Try another search or filter.'
                : 'New bookings from the instant quote page will appear here.'}
            </p>
          </div>
        ) : (
          <div className="admin-list">
            {filteredBookings.map((booking) => {
              const customer = booking.customer || {};
              const quote = booking.quote || {};
              const status = booking.status || 'confirmed';
              const paymentStatus = booking.paymentStatus || 'unpaid';
              const busy = busyKey === `booking:${booking.ref}`;
              return (
                <article className="admin-card" key={booking.ref}>
                  <div className="admin-card-head">
                    <div className="admin-card-title">
                      <span className="admin-ref">{booking.ref}</span>
                      <span className={`admin-badge is-${status}`}>{BOOKING_STATUS_LABELS[status] || status}</span>
                      <span className={`admin-badge is-payment-${paymentStatus}`}>
                        {PAYMENT_STATUS_LABELS[paymentStatus] || paymentStatus}
                      </span>
                    </div>
                    <span className="admin-date">
                      <Clock size={14} aria-hidden="true" />
                      {formatDate(booking.createdAt)}
                    </span>
                  </div>
                  <div className="admin-card-body">
                    <div className="admin-contact-row">
                      <strong>{customer.name || 'No name'}</strong>
                      <div className="admin-contact-links">
                        {customer.email ? (
                          <a href={`mailto:${customer.email}`}>
                            <Mail size={15} aria-hidden="true" />
                            {customer.email}
                          </a>
                        ) : null}
                        {customer.phone ? (
                          <a href={phoneHref(customer.phone)}>
                            <Phone size={15} aria-hidden="true" />
                            {customer.phone}
                          </a>
                        ) : null}
                      </div>
                    </div>
                    <dl className="admin-details">
                      <div className="admin-detail-wide">
                        <dt>
                          <MapPin size={13} aria-hidden="true" />
                          Service address
                        </dt>
                        <dd>{booking.address || '—'}</dd>
                      </div>
                      <div>
                        <dt>
                          <CalendarDays size={13} aria-hidden="true" />
                          Clean date
                        </dt>
                        <dd>{booking.date || '—'}</dd>
                      </div>
                      <div>
                        <dt>
                          <Clock size={13} aria-hidden="true" />
                          Time window
                        </dt>
                        <dd>{booking.timeWindow || '—'}</dd>
                      </div>
                      <div>
                        <dt>
                          <CreditCard size={13} aria-hidden="true" />
                          Payment method
                        </dt>
                        <dd>{PAYMENT_METHOD_LABELS[booking.paymentMethod] || booking.paymentMethod || '—'}</dd>
                      </div>
                      <div>
                        <dt>Total price</dt>
                        <dd>
                          <strong>{quote.totalCents != null ? formatMoney(quote.totalCents) : '—'}</strong>
                        </dd>
                      </div>
                    </dl>
                    {quoteSummary(quote) ? <p className="admin-quote-summary">{quoteSummary(quote)}</p> : null}
                    {booking.notes ? (
                      <div className="admin-message">
                        <strong>Customer notes:</strong> {booking.notes}
                      </div>
                    ) : null}
                  </div>
                  <div className="admin-card-actions admin-booking-actions">
                    <label className="admin-inline-field">
                      <span>Booking status</span>
                      <select
                        value={status}
                        disabled={busy}
                        onChange={(event) => updateBooking(booking.ref, { status: event.target.value })}
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </label>
                    <label className="admin-inline-field">
                      <span>Payment status</span>
                      <select
                        value={paymentStatus}
                        disabled={busy}
                        onChange={(event) => updateBooking(booking.ref, { paymentStatus: event.target.value })}
                      >
                        <option value="unpaid">Unpaid</option>
                        <option value="due">Due</option>
                        <option value="awaiting_transfer">Awaiting e-Transfer</option>
                        <option value="paid">Paid</option>
                      </select>
                    </label>
                    {busy ? (
                      <span className="admin-saving">
                        <LoaderCircle size={15} className="spin" aria-hidden="true" />
                        Saving…
                      </span>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="admin-footnote">Signed in as the site owner. Data is stored in Cloudflare KV.</p>
      </main>
    </div>
  );
}
