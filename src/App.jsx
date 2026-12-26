import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Clock,
  CreditCard,
  FlaskConical,
  House,
  LoaderCircle,
  Lock,
  Mail,
  MapPin,
  Menu,
  Phone,
  Send,
  Shapes,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  X,
} from 'lucide-react';
import Brand from './components/Brand.jsx';
import QuoteBuilder from './components/QuoteBuilder.jsx';
import { BookingModal, BookingPage, DemoCheckout } from './components/BookingFlow.jsx';
import AdminPanel from './components/AdminPanel.jsx';
import { BUSINESS } from '../shared/business.js';
import {
  CLEAN_TYPES,
  DEFAULT_SELECTION,
  SIZE_BANDS,
  SPACE_TYPES,
  calculateQuote,
  formatMoney,
  serviceStartingPrice,
} from '../shared/pricing.js';
import {
  CONTACT_FREQUENCIES,
  CONTACT_METHODS,
  CONTACT_SIZES,
  CONTACT_TIMELINES,
  CONTACT_TOPICS,
} from '../shared/contact.js';
import { requestJson } from './lib/api.js';

const FALLBACK_CONFIG = { businessEmail: BUSINESS.email, autoDeposit: true, cardMode: 'demo' };
const SAMPLE_QUOTE = calculateQuote(DEFAULT_SELECTION);

const NAV_ITEMS = [
  { label: 'Services', to: '/services' },
  { label: 'Instant quote', to: '/quote' },
  { label: 'How it works', to: '/how-it-works' },
  { label: 'Payments', to: '/payments' },
  { label: 'Reviews', to: '/reviews' },
  { label: 'Contact', to: '/contact' },
];

const MOBILE_NAV_ITEMS = [
  NAV_ITEMS[0],
  NAV_ITEMS[1],
  NAV_ITEMS[2],
  NAV_ITEMS[3],
  NAV_ITEMS[4],
  { label: 'FAQ', to: '/faq' },
  NAV_ITEMS[5],
];

const PAGE_META = {
  '/': { title: 'Brightside Cleaning Co. — Instant quotes. Spotless spaces.' },
  '/services': { title: 'Cleaning services — Brightside Cleaning Co.' },
  '/quote': { title: 'Instant quote — Brightside Cleaning Co.' },
  '/how-it-works': { title: 'How it works — Brightside Cleaning Co.' },
  '/payments': { title: 'Payment options — Brightside Cleaning Co.' },
  '/reviews': { title: 'Reviews — Brightside Cleaning Co.' },
  '/faq': { title: 'FAQ — Brightside Cleaning Co.' },
  '/contact': { title: 'Contact us — Brightside Cleaning Co.' },
  '/admin': { title: 'Owner dashboard — Brightside Cleaning Co.' },
};

const SERVICES = [
  {
    id: 'home',
    title: 'Homes & apartments',
    desc: 'Houses, condos and rentals — from a quick weekly refresh to a full top-to-bottom reset.',
    icon: House,
    tone: 'green',
    action: 'Price my home',
  },
  {
    id: 'office',
    title: 'Offices & studios',
    desc: 'Desks, kitchens, boardrooms and washrooms that make a good first impression.',
    icon: Building2,
    tone: 'peach',
    action: 'Price my office',
  },
  {
    id: 'shop',
    title: 'Shops & retail',
    desc: 'Sparkling windows, tidy shelves and floors that welcome every customer through the door.',
    icon: Store,
    tone: 'butter',
    action: 'Price my shop',
  },
  {
    id: 'business',
    title: 'Business & commercial',
    desc: 'Clinics, cafés, salons, gyms and warehouses — cleaned around your opening hours.',
    icon: Briefcase,
    tone: 'sky',
    action: 'Price my business',
  },
  {
    id: 'other',
    title: 'Everything else',
    desc: 'Post-construction, event spaces, rentals or something unusual? Tell us and we will price it.',
    icon: Shapes,
    tone: 'lilac',
    action: 'Price my space',
  },
];

const STEPS = [
  {
    number: '1',
    title: 'Build your quote',
    text: 'Pick your space, size, clean level and extras. The price updates on the spot, taxes included.',
  },
  {
    number: '2',
    title: 'Pick a time and pay your way',
    text: 'Choose a morning, afternoon or evening window. Pay by cash, Interac e-Transfer or debit and credit card.',
  },
  {
    number: '3',
    title: 'Put your feet up',
    text: 'Our insured, background-checked crew arrives with all the supplies and leaves your space shining.',
  },
];

const REVIEWS = [
  {
    quote:
      'My apartment has never looked this good. The quote I got online was the exact price I paid — no surprises at the end.',
    name: 'Maya R.',
    role: 'Homeowner · Leslieville',
    initials: 'MR',
    tone: 'peach',
  },
  {
    quote:
      'They clean our clinic after hours and it is spotless every Monday. Booking and paying by e-Transfer takes me two minutes.',
    name: 'Daniel K.',
    role: 'Clinic manager · Midtown',
    initials: 'DK',
    tone: 'green',
  },
  {
    quote:
      'We run a busy café, so the deep clean had to happen overnight. The team finished before open and the place sparkled.',
    name: 'Sofia M.',
    role: 'Café owner · Queen West',
    initials: 'SM',
    tone: 'butter',
  },
];

