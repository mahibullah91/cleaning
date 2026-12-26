import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  House,
  Send,
  Shapes,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import {
  CLEAN_TYPES,
  DEFAULT_SELECTION,
  EXTRAS,
  FREQUENCIES,
  SIZE_BANDS,
  SPACE_TYPES,
  calculateQuote,
  formatMoney,
} from '../../shared/pricing.js';

const SPACE_OPTIONS = [
  { id: 'home', icon: House, sub: 'Houses & condos' },
  { id: 'office', icon: Building2, sub: 'Teams & studios' },
  { id: 'shop', icon: Store, sub: 'Boutiques & cafés' },
  { id: 'business', icon: Briefcase, sub: 'Clinics & warehouses' },
  { id: 'other', icon: Shapes, sub: 'Anything else' },
];

function StepHeading({ number, title, hint }) {
  return (
    <div className="step-head">
      <span className="step-num" aria-hidden="true">
        {number}
      </span>
      <div>
        <h3>{title}</h3>
        {hint ? <p className="step-hint">{hint}</p> : null}
      </div>
    </div>
  );
}

export default function QuoteBuilder({ onBook, request }) {
  const [selection, setSelection] = useState(DEFAULT_SELECTION);
  const quote = useMemo(() => calculateQuote(selection), [selection]);

  useEffect(() => {
    if (request?.spaceType && SPACE_TYPES[request.spaceType]) {
      setSelection((previous) =>
        previous.spaceType === request.spaceType ? previous : { ...previous, spaceType: request.spaceType },
      );
    }
  }, [request]);

  const setField = (field, value) => {
    setSelection((previous) => ({ ...previous, [field]: value }));
  };

  const toggleExtra = (id) => {
    setSelection((previous) => ({
      ...previous,
      extras: previous.extras.includes(id)
        ? previous.extras.filter((item) => item !== id)
        : [...previous.extras, id],
    }));
  };

  const space = SPACE_TYPES[selection.spaceType];
  const clean = CLEAN_TYPES[selection.cleanType];
  const frequency = FREQUENCIES[selection.frequency];
  const isRecurring = selection.frequency !== 'once';

  return (
    <div className="quote-builder">
      <div className="quote-form">
        <section className="quote-step">
          <StepHeading number="01" title="What are we cleaning?" hint="Pick the closest fit." />
          <div className="option-grid space-grid" role="group" aria-label="Type of space">
            {SPACE_OPTIONS.map(({ id, icon: Icon, sub }) => {
              const active = selection.spaceType === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`choice space-choice${active ? ' is-selected' : ''}`}
                  aria-pressed={active}
                  onClick={() => setField('spaceType', id)}
                >
                  <span className="choice-icon">
                    <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span className="choice-text">
                    <strong>{SPACE_TYPES[id].label}</strong>
                    <small>{sub}</small>
                  </span>
                  {active ? (
                    <span className="choice-check" aria-hidden="true">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>

        <section className="quote-step">
          <StepHeading
            number="02"
            title="How big is the space?"
            hint={`Quotes use the top of your size range. ${space.label} base covers up to ${space.includedSqft.toLocaleString('en-CA')} sq ft.`}
          />
          <div className="option-grid size-grid" role="group" aria-label="Space size">
            {Object.entries(SIZE_BANDS).map(([id, band]) => {
              const active = selection.size === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`choice size-choice${active ? ' is-selected' : ''}`}
                  aria-pressed={active}
                  onClick={() => setField('size', id)}
                >
                  <span className="choice-text">
                    <strong>{band.label}</strong>
                    <small>{band.hint}</small>
                  </span>
                  {active ? (
                    <span className="choice-check" aria-hidden="true">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>

        <section className="quote-step">
          <StepHeading number="03" title="What level of clean?" hint="Not sure? Standard is great for regular upkeep." />
          <div className="option-grid clean-grid" role="group" aria-label="Level of clean">
            {Object.entries(CLEAN_TYPES).map(([id, type]) => {
              const active = selection.cleanType === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`choice clean-choice${active ? ' is-selected' : ''}`}
                  aria-pressed={active}
                  onClick={() => setField('cleanType', id)}
                >
                  <span className="clean-top">
                    <strong>{type.label}</strong>
                    <span className="radio-mark" aria-hidden="true">
                      {active ? <Check size={12} strokeWidth={3} /> : null}
                    </span>
                  </span>
                  <small>{type.blurb}</small>
                </button>
              );
            })}
          </div>
        </section>

        <section className="quote-step">
          <StepHeading number="04" title="Anything extra?" hint="Optional add-ons. Tap all that apply." />
          <div className="option-grid extras-grid" role="group" aria-label="Optional extras">
            {EXTRAS.map((extra) => {
              const active = selection.extras.includes(extra.id);
              return (
                <button
                  key={extra.id}
                  type="button"
                  className={`choice extra-choice${active ? ' is-selected' : ''}`}
                  aria-pressed={active}
                  onClick={() => toggleExtra(extra.id)}
                >
                  <span className="checkbox-mark" aria-hidden="true">
                    {active ? <Check size={13} strokeWidth={3} /> : null}
                  </span>
                  <span className="extra-label">{extra.label}</span>
                  <span className="extra-price">+${extra.price}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="quote-step">
          <StepHeading number="05" title="How often?" hint="Recurring cleans cost less per visit." />
          <div className="option-grid freq-grid" role="group" aria-label="Cleaning frequency">
            {Object.entries(FREQUENCIES).map(([id, option]) => {
              const active = selection.frequency === id;
              const saving = Math.round(option.discount * 100);
              return (
                <button
                  key={id}
                  type="button"
                  className={`choice freq-choice${active ? ' is-selected' : ''}`}
                  aria-pressed={active}
                  onClick={() => setField('frequency', id)}
                >
                  <strong>{option.label}</strong>
                  <small>{saving > 0 ? `Save ${saving}%` : 'No commitment'}</small>
                  {active ? (
                    <span className="freq-check" aria-hidden="true">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="quote-summary" aria-label="Your instant quote" aria-live="polite">
        <div className="summary-head">
          <span className="summary-kicker">Your instant quote</span>
          <span className="live-badge">
            <span className="live-dot" aria-hidden="true" />
            Live price
          </span>
        </div>

        <p className="summary-context">
          {space.label} · {clean.label}
        </p>
        <div className="summary-price">
          {formatMoney(quote.totalCents)}
          <span>CAD</span>
        </div>
        <p className="summary-sub">
          {isRecurring ? `${frequency.label.toLowerCase()} · per visit` : 'One-time clean'} · taxes included
        </p>

        {quote.savingsCents > 0 ? (
          <div className="savings-pill">
            <Sparkles size={14} aria-hidden="true" />
            You save {formatMoney(quote.savingsCents)} per visit
          </div>
        ) : null}

        <div className="summary-lines">
          {quote.lines.map((line) => (
            <div key={line.id} className={`summary-line${line.amountCents < 0 ? ' is-saving' : ''}`}>
              <span>{line.label}</span>
              <strong>
                {line.amountCents < 0 ? '−' : ''}
                {formatMoney(Math.abs(line.amountCents))}
              </strong>
            </div>
          ))}
          <div className="summary-line summary-line-sub">
            <span>Subtotal</span>
            <strong>{formatMoney(quote.subtotalCents)}</strong>
          </div>
          <div className="summary-line summary-line-sub">
            <span>{quote.taxLabel}</span>
            <strong>{formatMoney(quote.taxCents)}</strong>
          </div>
        </div>

        <div className="summary-meta">
          <span>
            <CalendarDays size={15} aria-hidden="true" />
            Price held for 14 days
          </span>
          <span>
            <ShieldCheck size={15} aria-hidden="true" />
            No card needed to reserve
          </span>
          <span>
            <Send size={15} aria-hidden="true" />
            Pay by cash, e-Transfer or card
          </span>
        </div>

        <button type="button" className="btn btn-lime btn-block summary-cta" onClick={() => onBook(quote)}>
          Book this clean
          <ArrowRight size={18} aria-hidden="true" />
        </button>
        <p className="summary-fine">No hidden fees. Your price is locked when you confirm.</p>
      </aside>
    </div>
  );
}
