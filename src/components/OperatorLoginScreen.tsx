import React, { useState } from 'react';
import { Lock, LogOut, Mail } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { IconButton } from './ui';
import { Field, LoginBackdrop, PasswordInput, btnPrimary, inputCls, loginCardCls } from './complaints/ui';

/** Akun demo Panel Operator. Ditampilkan sebagai tulisan samar (placeholder) di kolom isian. */
export const OPERATOR_DEMO_EMAIL = 'operator@karbonkita.id';
export const OPERATOR_DEMO_PASSWORD = 'demo123';
const REMEMBER_KEY = 'kk_operator_email';

export function checkOperatorLogin(email: string, password: string): string | null {
  const e = email.trim().toLowerCase();
  if (!e) return 'Email perusahaan wajib diisi.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Format email belum benar.';
  if (!password) return 'Kata sandi wajib diisi.';
  if (e !== OPERATOR_DEMO_EMAIL || password !== OPERATOR_DEMO_PASSWORD) return 'Email atau kata sandi salah.';
  return null;
}

interface Props {
  onLogin: (email: string) => void;
  onExit: () => void;
}

export const OperatorLoginScreen: React.FC<Props> = ({ onLogin, onExit }) => {
  const [email, setEmail] = useState(() => localStorage.getItem(REMEMBER_KEY) ?? '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(() => !!localStorage.getItem(REMEMBER_KEY));
  const [error, setError] = useState<string | null>(null);
  const [forgotInfo, setForgotInfo] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = checkOperatorLogin(email, password);
    setError(err);
    if (err) return;
    if (remember) localStorage.setItem(REMEMBER_KEY, email.trim());
    else localStorage.removeItem(REMEMBER_KEY);
    onLogin(email.trim().toLowerCase());
  };

  return (
    <div className="relative isolate min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      <LoginBackdrop image="assets/login/latar-panel-operator.jpg" />
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-10 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <BrandLogo size="lg" subtitle="Panel Operator" className="shrink-0" />
          <IconButton label="Ganti peran / keluar" icon={<LogOut className="w-[18px] h-[18px]" />} onClick={onExit} />
        </div>
      </header>
      <main className="flex-1 flex flex-col max-w-7xl w-full mx-auto px-4 sm:px-8 py-8">
        {/* Kotak masuk berada di tengah layar, di ponsel maupun laptop. */}
        <div className="w-full max-w-md mx-auto my-auto">
          <form className={`${loginCardCls} p-6 sm:p-8 space-y-4`} onSubmit={submit} noValidate aria-labelledby="op-login-title">
            <div>
              <h1 id="op-login-title" className="flex items-center gap-2 text-lg font-bold">
                <Lock className="w-5 h-5 text-[#146C38]" aria-hidden="true" /> Masuk Operator Proyek
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Khusus perusahaan pengembang proyek karbon yang sudah terdaftar di KarbonKita.
              </p>
            </div>
            <Field id="op-email" label="Email perusahaan" required>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
                <input
                  id="op-email"
                  type="email"
                  inputMode="email"
                  className={`${inputCls} pl-10`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={OPERATOR_DEMO_EMAIL}
                  autoComplete="off"
                />
              </div>
            </Field>
            <Field id="op-pass" label="Kata sandi" required>
              <PasswordInput id="op-pass" value={password} onChange={setPassword} placeholder={`Kata sandi demo: ${OPERATOR_DEMO_PASSWORD}`} autoComplete="off" />
            </Field>
            <div className="flex items-center justify-between gap-3 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="w-4 h-4 accent-brand-700" />
                Ingat saya
              </label>
              <button type="button" onClick={() => setForgotInfo(true)} className="font-semibold text-brand-700 hover:text-brand-900 cursor-pointer">
                Lupa kata sandi
              </button>
            </div>
            {forgotInfo && (
              <p role="status" className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-800">
                Atur ulang kata sandi belum tersedia di versi demo. Gunakan akun demo yang tertulis samar di kolom isian.
              </p>
            )}
            {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
            <button type="submit" className={`${btnPrimary} w-full`}>
              Masuk ke Panel Operator
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