const FAQS = [
  {
    q: 'How do you calculate my price?',
    a: 'We combine a base rate for your space with its size, the level of clean, any extras and how often you book. The price you see includes HST, so it is the price you pay.',
  },
  {
    q: 'What if my space is bigger than I thought?',
    a: 'Tell your cleaner before the clean starts. We will re-quote on the spot, and you can approve any extra work before we continue.',
  },
  {
    q: 'What is included in a standard clean?',
    a: 'Dusting, vacuuming, mopping, kitchen surfaces, bathroom sanitising and taking out the bins. A deep clean adds baseboards, edges, grout, doors and other details.',
  },
  {
    q: 'Do I need to be home?',
    a: 'No. Many customers share a door code or key instructions. For a first visit, a quick walkthrough is nice if you are available.',
  },
  {
    q: 'Can I cancel or reschedule?',
    a: 'Yes. Tell us at least 24 hours before your visit and we will move or cancel it at no charge.',
  },
  {
    q: 'When do I pay?',
    a: 'Cash customers pay on the day of the clean. e-Transfer customers send payment before the visit. Card customers pay online when they book.',
  },
];

const MARQUEE_ITEMS = [
  'Instant quotes, no phone tag',
  'Homes · Offices · Shops · Commercial',
  'Save up to 20% with recurring cleans',
  `Serving ${BUSINESS.serviceArea}`,
];

const EMPTY_CONTACT_FORM = {
  name: '',
  email: '',
  phone: '',
  preferredContact: 'email',
  topic: 'home',
  spaceSize: 'unsure',
  frequency: 'unsure',
  timeline: 'two-weeks',
  message: '',
  website: '',
};

/* ------------------------------------------------------------------ */
/* Routing helpers                                                     */
/* ------------------------------------------------------------------ */

function normalizePath(pathname) {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/';
}

function PageLink({ to, navigate, onClick, children, ...rest }) {
  const handleClick = (event) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (rest.target === '_blank' || rest.download) return;
    event.preventDefault();
    navigate(to);
  };

  return (
    <a href={to} {...rest} onClick={handleClick}>
      {children}
    </a>
  );
}

