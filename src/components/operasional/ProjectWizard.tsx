/**
 * Alur input proyek 7 tahap: stepper, validasi bertahap, simpan draf, tinjau, pratinjau, dan publikasi.
 * Data tidak hilang saat berpindah tahap karena seluruh isian berada di satu objek draf
 * (disimpan otomatis di peramban, dan di server saat "Simpan & Lanjutkan"/"Simpan sebagai Draft").
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, Save, Send, Sparkles, X, AlertTriangle, CheckCircle2, Pencil, Info, MapPin, UserRound, Wallet, FileCheck2, Coins, ClipboardCheck } from 'lucide-react';

const STEP_ICONS = [Info, MapPin, UserRound, Wallet, FileCheck2, Coins, ClipboardCheck];
import {
  calculateBenefitBreakdown,
  formatDateID,
  formatNumberID,
  formatRupiah,
  integrityLabel,
  isLandBased,
  isPublished,
  orNotFilled,
  resolveProjectIntegrityModules,
  type CarbonProject,
} from '../../utils/carbonCalc';
import { validateForPublish, validateStep, type WorkflowStep } from '../../../shared/projects';
import { Step1Basic, Step2Location, Step3Owner, Step4Benefit, Step5Docs, Step6Units } from './WizardSteps';
import { Field, inputCls } from './fields';

export const STEPS = [
  { n: 1, short: 'Dasar', title: 'Informasi dasar', goal: 'Membentuk identitas dasar proyek karbon.' },
  { n: 2, short: 'Lokasi', title: 'Lokasi & kawasan', goal: 'Letak dan karakteristik kawasan proyek.' },
  { n: 3, short: 'Pemilik manfaat', title: 'Pemilik manfaat', goal: 'Transparansi pihak yang mengendalikan dan memperoleh manfaat.' },
  { n: 4, short: 'Bagi hasil', title: 'Benefit-sharing', goal: 'Transparansi pembagian dan realisasi manfaat ekonomi.' },
  { n: 5, short: 'Dokumen', title: 'Dokumen & verifikasi', goal: 'Kelengkapan dokumen dan tahapan pemeriksaan proyek.' },
  { n: 6, short: 'Unit & transaksi', title: 'Unit & transaksi', goal: 'Keterlacakan unit dan keterbukaan transaksi karbon.' },
  { n: 7, short: 'Tinjau', title: 'Tinjau & publikasi', goal: 'Periksa ringkasan, kelengkapan, dan skor CPIR sebelum terbit.' },
] as const;

type SaveResult = { ok: boolean; error?: string };

export interface ProjectWizardProps {
  project: CarbonProject;
  onChange: (p: CarbonProject) => void;
  step: number;
  maxStep: number;
  onStepChange: (step: number, maxStep: number) => void;
  isPublishedOnServer: boolean;
  onSaveDraft: (p: CarbonProject) => Promise<SaveResult>;
  onPublish: (p: CarbonProject) => Promise<SaveResult>;
  onPreview: (p: CarbonProject) => void;
  onViewPublic: (id: string) => void;
}

/** Persentase kelengkapan: field wajib + isian opsional yang memperkaya informasi publik. */
export function completeness(p: CarbonProject) {
  const requiredTotal = 15;
  const requiredMissing = validateForPublish(p);
  const docs = p.documentInputs ?? {};
  const optional: { label: string; ok: boolean; step: number }[] = [
    { label: 'Deskripsi proyek', ok: !!p.description?.trim(), step: 1 },
    { label: 'Lokasi proyek', ok: !!p.siteLocation?.trim(), step: 2 },
    { label: isLandBased(p.category) ? 'Informasi kawasan hutan' : 'Informasi area proyek', ok: !!p.forestAreaInfo?.trim(), step: 2 },
    { label: 'Struktur perusahaan', ok: !!p.corporateStructure?.trim(), step: 3 },
    { label: 'Perusahaan terafiliasi', ok: !!p.affiliatedCompanies?.trim(), step: 3 },
    { label: 'Metodologi', ok: !!p.methodology?.trim(), step: 5 },
    { label: 'Tanggal validasi', ok: !!p.validationDate?.trim(), step: 5 },
    { label: 'Tanggal verifikasi', ok: !!p.verificationDate?.trim(), step: 5 },
    { label: 'Status 5 dokumen proyek', ok: Object.values(docs).filter((d) => d?.status && d.status !== 'Belum Diisi').length >= 5, step: 5 },
    { label: 'Buffer unit', ok: p.bufferPct !== undefined && p.bufferPct !== null, step: 6 },
    { label: 'Riwayat transaksi', ok: (p.transactionInputs ?? []).length > 0, step: 6 },
    { label: 'Judul berita untuk warga', ok: !!p.newsHeadline?.trim(), step: 7 },
    { label: 'Ringkasan 30 detik', ok: !!p.newsSummary30s?.trim(), step: 7 },
  ];
  const done = Math.max(0, requiredTotal - requiredMissing.length) + optional.filter((o) => o.ok).length;
  const pct = Math.round((done / (requiredTotal + optional.length)) * 100);
  return { pct, requiredMissing, optionalMissing: optional.filter((o) => !o.ok) };
}

