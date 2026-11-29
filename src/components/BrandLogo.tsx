/**
 * Logo KarbonKita bersama untuk semua halaman (Login, Portal Publik, Panel Operator, Panel Pengawasan).
 * Simbol berupa dua tangan yang menopang molekul karbon dan daun. Tulisan memakai Poppins,
 * "Karbon" hijau tua dan "Kita" hijau daun. Pada latar gelap simbol diberi alas putih agar tetap terbaca.
 */
import React from 'react';

const LOGO_SRC = `${import.meta.env.BASE_URL}brand/karbonkita-logo.png`;

export const KarbonKitaMark: React.FC<{ className?: string; onDark?: boolean }> = ({ className = 'w-10 h-10', onDark = false }) =>
  onDark ? (
    <span className={`inline-flex items-center justify-center rounded-xl bg-white p-1 ${className}`} aria-hidden="true">
      <img src={LOGO_SRC} alt="" className="h-full w-full object-contain" />
    </span>
  ) : (
    <img src={LOGO_SRC} alt="" aria-hidden="true" className={`object-contain ${className}`} />
  );

export const BrandLogo: React.FC<{
  /** 'dark' = di atas latar hijau tua (Login, footer); 'light' = di atas latar putih. */
  tone?: 'light' | 'dark';
  /** Teks kecil di bawah nama. Bawaan: "Portal Keterbukaan Karbon Desa". */
  subtitle?: string;
  size?: 'md' | 'lg';
  className?: string;
}> = ({ tone = 'light', subtitle = 'Portal Keterbukaan Karbon Desa', size = 'md', className = '' }) => (
  <span className={`inline-flex items-center gap-2.5 ${className}`}>
    <KarbonKitaMark onDark={tone === 'dark'} className={size === 'lg' ? 'w-12 h-12 shrink-0' : 'w-10 h-10 shrink-0'} />
    <span className="flex flex-col leading-none text-left">
      <span
        className={`${size === 'lg' ? 'text-2xl' : 'text-lg'} font-bold tracking-tight`}
        style={{ fontFamily: "'Poppins', 'Plus Jakarta Sans', sans-serif" }}
      >
        <span className={tone === 'dark' ? 'text-white' : 'text-[#1F5A30]'}>Karbon</span>
        <span className={tone === 'dark' ? 'text-[#A9D97C]' : 'text-[#6FA83A]'}>Kita</span>
      </span>
      {subtitle && (
        <span className={`mt-1 text-xs font-semibold ${tone === 'dark' ? 'text-emerald-200' : 'text-slate-600'}`}>
          {subtitle}
        </span>
      )}
    </span>
  </span>
);
