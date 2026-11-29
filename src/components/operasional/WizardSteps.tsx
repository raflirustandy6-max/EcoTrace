/**
 * Isi Tahap 1–6 alur input proyek. Setiap tahap hanya menampilkan field yang relevan
 * (conditional fields per sektor). Kalkulasi tetap memakai fungsi di carbonCalc.ts.
 */
import React, { useState } from 'react';
import { Plus, ShieldCheck, Trash2 } from 'lucide-react';
import {
  DOCUMENT_STATUSES,
  PROJECT_CATEGORIES,
  PROJECT_DOCUMENT_TYPES,
  REGISTRATION_STAGES,
  registrationStageLabel,
  TRANSACTION_CHANNELS,
  calculateBenefitBreakdown,
  formatNumberID,
  formatRupiah,
  integrityLabel,
  isLandBased,
  rebalanceAllocations,
  resolveProjectIntegrityModules,
  type AllocationKey,
  type CarbonProject,
  type CarbonTransactionInput,
  type DocumentVerificationStatus,
  type ProjectCategory,
  type ProjectDocumentInput,
  type ProjectDocumentType,
  type RegistrationStageName,
  type TransactionChannel,
} from '../../utils/carbonCalc';
import { Field, SectionTitle, inputCls, numValue, toNum, Ex, NumInput } from './fields';

export interface StepProps {
  p: CarbonProject;
  update: (patch: Partial<CarbonProject>) => void;
  errors: Record<string, string>;
}

const CHANNEL_LABEL: Record<TransactionChannel, string> = {
  'Bursa Karbon': 'Bursa Karbon',
  'OTC (Perdagangan Langsung)': 'Perdagangan Langsung (Direct/OTC)',
};

/* ================================================================ TAHAP 1 */
export const Step1Basic: React.FC<StepProps> = ({ p, update, errors }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    <Field id="f-projectName" label="Nama proyek" required error={errors.projectName} className="md:col-span-2">
      {(a) => <input {...a} type="text" className={inputCls} value={p.projectName} onChange={(e) => update({ projectName: e.target.value })} placeholder="Nama lengkap proyek karbon" />}
    </Field>
    <Field id="f-referenceCode" label="Project ID / kode referensi" required error={errors.referenceCode} hint={<>Kode unik proyek, contoh <Ex>KRB-2026-001</Ex></>}>
      {(a) => <input {...a} type="text" className={`${inputCls} font-mono`} value={p.referenceCode ?? ''} onChange={(e) => update({ referenceCode: e.target.value })} />}
    </Field>
    <Field id="f-companyName" label="Nama pengembang" required error={errors.companyName} hint={<>Nama badan pelaksana, contoh <Ex>PT Hutan Lestari</Ex></>}>
      {(a) => <input {...a} type="text" className={inputCls} value={p.companyName} onChange={(e) => update({ companyName: e.target.value })} />}
    </Field>
    <Field id="f-category" label="Sektor proyek" required error={errors.category} hint="Pilihan sektor menentukan isian pada tahap berikutnya.">
      {(a) => (
        <select {...a} className={`${inputCls} ${p.category ? '' : 'text-slate-400'} [&>option]:text-slate-900`} value={p.category ?? ''} onChange={(e) => update({ category: (e.target.value || undefined) as ProjectCategory | undefined })}>
          <option value="" disabled>
            Pilih sektor proyek
          </option>
          {PROJECT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      )}
    </Field>
    <Field id="f-projectPeriod" label="Periode proyek" required error={errors.projectPeriod} hint={<>Bulan dan tahun mulai sampai selesai, contoh <Ex>Jan 2026 sampai Des 2035</Ex></>}>
      {(a) => <input {...a} type="text" className={inputCls} value={p.projectPeriod ?? ''} onChange={(e) => update({ projectPeriod: e.target.value })} />}
    </Field>
    <Field id="f-villageLocation" label="Lokasi administrasi" required error={errors.villageLocation} hint={<>Tuliskan lengkap, contoh <Ex>Desa Sungai Asam, Kab. Kubu Raya, Kalimantan Barat</Ex></>} className="md:col-span-2">
      {(a) => <input {...a} type="text" className={inputCls} value={p.villageLocation} onChange={(e) => update({ villageLocation: e.target.value })} />}
    </Field>
    <Field id="f-description" label="Deskripsi proyek" hint={<>Jelaskan tujuan proyek dalam <Ex>1 sampai 2 kalimat</Ex> yang mudah dipahami warga</>} className="md:col-span-2">
      {(a) => <textarea {...a} rows={3} className={inputCls} value={p.description ?? ''} onChange={(e) => update({ description: e.target.value })} />}
    </Field>
  </div>
);

/* ================================================================ TAHAP 2 */
export const Step2Location: React.FC<StepProps> = ({ p, update, errors }) => {
  const land = isLandBased(p.category);
  const breakdown = calculateBenefitBreakdown(p);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field id="f-siteLocation" label="Lokasi proyek" hint={<>Nama kawasan atau letak umum, contoh <Ex>Hutan Lindung Bukit Raya</Ex></>}>
          {(a) => <input {...a} type="text" className={inputCls} value={p.siteLocation ?? ''} onChange={(e) => update({ siteLocation: e.target.value })} />}
        </Field>
        <Field
          id="f-forestAreaHa"
          label={land ? 'Luas kawasan (hektare)' : 'Luas area proyek (hektare)'}
          required
          error={errors.forestAreaHa}
          hint={breakdown.footballFieldsEquivalent > 0 ? `Setara ±${formatNumberID(breakdown.footballFieldsEquivalent)} lapangan sepak bola.` : undefined}
        >
          {(a) => <input {...a} type="number" min={0} step="any" inputMode="decimal" className={`${inputCls} tabular-nums`} value={numValue(p.forestAreaHa)} onChange={(e) => update({ forestAreaHa: toNum(e.target.value) })} />}
        </Field>
        <Field id="f-forestAreaInfo" label={land ? 'Informasi kawasan hutan' : 'Informasi area proyek'} hint={land ? 'Status kawasan, tutupan lahan, atau fungsi hutan.' : 'Jenis fasilitas atau area energi bersih.'} className="md:col-span-2">
          {(a) => <textarea {...a} rows={2} className={inputCls} value={p.forestAreaInfo ?? ''} onChange={(e) => update({ forestAreaInfo: e.target.value })} />}
        </Field>
        {land && (
          <Field
            id="f-restorationInfo"
            label={p.category === 'Mangrove & Pesisir' ? 'Informasi restorasi mangrove' : 'Informasi restorasi hutan / gambut'}
            hint="Isi bila ada kegiatan restorasi, boleh dikosongkan."
            className="md:col-span-2"
          >
            {(a) => <textarea {...a} rows={2} className={inputCls} value={p.restorationInfo ?? ''} onChange={(e) => update({ restorationInfo: e.target.value })} />}
          </Field>
        )}
      </div>
    </div>
  );
};

