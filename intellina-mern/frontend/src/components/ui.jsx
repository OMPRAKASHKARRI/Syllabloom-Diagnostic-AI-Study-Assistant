import { Loader2, AlertTriangle, Inbox } from 'lucide-react';
import { LEVEL_COLOR } from '../utils/format';

export function Button({ variant = 'primary', size = 'md', loading, disabled, className = '', children, ...rest }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50';
  const sizes = { sm: 'px-2.5 py-1.5 text-xs', md: 'px-4 py-2 text-sm' };
  const variants = {
    primary: 'bg-brand text-white hover:bg-brand-700',
    secondary: 'border border-ink-200 bg-white text-ink-900 hover:bg-ink-50',
    ghost: 'text-ink-600 hover:bg-ink-100',
    danger: 'border border-weak/40 bg-white text-weak hover:bg-weak-50',
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} disabled={disabled || loading} {...rest}>
      {loading && <Loader2 size={14} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export const Card = ({ className = '', children, ...r }) => <section className={`card p-5 ${className}`} {...r}>{children}</section>;

export function PageHeader({ title, description, actions }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold text-ink-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export const Spinner = ({ label = 'Loading…' }) => (
  <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500" role="status">
    <Loader2 className="animate-spin" size={18} aria-hidden /> {label}
  </div>
);

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-ink-300 bg-white px-6 py-12 text-center">
      <Inbox className="mb-3 text-ink-300" size={32} aria-hidden />
      <h3 className="font-serif text-lg font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-ink-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-weak/30 bg-weak-50 p-4 text-sm" role="alert">
      <AlertTriangle className="mt-0.5 shrink-0 text-weak" size={18} aria-hidden />
      <div className="flex-1">
        <p className="font-medium text-weak-700">Couldn’t load this page</p>
        <p className="text-ink-700">{message}</p>
      </div>
      {onRetry && <Button size="sm" variant="secondary" onClick={() => onRetry()}>Try again</Button>}
    </div>
  );
}

const BADGES = {
  neutral: 'bg-ink-100 text-ink-700', brand: 'bg-brand-50 text-brand-700',
  weak: 'bg-weak-50 text-weak-700', medium: 'bg-medium-50 text-medium-700', strong: 'bg-strong-50 text-strong-700', untested: 'bg-ink-100 text-ink-600',
};
export const Badge = ({ tone = 'neutral', children }) => (
  <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${BADGES[tone] || BADGES.neutral}`}>{children}</span>
);

export function ProgressBar({ value, color = '#0B6E6E', label }) {
  const v = Math.max(0, Math.min(100, value || 0));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-ink-100" role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-full rounded-full transition-all" style={{ width: `${v}%`, background: color }} />
    </div>
  );
}

/** Signature element: one bar showing how many topics are weak / medium / strong. */
export function MasteryBar({ weak = 0, medium = 0, strong = 0 }) {
  const total = weak + medium + strong;
  if (!total) return <div className="h-3 rounded-full bg-ink-100" aria-label="No topics tested yet" />;
  const seg = (n, c, name) => n > 0 && <div style={{ width: `${(n / total) * 100}%`, background: LEVEL_COLOR[c] }} title={`${n} ${name}`} />;
  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`${weak} weak, ${medium} medium, ${strong} strong topics`}>
        {seg(weak, 'weak', 'weak')}{seg(medium, 'medium', 'medium')}{seg(strong, 'strong', 'strong')}
      </div>
      <div className="mt-2 flex gap-4 text-xs text-ink-600">
        <span><b className="text-weak">{weak}</b> weak</span><span><b className="text-medium">{medium}</b> medium</span><span><b className="text-strong">{strong}</b> strong</span>
      </div>
    </div>
  );
}

export const Field = ({ label, hint, children }) => (
  <label className="block text-sm">
    <span className="mb-1 block font-medium text-ink-700">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}
  </label>
);

export const StatusBadge = ({ level }) => <Badge tone={level}>{level}</Badge>;
