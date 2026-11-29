/** Kontrol formulir Ruang Teknisi: label, tanda wajib, petunjuk, dan pesan kesalahan yang terhubung (aria). */
import React, { useEffect, useState } from 'react';

export const inputCls =
  'w-full rounded-lg bg-white border border-slate-400 shadow-xs hover:border-slate-500 px-3.5 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100 aria-[invalid=true]:border-rose-500 aria-[invalid=true]:bg-rose-50/40';

/** Kata kunci yang ditonjolkan di keterangan isian (mis. contoh pengisian). */
export const Ex: React.FC<{ children: React.ReactNode }> = ({ children }) => <strong className="font-semibold text-brand-700">{children}</strong>;

export const Field: React.FC<{
  id: string;
  label: string;
  required?: boolean;
  hint?: React.ReactNode;
  error?: string;
  className?: string;
  children: (a11y: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string; 'aria-required'?: boolean }) => React.ReactNode;
}> = ({ id, label, required, hint, error, className = '', children }) => {
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-[15px] font-medium text-slate-800 mb-2">
        {label}
        {required && (
          <sup className="ml-0.5 text-rose-600" aria-hidden="true">
            *
          </sup>
        )}
        {required && <span className="sr-only"> (wajib)</span>}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy, 'aria-required': required || undefined })}
      {hint && (
        <p id={`${id}-hint`} className="mt-2 text-sm leading-snug text-slate-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-sm font-semibold text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
};

/** Angka 0/undefined tampil sebagai kolom kosong agar formulir baru tidak terlihat berisi data. */
export const numValue = (v: number | undefined | null) => (v === undefined || v === null || v === 0 ? '' : v);
export const toNum = (raw: string, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0;
};

export const SectionTitle: React.FC<{ title: string; description?: React.ReactNode; aside?: React.ReactNode }> = ({ title, description, aside }) => (
  <div className="flex flex-wrap items-end justify-between gap-3">
    <div>
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
    </div>
    {aside}
  </div>
);

/**
 * Kolom angka yang boleh dikosongkan saat mengetik (tidak memaksa angka 0 tetap ada).
 * Nilai kosong dikirim sebagai 0 ke data proyek, tetapi tampilannya tetap kosong sampai diisi.
 */
export const NumInput: React.FC<
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
    value: number;
    onValue: (n: number) => void;
    min?: number;
    max?: number;
  }
> = ({ value, onValue, min = 0, max = Number.MAX_SAFE_INTEGER, ...rest }) => {
  const [text, setText] = useState(value ? String(value) : '');
  useEffect(() => {
    // Sinkronkan bila nilai berubah dari luar (mis. penyeimbang otomatis atau slider).
    const current = text.trim() === '' ? 0 : Number(text);
    if (current !== value) setText(value ? String(value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      {...rest}
      type="number"
      min={min}
      max={max}
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw.trim() === '') {
          setText('');
          onValue(0);
          return;
        }
        const n = Number(raw);
        if (!Number.isFinite(n)) return;
        const clamped = Math.min(max, Math.max(min, n));
        setText(clamped === n ? raw : String(clamped));
        onValue(clamped);
      }}
    />
  );
};