/* ================================================================ TAHAP 3 */
export const Step3Owner: React.FC<StepProps> = ({ p, update, errors }) => (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
    <Field id="f-beneficialOwnerName" label="Nama pemilik manfaat" required error={errors.beneficialOwnerName} hint={<>Orang yang <Ex>sebenarnya mengendalikan</Ex> atau menerima manfaat proyek</>} className="md:col-span-2">
      {(a) => <input {...a} type="text" className={inputCls} value={p.beneficialOwnerName} onChange={(e) => update({ beneficialOwnerName: e.target.value })} />}
    </Field>
    <Field id="f-controlPercentage" label="Kepemilikan / kendali (%)" required error={errors.controlPercentage}>
      {(a) => <input {...a} type="number" min={0} max={100} step="any" className={`${inputCls} tabular-nums`} value={numValue(p.controlPercentage)} onChange={(e) => update({ controlPercentage: toNum(e.target.value, 0, 100) })} />}
    </Field>
    <Field id="f-corporateStructure" label="Struktur perusahaan" hint={<>Urutan kepemilikan, contoh <Ex>Induk, anak usaha, pelaksana proyek</Ex></>} className="md:col-span-3">
      {(a) => <textarea {...a} rows={2} className={inputCls} value={p.corporateStructure ?? ''} onChange={(e) => update({ corporateStructure: e.target.value })} />}
    </Field>
    <Field id="f-affiliatedCompanies" label="Perusahaan terafiliasi" hint={<>Pisahkan setiap nama dengan <Ex>koma</Ex></>} className="md:col-span-3">
      {(a) => <input {...a} type="text" className={inputCls} value={p.affiliatedCompanies} onChange={(e) => update({ affiliatedCompanies: e.target.value })} />}
    </Field>
    <div className="md:col-span-3 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
      <ShieldCheck className="w-5 h-5 mt-0.5 shrink-0 text-brand-700" aria-hidden="true" />
      <p className="text-sm text-slate-700">
        Status integritas pemilik manfaat saat ini <Ex>{integrityLabel(p.integrityStatus)}</Ex>. Status ini ditetapkan oleh petugas pengawas pemerintah melalui Panel Pengawasan, bukan oleh pengembang proyek.
      </p>
    </div>
  </div>
);

