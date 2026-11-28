import React, { useState } from 'react';
import { BarChart3, FilePlus2, Landmark, Search } from 'lucide-react';
import type { CarbonProject } from '../../utils/carbonCalc';
import { OFFICIAL_CHANNELS, type ComplaintInput } from '../../../shared/complaints';
import { ComplaintForm, type SubmitResult } from './ComplaintForm';
import { ComplaintReceipt } from './ComplaintReceipt';
import { ComplaintStats } from './ComplaintStats';
import { ComplaintTracker } from './ComplaintTracker';
import { ExternalChannelButton } from './ui';

type PortalTab = 'ajukan' | 'lacak' | 'statistik';

/** Modul 8, Pengaduan dan Audit (tampilan publik). */
export const ComplaintPortal: React.FC<{ projects: CarbonProject[]; initialProjectId?: string | null }> = ({ projects, initialProjectId }) => {
  const [tab, setTab] = useState<PortalTab>('ajukan');
  const [submitted, setSubmitted] = useState<{ result: SubmitResult; input: ComplaintInput } | null>(null);
  const [trackCreds, setTrackCreds] = useState<{ ticket: string; code: string } | null>(null);
  const [formKey, setFormKey] = useState(0);

  const tabs: { id: PortalTab; label: string; icon: React.ElementType }[] = [
    { id: 'ajukan', label: 'Ajukan Pengaduan', icon: FilePlus2 },
    { id: 'lacak', label: 'Lacak Pengaduan', icon: Search },
    { id: 'statistik', label: 'Transparansi Pengaduan', icon: BarChart3 },
  ];

  return (
    <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 pt-10 pb-16">
      <section className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-brand-900 tracking-tight" style={{ textWrap: 'balance' }}>
          Pengaduan dan Audit Integritas Proyek Karbon
        </h1>
        <p className="mt-3 text-base text-slate-700 leading-relaxed max-w-3xl">
          Laporkan dugaan penyimpangan pada setiap tahap proyek karbon, mulai dari perencanaan, validasi, verifikasi, penerbitan
          unit, dan transaksi hingga pembagian manfaat. Identitas pelapor kami jaga kerahasiaannya.
        </p>

        {/* Alur pengaduan: kartu bertingkat yang saling terhubung garis */}
        <ol className="mt-8 grid grid-cols-1 lg:grid-cols-4 gap-6" aria-label="Alur pengaduan">
          {[
            { t: 'Kirim Laporan', d: 'Isi formulir pengaduan secara lengkap dan jelas.' },
            { t: 'Simpan Nomor Tiket', d: 'Catat nomor tiket dan kode akses Anda.' },
            { t: 'Proses Verifikasi', d: 'Petugas memeriksa laporan lalu meneruskannya ke instansi.' },
            { t: 'Pantau Status', d: 'Lihat perkembangan laporan melalui menu Lacak Pengaduan.' },
          ].map((s, i, arr) => (
            <li key={s.t} className="relative">
              {i < arr.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute bg-brand-600 left-1/2 -bottom-6 h-6 w-[3px] -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:bottom-auto lg:top-1/2 lg:-right-6 lg:h-[3px] lg:w-6 lg:-translate-y-1/2"
                />
              )}
              <div className="h-full flex flex-col items-center text-center rounded-2xl border border-brand-100 bg-white px-5 py-6 shadow-md shadow-brand-900/5 ring-1 ring-black/[0.02] transition hover:-translate-y-0.5 hover:shadow-lg">
                <span className="w-11 h-11 rounded-full bg-brand-700 text-white text-base font-extrabold flex items-center justify-center ring-4 ring-brand-50">
                  {i + 1}
                </span>
                <div className="mt-3 text-[15px] font-bold text-slate-900">{s.t}</div>
                <div className="mt-1 text-sm text-slate-600 leading-snug">{s.d}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div role="tablist" aria-label="Menu pengaduan" className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-8 rounded-2xl bg-slate-100 p-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === t.id ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <t.icon className="w-4 h-4" aria-hidden="true" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'ajukan' &&
        (submitted ? (
          <ComplaintReceipt
            result={submitted.result}
            input={submitted.input}
            onTrack={(ticket, code) => {
              setTrackCreds({ ticket, code });
              setTab('lacak');
            }}
            onNew={() => {
              setSubmitted(null);
              setFormKey((k) => k + 1);
            }}
          />
        ) : (
          <ComplaintForm
            key={formKey}
            projects={projects}
            initialProjectId={initialProjectId}
            onSubmitted={(result, input) => {
              setSubmitted({ result, input });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ))}
      {tab === 'lacak' && <ComplaintTracker initialTicket={trackCreds?.ticket} initialCode={trackCreds?.code} />}
      {tab === 'statistik' && <ComplaintStats />}

      <section className="mt-12 rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Landmark className="w-4 h-4 text-[#146C38]" /> Kanal pengaduan resmi pemerintah
        </h2>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[OFFICIAL_CHANNELS.egakkum, OFFICIAL_CHANNELS.sp4n_lapor].map((ch) => (
            <div key={ch.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-sm font-bold text-slate-800">{ch.name}</div>
              <p className="mt-1 text-xs text-slate-600">{ch.scope}</p>
              <div className="mt-3">
                <ExternalChannelButton name={ch.name.split(' (')[0]} url={ch.url!} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
};
