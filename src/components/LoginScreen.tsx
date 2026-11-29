import React, { useState } from 'react';
import {
  User,
  Briefcase,
  Globe,
  Check,
  ShieldCheck,
  ArrowRight,
  Users,
  Wallet,
  MessageSquareWarning,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface LoginScreenProps {
  onLoginOperasional: (username: string) => void;
  onOpenPublik: () => void;
  onOpenComplaintAdmin?: () => void;
}

type RoleMode = 'operasional' | 'publik' | 'pengaduan';

interface RoleOption {
  id: RoleMode;
  title: string;
  badge?: string;
  defaultUsername: string;
  ctaLabel: string;
}

// Urutan menonjolkan akses publik; logika masuk tiap peran tidak berubah.
const ROLE_OPTIONS: RoleOption[] = [
  {
    id: 'publik',
    title: 'Portal Publik',
    badge: 'Tanpa login',
    defaultUsername: 'Pengunjung Publik / Warga Lokal',
    ctaLabel: 'Buka Portal Publik',
  },
  {
    id: 'operasional',
    title: 'Panel Operator',
    defaultUsername: 'Teknisi Operasional Karbon',
    ctaLabel: 'Masuk ke Panel Operator',
  },
  {
    id: 'pengaduan',
    title: 'Panel Pengawasan',
    defaultUsername: 'Pengelola Laporan',
    ctaLabel: 'Masuk ke Panel Pengawasan',
  },
];

const WHAT_YOU_SEE = [
  { icon: Users, title: 'Kepemilikan Proyek', text: 'Pemilik manfaat dan struktur perusahaan proyek.' },
  { icon: Wallet, title: 'Transparansi Bagi Hasil', text: 'Pembagian hasil dan realisasi penyaluran dana.' },
  { icon: ShieldCheck, title: 'Integritas Proyek', text: 'Verifikasi, pelacakan unit, dan skor integritas.' },
  { icon: MessageSquareWarning, title: 'Layanan Pengaduan', text: 'Pelaporan penyimpangan secara aman dan rahasia.' },
];

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginOperasional,
  onOpenPublik,
  onOpenComplaintAdmin,
}) => {
  const [selectedRole, setSelectedRole] = useState<RoleMode>('publik');
  const [username, setUsername] = useState(ROLE_OPTIONS[0].defaultUsername);

  const currentRoleOption = ROLE_OPTIONS.find((opt) => opt.id === selectedRole) || ROLE_OPTIONS[0];

  const handleSelectRole = (option: RoleOption) => {
    setSelectedRole(option.id);
    setUsername(option.defaultUsername);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRole === 'publik') {
      onOpenPublik();
    } else if (selectedRole === 'pengaduan') {
      onOpenComplaintAdmin?.();
    } else {
      const cleanUser = username.trim() || 'Teknisi Operasional Karbon';
      onLoginOperasional(cleanUser);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Kiri: pengantar — apa itu KarbonKita dan mengapa dibuat */}
      <section className="relative overflow-hidden text-white" aria-labelledby="login-intro-title">
        <img
          src={`${import.meta.env.BASE_URL}assets/aistudio/download__2__da9190be.jpg`}
          alt=""
          referrerPolicy="no-referrer"
          className="kk-kenburns absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Lapisan hijau tipis agar foto tetap terlihat; sedikit lebih gelap di bawah supaya teks tetap terbaca. */}
        <div className="absolute inset-0 bg-gradient-to-b from-brand-950/55 via-brand-950/35 to-brand-950/60" aria-hidden="true" />
        <div className="relative z-10 flex h-full flex-col px-6 py-8 sm:px-10 lg:px-14 lg:py-12">
          {/* Logo tetap di kiri atas; blok penjelasan berada di tengah vertikal, sejajar dengan panel masuk di kanan. */}
          <div className="flex items-center gap-3 lg:absolute lg:top-12 lg:left-14">
            <BrandLogo tone="dark" size="lg" />
          </div>

          <div className="mt-8 lg:my-auto lg:py-28 max-w-xl">
            <h1 id="login-intro-title" style={{ animationDelay: '100ms' }} className="kk-fade-up [text-shadow:0_2px_12px_rgba(0,0,0,0.45)] text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
              Portal Keterbukaan Proyek Karbon untuk Warga
            </h1>
            <p style={{ animationDelay: '250ms' }} className="kk-fade-up mt-4 text-base leading-relaxed text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
              KarbonKita adalah portal transparansi yang membuka informasi proyek karbon hutan dan energi bersih kepada
              publik. Melalui portal ini, siapa pun dapat mengetahui pemilik manfaat proyek, nilai penjualan karbon, serta
              memastikan masyarakat sekitar menerima bagi hasil yang menjadi haknya.
            </p>

            <ul className="mt-7 grid auto-rows-fr gap-3 sm:grid-cols-2">
              {WHAT_YOU_SEE.map(({ icon: Icon, title, text }, i) => (
                <li key={title} style={{ animationDelay: `${400 + i * 90}ms` }} className="kk-fade-up flex gap-3 rounded-xl bg-brand-950/45 backdrop-blur-sm border border-white/15 p-3.5">
                  <Icon className="w-5 h-5 shrink-0 text-emerald-300 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-bold">{title}</div>
                    <div className="text-[13px] leading-snug text-emerald-50/80">{text}</div>
                  </div>
                </li>
              ))}
            </ul>

          </div>
        </div>
      </section>

      {/* Kanan: pilihan cara masuk */}
      <main className="flex items-start lg:items-center justify-center px-4 py-8 sm:px-8 lg:py-12">
        <form onSubmit={handleSubmit} className="kk-fade-up w-full max-w-[480px]" style={{ animationDelay: '200ms' }} aria-labelledby="login-choose-title">
          <h2 id="login-choose-title" className="text-2xl font-extrabold tracking-tight text-slate-900">
            Selamat Datang di KarbonKita
          </h2>
          <p className="mt-1 text-sm text-slate-600">Pilih jenis akses Anda</p>

          <fieldset className="mt-6">
            <legend className="sr-only">Pilih cara masuk</legend>
            <div className="space-y-3" role="radiogroup">
              {ROLE_OPTIONS.map((option) => {
                const isSelected = option.id === selectedRole;
                const Icon = option.id === 'operasional' ? Briefcase : option.id === 'pengaduan' ? ShieldCheck : Globe;
                return (
                  <label
                    key={option.id}
                    className={`flex items-center gap-4 rounded-2xl border-2 bg-white p-4 cursor-pointer transition ${
                      isSelected ? 'border-brand-700 shadow-sm' : 'border-slate-200 hover:border-slate-300'
                    } has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700`}
                  >
                    <input
                      type="radio"
                      name="login-role"
                      value={option.id}
                      checked={isSelected}
                      onChange={() => handleSelectRole(option)}
                      className="sr-only"
                    />
                    <span
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-bold text-slate-900">{option.title}</span>
                        {option.badge && (
                          <span className="rounded-full bg-brand-50 border border-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">
                            {option.badge}
                          </span>
                        )}
                      </span>
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isSelected ? 'border-brand-700 bg-brand-700' : 'border-slate-300'
                      }`}
                      aria-hidden="true"
                    >
                      {isSelected && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {selectedRole === 'operasional' && (
            <div className="mt-5">
              <label htmlFor="login-username-input" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Nama operator / instansi
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/15">
                <User className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <input
                  id="login-username-input"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan nama pengguna atau instansi"
                  className="w-full bg-transparent py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 hover:bg-brand-900 py-3.5 text-base font-bold text-white transition cursor-pointer"
          >
            {currentRoleOption.ctaLabel}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </main>
    </div>
  );
};