/* ================================================================ TAHAP 4 */
export const Step4Benefit: React.FC<StepProps> = ({ p, update, errors }) => {
  const [autoBalance, setAutoBalance] = useState(true);
  const b = calculateBenefitBreakdown(p);
  const setShare = (key: AllocationKey, raw: number) => {
    if (autoBalance) {
      update(
        rebalanceAllocations(
          { shareCommunityPct: p.shareCommunityPct, sharePatrolPct: p.sharePatrolPct, shareStatePct: p.shareStatePct, shareCompanyPct: p.shareCompanyPct },
          key,
          raw
        )
      );
    } else update({ [key]: Math.min(100, Math.max(0, Math.round(raw))) } as Partial<CarbonProject>);
  };
  const rows: { key: AllocationKey; label: string; idr: number; color: string }[] = [
    { key: 'shareCommunityPct', label: 'Bagian masyarakat / desa', idr: b.communityIDR, color: 'accent-brand-700' },
    { key: 'sharePatrolPct', label: 'Patroli & pengelolaan kawasan', idr: b.patrolIDR, color: 'accent-emerald-500' },
    { key: 'shareStatePct', label: 'Setoran negara / PNBP', idr: b.stateIDR, color: 'accent-amber-600' },
    { key: 'shareCompanyPct', label: 'Bagian pengembang', idr: b.companyIDR, color: 'accent-slate-500' },
  ];
  return (
    <div className="space-y-5">
      <Field id="f-totalCarbonValueIDR" label="Nilai penjualan karbon (Rupiah)" required error={errors.totalCarbonValueIDR} hint={p.totalCarbonValueIDR > 0 ? <>Terbaca sebagai <Ex>{formatRupiah(p.totalCarbonValueIDR, true)}</Ex></> : <>Tulis angka tanpa titik, contoh <Ex>5000000000</Ex></>}>
        {(a) => <input {...a} type="number" min={0} step="any" inputMode="numeric" className={`${inputCls} tabular-nums md:max-w-md`} value={numValue(p.totalCarbonValueIDR)} onChange={(e) => update({ totalCarbonValueIDR: Math.round(toNum(e.target.value)) })} />}
      </Field>

      <div className="rounded-xl border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <span className="text-sm font-bold text-slate-900">Alokasi manfaat</span>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={autoBalance} onChange={(e) => setAutoBalance(e.target.checked)} className="rounded border-slate-300" />
            Seimbangkan otomatis ke 100%
          </label>
        </div>
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.key} className="grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_88px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4 py-3">
              <label htmlFor={`f-${r.key}`} className="text-sm font-semibold text-slate-800">{r.label}</label>
              <input aria-label={`${r.label}, geser`} type="range" min={0} max={100} value={p[r.key]} onChange={(e) => setShare(r.key, Number(e.target.value))} className={`col-span-2 sm:col-span-1 order-3 sm:order-none w-full cursor-pointer ${r.color}`} />
              <div className="flex items-center gap-1">
                <NumInput id={`f-${r.key}`} min={0} max={100} placeholder="0" className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-sm tabular-nums text-right" value={p[r.key]} onValue={(n) => setShare(r.key, n)} />
                <span className="text-sm text-slate-600">%</span>
              </div>
              <span className="hidden sm:block text-right text-sm font-semibold tabular-nums text-slate-900">{formatRupiah(r.idr, true)}</span>
            </li>
          ))}
        </ul>
        <div className={`flex items-center justify-between px-4 py-2.5 text-sm font-bold border-t ${b.isExact100 ? 'text-brand-800 bg-brand-50' : 'text-rose-700 bg-rose-50'}`} aria-live="polite">
          <span>Total alokasi</span>
          <span className="tabular-nums">{b.totalPct}% {b.isExact100 ? '✓' : '— harus 100%'}</span>
        </div>
      </div>
      {errors.shares && <p className="text-xs font-semibold text-rose-700">{errors.shares}</p>}

      <Field id="f-disbursement" label="Realisasi penyaluran ke masyarakat (%)" hint={<>Sudah diterima <Ex>{formatRupiah(b.disbursedCommunityIDR, true)}</Ex>, belum diterima <Ex>{formatRupiah(b.pendingCommunityIDR, true)}</Ex></>}>
        {(a) => (
          <div className="flex items-center gap-3 md:max-w-md">
            <input aria-label="Realisasi penyaluran, geser" type="range" min={0} max={100} value={p.disbursementProgressPct} onChange={(e) => update({ disbursementProgressPct: Number(e.target.value) })} className="flex-1 accent-brand-700 cursor-pointer" />
            <div className="flex items-center gap-1">
              <NumInput {...a} min={0} max={100} placeholder="0" className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-sm tabular-nums text-right" value={p.disbursementProgressPct} onValue={(n) => update({ disbursementProgressPct: n })} />
              <span className="text-sm text-slate-600">%</span>
            </div>
          </div>
        )}
      </Field>
    </div>
  );
};

