import { Sparkles } from 'lucide-react';
import { BUSINESS } from '../../shared/business.js';

export default function Brand({ href = '#top', light = false, onClick }) {
  return (
    <a className={`brand${light ? ' brand-light' : ''}`} href={href} onClick={onClick} aria-label={`${BUSINESS.legalName} home`}>
      <span className="brand-mark" aria-hidden="true">
        <Sparkles size={20} strokeWidth={2.2} />
      </span>
      <span className="brand-copy">
        <strong>{BUSINESS.name.toLowerCase()}</strong>
        <small>cleaning co.</small>
      </span>
    </a>
  );
}