function Stars({ size = 14, label = '5 out of 5 stars' }) {
  return (
    <span className="stars" role="img" aria-label={label}>
      {[0, 1, 2, 3, 4].map((index) => (
        <Star key={index} size={size} strokeWidth={0} fill="currentColor" aria-hidden="true" />
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Top bar and header                                                  */
/* ------------------------------------------------------------------ */

function TopBar() {
  return (
    <div className="topbar" aria-label="Brightside highlights">
      <div className="marquee" aria-hidden="true">
        {[0, 1].map((group) => (
          <div className="marquee-group" key={group}>
            {MARQUEE_ITEMS.map((item) => (
              <span key={item}>
                <Sparkles size={13} />
                {item}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function SiteHeader({ menuOpen, setMenuOpen, navigate, currentPath }) {
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Brand
          href="/"
          onClick={(event) => {
            event.preventDefault();
            closeMenu();
            navigate('/');
          }}
        />

        <nav className="desktop-nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <PageLink
              key={item.to}
              to={item.to}
              navigate={navigate}
              onClick={closeMenu}
              aria-current={currentPath === item.to ? 'page' : undefined}
            >
              {item.label}
            </PageLink>
          ))}
        </nav>

        <div className="header-actions">
          <a className="header-phone" href={BUSINESS.phoneHref}>
            <Phone size={16} aria-hidden="true" />
            {BUSINESS.phone}
          </a>
          <PageLink className="btn btn-primary btn-sm header-cta" to="/quote" navigate={navigate} onClick={closeMenu}>
            Get my price
            <ArrowUpRight size={16} aria-hidden="true" />
          </PageLink>
          <button
            type="button"
            className="menu-btn"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div className="mobile-menu" id="mobile-menu">
          <nav className="container" aria-label="Mobile navigation">
            {MOBILE_NAV_ITEMS.map((item) => (
              <PageLink
                key={item.to}
                to={item.to}
                navigate={navigate}
                onClick={closeMenu}
                aria-current={currentPath === item.to ? 'page' : undefined}
              >
                {item.label}
              </PageLink>
            ))}
            <div className="mobile-menu-actions">
              <PageLink className="btn btn-primary btn-block" to="/quote" navigate={navigate} onClick={closeMenu}>
                Get my instant price
                <ArrowRight size={17} aria-hidden="true" />
              </PageLink>
              <a className="btn btn-outline btn-block" href={BUSINESS.phoneHref}>
                <Phone size={16} aria-hidden="true" />
                {BUSINESS.phone}
              </a>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Hero and trust strip                                                */
/* ------------------------------------------------------------------ */

function Hero({ navigate }) {
  return (
    <section className="hero" id="top">
      <div className="container hero-grid">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            {BUSINESS.serviceArea}’s feel-good cleaning crew
          </p>
          <h1>
            Come home to <em>spotless.</em>
            <br />
            Leave the mess to us.
          </h1>
          <p className="hero-lead">
            Professional cleaning for homes, offices, shops and every kind of business. Build your clean, see your
            price right now, and book in minutes.
          </p>
          <div className="hero-actions">
            <PageLink className="btn btn-primary btn-lg" to="/quote" navigate={navigate}>
              Get my instant price
              <ArrowRight size={19} aria-hidden="true" />
            </PageLink>
            <PageLink className="btn btn-outline btn-lg" to="/how-it-works" navigate={navigate}>
              See how it works
            </PageLink>
          </div>

          <div className="hero-proof">
            <div className="proof-rating">
              <div className="avatar-stack" aria-hidden="true">
                <span className="avatar avatar-1">MR</span>
                <span className="avatar avatar-2">DK</span>
                <span className="avatar avatar-3">SM</span>
              </div>
              <div>
                <Stars />
                <p>
                  <strong>4.9</strong> from {BUSINESS.reviewCount} happy spaces
                </p>
              </div>
            </div>
            <span className="proof-divider" aria-hidden="true" />
            <div className="proof-trust">
              <ShieldCheck size={24} aria-hidden="true" />
              <p>
                <strong>Insured &amp; bonded</strong>
                <span>Background-checked crew</span>
              </p>
            </div>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-image-wrap">
            <img
              src="/images/hero.jpg"
              alt="A cleaning professional in a forest-green apron wiping a side table in a bright, sunlit living room."
              width="880"
              height="1184"
              fetchPriority="high"
            />
          </div>

          <div className="hero-float hero-float-guarantee">
            <span className="float-icon" aria-hidden="true">
              <Sparkles size={18} />
            </span>
            <div>
              <strong>Spotless, guaranteed</strong>
              <span>Not happy? We come back free.</span>
            </div>
          </div>

          <div className="hero-quote-card">
            <div className="mini-quote-head">
              <span className="mini-label">
                <span className="live-dot" aria-hidden="true" />
                Instant quote
              </span>
              <span className="mini-chip">Live</span>
            </div>
            <p className="mini-title">
              {CLEAN_TYPES[SAMPLE_QUOTE.selection.cleanType].label} · {SIZE_BANDS[SAMPLE_QUOTE.selection.size].label}
            </p>
            <div className="mini-price-row">
              <span>Your price</span>
              <strong>{formatMoney(SAMPLE_QUOTE.totalCents)}</strong>
            </div>
            <div className="mini-foot">
              <span>Taxes in · Locked for 14 days</span>
              <CircleCheck size={17} aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TrustStrip() {
  return (
    <section className="trust-strip" aria-label="Businesses that trust Brightside">
      <div className="container trust-inner">
        <p>Trusted by teams at</p>
        <div className="trust-logos">
          <span className="logo-northlane">
            northlane<span>.</span>
          </span>
          <span className="logo-bloom">bloom &amp; co.</span>
          <span className="logo-harbor">HARBOR DENTAL</span>
          <span className="logo-juniper">Juniper Cafés</span>
          <span className="logo-fieldwork">FIELDWORK</span>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Services                                                            */
/* ------------------------------------------------------------------ */

function Services({ onChooseSpace }) {
  return (
    <section className="section services-section" id="services">
      <div className="container">
        <div className="services-head">
          <div>
            <p className="eyebrow">What we clean</p>
            <h2 className="section-title">
              One crew for every <em>kind</em> of clean.
            </h2>
          </div>
          <p className="section-lead">
            Homes, offices, shops, clinics, cafés — if it needs a refresh, we have a rate for it. Pick your space and
            get a real price in about a minute.
          </p>
        </div>

        <div className="services-grid">
          {SERVICES.map(({ id, title, desc, icon: Icon, tone, action }) => (
            <article className={`service-card tone-${tone}`} key={id}>
              <div className="service-top">
                <span className="service-icon" aria-hidden="true">
                  <Icon size={24} strokeWidth={1.8} />
                </span>
                <span className="service-price">
                  From <strong>${serviceStartingPrice(id)}</strong>
                </span>
              </div>
              <h3>{title}</h3>
              <p>{desc}</p>
              <button type="button" className="text-link" onClick={() => onChooseSpace(id)}>
                {action}
                <ArrowUpRight size={17} aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Quote section                                                       */
/* ------------------------------------------------------------------ */

function QuoteSection({ onBook, spaceRequest, cancelledRef, onReturnToBooking, onDismissCancel }) {
  return (
    <section className="section quote-section" id="quote">
      <div className="container">
        <div className="quote-head">
          <div>
            <p className="eyebrow eyebrow-light">Instant quote</p>
            <h2 className="section-title section-title-light">
              Your price, right now.
              <br />
              <em>No phone tag.</em>
            </h2>
          </div>
          <p className="section-lead section-lead-light">
            Answer five quick questions and watch your price update live. No email needed to see it, and no hidden
            fees at the end.
          </p>
        </div>

        {cancelledRef ? (
          <div className="notice-banner" role="status">
            <CalendarDays size={18} aria-hidden="true" />
            <p>
              Card payment was cancelled. Booking <strong>{cancelledRef}</strong> is saved — you can finish payment or
              pick another method.
            </p>
            <button type="button" className="btn btn-dark btn-sm" onClick={onReturnToBooking}>
              Return to booking
            </button>
            <button type="button" className="icon-btn icon-btn-light" aria-label="Dismiss notice" onClick={onDismissCancel}>
              <X size={17} />
            </button>
          </div>
        ) : null}

        <QuoteBuilder onBook={onBook} request={spaceRequest} />

        <div className="quote-assurance">
          <span>
            <Check size={15} aria-hidden="true" /> Taxes included
          </span>
          <span>
            <Check size={15} aria-hidden="true" /> All supplies included
          </span>
          <span>
            <Check size={15} aria-hidden="true" /> Free cancellation up to 24 hours before
          </span>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* How it works                                                        */
/* ------------------------------------------------------------------ */

function HowItWorks({ navigate }) {
  return (
    <section className="section how-section" id="how">
      <div className="container how-grid">
        <div className="how-visual">
          <div className="how-image-wrap">
            <img
              src="/images/pledge.jpg"
              alt="Gloved hands wiping a light oak counter with a cream cloth beside an amber spray bottle."
              width="1184"
              height="880"
            />
          </div>
          <div className="promise-card">
            <span className="promise-icon" aria-hidden="true">
              <BadgeCheck size={24} />
            </span>
            <div>
              <strong>The Brightside promise</strong>
              <p>
                If it is not spotless, tell us within 48 hours. We will come back and make it right, free.
              </p>
            </div>
          </div>
        </div>

        <div className="how-copy">
          <p className="eyebrow">How it works</p>
          <h2 className="section-title">
            From messy to marvelous in <em>three</em> easy steps.
          </h2>
          <ol className="steps-list">
            {STEPS.map((step) => (
              <li key={step.number}>
                <span className="how-num" aria-hidden="true">
                  {step.number}
                </span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <PageLink className="btn btn-primary" to="/quote" navigate={navigate}>
            Start my instant quote
            <ArrowRight size={18} aria-hidden="true" />
          </PageLink>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Reviews                                                             */
/* ------------------------------------------------------------------ */

function Reviews() {
  return (
    <section className="section reviews-section" id="reviews">
      <div className="container">
        <div className="reviews-head">
          <div>
            <p className="eyebrow">Kind words</p>
            <h2 className="section-title">
              Loved by people who notice the <em>details.</em>
            </h2>
          </div>
          <div className="rating-card">
            <strong>4.9</strong>
            <div>
              <Stars size={16} label="4.9 out of 5 stars" />
              <span>from {BUSINESS.reviewCount} reviews across the GTA</span>
            </div>
          </div>
        </div>

        <div className="reviews-grid">
          {REVIEWS.map((review) => (
            <figure className={`review-card review-${review.tone}`} key={review.name}>
              <Stars size={15} />
              <blockquote>“{review.quote}”</blockquote>
              <figcaption>
                <span className={`review-avatar avatar-${review.tone}`} aria-hidden="true">
                  {review.initials}
                </span>
                <div>
                  <strong>{review.name}</strong>
                  <span>{review.role}</span>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

function Payments({ config }) {
  const { cardMode, businessEmail } = config;
  return (
    <section className="section payments-section" id="payments">
      <div className="container">
        <div className="section-heading-center">
          <p className="eyebrow">Pay your way</p>
          <h2 className="section-title">
            Three easy ways to pay. <em>Zero</em> surprises.
          </h2>
          <p className="section-lead">
            Your quote already includes taxes and all supplies. Pick the payment method that suits you at checkout.
          </p>
        </div>

        <div className="payments-grid">
          <article className="pay-card">
            <div className="pay-card-top">
              <span className="pay-card-icon pay-cash" aria-hidden="true">
                <Banknote size={25} strokeWidth={1.8} />
              </span>
              <span className="pay-tag">In person</span>
            </div>
            <h3>Cash</h3>
            <p>Pay your cleaner when the job is done. No card needed to book, and no deposit to worry about.</p>
            <ul>
              <li>
                <Check size={15} aria-hidden="true" /> Reserve online in minutes
              </li>
              <li>
                <Check size={15} aria-hidden="true" /> Pay the exact quoted amount on the day
              </li>
            </ul>
          </article>

          <article className="pay-card pay-card-featured">
            <div className="pay-card-top">
              <span className="pay-card-icon pay-etransfer" aria-hidden="true">
                <Send size={25} strokeWidth={1.8} />
              </span>
              <span className="pay-tag pay-tag-green">Auto-deposit</span>
            </div>
            <h3>Interac e-Transfer by email</h3>
            <p>
              Send payment from your bank app to <strong className="inline-email">{businessEmail}</strong>. Auto-deposit
              is on, so no security question or password is needed.
            </p>
            <ul>
              <li>
                <Check size={15} aria-hidden="true" /> Use your booking code as the message
              </li>
              <li>
                <Check size={15} aria-hidden="true" /> Most transfers land in seconds
              </li>
            </ul>
          </article>

          <article className="pay-card">
            <div className="pay-card-top">
              <span className="pay-card-icon pay-card-debit" aria-hidden="true">
                <CreditCard size={25} strokeWidth={1.8} />
              </span>
              <span className="pay-tag">Fastest</span>
            </div>
            <h3>Debit or credit card</h3>
            <p>Pay securely online with Visa, Mastercard, American Express or debit. You will finish on a protected checkout page.</p>
            <ul>
              <li>
                <Check size={15} aria-hidden="true" /> Instant payment confirmation
              </li>
              <li>
                <Check size={15} aria-hidden="true" /> We never see or store your full card number
              </li>
            </ul>
          </article>
        </div>

        <p className="payments-note">
          {cardMode === 'stripe' ? (
            <>
              <Lock size={15} aria-hidden="true" />
              Card payments are encrypted and processed by Stripe. Cash and e-Transfer work exactly as described.
            </>
          ) : (
            <>
              <FlaskConical size={15} aria-hidden="true" />
              Card checkout is in test mode until Stripe is connected. Cash and e-Transfer work as normal.
            </>
          )}
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ, CTA, footer                                                    */
/* ------------------------------------------------------------------ */

function Faq({ navigate }) {
  return (
    <section className="section faq-section" id="faq">
      <div className="container faq-grid">
        <div className="faq-intro">
          <p className="eyebrow">Good to know</p>
          <h2 className="section-title">
            Questions? We have <em>answers.</em>
          </h2>
          <p className="section-lead">
            Still unsure about something? Call us at <a href={BUSINESS.phoneHref}>{BUSINESS.phone}</a>, email{' '}
            <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>, or{' '}
            <PageLink to="/contact" navigate={navigate}>
              send us a message
            </PageLink>
            . A real person answers.
          </p>
          <div className="faq-mini-card">
            <Clock size={20} aria-hidden="true" />
            <div>
              <strong>Open {BUSINESS.hours}</strong>
              <span>Cleaning across {BUSINESS.serviceArea}</span>
            </div>
          </div>
        </div>

        <div className="faq-list">
          {FAQS.map((item) => (
            <details className="faq-item" key={item.q}>
              <summary>
                <span>{item.q}</span>
                <ChevronDown size={20} aria-hidden="true" />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta({ navigate }) {
  return (
    <section className="final-cta">
      <div className="container">
        <div className="cta-card">
          <Sparkles className="cta-decor cta-decor-one" size={120} strokeWidth={1} aria-hidden="true" />
          <Sparkles className="cta-decor cta-decor-two" size={64} strokeWidth={1} aria-hidden="true" />
          <div className="cta-copy">
            <p className="eyebrow eyebrow-light">Ready for a fresh start?</p>
            <h2>
              Your spotless space is <em>one quote</em> away.
            </h2>
            <p>See your exact price in about a minute. No calls, no email, no pressure.</p>
          </div>
          <PageLink className="btn btn-lime btn-lg cta-btn" to="/quote" navigate={navigate}>
            Get my instant price
            <ArrowRight size={19} aria-hidden="true" />
          </PageLink>
        </div>
      </div>
    </section>
  );
}

function SiteFooter({ navigate, onChooseSpace }) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Brand
            href="/"
            light
            onClick={(event) => {
              event.preventDefault();
              navigate('/');
            }}
          />
          <p>
            Thoughtful, reliable cleaning for homes, offices, shops and every kind of business across{' '}
            {BUSINESS.serviceArea}.
          </p>
          <div className="footer-rating">
            <Stars size={14} />
            <span>4.9 from {BUSINESS.reviewCount} reviews</span>
          </div>
        </div>

        <div className="footer-col">
          <h3>Explore</h3>
          <PageLink to="/services" navigate={navigate}>
            Services
          </PageLink>
          <PageLink to="/quote" navigate={navigate}>
            Instant quote
          </PageLink>
          <PageLink to="/how-it-works" navigate={navigate}>
            How it works
          </PageLink>
          <PageLink to="/payments" navigate={navigate}>
            Payment options
          </PageLink>
          <PageLink to="/reviews" navigate={navigate}>
            Reviews
          </PageLink>
          <PageLink to="/faq" navigate={navigate}>
            FAQ
          </PageLink>
          <PageLink to="/contact" navigate={navigate}>
            Contact
          </PageLink>
        </div>

        <div className="footer-col">
          <h3>What we clean</h3>
          <button type="button" onClick={() => onChooseSpace('home')}>
            Home cleaning
          </button>
          <button type="button" onClick={() => onChooseSpace('office')}>
            Office cleaning
          </button>
          <button type="button" onClick={() => onChooseSpace('shop')}>
            Shop &amp; retail cleaning
          </button>
          <button type="button" onClick={() => onChooseSpace('business')}>
            Commercial cleaning
          </button>
          <button type="button" onClick={() => onChooseSpace('other')}>
            Everything else
          </button>
        </div>

        <div className="footer-col footer-contact">
          <h3>Get in touch</h3>
          <a href={BUSINESS.phoneHref}>
            <Phone size={16} aria-hidden="true" />
            {BUSINESS.phone}
          </a>
          <a href={`mailto:${BUSINESS.email}`}>
            <Mail size={16} aria-hidden="true" />
            {BUSINESS.email}
          </a>
          <PageLink to="/contact" navigate={navigate}>
            <Send size={16} aria-hidden="true" />
            Send a message
          </PageLink>
          <span>
            <MapPin size={16} aria-hidden="true" />
            {BUSINESS.serviceArea}
          </span>
          <span>
            <Clock size={16} aria-hidden="true" />
            {BUSINESS.hours}
          </span>
          <PageLink to="/admin" navigate={navigate} className="footer-owner-link">
            <Lock size={13} aria-hidden="true" />
            Owner login
          </PageLink>
        </div>
      </div>

      <div className="container footer-bottom">
        <p>
          © {new Date().getFullYear()} {BUSINESS.legalName}. Proudly Canadian · Prices in CAD.
        </p>
        <div className="footer-pay">
          <span>Cash</span>
          <span>Interac e-Transfer</span>
          <span>Visa</span>
          <span>Mastercard</span>
          <span>Amex</span>
          <span>Debit</span>
        </div>
      </div>
    </footer>
  );
}

function SiteLayout({ navigate, currentPath, onChooseSpace, children }) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [currentPath]);

  return (
    <div className="site-shell" id="top">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <TopBar />
      <SiteHeader menuOpen={menuOpen} setMenuOpen={setMenuOpen} navigate={navigate} currentPath={currentPath} />
      <main id="main">{children}</main>
      <SiteFooter navigate={navigate} onChooseSpace={onChooseSpace} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pages                                                               */
/* ------------------------------------------------------------------ */

function HomePage({ navigate, onChooseSpace }) {
  return (
    <>
      <Hero navigate={navigate} />
      <TrustStrip />
      <Services onChooseSpace={onChooseSpace} />
      <FinalCta navigate={navigate} />
    </>
  );
}

function ServicesPage({ navigate, onChooseSpace }) {
  return (
    <>
      <Services onChooseSpace={onChooseSpace} />
      <FinalCta navigate={navigate} />
    </>
  );
}

function QuotePage({ config, navigate, initialSearch }) {
  const [bookingQuote, setBookingQuote] = useState(null);
  const [cancelDismissed, setCancelDismissed] = useState(false);

  useEffect(() => {
    setCancelDismissed(false);
  }, [initialSearch]);

  const params = new URLSearchParams(initialSearch);
  const cancelledRef =
    !cancelDismissed && params.get('cancelled') === '1' && params.get('booking')
      ? params.get('booking').toUpperCase()
      : '';
  const spaceParam = params.get('space');
  const spaceRequest =
    spaceParam && SPACE_TYPES[spaceParam] ? { spaceType: spaceParam, nonce: initialSearch } : null;

  return (
    <>
      <QuoteSection
        onBook={setBookingQuote}
        spaceRequest={spaceRequest}
        cancelledRef={cancelledRef}
        onReturnToBooking={() => navigate(`/booking/${encodeURIComponent(cancelledRef)}`)}
        onDismissCancel={() => {
          setCancelDismissed(true);
          navigate('/quote');
        }}
      />

      {bookingQuote ? (
        <BookingModal
          quote={bookingQuote}
          config={config}
          onClose={() => setBookingQuote(null)}
          onBooked={(ref) => {
            setBookingQuote(null);
            navigate(`/booking/${encodeURIComponent(ref)}`);
          }}
        />
      ) : null}
    </>
  );
}

function HowItWorksPage({ navigate }) {
  return (
    <>
      <HowItWorks navigate={navigate} />
      <FinalCta navigate={navigate} />
    </>
  );
}

function PaymentsPage({ config, navigate }) {
  return (
    <>
      <Payments config={config} />
      <FinalCta navigate={navigate} />
    </>
  );
}

function ReviewsPage({ navigate }) {
  return (
    <>
      <Reviews />
      <FinalCta navigate={navigate} />
    </>
  );
}

function FaqPage({ navigate }) {
  return (
    <>
      <Faq navigate={navigate} />
      <FinalCta navigate={navigate} />
    </>
  );
}

function ContactPage({ config, navigate }) {
  const businessEmail = config?.businessEmail || BUSINESS.email;
  const [form, setForm] = useState(EMPTY_CONTACT_FORM);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [sentName, setSentName] = useState('');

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
    setSubmitting(true);
    setServerError('');
    setErrors({});

    try {
      const data = await requestJson('/api/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setSentName(form.name.trim());
      setResult(data);
      setForm(EMPTY_CONTACT_FORM);
    } catch (error) {
      setErrors(error.fields || {});
      setServerError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const firstName = sentName ? sentName.split(/\s+/)[0] : '';

  return (
    <section className="section contact-section">
      <div className="container contact-grid">
        <div className="contact-intro">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Contact us
          </p>
          <h1 className="section-title">
            Tell us what you need <em>cleaned.</em>
          </h1>
          <p className="section-lead">
            Questions, a custom job, or a space that does not fit the quote builder? Send a message and a real person
            will get back to you.
          </p>

          <div className="contact-methods">
            <a className="contact-method" href={BUSINESS.phoneHref}>
              <span className="contact-method-icon contact-icon-phone" aria-hidden="true">
                <Phone size={20} />
              </span>
              <span>
                <small>Call or text</small>
                <strong>{BUSINESS.phone}</strong>
              </span>
            </a>
            <a className="contact-method" href={`mailto:${businessEmail}`}>
              <span className="contact-method-icon contact-icon-email" aria-hidden="true">
                <Mail size={20} />
              </span>
              <span>
                <small>Email</small>
                <strong>{businessEmail}</strong>
              </span>
            </a>
            <div className="contact-method contact-method-static">
              <span className="contact-method-icon contact-icon-area" aria-hidden="true">
                <MapPin size={20} />
              </span>
              <span>
                <small>Service area</small>
                <strong>{BUSINESS.serviceArea}</strong>
              </span>
            </div>
            <div className="contact-method contact-method-static">
              <span className="contact-method-icon contact-icon-hours" aria-hidden="true">
                <Clock size={20} />
              </span>
              <span>
                <small>Open</small>
                <strong>{BUSINESS.hours}</strong>
              </span>
            </div>
          </div>

          <div className="contact-quote-card">
            <div>
              <strong>Need a price right now?</strong>
              <p>The instant quote takes about a minute and needs no email.</p>
            </div>
            <PageLink to="/quote" navigate={navigate} className="btn btn-primary btn-sm">
              Get a quote
              <ArrowRight size={16} aria-hidden="true" />
            </PageLink>
          </div>
        </div>

        <div className="contact-form-card">
          {result ? (
            <div className="contact-success" role="status">
              <span className="contact-success-icon" aria-hidden="true">
                <CircleCheck size={30} />
              </span>
              <h2>Thanks{firstName ? `, ${firstName}` : ''}! Your message is in.</h2>
              <p>
                {result.delivered
                  ? 'We sent your message to our team. We will reply within one business day.'
                  : `Your message was saved. For urgent requests, please call us at ${BUSINESS.phone}.`}
              </p>
              {result.reference ? (
                <p className="contact-ref">
                  Your reference: <strong>{result.reference}</strong>
                </p>
              ) : null}
              <div className="contact-success-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setResult(null);
                    setSentName('');
                  }}
                >
                  Send another message
                </button>
                <PageLink to="/quote" navigate={navigate} className="btn btn-outline">
                  Get an instant quote
                  <ArrowRight size={16} aria-hidden="true" />
                </PageLink>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="contact-form-head">
                <p className="modal-eyebrow">Send a message</p>
                <h2>How can we help?</h2>
                <p>Pick the details that fit your space. Fields marked * are required.</p>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="contact-name">Full name *</label>
                  <input
                    id="contact-name"
                    name="name"
                    autoComplete="name"
                    placeholder="Alex Morgan"
                    value={form.name}
                    onChange={(event) => update('name', event.target.value)}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'contact-err-name' : undefined}
                  />
                  {errors.name ? (
                    <span className="field-error" id="contact-err-name">
                      {errors.name}
                    </span>
                  ) : null}
                </div>

                <div className="field">
                  <label htmlFor="contact-email">Email *</label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="alex@example.com"
                    value={form.email}
                    onChange={(event) => update('email', event.target.value)}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'contact-err-email' : undefined}
                  />
                  {errors.email ? (
                    <span className="field-error" id="contact-err-email">
                      {errors.email}
                    </span>
                  ) : null}
                </div>

                <div className="field">
                  <label htmlFor="contact-phone">Phone (optional)</label>
                  <input
                    id="contact-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="(416) 555-0123"
                    value={form.phone}
                    onChange={(event) => update('phone', event.target.value)}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={errors.phone ? 'contact-err-phone' : undefined}
                  />
                  {errors.phone ? (
                    <span className="field-error" id="contact-err-phone">
                      {errors.phone}
                    </span>
                  ) : null}
                </div>

                <div className="field">
                  <label htmlFor="contact-reply">Preferred reply</label>
                  <select
                    id="contact-reply"
                    name="preferredContact"
                    value={form.preferredContact}
                    onChange={(event) => update('preferredContact', event.target.value)}
                    aria-invalid={Boolean(errors.preferredContact)}
                  >
                    {CONTACT_METHODS.map((method) => (
                      <option key={method.id} value={method.id}>
                        {method.label}
                      </option>
                    ))}
                  </select>
                  {errors.preferredContact ? <span className="field-error">{errors.preferredContact}</span> : null}
                </div>

                <div className="field">
                  <label htmlFor="contact-topic">What do you need? *</label>
                  <select
                    id="contact-topic"
                    name="topic"
                    value={form.topic}
                    onChange={(event) => update('topic', event.target.value)}
                    aria-invalid={Boolean(errors.topic)}
                  >
                    {CONTACT_TOPICS.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.label}
                      </option>
                    ))}
                  </select>
                  {errors.topic ? <span className="field-error">{errors.topic}</span> : null}
                </div>

                <div className="field">
                  <label htmlFor="contact-frequency">How often?</label>
                  <select
                    id="contact-frequency"
                    name="frequency"
                    value={form.frequency}
                    onChange={(event) => update('frequency', event.target.value)}
                  >
                    {CONTACT_FREQUENCIES.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="contact-size">Space size</label>
                  <select
                    id="contact-size"
                    name="spaceSize"
                    value={form.spaceSize}
                    onChange={(event) => update('spaceSize', event.target.value)}
                  >
                    {CONTACT_SIZES.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="contact-timeline">When do you need it?</label>
                  <select
                    id="contact-timeline"
                    name="timeline"
                    value={form.timeline}
                    onChange={(event) => update('timeline', event.target.value)}
                  >
                    {CONTACT_TIMELINES.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field field-full">
                  <label htmlFor="contact-message">Tell us about the job *</label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={5}
                    maxLength={1500}
                    placeholder="Rooms, condition, special requests, parking, pets…"
                    value={form.message}
                    onChange={(event) => update('message', event.target.value)}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? 'contact-err-message' : undefined}
                  />
                  {errors.message ? (
                    <span className="field-error" id="contact-err-message">
                      {errors.message}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="contact-honeypot" aria-hidden="true">
                <label htmlFor="contact-website">Leave this field empty</label>
                <input
                  id="contact-website"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.website}
                  onChange={(event) => update('website', event.target.value)}
                />
              </div>

              {serverError ? (
                <div className="form-error" role="alert">
                  <CircleAlert size={17} aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              ) : null}

              <button type="submit" className="btn btn-primary btn-block contact-submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <LoaderCircle size={18} className="spin" aria-hidden="true" />
                    Sending…
                  </>
                ) : (
                  <>
                    Send message
                    <Send size={17} aria-hidden="true" />
                  </>
                )}
              </button>
              <p className="contact-fine">
                We usually reply within one business day. Your details are only used to answer your message.
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

function NotFoundPage({ navigate }) {
  return (
    <section className="section not-found-section">
      <div className="container">
        <div className="not-found-card">
          <p className="eyebrow">Page not found</p>
          <h1 className="section-title">
            We could not find that <em>page.</em>
          </h1>
          <p className="section-lead">
            The link may be old, or the page may have moved. Head back home or get an instant quote.
          </p>
          <div className="hero-actions">
            <PageLink to="/" navigate={navigate} className="btn btn-primary">
              Back to home
            </PageLink>
            <PageLink to="/quote" navigate={navigate} className="btn btn-outline">
              Get an instant quote
              <ArrowRight size={17} aria-hidden="true" />
            </PageLink>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

function readLocation() {
  return { pathname: window.location.pathname, search: window.location.search };
}

export default function App() {
  const [location, setLocation] = useState(readLocation);
  const [config, setConfig] = useState(null);

  useEffect(() => {
    let active = true;
    requestJson('/api/config')
      .then((data) => {
        if (active) setConfig(data);
      })
      .catch(() => {
        if (active) setConfig(FALLBACK_CONFIG);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onPopState = () => setLocation(readLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to) => {
    window.history.pushState({}, '', to);
    setLocation(readLocation());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const path = normalizePath(location.pathname);
  const params = new URLSearchParams(location.search);

  let routePath = path;
  if (routePath === '/' && params.get('cancelled') === '1' && params.get('booking')) {
    routePath = '/quote';
  }

  useEffect(() => {
    let title = PAGE_META[routePath]?.title || PAGE_META['/'].title;
    if (path.startsWith('/booking/')) title = 'Your booking — Brightside Cleaning Co.';
    if (path === '/demo-checkout') title = 'Checkout — Brightside Cleaning Co.';
    document.title = title;
  }, [path, routePath]);

  if (path === '/admin') {
    return <AdminPanel navigate={navigate} />;
  }

  if (path.startsWith('/booking/')) {
    const ref = decodeURIComponent(path.split('/')[2] || '').toUpperCase();
    return <BookingPage refCode={ref} navigate={navigate} initialPaid={params.get('paid') === '1'} />;
  }

  if (path === '/demo-checkout') {
    return <DemoCheckout refCode={(params.get('ref') || '').toUpperCase()} navigate={navigate} />;
  }

  const payConfig = config || FALLBACK_CONFIG;
  const chooseSpace = (spaceType) => navigate(`/quote?space=${encodeURIComponent(spaceType)}`);

  let content;
  switch (routePath) {
    case '/':
      content = <HomePage navigate={navigate} onChooseSpace={chooseSpace} />;
      break;
    case '/services':
      content = <ServicesPage navigate={navigate} onChooseSpace={chooseSpace} />;
      break;
    case '/quote':
      content = <QuotePage config={payConfig} navigate={navigate} initialSearch={location.search} />;
      break;
    case '/how-it-works':
      content = <HowItWorksPage navigate={navigate} />;
      break;
    case '/payments':
      content = <PaymentsPage config={payConfig} navigate={navigate} />;
      break;
    case '/reviews':
      content = <ReviewsPage navigate={navigate} />;
      break;
    case '/faq':
      content = <FaqPage navigate={navigate} />;
      break;
    case '/contact':
      content = <ContactPage config={payConfig} navigate={navigate} />;
      break;
    default:
      content = <NotFoundPage navigate={navigate} />;
  }

  return (
    <SiteLayout navigate={navigate} currentPath={routePath} onChooseSpace={chooseSpace}>
      {content}
    </SiteLayout>
  );
}
