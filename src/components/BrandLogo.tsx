/**
 * Logo EcoTrace bersama — satu sumber desain untuk semua halaman (Login, Open Publik,
 * detail proyek, Ruang Teknisi, Dasbor Pengaduan). Simbol, proporsi, dan tipografi sama;
 * hanya warna teks yang menyesuaikan latar (gelap/terang) agar tetap terbaca.
 */
import React, { useId } from 'react';

export const EcoTraceMark: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => {
  const uid = useId().replace(/:/g, '');
  const g1 = `ecotrace-leaf-a-${uid}`;
  const g2 = `ecotrace-leaf-b-${uid}`;
  return (
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={g1} x1="6" y1="8" x2="42" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="55%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient id={g2} x1="12" y1="18" x2="38" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <path
        d="M8 12C17 13 25 18 29 27C32 19 37 15 43 15C38 22 35 32 25 38C15 43 8 36 12 28C15 22 12 16 8 12Z"
        fill={`url(#${g1})`}
        stroke="#6EE7B7"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11 19C18 20 23 24 26 31C23 34 17 35 14 31C17 28 15 22 11 19Z" fill={`url(#${g2})`} opacity="0.9" />
      <path d="M16 36C23 36 30 30 35 20" stroke="#A7F3D0" strokeWidth="1.4" strokeLinecap="round" opacity="0.75" />
    </svg>
  );
};

export const BrandLogo: React.FC<{
  /** 'dark' = di atas latar hijau tua (Login, footer); 'light' = di atas latar putih. */
  tone?: 'light' | 'dark';
  /** Teks kecil di bawah nama. Bawaan: "Carbon Integrity Portal". */
  subtitle?: string;
  size?: 'md' | 'lg';
  className?: string;
}> = ({ tone = 'light', subtitle = 'Carbon Integrity Portal', size = 'md', className = '' }) => (
  <span className={`inline-flex items-center gap-2.5 ${className}`}>
    <EcoTraceMark className={size === 'lg' ? 'w-10 h-10 shrink-0' : 'w-9 h-9 shrink-0'} />
    <span className="flex flex-col leading-none text-left">
      <span
        className={`${size === 'lg' ? 'text-2xl' : 'text-lg'} font-extrabold tracking-tight ${
          tone === 'dark' ? 'text-white' : 'text-brand-800'
        }`}
      >
        EcoTrace
      </span>
      {subtitle && (
        <span className={`mt-1 text-xs font-semibold ${tone === 'dark' ? 'text-emerald-200' : 'text-slate-600'}`}>
          {subtitle}
        </span>
      )}
    </span>
  </span>
);
