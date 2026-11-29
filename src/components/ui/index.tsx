/**
 * Komponen dasar design system KarbonKita.
 * Dipakai lintas modul agar kartu, judul bagian, badge, dan penjelasan istilah
 * tampil seragam. Tidak memuat logika bisnis.
 */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, FlaskConical, HelpCircle, Info, X } from 'lucide-react';
import { GLOSSARY, type GlossaryKey } from '../../content/glossary';

/* ---------------------------------------------------------------- Card */
export const Card: React.FC<
  React.HTMLAttributes<HTMLDivElement> & { as?: 'div' | 'section' | 'article'; padded?: boolean }
> = ({ as = 'div', padded = true, className = '', children, ...rest }) => {
  const Tag = as as 'div';
  return (
    <Tag
      className={`rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${padded ? 'p-5 sm:p-6' : ''} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
};

/* ------------------------------------------------------- SectionHeader */
export const ModuleTag: React.FC<{ number?: number; label: string; icon?: React.ReactNode }> = ({
  number,
  label,
  icon,
}) => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 border border-brand-100 px-2.5 py-1 text-xs font-bold text-brand-700">
    {icon}
    <span>{label}</span>
  </span>
);

export const SectionHeader: React.FC<{
  id?: string;
  moduleNumber?: number;
  moduleLabel?: string;
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  aside?: React.ReactNode;
  level?: 2 | 3;
}> = ({ id, moduleNumber, moduleLabel, icon, title, description, aside, level = 2 }) => {
  const H = level === 2 ? 'h2' : 'h3';
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 max-w-3xl">
        {moduleLabel && (
          <div className="mb-2">
            <ModuleTag number={moduleNumber} label={moduleLabel} icon={icon} />
          </div>
        )}
        <H id={id} className={`${level === 2 ? 'text-xl sm:text-2xl' : 'text-lg'} font-extrabold tracking-tight text-slate-900`}>
          {title}
        </H>
        {description && <p className="mt-1.5 text-sm sm:text-[15px] leading-relaxed text-slate-600">{description}</p>}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </div>
  );
};

/* ------------------------------------------------------------ Warna kartu ringkasan */
/** Palet kartu ringkasan agar setiap kelompok kartu tampil berbingkai dan berwarna seimbang. */
export type CardTone = 'emerald' | 'sky' | 'amber' | 'violet' | 'rose';
export const CARD_TONES: Record<CardTone, { card: string; label: string; value: string }> = {
  emerald: { card: 'bg-emerald-50 border-emerald-300', label: 'text-emerald-800', value: 'text-emerald-900' },
  sky: { card: 'bg-sky-50 border-sky-300', label: 'text-sky-800', value: 'text-sky-900' },
  amber: { card: 'bg-amber-50 border-amber-300', label: 'text-amber-800', value: 'text-amber-900' },
  violet: { card: 'bg-violet-50 border-violet-300', label: 'text-violet-800', value: 'text-violet-900' },
  rose: { card: 'bg-rose-50 border-rose-300', label: 'text-rose-800', value: 'text-rose-900' },
};

/* ------------------------------------------------------------ CountUp */
/** Angka berhitung naik dari 0 saat pertama terlihat. Format Indonesia (titik ribuan, koma desimal) dipertahankan. */
export const CountUp: React.FC<{ value: string; duration?: number }> = ({ value, duration = 1100 }) => {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [shown, setShown] = React.useState(value);
  React.useEffect(() => {
    const m = /\d[\d.]*(,\d+)?/.exec(value);
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!m || reduce) { setShown(value); return; }
    const raw = m[0];
    const decimals = m[1] ? m[1].length - 1 : 0;
    const target = Number(raw.replace(/\./g, '').replace(',', '.'));
    const fmt = (n: number) => n.toLocaleString('id-ID', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    const render = (n: number) => value.slice(0, m.index) + fmt(n) + value.slice(m.index + raw.length);
    let raf = 0;
    const start = () => {
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / duration);
        const eased = 1 - Math.pow(1 - k, 3);
        setShown(render(target * eased));
        if (k < 1) raf = requestAnimationFrame(tick);
        else setShown(value);
      };
      raf = requestAnimationFrame(tick);
    };
    setShown(render(0));
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) { start(); return () => cancelAnimationFrame(raf); }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, duration]);
  return <span ref={ref}>{shown}</span>;
};

/* ------------------------------------------------------------ StatTile */
export const StatTile: React.FC<{
  label: React.ReactNode;
  value: React.ReactNode;
  unit?: React.ReactNode;
  measures?: React.ReactNode;
  footnote?: React.ReactNode;
  tone?: 'default' | 'brand' | 'highlight' | CardTone;
  className?: string;
}> = ({ label, value, unit, measures, footnote, tone = 'default', className = '' }) => {
  const toneCls =
    tone === 'highlight'
      ? 'bg-brand-800 border-brand-800 text-white'
      : tone === 'brand'
        ? 'bg-brand-50 border-brand-100'
        : tone in CARD_TONES
          ? `${CARD_TONES[tone as CardTone].card} shadow-sm`
          : 'bg-white border-slate-300 shadow-sm';
  const sub = tone === 'highlight' ? 'text-emerald-100' : 'text-slate-600';
  const labelCls = tone === 'highlight' ? 'text-white' : tone in CARD_TONES ? CARD_TONES[tone as CardTone].label : 'text-slate-800';
  return (
    <div className={`rounded-2xl border p-5 ${toneCls} ${className}`}>
      <div className={`text-sm font-semibold ${labelCls}`}>{label}</div>
      <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
        <span className={`text-3xl font-extrabold tracking-tight tabular-nums ${tone === 'highlight' ? 'text-white' : 'text-slate-900'}`}>
          {typeof value === 'string' || typeof value === 'number' ? <CountUp value={String(value)} /> : value}
        </span>
        {unit && <span className={`text-sm font-semibold ${sub}`}>{unit}</span>}
      </div>
      {measures && <p className={`mt-2 text-[13px] leading-snug ${sub}`}>{measures}</p>}
      {footnote && <p className={`mt-1 text-xs ${tone === 'highlight' ? 'text-emerald-200' : 'text-slate-500'}`}>{footnote}</p>}
    </div>
  );
};

/* --------------------------------------------------------------- Badge */
export type BadgeTone = 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'brand' | 'simulation';
const BADGE_TONES: Record<BadgeTone, string> = {
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  danger: 'bg-rose-50 text-rose-800 border-rose-200',
  warning: 'bg-amber-50 text-amber-900 border-amber-200',
  info: 'bg-sky-50 text-sky-800 border-sky-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  brand: 'bg-brand-700 text-white border-brand-700',
  simulation: 'bg-amber-50 text-amber-900 border-amber-300 border-dashed',
};
export const Badge: React.FC<{ tone?: BadgeTone; icon?: React.ReactNode; children: React.ReactNode; className?: string }> = ({
  tone = 'neutral',
  icon,
  children,
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${BADGE_TONES[tone]} ${className}`}
  >
    {icon}
    {children}
  </span>
);

export const SimulationBadge: React.FC<{ label?: string }> = ({ label = 'Data simulasi' }) => (
  <Badge tone="simulation" icon={<FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />}>
    {label}
  </Badge>
);

/* -------------------------------------------------------------- Callout */
export const Callout: React.FC<{
  tone?: 'info' | 'warning' | 'simulation' | 'success';
  title?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'info', title, children, className = '' }) => {
  const map = {
    info: 'border-sky-200 bg-sky-50 text-sky-950',
    warning: 'border-amber-300 bg-amber-50 text-amber-950',
    simulation: 'border-amber-300 border-dashed bg-amber-50/70 text-amber-950',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-950',
  } as const;
  const Icon = tone === 'simulation' ? FlaskConical : Info;
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-relaxed ${map[tone]} ${className}`}>
      <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0">
        {title && <strong className="font-bold">{title} </strong>}
        {children}
      </div>
    </div>
  );
};

/* ------------------------------------------------------ Details (lipat) */
export const Disclosure: React.FC<{
  summary: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}> = ({ summary, children, defaultOpen, className = '' }) => (
  <details className={`group rounded-xl border border-slate-200 bg-slate-50/60 ${className}`} open={defaultOpen}>
    <summary className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-slate-800 select-none min-h-11">
      <span>{summary}</span>
      <ChevronDown className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180" aria-hidden="true" />
    </summary>
    <div className="border-t border-slate-200 px-4 py-4 bg-white rounded-b-xl">{children}</div>
  </details>
);

/* ---------------------------------------------------------------- Term */
/**
 * Istilah teknis bergaris titik. Klik/Enter membuka penjelasan singkat dari glosarium.
 * Panel ditempatkan dengan posisi tetap dan dijepit ke tepi layar agar tidak meluber di ponsel.
 */
export const Term: React.FC<{ k: GlossaryKey; children?: React.ReactNode; light?: boolean }> = ({ k, children, light }) => {
  const entry = GLOSSARY[k];
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const place = () => {
      const r = btnRef.current!.getBoundingClientRect();
      const width = Math.min(300, window.innerWidth - 24);
      const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12));
      const below = r.bottom + 8;
      const panelH = panelRef.current?.offsetHeight ?? 140;
      const top = below + panelH > window.innerHeight - 8 ? Math.max(8, r.top - panelH - 8) : below;
      setPos({ top, left });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  if (!entry) return <>{children}</>;
  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={`inline underline decoration-dotted decoration-2 underline-offset-[3px] cursor-help text-left font-inherit ${
          light ? 'decoration-emerald-300/80' : 'decoration-brand-500/70'
        }`}
        title={`Apa itu ${entry.term}?`}
      >
        {children ?? entry.term}
      </button>
      {open && (
        <div
          ref={panelRef}
          id={id}
          role="tooltip"
          style={{ position: 'fixed', top: pos?.top ?? -9999, left: pos?.left ?? 0, width: 'min(300px, calc(100vw - 24px))' }}
          className="z-[100] rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl text-left"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <HelpCircle className="w-4 h-4 text-brand-700 shrink-0" aria-hidden="true" />
              {entry.term}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-0.5 rounded text-slate-400 hover:text-slate-700"
              aria-label="Tutup penjelasan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed font-normal text-slate-700 normal-case tracking-normal">{entry.short}</p>
        </div>
      )}
    </>
  );
};

/* ---------------------------------------------------------- ScoreMeter */
/** Meter skala 1–5 dengan pita kategori. Pita diberikan pemanggil agar logika kategori tetap di carbonCalc. */
export const ScoreMeter: React.FC<{
  score: number;
  bands: { from: number; to: number; label: string; color: string }[];
  min?: number;
  max?: number;
}> = ({ score, bands, min = 1, max = 5 }) => {
  const pct = (v: number) => ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * 100;
  return (
    <div>
      <div className="relative h-3 rounded-full overflow-hidden flex" aria-hidden="true">
        {bands.map((b) => (
          <div key={b.label} style={{ width: `${pct(b.to) - pct(b.from)}%`, background: b.color }} />
        ))}
      </div>
      <div className="relative h-5" aria-hidden="true">
        <div className="absolute -top-[18px] -translate-x-1/2 flex flex-col items-center" style={{ left: `${pct(score)}%` }}>
          <div className="w-4 h-4 rounded-full bg-white border-[3px] border-slate-900 shadow" />
        </div>
      </div>
      <div className="flex text-xs text-slate-600">
        {bands.map((b) => (
          <div key={b.label} style={{ width: `${pct(b.to) - pct(b.from)}%` }} className="px-0.5 text-center leading-tight" title={b.label}>
            {b.label}
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs text-slate-500 mt-0.5 tabular-nums">
        <span>{min.toFixed(1).replace('.', ',')}</span>
        <span>{max.toFixed(1).replace('.', ',')}</span>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------- Empty */
export const EmptyState: React.FC<{ icon?: React.ReactNode; title: string; children?: React.ReactNode; action?: React.ReactNode }> = ({
  icon,
  title,
  children,
  action,
}) => (
  <div className="flex flex-col items-center text-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10">
    {icon && <div className="text-slate-400">{icon}</div>}
    <div className="text-base font-bold text-slate-800">{title}</div>
    {children && <p className="text-sm text-slate-600 max-w-md">{children}</p>}
    {action}
  </div>
);

/**
 * Tombol ikon dengan tooltip (hover & fokus keyboard) dan label aksesibel.
 * Dipakai untuk perpindahan Ruang Teknisi ↔ Open Publik dan tombol keluar.
 */
export const IconButton: React.FC<{
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  tone?: 'brand' | 'neutral';
  className?: string;
}> = ({ label, icon, onClick, tone = 'neutral', className = '' }) => (
  <span className={`relative inline-flex group ${className}`}>
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`w-10 h-10 rounded-xl flex items-center justify-center transition cursor-pointer ${
        tone === 'brand'
          ? 'bg-brand-700 text-white hover:bg-brand-900'
          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-brand-800'
      }`}
    >
      <span aria-hidden="true">{icon}</span>
    </button>
    <span
      role="tooltip"
      className="pointer-events-none absolute right-0 top-full mt-2 z-50 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
    >
      {label}
    </span>
  </span>
);
