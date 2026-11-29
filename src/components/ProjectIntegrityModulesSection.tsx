/**
 * Modul 2–6 halaman detail proyek: Dokumentasi, Validasi & Verifikasi, Pelacakan Unit,
 * Keterbukaan Transaksi, dan CPIR. Setiap modul diekspor terpisah agar halaman detail
 * dapat menyusunnya berurutan 1–8. Seluruh angka berasal dari resolveProjectIntegrityModules
 * (carbonCalc.ts) — komponen ini hanya menampilkan, tidak menghitung ulang logika bisnis.
 */
import React from 'react';
import {
  FileText,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldCheck,
  Award,
  Layers,
  ArrowRightLeft,
  ClipboardCheck,
  Hash,
  Building,
  CalendarDays,
  BookOpen,
} from 'lucide-react';
import {
  CarbonProject,
  REGISTRATION_STAGES,
  resolveProjectIntegrityModules,
  formatRupiah,
  formatNumberID,
  DocumentVerificationStatus,
  ResolvedProjectIntegrityModules,
  CpirIndicatorId,
  formatDateID,
  orNotFilled,
  integrityLabel,
} from '../utils/carbonCalc';
import {
  Badge,
  Callout,
  Card,
  Disclosure,
  ScoreMeter,
  SectionHeader,
  SimulationBadge,
  Term,
} from './ui';

type Mods = ResolvedProjectIntegrityModules;
const fmt1 = (n: number) => n.toFixed(1).replace('.', ',');

/* ================================================================ MODUL 2 */
function docStatusBadge(status: DocumentVerificationStatus) {
  if (status === 'Terverifikasi') {
    return (
      <Badge tone="success" icon={<CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}>
        Terverifikasi
      </Badge>
    );
  }
  if (status === 'Belum Diisi') {
    return <Badge tone="neutral">Belum diisi</Badge>;
  }
  if (status === 'Tersedia (Dalam Peninjauan)') {
    return (
      <Badge tone="warning" icon={<Clock className="w-3.5 h-3.5" aria-hidden="true" />}>
        Tersedia · sedang ditinjau
      </Badge>
    );
  }
  return (
    <Badge tone="danger" icon={<AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}>
      Perlu diperbarui
    </Badge>
  );
}