/* ================================================================ TAHAP 5 */
export const Step5Docs: React.FC<StepProps> = ({ p, update, errors }) => {
  const docs = p.documentInputs ?? {};
  const setDoc = (t: ProjectDocumentType, patch: Partial<ProjectDocumentInput>) => update({ documentInputs: { ...docs, [t]: { ...(docs[t] ?? {}), ...patch } } });
  const m = resolveProjectIntegrityModules(p);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field id="f-vvbName" label="Lembaga validasi/verifikasi (LVV)" required error={errors.vvbName}>
          {(a) => <input {...a} type="text" className={inputCls} value={p.vvbName ?? ''} onChange={(e) => update({ vvbName: e.target.value })} />}
        </Field>
        <Field id="f-accreditationCode" label="Nomor akreditasi LVV">
          {(a) => <input {...a} type="text" className={inputCls} value={p.accreditationCode ?? ''} onChange={(e) => update({ accreditationCode: e.target.value })} />}
        </Field>
        <Field id="f-methodology" label="Metodologi">
          {(a) => <input {...a} type="text" className={inputCls} value={p.methodology ?? ''} onChange={(e) => update({ methodology: e.target.value })} />}
        </Field>
        <Field id="f-registrationStage" label="Tahap registrasi">
          {(a) => (
            <select {...a} className={`${inputCls} ${p.registrationStage ? '' : 'text-slate-400'} [&>option]:text-slate-900`} value={p.registrationStage ?? ''} onChange={(e) => update({ registrationStage: (e.target.value || undefined) as RegistrationStageName | undefined })}>
              <option value="">Pilih tahap registrasi</option>
              {REGISTRATION_STAGES.map((s) => (
                <option key={s} value={s}>{registrationStageLabel(s)}</option>
              ))}
            </select>
          )}
        </Field>
        <Field id="f-validationDate" label="Tanggal validasi">
          {(a) => <input {...a} type="date" className={inputCls} value={p.validationDate ?? ''} onChange={(e) => update({ validationDate: e.target.value })} />}
        </Field>
        <Field id="f-verificationDate" label="Tanggal verifikasi / pemeriksaan">
          {(a) => <input {...a} type="date" className={inputCls} value={p.verificationDate ?? ''} onChange={(e) => update({ verificationDate: e.target.value })} />}
        </Field>
        <Field id="f-claimed" label="Klaim pengurangan emisi (ton karbon)" required error={errors.claimedReductionTon}>
          {(a) => <input {...a} type="number" min={0} step="any" className={`${inputCls} tabular-nums`} value={p.claimedReductionTon ?? ''} onChange={(e) => update({ claimedReductionTon: e.target.value === '' ? undefined : Math.round(toNum(e.target.value)) })} />}
        </Field>
        <Field
          id="f-verified"
          label="Hasil verifikasi independen (ton karbon)"
          required
          error={errors.verifiedReductionTon}
          hint={m.verification.claimedReductionTon > 0 ? <>Terbukti <Ex>{m.verification.verificationRatioPct}%</Ex> dari klaim</> : undefined}
        >
          {(a) => <input {...a} type="number" min={0} step="any" className={`${inputCls} tabular-nums`} value={p.verifiedReductionTon ?? ''} onChange={(e) => update({ verifiedReductionTon: e.target.value === '' ? undefined : Math.round(toNum(e.target.value)) })} />}
        </Field>
      </div>

      <div className="space-y-3">
        <SectionTitle title="Dokumen proyek" description="Isi nomor, tanggal, penerbit, dan status. Dokumen yang tidak diisi tampil sebagai &quot;Belum diisi&quot; di portal." />
        <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
          {PROJECT_DOCUMENT_TYPES.map((t, i) => {
            const d = docs[t] ?? {};
            const label = t === 'Dokumen Izin / Konsesi' ? 'Legalitas & hak pengelolaan (izin/konsesi)' : t;
            return (
              <fieldset key={t} className="grid grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_1fr_150px_1fr_190px] gap-2 items-end p-3">
                <legend className="sr-only">{label}</legend>
                <div className="col-span-2 lg:col-span-1 text-sm font-semibold text-slate-800 lg:self-center" aria-hidden="true">{label}</div>
                <div>
                  <label htmlFor={`d${i}-code`} className="block text-xs text-slate-600 mb-1">Nomor</label>
                  <input id={`d${i}-code`} type="text" className={inputCls} value={d.documentCode ?? ''} onChange={(e) => setDoc(t, { documentCode: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={`d${i}-date`} className="block text-xs text-slate-600 mb-1">Tanggal</label>
                  <input id={`d${i}-date`} type="date" className={inputCls} value={d.issuedDate ?? ''} onChange={(e) => setDoc(t, { issuedDate: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={`d${i}-issuer`} className="block text-xs text-slate-600 mb-1">Penerbit</label>
                  <input id={`d${i}-issuer`} type="text" className={inputCls} value={d.issuer ?? ''} onChange={(e) => setDoc(t, { issuer: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={`d${i}-status`} className="block text-xs text-slate-600 mb-1">Status</label>
                  <select id={`d${i}-status`} className={`${inputCls} ${!d.status || d.status === 'Belum Diisi' ? 'text-slate-400' : ''} [&>option]:text-slate-900`} value={!d.status || d.status === 'Belum Diisi' ? '' : d.status} onChange={(e) => setDoc(t, { status: (e.target.value || 'Belum Diisi') as DocumentVerificationStatus })}>
                    <option value="">Pilih status</option>
                    {DOCUMENT_STATUSES.filter((s) => s !== 'Belum Diisi').map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </fieldset>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ================================================================ TAHAP 6 */
export const Step6Units: React.FC<StepProps> = ({ p, update, errors }) => {
  const m = resolveProjectIntegrityModules(p);
  const u = m.unitTracking;
  const txs = p.transactionInputs ?? [];
  const setTx = (id: string, patch: Partial<CarbonTransactionInput>) => update({ transactionInputs: txs.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const addTx = () =>
    update({
      transactionInputs: [...txs, { id: `tx-${Date.now().toString(36)}`, date: '', volumeUnits: 0, pricePerUnitIDR: 0, channel: '', buyerType: '', offsetPurpose: '', retired: false }],
    });
  const tiles = [
    { label: 'Diterbitkan (Issued)', value: u.issuedUnits, note: '= hasil verifikasi Tahap 5' },
    { label: `Buffer (${u.bufferPct}%)`, value: u.bufferUnits, note: 'cadangan risiko' },
    { label: 'Ditransfer (Transferred)', value: u.transferredUnits, note: 'jumlah volume transaksi' },
    { label: 'Dipensiunkan (Retired)', value: u.retiredUnits, note: 'transaksi bertanda retired' },
    { label: 'Tersedia', value: u.availableUnits, note: 'belum dijual' },
  ];
  return (
    <div className="space-y-6">
      <ul className="grid grid-cols-2 lg:grid-cols-5 gap-2.5" aria-label="Neraca unit karbon (dihitung otomatis)">
        {tiles.map((t) => (
          <li key={t.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs font-semibold text-slate-600">{t.label}</div>
            <div className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900">{formatNumberID(t.value)}</div>
            <div className="text-xs text-slate-500">{t.note}</div>
          </li>
        ))}
      </ul>
      <p className={`text-sm font-semibold ${u.isConsistent ? 'text-brand-800' : 'text-rose-700'}`} aria-live="polite">
        {u.isConsistent ? '✓ Neraca unit konsisten.' : 'Volume transaksi melebihi unit yang boleh diperdagangkan.'}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:max-w-xl">
        <Field id="f-bufferPct" label="Buffer (%)" hint={<>Rentang yang diterima <Ex>5 sampai 30%</Ex>, kosongkan bila belum ada</>}>
          {(a) => (
            <input
              {...a}
              type="number"
              min={5}
              max={30}
              className={`${inputCls} tabular-nums`}
              value={p.bufferPct ?? ''}
              onChange={(e) => update({ bufferPct: e.target.value === '' ? undefined : toNum(e.target.value, 0, 100) })}
              onBlur={(e) => e.target.value !== '' && update({ bufferPct: Math.min(30, Math.max(5, Math.round(toNum(e.target.value)))) })}
            />
          )}
        </Field>
        <Field id="f-vintageYear" label="Tahun vintage unit">
          {(a) => <input {...a} type="text" className={inputCls} value={p.vintageYear ?? ''} onChange={(e) => update({ vintageYear: e.target.value })} />}
        </Field>
      </div>

      <div className="space-y-3">
        <SectionTitle
          title="Riwayat transaksi"
          description="Harga dan volume simulasi. Nilai transaksi = volume × harga per unit."
          aside={
            <button type="button" onClick={addTx} className="inline-flex items-center gap-1.5 rounded-xl border border-brand-700 px-3 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-50 cursor-pointer">
              <Plus className="w-4 h-4" aria-hidden="true" /> Tambah transaksi
            </button>
          }
        />
        {errors.transactionInputs && <p className="text-xs font-semibold text-rose-700">{errors.transactionInputs}</p>}
        {txs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-600">Belum ada transaksi. Tahap ini boleh dilewati bila belum ada penjualan.</p>
        ) : (
          <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
            {txs.map((t, i) => (
              <fieldset key={t.id} className="grid grid-cols-2 lg:grid-cols-[150px_120px_140px_1.2fr_1fr_1fr_auto] gap-2 items-end p-3">
                <legend className="sr-only">Transaksi {i + 1}</legend>
                <div>
                  <label htmlFor={`t-date-${t.id}`} className="block text-xs text-slate-600 mb-1">Tanggal</label>
                  <input id={`t-date-${t.id}`} type="date" className={inputCls} value={t.date} onChange={(e) => setTx(t.id, { date: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={`t-vol-${t.id}`} className="block text-xs text-slate-600 mb-1">Volume (unit)</label>
                  <input id={`t-vol-${t.id}`} type="number" min={0} className={inputCls} value={numValue(t.volumeUnits)} onChange={(e) => setTx(t.id, { volumeUnits: Math.round(toNum(e.target.value)) })} />
                </div>
                <div>
                  <label htmlFor={`t-price-${t.id}`} className="block text-xs text-slate-600 mb-1">Harga/unit (Rp)</label>
                  <input id={`t-price-${t.id}`} type="number" min={0} className={inputCls} value={numValue(t.pricePerUnitIDR)} onChange={(e) => setTx(t.id, { pricePerUnitIDR: Math.round(toNum(e.target.value)) })} />
                </div>
                <div>
                  <label htmlFor={`t-ch-${t.id}`} className="block text-xs text-slate-600 mb-1">Jalur perdagangan</label>
                  <select id={`t-ch-${t.id}`} className={`${inputCls} ${t.channel ? '' : 'text-slate-400'} [&>option]:text-slate-900`} value={t.channel} onChange={(e) => setTx(t.id, { channel: e.target.value as TransactionChannel })}>
                    <option value="" disabled>
                      Pilih jalur
                    </option>
                    {TRANSACTION_CHANNELS.map((c) => (
                      <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`t-buyer-${t.id}`} className="block text-xs text-slate-600 mb-1">Jenis pembeli</label>
                  <input id={`t-buyer-${t.id}`} type="text" className={inputCls} value={t.buyerType} onChange={(e) => setTx(t.id, { buyerType: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={`t-purpose-${t.id}`} className="block text-xs text-slate-600 mb-1">Tujuan offset</label>
                  <input id={`t-purpose-${t.id}`} type="text" className={inputCls} value={t.offsetPurpose} onChange={(e) => setTx(t.id, { offsetPurpose: e.target.value })} />
                </div>
                <div className="col-span-2 lg:col-span-1 flex items-center gap-3 lg:flex-col lg:items-stretch lg:gap-1.5">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap">
                    <input type="checkbox" checked={t.retired} onChange={(e) => setTx(t.id, { retired: e.target.checked })} className="rounded border-slate-300" /> Retired
                  </label>
                  <button type="button" aria-label={`Hapus transaksi ${i + 1}`} onClick={() => update({ transactionInputs: txs.filter((x) => x.id !== t.id) })} className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer inline-flex items-center justify-center gap-1">
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Hapus
                  </button>
                </div>
                <div className="col-span-2 lg:col-span-7 text-xs text-slate-600 tabular-nums">
                  Nilai: <strong>{formatRupiah(t.volumeUnits * t.pricePerUnitIDR)}</strong>
                </div>
              </fieldset>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
