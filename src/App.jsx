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
  CircleCheck,
  Clock,
  CreditCard,
  FlaskConical,
  House,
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
import { BUSINESS } from '../shared/business.js';
import {
  CLEAN_TYPES,
  DEFAULT_SELECTION,
  SIZE_BANDS,
  calculateQuote,
  formatMoney,
  serviceStartingPrice,
} from '../shared/pricing.js';
import { requestJson } from './lib/api.js';

const FALLBACK_CONFIG = { businessEmail: BUSINESS.email, autoDeposit: true, cardMode: 'demo' };
const SAMPLE_QUOTE = calculateQuote(DEFAULT_SELECTION);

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
/* Hero                                                                */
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

function SiteHeader({ menuOpen, setMenuOpen }) {
  const closeMenu = () => setMenuOpen(false);
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Brand href="#top" onClick={closeMenu} />

        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#services">Services</a>
          <a href="#quote">Instant quote</a>
          <a href="#how">How it works</a>
          <a href="#payments">Payments</a>
          <a href="#reviews">Reviews</a>
        </nav>

        <div className="header-actions">
          <a className="header-phone" href={BUSINESS.phoneHref}>
            <Phone size={16} aria-hidden="true" />
            {BUSINESS.phone}
          </a>
          <a className="btn btn-primary btn-sm header-cta" href="#quote" onClick={closeMenu}>
            Get my price
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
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
            <a href="#services" onClick={closeMenu}>
              Services
            </a>
            <a href="#quote" onClick={closeMenu}>
              Instant quote
            </a>
            <a href="#how" onClick={closeMenu}>
              How it works
            </a>
            <a href="#payments" onClick={closeMenu}>
              Payments
            </a>
            <a href="#reviews" onClick={closeMenu}>
              Reviews
            </a>
            <a href="#faq" onClick={closeMenu}>
              FAQ
            </a>
            <div className="mobile-menu-actions">
              <a className="btn btn-primary btn-block" href="#quote" onClick={closeMenu}>
                Get my instant price
                <ArrowRight size={17} aria-hidden="true" />
              </a>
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

function Hero() {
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
            <a className="btn btn-primary btn-lg" href="#quote">
              Get my instant price
              <ArrowRight size={19} aria-hidden="true" />
            </a>
            <a className="btn btn-outline btn-lg" href="#how">
              See how it works
            </a>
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

function HowItWorks() {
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
          <a className="btn btn-primary" href="#quote">
            Start my instant quote
            <ArrowRight size={18} aria-hidden="true" />
          </a>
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

function Faq() {
  return (
    <section className="section faq-section" id="faq">
      <div className="container faq-grid">
        <div className="faq-intro">
          <p className="eyebrow">Good to know</p>
          <h2 className="section-title">
            Questions? We have <em>answers.</em>
          </h2>
          <p className="section-lead">
            Still unsure about something? Call us at <a href={BUSINESS.phoneHref}>{BUSINESS.phone}</a> or email{' '}
            <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>. A real person answers.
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

function FinalCta() {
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
          <a className="btn btn-lime btn-lg cta-btn" href="#quote">
            Get my instant price
            <ArrowRight size={19} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

function SiteFooter({ onChooseSpace }) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Brand href="#top" light />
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
          <a href="#services">Services</a>
          <a href="#quote">Instant quote</a>
          <a href="#how">How it works</a>
          <a href="#payments">Payment options</a>
          <a href="#faq">FAQ</a>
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
          <span>
            <MapPin size={16} aria-hidden="true" />
            {BUSINESS.serviceArea}
          </span>
          <span>
            <Clock size={16} aria-hidden="true" />
            {BUSINESS.hours}
          </span>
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

/* ------------------------------------------------------------------ */
/* Landing page                                                        */
/* ------------------------------------------------------------------ */

function HomePage({ config, navigate, initialSearch }) {
  const payConfig = config || FALLBACK_CONFIG;
  const [menuOpen, setMenuOpen] = useState(false);
  const [bookingQuote, setBookingQuote] = useState(null);
  const [spaceRequest, setSpaceRequest] = useState(null);
  const [cancelledRef, setCancelledRef] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(initialSearch);
    if (params.get('cancelled') === '1' && params.get('booking')) {
      setCancelledRef(params.get('booking').toUpperCase());
    }
  }, [initialSearch]);

  const chooseSpace = (spaceType) => {
    setSpaceRequest({ spaceType, nonce: Date.now() });
    setMenuOpen(false);
    window.requestAnimationFrame(() => {
      document.getElementById('quote')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <div className="site-shell" id="top">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <TopBar />
      <SiteHeader menuOpen={menuOpen} setMenuOpen={setMenuOpen} />

      <main id="main">
        <Hero />
        <TrustStrip />
        <Services onChooseSpace={chooseSpace} />
        <QuoteSection
          onBook={setBookingQuote}
          spaceRequest={spaceRequest}
          cancelledRef={cancelledRef}
          onReturnToBooking={() => navigate(`/booking/${encodeURIComponent(cancelledRef)}`)}
          onDismissCancel={() => setCancelledRef('')}
        />
        <HowItWorks />
        <Reviews />
        <Payments config={payConfig} />
        <Faq />
        <FinalCta />
      </main>

      <SiteFooter
        onChooseSpace={(spaceType) => {
          chooseSpace(spaceType);
        }}
      />

      {bookingQuote ? (
        <BookingModal
          quote={bookingQuote}
          config={payConfig}
          onClose={() => setBookingQuote(null)}
          onBooked={(ref) => {
            setBookingQuote(null);
            navigate(`/booking/${encodeURIComponent(ref)}`);
          }}
        />
      ) : null}
    </div>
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

  const path = location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(location.search);

  if (path.startsWith('/booking/')) {
    const ref = decodeURIComponent(path.split('/')[2] || '').toUpperCase();
    return <BookingPage refCode={ref} navigate={navigate} initialPaid={params.get('paid') === '1'} />;
  }

  if (path === '/demo-checkout') {
    return <DemoCheckout refCode={(params.get('ref') || '').toUpperCase()} navigate={navigate} />;
  }

  return <HomePage config={config} navigate={navigate} initialSearch={location.search} />;
}