export const ProjectWizard: React.FC<ProjectWizardProps> = ({
  project: p,
  onChange,
  step,
  maxStep,
  onStepChange,
  isPublishedOnServer,
  onSaveDraft,
  onPublish,
  onPreview,
  onViewPublic,
}) => {
  const [showErrors, setShowErrors] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const update = (patch: Partial<CarbonProject>) => onChange({ ...p, ...patch });

  const stepIssues = useMemo(() => {
    const r: Record<number, ReturnType<typeof validateStep>> = {};
    for (const n of [1, 2, 3, 4, 5, 6] as WorkflowStep[]) r[n] = validateStep(p, n);
    return r;
  }, [p]);
  const errorsFor = (n: number) =>
    showErrors[n] && n <= 6 ? Object.fromEntries(stepIssues[n].map((i) => [i.field, i.message])) : ({} as Record<string, string>);

  // Pindah tahap: fokus ke judul tahap (pembaca layar & keyboard) dan gulir ke atas formulir.
  const goTo = (n: number, newMax = maxStep) => {
    onStepChange(n, Math.max(newMax, n));
    setNotice(null);
    requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const saveDraft = async (silent = false): Promise<boolean> => {
    if (isPublishedOnServer) return true; // perubahan proyek terbit disimpan lokal sampai dipublikasikan ulang
    if (!p.projectName.trim() && !p.referenceCode?.trim()) return true; // draf kosong cukup disimpan di peramban
    setBusy(true);
    const r = await onSaveDraft({ ...p, publicationStatus: 'draft' });
    setBusy(false);
    if (!silent || !r.ok) setNotice(r.ok ? { tone: 'ok', text: 'Draf tersimpan di server. Anda bisa melanjutkannya kapan saja dari Daftar Proyek.' } : { tone: 'err', text: r.error || 'Gagal menyimpan draf.' });
    return r.ok;
  };

  const next = async () => {
    if (step <= 6 && stepIssues[step].length > 0) {
      setShowErrors((s) => ({ ...s, [step]: true }));
      setNotice({ tone: 'err', text: `Lengkapi ${stepIssues[step].length} isian wajib di tahap ini sebelum melanjutkan.` });
      requestAnimationFrame(() => {
        const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.focus();
      });
      return;
    }
    await saveDraft(true);
    goTo(step + 1, Math.max(maxStep, step + 1));
  };

  const statusOf = (n: number): 'done' | 'current' | 'todo' | 'issue' => {
    if (n === step) return 'current';
    if (n > maxStep) return 'todo';
    if (n <= 6 && stepIssues[n].length > 0) return 'issue';
    return 'done';
  };

  const comp = completeness(p);
  const canPublish = comp.requiredMissing.length === 0;
  const current = STEPS[step - 1];

  return (
    <div className="space-y-5">
      {/* Stepper */}
      <nav aria-label="Tahapan input proyek" className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
        <div className="flex items-center justify-between gap-3 mb-3 px-1">
          <span className="text-sm font-semibold text-slate-700">
            Tahap {step} dari 7 <span className="ml-2 text-brand-800">{current.title}</span>
          </span>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">Kelengkapan {comp.pct}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden mb-3" aria-hidden="true">
          <div className="h-full bg-brand-600 rounded-full transition-all duration-300" style={{ width: `${((step - 1) / 6) * 100}%` }} />
        </div>
        <ol className="flex gap-1.5 overflow-x-auto [scrollbar-width:thin] p-0.5 pb-1.5">
          {STEPS.map((s) => {
            const st = statusOf(s.n);
            const reachable = s.n <= maxStep;
            return (
              <li key={s.n} className="shrink-0 lg:flex-1 lg:min-w-0">
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => goTo(s.n)}
                  aria-current={st === 'current' ? 'step' : undefined}
                  aria-label={`Tahap ${s.n}: ${s.title} (${st === 'done' ? 'selesai' : st === 'current' ? 'sedang diisi' : st === 'issue' ? 'perlu dilengkapi' : 'belum'})`}
                  className={`w-full flex lg:flex-col items-center gap-2 lg:gap-1 rounded-xl border-2 px-2.5 py-2 text-left lg:text-center transition ${
                    st === 'current' ? 'border-brand-600 bg-brand-50' : reachable ? 'border-transparent hover:bg-slate-50 cursor-pointer' : 'border-transparent opacity-60 cursor-not-allowed'
                  }`}
                >
                  <span
                    className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${
                      st === 'done' ? 'bg-brand-700 text-white' : st === 'current' ? 'bg-white border-2 border-brand-700 text-brand-800' : st === 'issue' ? 'bg-amber-100 text-amber-800 border border-amber-400' : 'bg-slate-100 text-slate-500'
                    }`}
                    aria-hidden="true"
                  >
                    {st === 'done' ? <Check className="w-4 h-4" /> : st === 'issue' ? '!' : s.n}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 whitespace-nowrap lg:truncate">{s.short}</span>
                    <span className={`block text-xs ${st === 'issue' ? 'text-amber-800' : 'text-slate-500'}`}>
                      {st === 'done' ? 'Selesai' : st === 'current' ? 'Sedang diisi' : st === 'issue' ? 'Perlu dilengkapi' : 'Belum'}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Isi tahap */}
      <section aria-labelledby="wizard-step-title" className="rounded-2xl border border-slate-200 bg-white shadow-sm animate-[fadeIn_.2s_ease-out]" key={step}>
        {/* Kepala kartu: ikon, judul, dan penjelasan tahap */}
        <div className="flex items-start gap-3.5 border-b border-slate-200 px-5 sm:px-7 py-5">
          <span className="w-10 h-10 shrink-0 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center" aria-hidden="true">
            {React.createElement(STEP_ICONS[step - 1], { className: 'w-5 h-5' })}
          </span>
          <div className="min-w-0">
            <h2 id="wizard-step-title" ref={headingRef} tabIndex={-1} className="text-lg font-bold text-slate-900 focus:outline-none">
              {current.title}
            </h2>
            <p className="mt-0.5 text-[15px] text-slate-600">{current.goal}</p>
          </div>
        </div>
        <div className="px-5 sm:px-7 py-6">
        {step <= 6 && (
          <p className="mb-5 text-sm text-slate-600">
            Kolom bertanda <sup className="text-rose-600">*</sup> wajib diisi.
          </p>
        )}

        {step === 1 && <Step1Basic p={p} update={update} errors={errorsFor(1)} />}
        {step === 2 && <Step2Location p={p} update={update} errors={errorsFor(2)} />}
        {step === 3 && <Step3Owner p={p} update={update} errors={errorsFor(3)} />}
        {step === 4 && <Step4Benefit p={p} update={update} errors={errorsFor(4)} />}
        {step === 5 && <Step5Docs p={p} update={update} errors={errorsFor(5)} />}
        {step === 6 && <Step6Units p={p} update={update} errors={errorsFor(6)} />}
        {step === 7 && <ReviewStep p={p} update={update} comp={comp} onEdit={(n) => goTo(n)} />}

        {notice && (
          <p role={notice.tone === 'err' ? 'alert' : 'status'} className={`mt-5 rounded-xl px-4 py-3 text-sm font-semibold ${notice.tone === 'ok' ? 'bg-brand-50 text-brand-800' : 'bg-rose-50 text-rose-800'}`}>
            {notice.text}
          </p>
        )}

        {/* Tombol navigasi tahap */}
        <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => goTo(step - 1)}
            disabled={step === 1}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" /> {step === 7 ? 'Kembali untuk mengedit' : 'Kembali'}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => saveDraft(false)}
              disabled={busy || isPublishedOnServer}
              title={isPublishedOnServer ? 'Proyek ini sudah terbit. Perubahan tersimpan di peramban dan tampil di publik setelah dipublikasikan ulang.' : undefined}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" /> Simpan sebagai Draft
            </button>
            {step < 7 ? (
              <button type="button" onClick={next} disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-60 cursor-pointer">
                Simpan &amp; Lanjutkan <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <>
                <button type="button" onClick={() => onPreview(p)} className="inline-flex items-center gap-1.5 rounded-xl border border-brand-700 bg-white px-4 py-2.5 text-sm font-semibold text-brand-800 hover:bg-brand-50 cursor-pointer">
                  <Eye className="w-4 h-4" aria-hidden="true" /> Pratinjau Open Publik
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  disabled={!canPublish || busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" /> {isPublishedOnServer ? 'Publikasikan Perubahan' : 'Publikasikan Proyek'}
                </button>
              </>
            )}
          </div>
        </div>
        {step === 7 && !canPublish && (
          <p className="mt-3 text-sm text-rose-700">Publikasi dinonaktifkan sampai semua isian wajib lengkap (lihat daftar di atas).</p>
        )}
        {step === 7 && isPublishedOnServer && (
          <p className="mt-3 text-sm">
            <button type="button" onClick={() => onViewPublic(p.id)} className="font-semibold text-brand-800 underline cursor-pointer">
              Lihat versi yang sedang tampil di Open Publik
            </button>
          </p>
        )}
        </div>
      </section>

      {confirmOpen && (
        <PublishDialog
          p={p}
          busy={busy}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={async () => {
            setBusy(true);
            const r = await onPublish({ ...p, publicationStatus: 'published' });
            setBusy(false);
            setConfirmOpen(false);
            // Bila berhasil, layar induk mengosongkan formulir dan menampilkan pesan berhasil.
            setNotice(r.ok ? null : { tone: 'err', text: r.error || 'Gagal mempublikasikan.' });
          }}
        />
      )}
    </div>
  );
};

/* ================================================================ TAHAP 7 */
const ReviewStep: React.FC<{
  p: CarbonProject;
  update: (patch: Partial<CarbonProject>) => void;
  comp: ReturnType<typeof completeness>;
  onEdit: (step: number) => void;
}> = ({ p, update, comp, onEdit }) => {
  const b = calculateBenefitBreakdown(p);
  const m = resolveProjectIntegrityModules(p);
  const docsFilled = m.documents.filter((d) => d.status !== 'Belum Diisi').length;
  const sections: { step: number; title: string; rows: [string, React.ReactNode][] }[] = [
    { step: 1, title: 'Profil proyek', rows: [['Nama', orNotFilled(p.projectName)], ['Project ID', orNotFilled(p.referenceCode)], ['Pengembang', orNotFilled(p.companyName)], ['Sektor', p.category], ['Periode', orNotFilled(p.projectPeriod)]] },
    { step: 2, title: 'Lokasi', rows: [['Lokasi administrasi', orNotFilled(p.villageLocation)], ['Luas', `${formatNumberID(p.forestAreaHa)} ha`]] },
    { step: 3, title: 'Pemilik manfaat', rows: [['Nama', orNotFilled(p.beneficialOwnerName)], ['Kendali', `${p.controlPercentage}%`], ['Status integritas', integrityLabel(p.integrityStatus)]] },
    { step: 4, title: 'Benefit-sharing', rows: [['Nilai penjualan', formatRupiah(p.totalCarbonValueIDR, true)], ['Bagian masyarakat', `${p.shareCommunityPct}% · ${formatRupiah(b.communityIDR, true)}`], ['Total alokasi', `${b.totalPct}%`], ['Realisasi', `${p.disbursementProgressPct}%`]] },
    { step: 5, title: 'Dokumentasi & verifikasi', rows: [['LVV', orNotFilled(p.vvbName)], ['Klaim / terverifikasi', `${formatNumberID(m.verification.claimedReductionTon)} / ${formatNumberID(m.verification.verifiedReductionTon)} ton karbon`], ['Tanggal verifikasi', formatDateID(p.verificationDate)], ['Dokumen terisi', `${docsFilled} dari 5`]] },
    { step: 6, title: 'Unit karbon & transaksi', rows: [['Issued', formatNumberID(m.unitTracking.issuedUnits)], ['Transferred / retired', `${formatNumberID(m.unitTracking.transferredUnits)} / ${formatNumberID(m.unitTracking.retiredUnits)}`], ['Transaksi', `${m.transactions.length} catatan`], ['Neraca', m.unitTracking.isConsistent ? 'Konsisten' : 'Tidak konsisten']] },
  ];
  return (
    <div className="space-y-6">
      {/* Kelengkapan */}
      <div className="rounded-xl border border-slate-200 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-slate-900">Kelengkapan data</span>
          <span className="text-sm font-extrabold tabular-nums text-brand-800">{comp.pct}%</span>
        </div>
        <div className="mt-2 h-2.5 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={comp.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Kelengkapan data">
          <div className="h-full bg-brand-600 rounded-full" style={{ width: `${comp.pct}%` }} />
        </div>
        {comp.requiredMissing.length > 0 ? (
          <div className="mt-3 rounded-lg bg-rose-50 border border-rose-200 p-3">
            <p className="text-sm font-bold text-rose-800 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" /> Wajib dilengkapi sebelum publikasi
            </p>
            <ul className="mt-1.5 space-y-1 text-sm text-rose-900">
              {comp.requiredMissing.map((i) => (
                <li key={`${i.step}-${i.field}`}>
                  Tahap {i.step}: {i.message}{' '}
                  <button type="button" onClick={() => onEdit(i.step)} className="font-semibold underline cursor-pointer">Perbaiki</button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-3 text-sm font-semibold text-brand-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Semua isian wajib lengkap. Proyek siap dipublikasikan.
          </p>
        )}
      </div>

      {/* Ringkasan tahap 1–6 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sections.map((s) => (
          <div key={s.step} className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">{s.title}</h3>
              <button type="button" onClick={() => onEdit(s.step)} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-800 hover:underline cursor-pointer" aria-label={`Edit ${s.title} (tahap ${s.step})`}>
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" /> Edit
              </button>
            </div>
            <dl className="mt-2 space-y-1 text-sm">
              {s.rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-semibold text-slate-900 text-right tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>

      {/* CPIR */}
      <div className="rounded-xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Hasil CPIR</h3>
          </div>
          <div className="rounded-xl bg-brand-900 px-4 py-2 text-white text-right">
            <div className="text-xl font-extrabold tabular-nums">{m.cpir.overallScore.toFixed(1).replace('.', ',')} / 5,0</div>
            <div className="text-xs text-emerald-200">{m.cpir.gradeLabel.split(' (')[0]}</div>
          </div>
        </div>
        <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
          {m.cpir.indicators.map((ind) => (
            <li key={ind.id} className="flex justify-between gap-2">
              <span className="text-slate-600">{ind.name} ({ind.weightPct}%)</span>
              <span className="font-bold tabular-nums">{ind.score.toFixed(1).replace('.', ',')}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Konten warga + informasi publik */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Konten untuk warga</h3>
            <button
              type="button"
              onClick={() =>
                update({
                  newsHeadline: `Dana Karbon ${formatRupiah(b.communityIDR, true)} untuk Warga ${p.villageLocation} dari ${p.projectName}`,
                  newsSummary30s: `Dari penjualan karbon senilai ${formatRupiah(p.totalCarbonValueIDR, true)} di kawasan ${formatNumberID(p.forestAreaHa)} ha, masyarakat menerima ${p.shareCommunityPct}% (${formatRupiah(b.communityIDR, true)}). Saat ini ${p.disbursementProgressPct}% dana telah tersalurkan.`,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-brand-700 px-2.5 py-1.5 text-xs font-semibold text-brand-800 hover:bg-brand-50 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Susun dari angka
            </button>
          </div>
          <Field id="f-newsHeadline" label="Judul berita">
            {(a) => <input {...a} type="text" className={inputCls} value={p.newsHeadline} onChange={(e) => update({ newsHeadline: e.target.value })} />}
          </Field>
          <Field id="f-newsSummary" label="Ringkasan 30 detik">
            {(a) => <textarea {...a} rows={3} className={inputCls} value={p.newsSummary30s} onChange={(e) => update({ newsSummary30s: e.target.value })} />}
          </Field>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-slate-900 mb-1">Informasi yang ditampilkan ke publik</legend>
          {(
            [
              ['showBeneficialOwner', 'Identitas pemilik manfaat'],
              ['showCommunityFunds', 'Rincian dana warga'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 cursor-pointer">
              <span className="text-sm text-slate-800">{label}</span>
              <input type="checkbox" role="switch" checked={p[k]} onChange={(e) => update({ [k]: e.target.checked } as Partial<CarbonProject>)} className="w-5 h-5 accent-brand-700" />
            </label>
          ))}
          <p className="text-xs text-slate-500">Bagian yang dimatikan tidak ditampilkan di halaman Open Publik.</p>
        </fieldset>
      </div>
    </div>
  );
};

/* ================================================================ DIALOG KONFIRMASI */
const PublishDialog: React.FC<{ p: CarbonProject; busy: boolean; onCancel: () => void; onConfirm: () => void }> = ({ p, busy, onCancel, onConfirm }) => {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  const shown = [
    ['Profil, lokasi, bagi hasil, dokumen, verifikasi, unit, transaksi, dan skor CPIR', true],
    ['Identitas pemilik manfaat', p.showBeneficialOwner],
    ['Rincian dana warga', p.showCommunityFunds],
  ] as const;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4" onClick={onCancel}>
      <div role="dialog" aria-modal="true" aria-labelledby="publish-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <h2 id="publish-title" className="text-lg font-extrabold text-slate-900">
            Publikasikan "{p.projectName}"?
          </h2>
          <button type="button" onClick={onCancel} aria-label="Tutup" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-2 text-sm text-slate-700">Proyek akan langsung tampil di Open Publik dan dapat dilihat siapa saja. Yang ditampilkan:</p>
        <ul className="mt-3 space-y-1.5 text-sm">
          {shown.map(([label, on]) => (
            <li key={label} className="flex items-start gap-2">
              {on ? <Check className="w-4 h-4 mt-0.5 text-brand-700 shrink-0" aria-hidden="true" /> : <X className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" aria-hidden="true" />}
              <span className={on ? 'text-slate-900' : 'text-slate-500 line-through'}>{label}</span>
              <span className="sr-only">{on ? '(ditampilkan)' : '(disembunyikan)'}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500">Data ini adalah isian prototipe, bukan data resmi pemerintah.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer">
            Batal
          </button>
          <button ref={confirmRef} type="button" onClick={onConfirm} disabled={busy} className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-60 cursor-pointer">
            {busy ? 'Mempublikasikan…' : 'Ya, publikasikan'}
          </button>
        </div>
      </div>
    </div>
  );
};
