import React from 'react';
import { CheckCircle2, Circle, Clock, ExternalLink, Info, Lock } from 'lucide-react';
import { COMPLAINT_STATUSES, statusInfo, type ComplaintStatusId } from '../../../shared/complaints';

export const inputCls =
  'w-full rounded-xl border border-slate-400 shadow-xs hover:border-slate-500 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-700/15 transition';
export const inputErrCls = 'border-rose-400 focus:border-rose-500 focus:ring-rose-200';
export const btnPrimary =
  'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-900 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold transition cursor-pointer';
export const btnSecondary =
  'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-sm font-semibold transition cursor-pointer';
export const cardCls = 'rounded-2xl border border-slate-200 bg-white shadow-xs';

export const Field: React.FC<{
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}> = ({ id, label, required, hint, error, children }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-semibold text-slate-800 mb-1.5">
      {label} {required ? <span className="text-rose-600">*</span> : <span className="font-normal text-slate-500">(opsional)</span>}
    </label>
    {children}
    {hint && !error && <p className="mt-1 text-xs text-slate-600">{hint}</p>}
    {error && (
      <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-medium text-rose-600">
        {error}
      </p>
    )}
  </div>
);

export const STATUS_COLORS: Record<ComplaintStatusId, string> = {
  submitted: 'bg-slate-100 text-slate-700 border-slate-200',
  received: 'bg-sky-50 text-sky-700 border-sky-200',
  initial_review: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  under_assessment: 'bg-violet-50 text-violet-700 border-violet-200',
  referred: 'bg-amber-50 text-amber-800 border-amber-200',
  under_investigation: 'bg-orange-50 text-orange-800 border-orange-200',
  corrective_action: 'bg-teal-50 text-teal-800 border-teal-200',
  closed: 'bg-emerald-50 text-[#146C38] border-emerald-200',
};

export const StatusBadge: React.FC<{ status: ComplaintStatusId }> = ({ status }) => {
  const s = statusInfo(status);
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-bold whitespace-nowrap ${STATUS_COLORS[status]}`}>
      {s.labelId}
      <span className="font-medium opacity-75">· {s.label}</span>
    </span>
  );
};

export const PRIORITY_COLORS: Record<string, string> = {
  low: 'bg-slate-100 text-slate-600',
  medium: 'bg-sky-50 text-sky-700',
  high: 'bg-amber-100 text-amber-800',
  critical: 'bg-rose-100 text-rose-700',
};

/** Nama dan keterangan peran yang tampil di layar. Hak akses tetap mengikuti PERMISSIONS. */
export const ROLE_DISPLAY: Record<string, { label: string; desc: string }> = {
  officer: { label: 'Pengelola Laporan', desc: 'Menerima, memeriksa, dan menindaklanjuti laporan warga' },
  committee: { label: 'Perwakilan Warga / Desa', desc: 'Memantau perkembangan laporan tanpa melihat identitas pelapor' },
  regulator: { label: 'Pengawas Proyek', desc: 'Memeriksa laporan dan menetapkan status kelayakan proyek' },
};
const DEMO_USERNAME_ROLE: Record<string, string> = { petugas: 'officer', komite: 'committee', regulator: 'regulator' };
export const roleDisplayByUsername = (username: string) => ROLE_DISPLAY[DEMO_USERNAME_ROLE[username]];

/** Label pelaku pada riwayat aktivitas. */
export function actorLabel(actor: string, role: string): string {
  if (ROLE_DISPLAY[role]) return ROLE_DISPLAY[role].label;
  if (actor === 'reporter' || role === 'public') return 'Pelapor';
  if (actor === 'system' || role === 'system') return 'Sistem';
  return actor;
}

/** Status yang ditampilkan. Tahap rujukan ke instansi tidak dipakai pada portal ini. */
export const VISIBLE_STATUSES = COMPLAINT_STATUSES.filter((s) => s.id !== 'referred');

/** Stepper status vertikal yang menandai tahap selesai, tahap aktif, dan tahap berikutnya. */
export const StatusStepper: React.FC<{
  current: ComplaintStatusId;
  timeline: { status: ComplaintStatusId; at: string; publicNote?: string }[];
}> = ({ current, timeline }) => {
  const currentIdx = VISIBLE_STATUSES.findIndex((s) => s.id === current);
  return (
    <ol className="relative space-y-0">
      {VISIBLE_STATUSES.map((s, idx) => {
        const entry = [...timeline].reverse().find((t) => t.status === s.id);
        const done = idx < currentIdx || (current === 'closed' && idx === currentIdx);
        const active = idx === currentIdx && current !== 'closed';
        const skipped = idx < currentIdx && !entry;
        return (
          <li key={s.id} className="flex gap-3 pb-5 last:pb-0 relative">
            {idx < VISIBLE_STATUSES.length - 1 && (
              <span className={`absolute left-[11px] top-6 bottom-0 w-0.5 ${idx < currentIdx ? 'bg-[#1EB854]' : 'bg-slate-200'}`} aria-hidden="true" />
            )}
            <span className="relative z-10 mt-0.5 shrink-0">
              {done ? (
                <CheckCircle2 className="w-6 h-6 text-[#1EB854] bg-white rounded-full" />
              ) : active ? (
                <Clock className="w-6 h-6 text-amber-500 bg-white rounded-full" />
              ) : (
                <Circle className="w-6 h-6 text-slate-300 bg-white rounded-full" />
              )}
            </span>
            <div className="min-w-0">
              <div className={`text-sm font-bold ${active ? 'text-amber-700' : done ? 'text-slate-800' : 'text-slate-400'}`}>
                {s.labelId} <span className="font-medium text-slate-500">· {s.label}</span>
                {skipped && <span className="ml-2 text-xs font-semibold text-slate-400">(tidak diperlukan)</span>}
              </div>
              <div className={`text-xs ${done || active ? 'text-slate-600' : 'text-slate-400'}`}>{s.desc}</div>
              {entry && (
                <div className="mt-1 text-xs text-slate-500">
                  <span className="font-mono">{new Date(entry.at).toLocaleString('id-ID')}</span>
                  {entry.publicNote && entry.publicNote !== s.desc && <span> — {entry.publicNote}</span>}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
};



/** Kolom kata sandi dengan ikon gembok dan tombol "Lihat"/"Sembunyikan". */
export const PasswordInput: React.FC<{
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
}> = ({ id, value, onChange, placeholder, autoComplete }) => {
  const [show, setShow] = React.useState(false);
  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
      <input
        id={id}
        type={show ? 'text' : 'password'}
        className={`${inputCls} pl-10 ${show ? 'pr-32' : 'pr-16'}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-controls={id}
        aria-pressed={show}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:text-brand-800 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
      >
        {show ? 'Sembunyikan' : 'Lihat'}
      </button>
    </div>
  );
};

/** Kotak halaman masuk: bingkai hijau tegas agar mudah terlihat di latar abu-abu. */
export const loginCardCls = 'kk-pop rounded-2xl border-2 border-brand-600 bg-white shadow-[0_8px_24px_-12px_rgba(20,108,56,0.35)]';

/** Latar foto untuk halaman masuk, dengan lapisan hijau tipis agar foto tetap terlihat jelas. */
export const LoginBackdrop: React.FC<{ image: string }> = ({ image }) => (
  <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
    <img src={`${import.meta.env.BASE_URL}${image}`} alt="" className="kk-kenburns h-full w-full object-cover object-center" />
    <div className="absolute inset-0 bg-brand-950/25" />
  </div>
);