export const DocumentsModule: React.FC<{ modules: Mods }> = ({ modules: { documents } }) => {
  const verified = documents.filter((d) => d.status === 'Terverifikasi').length;
  return (
    <Card as="section" aria-labelledby="modul-2-title" data-testid="modul-2-dokumen">
      <SectionHeader
        id="modul-2-title"
        moduleNumber={2}
        moduleLabel="Dokumentasi Proyek"
        icon={<FileText className="w-3.5 h-3.5" aria-hidden="true" />}
        title="Dokumen proyek dan kesepakatan warga"
        description={
          <>
            Lima dokumen yang seharusnya terbuka untuk publik, mulai dari rancangan proyek (<Term k="dram" />) sampai
            perjanjian bagi hasil dengan warga.
          </>
        }
      />

      <div className="mt-5 flex items-center gap-3 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
        <div className="text-2xl font-extrabold tabular-nums text-slate-900">
          {verified}/{documents.length}
        </div>
        <p className="text-sm text-slate-700">dokumen sudah diperiksa dan dinyatakan sah (terverifikasi).</p>
      </div>

      <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200">
        {documents.map((doc) => (
          <li key={doc.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold uppercase tracking-wide text-brand-700">{doc.docType}</div>
                <h3 className="mt-0.5 text-[15px] font-bold leading-snug text-slate-900">{doc.title}</h3>
              </div>
              {docStatusBadge(doc.status)}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{doc.summary}</p>
            <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-slate-600">
              <div className="flex gap-1">
                <dt>Diterbitkan/disahkan oleh:</dt>
                <dd className="font-semibold text-slate-800">{orNotFilled(doc.verifierOrIssuer)}</dd>
              </div>
              <div className="flex gap-1">
                <dt>Tanggal:</dt>
                <dd className="font-semibold text-slate-800">{formatDateID(doc.issuedDate)}</dd>
              </div>
              <div className="flex gap-1">
                <dt>Kode:</dt>
                <dd className="font-mono text-xs text-slate-700 break-all">{orNotFilled(doc.documentCode)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </Card>
  );
};

/* ================================================================ MODUL 3 */
export const VerificationModule: React.FC<{ modules: Mods }> = ({ modules: { verification } }) => {
  const ok = verification.verificationRatioPct >= 90;
  return (
    <Card as="section" aria-labelledby="modul-3-title" data-testid="modul-3-verifikasi">
      <SectionHeader
        id="modul-3-title"
        moduleNumber={3}
        moduleLabel="Validasi & Verifikasi"
        icon={<ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />}
        title="Apakah klaim pengurangan emisinya terbukti?"
        description={
          <>
            Perusahaan mengajukan klaim, lalu lembaga independen (<Term k="lvv" />) memeriksanya di lapangan. Hanya angka hasil
            pemeriksaan yang boleh dijadikan unit karbon.
          </>
        }
      />

      {/* Klaim vs hasil: dua sisi yang dibedakan dengan jelas */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-[1fr_1fr_0.9fr] gap-3 tabular-nums">
        <div className="rounded-xl border border-sky-300 bg-sky-50 shadow-sm p-4">
          <div className="text-xs font-bold uppercase tracking-wide text-sky-800">Klaim perusahaan</div>
          <div className="mt-1 text-2xl font-extrabold text-sky-900">
            {formatNumberID(verification.claimedReductionTon)} <span className="text-sm font-semibold"><Term k="tco2e" /></span>
          </div>
          <p className="mt-1 text-[13px] text-slate-600">Angka yang diajukan pelaksana proyek.</p>
        </div>
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 shadow-sm p-4">
          <div className="text-xs font-bold uppercase tracking-wide text-emerald-800">Hasil verifikasi independen</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-900">
            {formatNumberID(verification.verifiedReductionTon)} <span className="text-sm font-semibold">tCO2e</span>
          </div>
          <p className="mt-1 text-[13px] text-slate-600">
            Disahkan <strong>{verification.verificationRatioPct}%</strong> dari klaim.
          </p>
        </div>
        <div className={`rounded-xl border shadow-sm p-4 ${ok ? 'border-amber-300 bg-amber-50' : 'border-rose-300 bg-rose-50'}`}>
          <div className={`text-xs font-bold uppercase tracking-wide ${ok ? 'text-amber-800' : 'text-rose-800'}`}>Selisih</div>
          <div className={`mt-1 text-2xl font-extrabold ${ok ? 'text-amber-900' : 'text-rose-700'}`}>
            −{formatNumberID(verification.discrepancyTon)} <span className="text-sm font-semibold">tCO2e</span>
          </div>
          <p className="mt-1 text-[13px] text-slate-600">
            {ok ? 'Selisih wajar konservatif' : 'Koreksi anti-overcrediting'}
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">
        <strong>Cara membaca:</strong> semakin dekat hasil verifikasi dengan klaim, semakin dapat dipercaya laporan
        perusahaan. Selisih besar dapat menjadi tanda <Term k="greenwashing" />.
      </p>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        <strong className="text-slate-800">Catatan verifikator:</strong> {verification.auditNotes}
      </p>

      {/* Tahapan registrasi */}
      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">Tahapan pendaftaran proyek</h3>
          <span className="text-sm font-semibold text-brand-700">
            Tahap {verification.registrationStageIndex} dari {REGISTRATION_STAGES.length}
          </span>
        </div>
        <ol className="mt-3 grid grid-cols-1 sm:grid-cols-5 gap-2">
          {REGISTRATION_STAGES.map((stage, idx) => {
            const step = idx + 1;
            const done = step <= verification.registrationStageIndex;
            const current = step === verification.registrationStageIndex;
            return (
              <li
                key={stage}
                aria-current={current ? 'step' : undefined}
                className={`flex sm:flex-col gap-2 sm:gap-1 rounded-xl border px-3 py-2.5 text-[13px] leading-snug ${
                  current
                    ? 'border-brand-700 bg-brand-50 font-bold text-brand-900'
                    : done
                      ? 'border-brand-100 bg-white text-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold ${done ? 'text-brand-700' : 'text-slate-500'}`}
                >
                  {done ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> : <Clock className="w-3.5 h-3.5" aria-hidden="true" />}
                  {done ? 'Selesai' : 'Menunggu'}
                </span>
                <span>{stage}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <Disclosure className="mt-5" summary="Lihat detail teknis: lembaga verifikasi, jadwal, dan metodologi">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Building className="w-3.5 h-3.5" aria-hidden="true" /> Lembaga validasi & verifikasi (<Term k="lvv">LVV/VVB</Term>)
            </dt>
            <dd className="mt-0.5 font-bold text-slate-900">{orNotFilled(verification.vvbName)}</dd>
            <dd className="font-mono text-xs text-slate-600">Akreditasi: {orNotFilled(verification.accreditationCode)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" /> Jadwal pemeriksaan
            </dt>
            <dd className="mt-0.5 text-slate-800">
              <Term k="validasi">Validasi</Term> DRAM: <strong>{formatDateID(verification.validationDate)}</strong>
            </dd>
            <dd className="text-slate-800">
              <Term k="verifikasi">Verifikasi</Term> terakhir: <strong>{formatDateID(verification.verificationDate)}</strong>
            </dd>
            <dd className="text-slate-600">Periode pemantauan: {orNotFilled(verification.monitoringPeriod)}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" /> Standar & <Term k="metodologi">metodologi</Term> perhitungan emisi
            </dt>
            <dd className="mt-0.5 font-bold text-slate-900">{orNotFilled(verification.methodology)}</dd>
          </div>
        </dl>
      </Disclosure>
      <p className="mt-3 text-xs text-slate-500">
        Hanya volume yang telah lolos verifikasi LVV ({formatNumberID(verification.verifiedReductionTon)} tCO2e) yang dapat
        diterbitkan menjadi unit karbon.
      </p>
    </Card>
  );
};

/* ================================================================ MODUL 4 */
const UNIT_COLORS = {
  buffer: '#d97706',
  retired: '#115230',
  active: '#34a853',
  available: '#94a3b8',
};

export const UnitTrackingModule: React.FC<{ modules: Mods }> = ({ modules: { unitTracking, verification, transactions } }) => {
  const u = unitTracking;
  const total = Math.max(1, u.issuedUnits);
  const segs = [
    { key: 'buffer', label: 'Cadangan risiko (buffer)', term: 'buffer' as const, value: u.bufferUnits, color: UNIT_COLORS.buffer, note: `${u.bufferPct}% disisihkan, tidak dijual` },
    { key: 'retired', label: 'Terjual & dipensiunkan', term: 'retired' as const, value: u.retiredUnits, color: UNIT_COLORS.retired, note: 'Sudah dipakai pembeli, tidak bisa dijual lagi' },
    { key: 'active', label: 'Terjual, belum dipensiunkan', term: 'transferred' as const, value: u.activeTransferredUnits, color: UNIT_COLORS.active, note: 'Ada di akun pembeli' },
    { key: 'available', label: 'Masih tersedia', term: null, value: u.availableUnits, color: UNIT_COLORS.available, note: 'Belum dijual, ada di akun pelaksana' },
  ];
  return (
    <Card as="section" aria-labelledby="modul-4-title" data-testid="modul-4-unit">
      <SectionHeader
        id="modul-4-title"
        moduleNumber={4}
        moduleLabel="Pelacakan Unit Karbon"
        icon={<Layers className="w-3.5 h-3.5" aria-hidden="true" />}
        title="Ke mana saja unit karbon proyek ini?"
        description={
          <>
            Setiap unit karbon (1 unit = 1 ton emisi terverifikasi) punya <Term k="nomorSeri" />. Pelacakan ini memastikan
            tidak ada unit yang dijual dua kali (<Term k="doubleCounting">penghitungan ganda</Term>).
          </>
        }
      />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-700">
            Unit <Term k="issued">diterbitkan</Term>
          </div>
          <div className="text-3xl font-extrabold tabular-nums text-slate-900">
            {formatNumberID(u.issuedUnits)} <span className="text-base font-semibold text-slate-500">unit</span>
          </div>
          <div className="text-[13px] text-slate-600">
            {u.issuedUnits > 0
              ? `100% dari hasil verifikasi (${formatNumberID(verification.verifiedReductionTon)} tCO2e)`
              : 'Belum ada unit: hasil verifikasi belum diisi operator.'}
          </div>
        </div>
        <Badge
          tone={u.isConsistent ? 'success' : 'danger'}
          icon={u.isConsistent ? <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> : <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          {u.isConsistent ? 'Neraca unit konsisten, tidak ada tumpang tindih' : 'Periksa konsistensi neraca unit'}
        </Badge>
      </div>

      {/* Batang alur unit */}
      <div className="mt-4">
        <div
          className="flex h-6 w-full overflow-hidden rounded-lg"
          role="img"
          aria-label={`Pembagian ${formatNumberID(u.issuedUnits)} unit: ${segs
            .map((s) => `${s.label} ${formatNumberID(s.value)} unit`)
            .join(', ')}`}
        >
          {segs.map((s) => (
            <div key={s.key} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} />
          ))}
        </div>
        <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {segs.map((s) => (
            <li key={s.key} className="rounded-xl border p-3.5 shadow-sm" style={{ background: `${s.color}14`, borderColor: `${s.color}80` }}>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: s.color }} aria-hidden="true" />
                {s.term ? <Term k={s.term}>{s.label}</Term> : s.label}
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
                {formatNumberID(s.value)} <span className="text-sm font-semibold text-slate-500">unit</span>
              </div>
              <div className="text-[13px] text-slate-600">
                {Math.round((s.value / total) * 1000) / 10}% · {s.note}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-700">
          Total terjual (<Term k="transferred">ditransfer</Term>): <strong className="tabular-nums">{formatNumberID(u.transferredUnits)} unit</strong> melalui{' '}
          {transactions.length} transaksi.
        </p>
      </div>

      <Disclosure className="mt-5" summary="Lihat detail teknis: rumus neraca dan rentang nomor seri">
        <p className="font-mono text-xs text-slate-700 leading-relaxed break-words">
          Rumus neraca: Issued ({formatNumberID(u.issuedUnits)}) = Buffer ({formatNumberID(u.bufferUnits)}) + Transferred (
          {formatNumberID(u.transferredUnits)}) + Tersedia ({formatNumberID(u.availableUnits)}). Rincian Transferred:{' '}
          {formatNumberID(u.retiredUnits)} Retired + {formatNumberID(u.activeTransferredUnits)} Aktif.
        </p>
        <ul className="mt-4 space-y-3">
          {u.serialBlocks.map((blk) => (
            <li key={blk.id} className="rounded-xl border border-slate-200 p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="text-sm font-bold text-slate-900">{blk.label}</div>
                <div className="text-sm font-extrabold tabular-nums text-slate-900">
                  {formatNumberID(blk.units)} unit <span className="font-semibold text-slate-500">({blk.sharePct}%)</span>
                </div>
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-600">{blk.status}</div>
              <div className="mt-1.5 font-mono text-xs text-slate-700 break-all">
                <Hash className="inline w-3 h-3 text-brand-700 mr-0.5" aria-hidden="true" />
                {blk.serialStart} s/d {blk.serialEnd.split('-').pop()}
              </div>
              <div className="mt-1 text-[13px] text-slate-600">{blk.holderOrNote}</div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500">Rentang nomor seri berawalan SIM adalah data demonstrasi.</p>
      </Disclosure>
    </Card>
  );
};

/* ================================================================ MODUL 5 */
const channelBadge = (c: string) => (
  <Badge tone={c === 'Bursa Karbon' ? 'success' : 'info'}>{c === 'Bursa Karbon' ? 'Bursa Karbon' : 'OTC (langsung)'}</Badge>
);
const retireBadge = (s: string) => (
  <Badge tone={s === 'Dipensiunkan (Retired)' ? 'success' : 'neutral'} className="!whitespace-normal">
    {s === 'Dipensiunkan (Retired)' ? 'Dipensiunkan' : 'Aktif, belum dipensiunkan'}
  </Badge>
);

export const TransactionsModule: React.FC<{ modules: Mods; project: CarbonProject }> = ({
  modules: { transactions, unitTracking },
  project,
}) => {
  const totalVol = transactions.reduce((a, t) => a + t.volumeUnits, 0);
  const totalVal = transactions.reduce((a, t) => a + t.totalValueIDR, 0);
  const avg = totalVol > 0 ? Math.round(totalVal / totalVol) : 0;
  return (
    <Card as="section" aria-labelledby="modul-5-title" data-testid="modul-5-transaksi">
      <SectionHeader
        id="modul-5-title"
        moduleNumber={5}
        moduleLabel="Keterbukaan Transaksi"
        icon={<ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />}
        title="Siapa membeli, kapan, dan berapa harganya?"
        description={
          <>
            Setiap penjualan unit karbon dicatat: tanggal, jumlah, harga, dan saluran penjualan (<Term k="bursaKarbon" /> atau{' '}
            <Term k="otc" />). Nilai penjualan inilah yang menjadi dasar bagi hasil warga.
          </>
        }
      />

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 shadow-sm p-4">
          <div className="text-sm font-semibold text-emerald-800">Total nilai penjualan</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-900">{formatRupiah(totalVal, true)}</div>
          <div className="text-xs text-slate-600">{formatRupiah(totalVal)}</div>
        </div>
        <div className="rounded-xl border border-sky-300 bg-sky-50 shadow-sm p-4">
          <div className="text-sm font-semibold text-sky-800">Unit terjual</div>
          <div className="mt-1 text-2xl font-extrabold text-sky-900">{formatNumberID(totalVol)}</div>
          <div className="text-xs text-slate-600">{transactions.length} transaksi</div>
        </div>
        <div className="rounded-xl border border-amber-300 bg-amber-50 shadow-sm p-4">
          <div className="text-sm font-semibold text-amber-800">Harga rata-rata per unit</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-900">{formatRupiah(avg)}</div>
          <div className="text-xs text-slate-600">per ton CO2e</div>
        </div>
      </div>

      {transactions.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
          Belum ada transaksi yang diisi operator untuk proyek ini.
        </div>
      ) : (
      <>

      {/* Desktop/tablet: tabel ringkas dengan kolom prioritas */}
      <div className="mt-4 hidden md:block overflow-hidden rounded-xl border border-slate-200">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Daftar transaksi penjualan unit karbon</caption>
          <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="py-3 px-4">Tanggal</th>
              <th scope="col" className="py-3 px-4 text-right">Volume</th>
              <th scope="col" className="py-3 px-4 text-right">Harga / unit</th>
              <th scope="col" className="py-3 px-4 text-right">Total nilai</th>
              <th scope="col" className="py-3 px-4">Saluran</th>
              <th scope="col" className="py-3 px-4">Status unit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {transactions.map((tx) => (
              <tr key={tx.id} className="align-top">
                <td className="py-3 px-4 whitespace-nowrap">
                  <div className="font-semibold text-slate-900 tabular-nums">{formatDateID(tx.date)}</div>
                  <div className="font-mono text-xs text-slate-500">{tx.transactionCode}</div>
                </td>
                <td className="py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap">{formatNumberID(tx.volumeUnits)} unit</td>
                <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">{formatRupiah(tx.pricePerUnitIDR)}</td>
                <td className="py-3 px-4 text-right font-bold text-brand-700 tabular-nums whitespace-nowrap">
                  {formatRupiah(tx.totalValueIDR, true)}
                </td>
                <td className="py-3 px-4">{channelBadge(tx.channel)}</td>
                <td className="py-3 px-4">{retireBadge(tx.retirementStatus)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-50 font-bold tabular-nums">
            <tr>
              <td className="py-3 px-4">Total</td>
              <td className="py-3 px-4 text-right">{formatNumberID(totalVol)} unit</td>
              <td className="py-3 px-4 text-right whitespace-nowrap">
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Rata-rata</span>
                <span className="block text-slate-900">{formatRupiah(avg)}</span>
              </td>
              <td className="py-3 px-4 text-right text-brand-700">{formatRupiah(totalVal, true)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Ponsel: kartu per transaksi */}
      <ul className="mt-4 md:hidden space-y-3">
        {transactions.map((tx) => (
          <li key={tx.id} className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-900 tabular-nums">{formatDateID(tx.date)}</div>
                <div className="font-mono text-xs text-slate-500">{tx.transactionCode}</div>
              </div>
              {channelBadge(tx.channel)}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm tabular-nums">
              <div>
                <dt className="text-xs text-slate-500">Volume</dt>
                <dd className="font-bold text-slate-900">{formatNumberID(tx.volumeUnits)} unit</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Harga / unit</dt>
                <dd className="font-semibold text-slate-900">{formatRupiah(tx.pricePerUnitIDR)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Total nilai</dt>
                <dd className="font-bold text-brand-700">{formatRupiah(tx.totalValueIDR, true)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Status</dt>
                <dd>{retireBadge(tx.retirementStatus)}</dd>
              </div>
            </dl>
          </li>
        ))}
        <li className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm font-bold tabular-nums flex justify-between">
          <span>Total {formatNumberID(totalVol)} unit</span>
          <span className="text-brand-700">{formatRupiah(totalVal, true)}</span>
        </li>
      </ul>

      <Disclosure className="mt-4" summary="Lihat rincian pembeli, tujuan offset, dan nomor seri tiap transaksi">
        <ul className="space-y-3">
          {transactions.map((tx) => (
            <li key={tx.id} className="text-sm">
              <div className="font-mono text-xs font-bold text-slate-800">{tx.transactionCode}</div>
              <div className="text-slate-800">
                <span className="text-slate-500">Pembeli:</span> {orNotFilled(tx.buyerType)}
              </div>
              <div className="text-slate-800">
                <span className="text-slate-500">Tujuan <Term k="offset">offset</Term>:</span> {orNotFilled(tx.offsetPurpose)}
              </div>
              <div className="font-mono text-xs text-slate-600 break-all">Seri: {tx.serialRange}</div>
              <div className="text-xs text-slate-500">Total penuh: {formatRupiah(tx.totalValueIDR)}</div>
            </li>
          ))}
        </ul>
      </Disclosure>
      </>
      )}
    </Card>
  );
};

/* ================================================================ MODUL 6 */
/** Pita kategori mengikuti ambang di calculateProjectCpir (carbonCalc.ts); hanya untuk tampilan. */
const CPIR_BANDS = [
  { from: 1, to: 2.8, label: 'Rendah', color: '#fda4af' },
  { from: 2.8, to: 3.8, label: 'Menengah', color: '#fcd34d' },
  { from: 3.8, to: 4.5, label: 'Tinggi', color: '#86efac' },
  { from: 4.5, to: 5, label: 'Sangat Tinggi', color: '#22a35a' },
];

/** Penjelasan umum "apa yang dinilai" per dimensi; skor dan dasar penilaian tetap dari carbonCalc. */
const CPIR_DIMENSION_PLAIN: Record<CpirIndicatorId, string> = {
  legal_tenurial: 'Apakah izin lahannya sah dan tidak ada sengketa tanah dengan warga.',
  mrv_accuracy: 'Seberapa cocok klaim pengurangan emisi dengan hasil pemeriksaan lapangan.',
  beneficial_ownership: 'Apakah pemilik sebenarnya perusahaan dibuka dan bersih dari catatan masalah.',
  transaction_transparency: 'Apakah penjualan unit karbon tercatat lengkap dan tidak ada penghitungan ganda.',
  benefit_sharing: 'Seberapa besar bagian warga dan berapa yang sudah benar-benar cair.',
};

export const CpirModule: React.FC<{ modules: Mods; project: CarbonProject }> = ({ modules: { cpir }, project }) => {
  const scoreBox =
    cpir.colorScheme === 'emerald'
      ? 'bg-brand-900 text-white'
      : cpir.colorScheme === 'teal'
        ? 'bg-brand-700 text-white'
        : cpir.colorScheme === 'amber'
          ? 'bg-amber-600 text-white'
          : 'bg-rose-600 text-white';
  const [gradeShort, ...gradeRest] = cpir.gradeLabel.split(' (');
  return (
    <Card as="section" aria-labelledby="modul-6-title" data-testid="modul-6-cpir">
      <SectionHeader
        id="modul-6-title"
        moduleNumber={6}
        moduleLabel="Peringkat Integritas (CPIR)"
        icon={<Award className="w-3.5 h-3.5" aria-hidden="true" />}
        title="Seberapa baik integritas proyek ini?"
        description={
          <>
            <Term k="cpir" /> merangkum lima aspek integritas menjadi satu skor 1–5. Semakin tinggi skornya, semakin jujur, terbuka,
            dan adil proyeknya.
          </>
        }
      />

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-6 items-center">
        <div className="flex items-center gap-4">
          <div className={`rounded-2xl px-5 py-4 text-center ${scoreBox}`}>
            <div className="text-xs font-semibold opacity-90">Skor CPIR</div>
            <div className="text-4xl font-extrabold tabular-nums leading-tight whitespace-nowrap" data-testid="cpir-overall-score">
              {fmt1(cpir.overallScore)}
              <span className="text-base font-semibold opacity-80"> / 5,0</span>
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">Kategori</div>
            <div className="text-lg font-extrabold text-slate-900 leading-tight">{gradeShort}</div>
            {gradeRest.length > 0 && <div className="text-sm text-slate-600">{gradeRest.join(' (').replace(/\)$/, '')}</div>}
            <div className="mt-1 text-[13px] text-slate-600">
              Status dasar: <strong>{integrityLabel(project.integrityStatus)}</strong>
            </div>
          </div>
        </div>
        <div className="min-w-0 pt-4 lg:pt-0">
          <ScoreMeter score={cpir.overallScore} bands={CPIR_BANDS} />
        </div>
      </div>

      <h3 className="mt-6 text-base font-bold text-slate-900">Lima aspek yang dinilai</h3>
      <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
        {cpir.indicators.map((ind) => {
          const pct = Math.round((ind.score / 5) * 100);
          const bar = ind.score >= 4.2 ? 'bg-brand-600' : ind.score >= 3.2 ? 'bg-amber-500' : 'bg-rose-500';
          return (
            <li key={ind.id} className="p-4 grid grid-cols-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-3 md:gap-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-[15px] font-bold text-slate-900">{ind.name}</h4>
                  <Badge tone="neutral">Bobot {ind.weightPct}%</Badge>
                </div>
                <p className="mt-1 text-sm text-slate-600">{CPIR_DIMENSION_PLAIN[ind.id]}</p>
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-lg font-extrabold text-slate-900">
                    {fmt1(ind.score)} <span className="text-xs font-semibold text-slate-500">/ 5,0</span>
                  </span>
                  <span className="text-xs text-slate-600">
                    +{ind.weightedContribution.toFixed(2).replace('.', ',')} poin ke skor akhir
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
                  <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-700">{ind.shortExplanation}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <Disclosure className="mt-4" summary="Lihat cara menghitung skor dan dasar penilaian tiap aspek">
        <p className="text-sm leading-relaxed text-slate-700">{cpir.methodologySummary}</p>
        <div className="mt-3 font-mono text-xs text-slate-700 bg-slate-50 rounded-lg border border-slate-200 px-3 py-2 break-words">
          Rumus: Skor Akhir = {cpir.indicators.map((i) => `(${fmt1(i.score)} × ${i.weightPct}%)`).join(' + ')} ={' '}
          <strong>
            {fmt1(cpir.overallScore)} / 5,0 ({cpir.gradeLabel})
          </strong>
        </div>
        <dl className="mt-4 space-y-3">
          {cpir.indicators.map((ind) => (
            <div key={ind.id}>
              <dt className="text-sm font-bold text-slate-900">{ind.name}</dt>
              <dd className="text-[13px] text-slate-600">{ind.assessmentBasis}</dd>
            </div>
          ))}
        </dl>
      </Disclosure>
    </Card>
  );
};

/* ============================================ Pembungkus (kompatibilitas) */
interface ProjectIntegrityModulesSectionProps {
  project: CarbonProject;
}

/** Menampilkan Modul 2–6 berurutan. Halaman detail kini memakai komponen per modul secara langsung. */
export const ProjectIntegrityModulesSection: React.FC<ProjectIntegrityModulesSectionProps> = ({ project }) => {
  const modules = resolveProjectIntegrityModules(project);
  return (
    <div className="space-y-8" data-testid="project-integrity-modules">
      <DocumentsModule modules={modules} />
      <VerificationModule modules={modules} />
      <UnitTrackingModule modules={modules} />
      <TransactionsModule modules={modules} project={project} />
      <CpirModule modules={modules} project={project} />
    </div>
  );
};
