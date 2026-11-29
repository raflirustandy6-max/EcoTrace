export interface ForestZonePin {
  id: string;
  name: string;
  ha: number;
  x: number; // percentage 0-100 on SVG map
  y: number; // percentage 0-100 on SVG map
  description: string;
}

export type ProjectCategory = 'Hutan & Gambut' | 'Energi Bersih' | 'Mangrove & Pesisir';

export type DocumentVerificationStatus =
  | 'Terverifikasi'
  | 'Tersedia (Dalam Peninjauan)'
  | 'Perlu Pembaruan'
  | 'Belum Diisi';

export const DOCUMENT_STATUSES: DocumentVerificationStatus[] = [
  'Belum Diisi',
  'Tersedia (Dalam Peninjauan)',
  'Terverifikasi',
  'Perlu Pembaruan',
];

export type ProjectDocumentType =
  | 'DRAM / PDD'
  | 'Laporan Validasi'
  | 'Laporan Verifikasi'
  | 'Dokumen Izin / Konsesi'
  | 'Kesepakatan Bagi Hasil Warga';

export const PROJECT_DOCUMENT_TYPES: ProjectDocumentType[] = [
  'DRAM / PDD',
  'Laporan Validasi',
  'Laporan Verifikasi',
  'Dokumen Izin / Konsesi',
  'Kesepakatan Bagi Hasil Warga',
];

/** Isian pengguna untuk satu dokumen proyek (Modul 2). Semua opsional. */
export interface ProjectDocumentInput {
  documentCode?: string;
  issuedDate?: string;
  issuer?: string;
  status?: DocumentVerificationStatus;
}

export interface ProjectDocumentItem {
  id: string;
  docType: ProjectDocumentType;
  title: string;
  documentCode: string;
  issuedDate: string;
  verifierOrIssuer: string;
  status: DocumentVerificationStatus;
  summary: string;
}

export type RegistrationStageName =
  | '1. Pendaftaran & Data Umum'
  | '2. Validasi DRAM / PDD'
  | '3. Verifikasi Capaian Emisi'
  | '4. Penerbitan Unit Karbon (SPE-GRK)'
  | '5. Pemantauan & Bagi Hasil Berkelanjutan';

/** Nama tahap untuk ditampilkan: singkatan teknis diganti kata yang mudah dipahami (nilai data tidak berubah). */
export function registrationStageLabel(stage: RegistrationStageName): string {
  return stage.replace(' (SPE-GRK)', ' (Sertifikat Resmi)');
}

export const REGISTRATION_STAGES: RegistrationStageName[] = [
  '1. Pendaftaran & Data Umum',
  '2. Validasi DRAM / PDD',
  '3. Verifikasi Capaian Emisi',
  '4. Penerbitan Unit Karbon (SPE-GRK)',
  '5. Pemantauan & Bagi Hasil Berkelanjutan',
];

export interface ProjectVerificationInfo {
  vvbName: string;
  accreditationCode: string;
  methodology: string;
  validationDate: string;
  verificationDate: string;
  monitoringPeriod: string;
  registrationStage: RegistrationStageName;
  registrationStageIndex: number; // 1..5
  claimedReductionTon: number;
  verifiedReductionTon: number;
  discrepancyTon: number;
  verificationRatioPct: number;
  auditNotes: string;
}

export interface CarbonSerialBlock {
  id: string;
  label: string;
  status: 'Issued — Buffer Pool' | 'Transferred — Dipensiunkan (Retired)' | 'Transferred — Aktif (Belum Retired)' | 'Tersedia di Registri (Available)';
  serialStart: string;
  serialEnd: string;
  units: number;
  sharePct: number;
  holderOrNote: string;
}

export interface CarbonUnitTrackingInfo {
  vintageYear: string;
  registryPrefix: string;
  issuedUnits: number; // 1 unit = 1 ton karbon terverifikasi
  bufferPct: number;
  bufferUnits: number;
  transferredUnits: number;
  retiredUnits: number; // subset dari transferredUnits
  activeTransferredUnits: number; // transferredUnits - retiredUnits
  availableUnits: number; // issuedUnits - bufferUnits - transferredUnits
  isConsistent: boolean;
  serialBlocks: CarbonSerialBlock[];
}

export type TransactionChannel = 'Bursa Karbon' | 'OTC (Perdagangan Langsung)';

export const TRANSACTION_CHANNELS: TransactionChannel[] = ['Bursa Karbon', 'OTC (Perdagangan Langsung)'];

/** Isian pengguna untuk satu transaksi unit karbon (Modul 5). */
export interface CarbonTransactionInput {
  id: string;
  date: string;
  volumeUnits: number;
  pricePerUnitIDR: number;
  /** Kosong sampai operator memilih jalur perdagangan. */
  channel: TransactionChannel | '';
  buyerType: string;
  offsetPurpose: string;
  retired: boolean;
}

export interface CarbonTransactionRecord {
  id: string;
  transactionCode: string;
  date: string;
  volumeUnits: number;
  pricePerUnitIDR: number;
  totalValueIDR: number;
  channel: TransactionChannel;
  buyerType: string;
  offsetPurpose: string;
  retirementStatus: 'Dipensiunkan (Retired)' | 'Tercatat Aktif (Belum Dipensiunkan)';
  serialRange: string;
}

export type CpirIndicatorId =
  | 'legal_tenurial'
  | 'mrv_accuracy'
  | 'beneficial_ownership'
  | 'transaction_transparency'
  | 'benefit_sharing';

export interface CpirIndicatorScore {
  id: CpirIndicatorId;
  name: string;
  weightPct: number;
  score: number; // skala 1.0 - 5.0
  weightedContribution: number;
  shortExplanation: string;
  assessmentBasis: string;
}

export interface CarbonProjectIntegrityRating {
  overallScore: number; // skala 1.0 - 5.0 (1 desimal)
  gradeLabel: 'Sangat Tinggi (Integritas Utama)' | 'Tinggi (Terverifikasi Baik)' | 'Menengah (Dalam Pemantauan)' | 'Rendah (Perlu Tindakan Korektif)';
  colorScheme: 'emerald' | 'teal' | 'amber' | 'rose';
  indicators: CpirIndicatorScore[];
  methodologySummary: string;
  disclaimer: string;
}

export interface ResolvedProjectIntegrityModules {
  documents: ProjectDocumentItem[];
  verification: ProjectVerificationInfo;
  unitTracking: CarbonUnitTrackingInfo;
  transactions: CarbonTransactionRecord[];
  cpir: CarbonProjectIntegrityRating;
}

export interface CarbonProject {
  id: string;
  referenceCode?: string;
  category?: ProjectCategory;
  projectName: string;
  companyName: string;
  villageLocation: string;
  forestAreaHa: number;
  totalCarbonValueIDR: number;
  beneficialOwnerName: string;
  controlPercentage: number;
  affiliatedCompanies: string;
  /** Ditetapkan oleh pengawas pemerintah (Panel Pengawasan), bukan oleh pengembang. */
  integrityStatus: IntegrityStatus;
  shareCommunityPct: number;
  sharePatrolPct: number;
  shareStatePct: number;
  shareCompanyPct: number;
  disbursementProgressPct: number;
  claimedReductionTon?: number;
  verifiedReductionTon?: number;
  projectPeriod?: string;
  newsHeadline: string;
  newsSummary30s: string;
  showForestMap: boolean;
  showBeneficialOwner: boolean;
  showCommunityFunds: boolean;
  publishedAt: string;
  heroImage: string;
  zones: ForestZonePin[];
  /** Status publikasi. Draf tidak pernah tampil di Open Publik. Proyek lama tanpa field ini dianggap terbit. */
  publicationStatus?: 'draft' | 'published';
  /** Deskripsi singkat proyek (Tahap 1). */
  description?: string;
  /** Lokasi kawasan proyek, mis. nama kawasan/koordinat umum (Tahap 2). */
  siteLocation?: string;
  /** Informasi status/karakter kawasan hutan atau area proyek (Tahap 2). */
  forestAreaInfo?: string;
  /** Kegiatan restorasi hutan/mangrove, hanya untuk sektor berbasis lahan (Tahap 2). */
  restorationInfo?: string;
  /** Struktur kepemilikan/perusahaan (Tahap 3). */
  corporateStructure?: string;
  // Field opsional Modul 2–6. Bila kosong, portal menampilkan "Belum diisi" (tidak ada angka karangan).
  vintageYear?: string;
  documentInputs?: Partial<Record<ProjectDocumentType, ProjectDocumentInput>>;
  transactionInputs?: CarbonTransactionInput[];
  vvbName?: string;
  accreditationCode?: string;
  methodology?: string;
  validationDate?: string;
  verificationDate?: string;
  registrationStage?: RegistrationStageName;
  bufferPct?: number;
  transferredPctOfNet?: number;
  retiredPctOfTransferred?: number;
  documents?: ProjectDocumentItem[];
  transactions?: CarbonTransactionRecord[];
}

export interface BenefitBreakdown {
  communityIDR: number;
  patrolIDR: number;
  stateIDR: number;
  companyIDR: number;
  disbursedCommunityIDR: number;
  pendingCommunityIDR: number;
  totalPct: number;
  isExact100: boolean;
  footballFieldsEquivalent: number;
}

export function calculateBenefitBreakdown(project: Pick<
  CarbonProject,
  | 'totalCarbonValueIDR'
  | 'forestAreaHa'
  | 'shareCommunityPct'
  | 'sharePatrolPct'
  | 'shareStatePct'
  | 'shareCompanyPct'
  | 'disbursementProgressPct'
>): BenefitBreakdown {
  const totalVal = Math.max(0, Number(project.totalCarbonValueIDR) || 0);
  const commPct = Math.max(0, Number(project.shareCommunityPct) || 0);
  const patrolPct = Math.max(0, Number(project.sharePatrolPct) || 0);
  const statePct = Math.max(0, Number(project.shareStatePct) || 0);
  const compPct = Math.max(0, Number(project.shareCompanyPct) || 0);
  const disbursePct = Math.min(100, Math.max(0, Number(project.disbursementProgressPct) || 0));

  const communityIDR = Math.round((totalVal * commPct) / 100);
  const patrolIDR = Math.round((totalVal * patrolPct) / 100);
  const stateIDR = Math.round((totalVal * statePct) / 100);
  const companyIDR = Math.round((totalVal * compPct) / 100);

  const disbursedCommunityIDR = Math.round((communityIDR * disbursePct) / 100);
  const pendingCommunityIDR = Math.max(0, communityIDR - disbursedCommunityIDR);

  const totalPct = Math.round((commPct + patrolPct + statePct + compPct) * 10) / 10;
  const isExact100 = Math.abs(totalPct - 100) < 0.01;

  // 1 Hektare is approximately 1.4 standard football fields
  const footballFieldsEquivalent = Math.max(0, Math.round((Number(project.forestAreaHa) || 0) * 1.4));

  return {
    communityIDR,
    patrolIDR,
    stateIDR,
    companyIDR,
    disbursedCommunityIDR,
    pendingCommunityIDR,
    totalPct,
    isExact100,
    footballFieldsEquivalent,
  };
}

export type AllocationKey =
  | 'shareCommunityPct'
  | 'sharePatrolPct'
  | 'shareStatePct'
  | 'shareCompanyPct';

/**
 * Rebalances the 4 benefit-sharing percentages so they always sum to 100%.
 */
export function rebalanceAllocations(
  current: Record<AllocationKey, number>,
  changedKey: AllocationKey,
  rawNewValue: number
): Record<AllocationKey, number> {
  const clampedNew = Math.min(100, Math.max(0, Math.round(rawNewValue)));
  const keys: AllocationKey[] = [
    'shareCommunityPct',
    'sharePatrolPct',
    'shareStatePct',
    'shareCompanyPct',
  ];
  const otherKeys = keys.filter((k) => k !== changedKey);
  const remainingTarget = 100 - clampedNew;
  const currentOtherSum = otherKeys.reduce((acc, k) => acc + (current[k] || 0), 0);

  const next: Record<AllocationKey, number> = {
    ...current,
    [changedKey]: clampedNew,
  };

  if (currentOtherSum === 0) {
    // Distribute evenly among other keys
    const base = Math.floor(remainingTarget / otherKeys.length);
    let leftover = remainingTarget - base * otherKeys.length;
    for (const k of otherKeys) {
      next[k] = base + (leftover > 0 ? 1 : 0);
      if (leftover > 0) leftover--;
    }
  } else {
    // Proportionally scale other keys, prioritizing company share for rounding delta
    let allocated = 0;
    for (let i = 0; i < otherKeys.length; i++) {
      const k = otherKeys[i];
      if (i === otherKeys.length - 1) {
        next[k] = Math.max(0, remainingTarget - allocated);
      } else {
        const share = Math.round(((current[k] || 0) / currentOtherSum) * remainingTarget);
        const bounded = Math.min(remainingTarget - allocated, Math.max(0, share));
        next[k] = bounded;
        allocated += bounded;
      }
    }
  }

  return next;
}

export function formatRupiah(amount: number, compact = false): string {
  const safe = Math.round(Number(amount) || 0);
  if (compact) {
    if (safe >= 1_000_000_000_000) {
      const val = (safe / 1_000_000_000_000).toFixed(2).replace('.', ',');
      return `Rp ${val} Triliun`;
    }
    if (safe >= 1_000_000_000) {
      const val = (safe / 1_000_000_000).toFixed(2).replace(/,00$/, '').replace('.', ',');
      return `Rp ${val} Miliar`;
    }
    if (safe >= 1_000_000) {
      const val = (safe / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
      return `Rp ${val} Juta`;
    }
  }
  return 'Rp ' + safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatNumberID(num: number): string {
  const safe = Math.round(Number(num) || 0);
  return safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export type IntegrityStatus = 'lolos' | 'pengawasan' | 'menunggu';

export const INTEGRITY_LABELS: Record<IntegrityStatus, string> = {
  lolos: 'Lolos uji integritas',
  pengawasan: 'Dalam pengawasan',
  menunggu: 'Menunggu verifikasi',
};

export function integrityLabel(s: IntegrityStatus | undefined): string {
  return INTEGRITY_LABELS[s ?? 'menunggu'] ?? INTEGRITY_LABELS.menunggu;
}

export function normalizeIntegrityStatus(v: unknown): IntegrityStatus {
  return v === 'lolos' || v === 'pengawasan' ? v : 'menunggu';
}

export function generateCitizenArticleParagraphs(project: CarbonProject): string[] {
  const breakdown = calculateBenefitBreakdown(project);
  const statusText =
    project.integrityStatus === 'lolos'
      ? 'telah dinyatakan Lolos Uji Integritas tanpa catatan pelanggaran hukum maupun sengketa lahan warga'
      : project.integrityStatus === 'menunggu'
      ? 'saat ini masih menunggu verifikasi integritas oleh pengawas pemerintah sehingga masyarakat diimbau ikut memantau perkembangannya'
      : 'saat ini berstatus Dalam Pengawasan Hukum sehingga masyarakat dan aparat desa diimbau aktif mengawasi jalannya pencairan dana';

  return [
    `Masyarakat di wilayah ${project.villageLocation} kini dapat memantau secara terbuka pengelolaan ${project.projectName} yang dikelola oleh ${project.companyName}. Kawasan hutan seluas ${formatNumberID(project.forestAreaHa)} hektare (setara kurang lebih ${formatNumberID(breakdown.footballFieldsEquivalent)} lapangan sepak bola) ini menjaga cadangan karbon alami sekaligus menjadi sumber pendapatan hijau bagi warga sekitar.`,
    `Dari total nilai penjualan kredit karbon sebesar ${formatRupiah(project.totalCarbonValueIDR)} (${formatRupiah(project.totalCarbonValueIDR, true)}), sebesar ${project.shareCommunityPct}% atau senilai ${formatRupiah(breakdown.communityIDR)} dialokasikan langsung untuk Masyarakat Lokal & Desa Penjaga Hutan. Selain itu, ${project.sharePatrolPct}% (${formatRupiah(breakdown.patrolIDR)}) digunakan untuk Biaya Perawatan & Patroli Hutan agar kawasan tetap aman dari pembalakan maupun kebakaran.`,
    `Berdasarkan penelusuran kepemilikan manfaat (Beneficial Ownership), pengendali utama badan usaha ini adalah ${project.beneficialOwnerName} dengan porsi kendali ${project.controlPercentage}% serta terafiliasi dengan ${project.affiliatedCompanies || 'unit usaha lokal terkait'}. Entitas ini ${statusText}. Hingga laporan terakhir, progres pencairan dana bagi hasil langsung ke Kas Desa telah mencapai ${project.disbursementProgressPct}% (${formatRupiah(breakdown.disbursedCommunityIDR)} telah diterima warga).`,
  ];
}

export function generateWhatsAppShareText(project: CarbonProject): string {
  const breakdown = calculateBenefitBreakdown(project);
  const statusBadge =
    project.integrityStatus === 'lolos'
      ? '✅ LOLOS UJI INTEGRITAS'
      : project.integrityStatus === 'menunggu'
      ? '⏳ MENUNGGU VERIFIKASI INTEGRITAS'
      : '⚠️ DALAM PENGAWASAN HUKUM';

  return [
    `*KABAR KETERBUKAAN KARBON WARGA — ECOTRACE*`,
    `🌲 *${project.newsHeadline}*`,
    ``,
    `📍 *Wilayah / Desa:* ${project.villageLocation}`,
    `🏢 *Pelaksana:* ${project.companyName}`,
    `🌳 *Luas Hutan:* ${formatNumberID(project.forestAreaHa)} Ha (~${formatNumberID(breakdown.footballFieldsEquivalent)} lapangan bola)`,
    `💰 *Total Nilai Karbon:* ${formatRupiah(project.totalCarbonValueIDR, true)}`,
    ``,
    `*RINCIAN HAK & BAGI HASIL WARGA:*`,
    `• Dana Masyarakat & Desa (${project.shareCommunityPct}%): *${formatRupiah(breakdown.communityIDR)}*`,
    `• Patroli & Perawatan Hutan (${project.sharePatrolPct}%): *${formatRupiah(breakdown.patrolIDR)}*`,
    `• Setoran Negara / PNBP (${project.shareStatePct}%): *${formatRupiah(breakdown.stateIDR)}*`,
    `• Pencairan ke Kas Desa: *${project.disbursementProgressPct}% (${formatRupiah(breakdown.disbursedCommunityIDR)})*`,
    ``,
    `👤 *Pemilik Manfaat Utama:* ${project.beneficialOwnerName} (Kendali ${project.controlPercentage}%)`,
    `🛡️ *Status Integritas:* ${statusBadge}`,
    ``,
    `_Ringkasan 30 Detik:_ "${project.newsSummary30s}"`,
    `Mari kawal bersama penggunaan dana karbon desa kita di Portal KarbonKita!`,
  ].join('\n');
}

function padSerial(n: number): string {
  return Math.max(0, Math.round(n)).toString().padStart(7, '0');
}

function clampScore(val: number): number {
  return Math.round(Math.min(5, Math.max(1, val)) * 10) / 10;
}

/**
 * Menyusun 5 dokumen standar proyek (DRAM/PDD, Laporan Validasi, Laporan Verifikasi,
 * Dokumen Izin/Konsesi, Kesepakatan Bagi Hasil Warga) dari isian pengguna.
 * Bagian yang belum diisi tetap kosong dan berstatus "Belum Diisi" (tidak ada tanggal/nama karangan).
 */
export function resolveProjectDocuments(
  project: CarbonProject,
  vvbName = '',
  validationDate = '',
  verificationDate = ''
): ProjectDocumentItem[] {
  if (project.documents && project.documents.length >= 5) {
    return project.documents;
  }
  const ref = (project.referenceCode || '').trim().toUpperCase();
  const inputs = project.documentInputs ?? {};
  const village = (project.villageLocation || '').split(',')[0].trim();

  const templates: Record<
    ProjectDocumentType,
    { key: string; title: string; codePrefix: string; issuer: string; date: string; summary: string }
  > = {
    'DRAM / PDD': {
      key: 'dram',
      title: `Dokumen Rancangan Aksi Mitigasi (DRAM / PDD)${project.projectName ? ` — ${project.projectName}` : ''}`,
      codePrefix: 'DRAM',
      issuer: project.companyName,
      date: '',
      summary: 'Rancangan teknis baseline emisi, batas wilayah proyek, dan rencana pemantauan MRV.',
    },
    'Laporan Validasi': {
      key: 'val',
      title: 'Laporan Validasi Independen Desain & Metodologi Proyek',
      codePrefix: 'VAL',
      issuer: vvbName,
      date: validationDate,
      summary: 'Penilaian kelayakan metodologi, tambahan pengurangan emisi (additionality), dan risiko kebocoran (leakage).',
    },
    'Laporan Verifikasi': {
      key: 'ver',
      title: 'Laporan Verifikasi Capaian Pengurangan Emisi Lapangan',
      codePrefix: 'VER',
      issuer: vvbName,
      date: verificationDate,
      summary: 'Hasil audit lapangan atas penurunan emisi aktual dibandingkan klaim proyek.',
    },
    'Dokumen Izin / Konsesi': {
      key: 'izin',
      title: 'SK Izin Pengelolaan Kawasan & Persetujuan Teknis Wilayah',
      codePrefix: 'SK-IZIN',
      issuer: '',
      date: '',
      summary: 'Dasar hukum pengelolaan kawasan proyek dan kejelasan batas lahan kelola masyarakat.',
    },
    'Kesepakatan Bagi Hasil Warga': {
      key: 'bagihasil',
      title: `Perjanjian Bagi Hasil Karbon & FPIC Masyarakat${village ? ` ${village}` : ''}`,
      codePrefix: 'FPIC-BH',
      issuer: '',
      date: '',
      summary: `Kesepakatan alokasi ${project.shareCommunityPct}% nilai penjualan untuk masyarakat/Kas Desa dan ${project.sharePatrolPct}% untuk patroli hutan.`,
    },
  };

  return PROJECT_DOCUMENT_TYPES.map((docType) => {
    const t = templates[docType];
    const input = inputs[docType] ?? {};
    const status: DocumentVerificationStatus =
      input.status && DOCUMENT_STATUSES.includes(input.status) ? input.status : 'Belum Diisi';
    return {
      id: `${project.id}-doc-${t.key}`,
      docType,
      title: t.title,
      documentCode: input.documentCode?.trim() || (ref ? `${t.codePrefix}-${ref}` : ''),
      issuedDate: input.issuedDate?.trim() || t.date || '',
      verifierOrIssuer: input.issuer?.trim() || t.issuer || '',
      status,
      summary: t.summary,
    };
  });
}

/**
 * Menghitung Carbon Project Integrity Rating (CPIR) pada skala 1.0 - 5.0
 * berdasarkan 5 indikator berbobot secara transparan.
 */
export function calculateProjectCpir(args: {
  project: CarbonProject;
  breakdown: BenefitBreakdown;
  documents: ProjectDocumentItem[];
  verification: ProjectVerificationInfo;
  unitTracking: CarbonUnitTrackingInfo;
  transactions: CarbonTransactionRecord[];
}): CarbonProjectIntegrityRating {
  const { project, breakdown, documents, verification, unitTracking, transactions } = args;
  const isLolos = project.integrityStatus === 'lolos';
  const zonesCount = project.zones?.length ?? 0;

  // 1. Kepatuhan Hukum & Tenurial (Bobot 20%)
  const izinDoc = documents.find((d) => d.docType === 'Dokumen Izin / Konsesi');
  const dramDoc = documents.find((d) => d.docType === 'DRAM / PDD');
  let legalRaw = isLolos ? 3.6 : 2.1;
  if (izinDoc?.status === 'Terverifikasi') legalRaw += 0.6;
  else if (izinDoc?.status === 'Tersedia (Dalam Peninjauan)') legalRaw += 0.2;
  if (dramDoc?.status === 'Terverifikasi') legalRaw += 0.3;
  if (project.showForestMap && zonesCount >= 2) legalRaw += 0.5;
  const legalScore = clampScore(legalRaw);

  // 2. Akurasi MRV & Verifikasi Anti-Greenwashing (Bobot 25%)
  const ratio = verification.verificationRatioPct;
  let mrvRaw =
    ratio >= 97
      ? 4.8
      : ratio >= 90
        ? 4.4
        : ratio >= 80
          ? 3.7
          : ratio >= 70
            ? 2.8
            : ratio >= 60
              ? 2.2
              : 1.6;
  const verDoc = documents.find((d) => d.docType === 'Laporan Verifikasi');
  if (verDoc?.status === 'Terverifikasi') mrvRaw += 0.2;
  else if (verDoc?.status === 'Perlu Pembaruan') mrvRaw -= 0.3;
  const mrvScore = clampScore(mrvRaw);

  // 3. Transparansi Beneficial Ownership (Bobot 20%)
  const affiliatesCount = (project.affiliatedCompanies || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean).length;
  const hasAuditWarningInAffiliates = /catatan audit|sengketa|cangkang/i.test(
    project.affiliatedCompanies || ''
  );
  let boRaw = project.showBeneficialOwner ? 2.6 : 1.3;
  if (project.beneficialOwnerName && project.beneficialOwnerName.trim().length > 3) boRaw += 0.9;
  if (project.controlPercentage > 0 && project.controlPercentage <= 100) boRaw += 0.3;
  if (affiliatesCount >= 2) boRaw += 0.6;
  else if (affiliatesCount === 1) boRaw += 0.3;
  if (isLolos && !hasAuditWarningInAffiliates) boRaw += 0.6;
  const boScore = clampScore(boRaw);

  // 4. Transparansi Transaksi Karbon (Bobot 15%)
  const exchangeVolume = transactions
    .filter((t) => t.channel === 'Bursa Karbon')
    .reduce((acc, t) => acc + t.volumeUnits, 0);
  const exchangeSharePct =
    unitTracking.transferredUnits > 0
      ? Math.round((exchangeVolume / unitTracking.transferredUnits) * 100)
      : 0;
  const retiredSharePct =
    unitTracking.transferredUnits > 0
      ? Math.round((unitTracking.retiredUnits / unitTracking.transferredUnits) * 100)
      : 0;
  let txRaw = unitTracking.isConsistent ? 2.5 : 1.2;
  if (unitTracking.bufferPct >= 10) txRaw += 0.7;
  if (transactions.length > 0 && transactions.every((t) => t.serialRange && t.offsetPurpose)) {
    txRaw += 1.0;
  }
  if (exchangeSharePct >= 50) txRaw += 0.4;
  if (retiredSharePct >= 60) txRaw += 0.4;
  else if (retiredSharePct >= 40) txRaw += 0.2;
  const txScore = clampScore(txRaw);

  // 5. Kepatuhan Penyaluran Benefit-Sharing (Bobot 20%)
  const bhDoc = documents.find((d) => d.docType === 'Kesepakatan Bagi Hasil Warga');
  let bhRaw =
    project.shareCommunityPct >= 35
      ? 1.9
      : project.shareCommunityPct >= 25
        ? 1.5
        : 1.0;
  bhRaw += (Math.min(100, Math.max(0, project.disbursementProgressPct)) / 100) * 2.0;
  if (breakdown.isExact100 && project.showCommunityFunds) bhRaw += 0.6;
  if (bhDoc?.status === 'Terverifikasi') bhRaw += 0.5;
  else if (bhDoc?.status === 'Tersedia (Dalam Peninjauan)') bhRaw += 0.2;
  const bhScore = clampScore(bhRaw);

  const indicators: CpirIndicatorScore[] = [
    {
      id: 'legal_tenurial',
      name: 'Kepatuhan Hukum & Tenurial',
      weightPct: 20,
      score: legalScore,
      weightedContribution: Math.round(legalScore * 0.2 * 100) / 100,
      shortExplanation: isLolos
        ? 'Izin kawasan dan DRAM terverifikasi, batas blok hutan jelas, serta bebas catatan sengketa tenurial warga.'
        : 'Proyek sedang dalam pengawasan kepatuhan hukum/tenurial dan peninjauan ulang dokumen izin kawasan.',
      assessmentBasis: `Status integritas (${isLolos ? 'Lolos Uji' : 'Dalam Pengawasan'}), status SK Izin (${izinDoc?.status || '-'}), dan pemetaan ${zonesCount} blok kawasan.`,
    },
    {
      id: 'mrv_accuracy',
      name: 'Akurasi MRV & Verifikasi Anti-Greenwashing',
      weightPct: 25,
      score: mrvScore,
      weightedContribution: Math.round(mrvScore * 0.25 * 100) / 100,
      shortExplanation:
        ratio >= 90
          ? `Tingkat kesesuaian klaim terhadap audit lapangan sangat tinggi (${ratio}% terverifikasi oleh LVV independen).`
          : `Terdapat selisih material antara klaim proyek dan hasil verifikasi lapangan (${ratio}% terverifikasi; koreksi ${formatNumberID(verification.discrepancyTon)} ton karbon).`,
      assessmentBasis: `Rasio verifikasi ${formatNumberID(verification.verifiedReductionTon)} / ${formatNumberID(verification.claimedReductionTon)} ton karbon (${ratio}%) oleh ${verification.vvbName || 'LVV (belum diisi)'}.`,
    },
    {
      id: 'beneficial_ownership',
      name: 'Transparansi Beneficial Ownership',
      weightPct: 20,
      score: boScore,
      weightedContribution: Math.round(boScore * 0.2 * 100) / 100,
      shortExplanation:
        isLolos && !hasAuditWarningInAffiliates
          ? `Individu pengendali utama (${project.beneficialOwnerName}, kendali ${project.controlPercentage}%) dan ${affiliatesCount} entitas afiliasi dibuka penuh tanpa catatan merah.`
          : `Identitas pengendali (${project.beneficialOwnerName}, kendali ${project.controlPercentage}%) terbuka, namun terdapat catatan pengawasan pada entitas terafiliasi.`,
      assessmentBasis: `Keterbukaan individu pengendali, porsi kendali ${project.controlPercentage}%, dan ${affiliatesCount} perusahaan afiliasi.`,
    },
    {
      id: 'transaction_transparency',
      name: 'Transparansi Transaksi Karbon',
      weightPct: 15,
      score: txScore,
      weightedContribution: Math.round(txScore * 0.15 * 100) / 100,
      shortExplanation: `Neraca unit konsisten (Buffer ${unitTracking.bufferPct}%, ${exchangeSharePct}% volume via Bursa Karbon, ${retiredSharePct}% unit terjual telah dipensiunkan/retired).`,
      assessmentBasis: `Konsistensi blok nomor seri unit, alokasi buffer ${formatNumberID(unitTracking.bufferUnits)} unit, dan keterbukaan ${transactions.length} catatan transaksi.`,
    },
    {
      id: 'benefit_sharing',
      name: 'Kepatuhan Penyaluran Benefit-Sharing',
      weightPct: 20,
      score: bhScore,
      weightedContribution: Math.round(bhScore * 0.2 * 100) / 100,
      shortExplanation:
        project.disbursementProgressPct >= 75
          ? `Porsi masyarakat ${project.shareCommunityPct}% (${formatRupiah(breakdown.communityIDR, true)}) dengan realisasi pencairan ke Kas Desa mencapai ${project.disbursementProgressPct}%.`
          : `Alokasi warga ${project.shareCommunityPct}% (${formatRupiah(breakdown.communityIDR, true)}), namun realisasi pencairan baru ${project.disbursementProgressPct}% dan memerlukan percepatan salur.`,
      assessmentBasis: `Porsi warga ${project.shareCommunityPct}%, progres salur Kas Desa ${project.disbursementProgressPct}%, dan status dokumen FPIC/Bagi Hasil (${bhDoc?.status || '-'}).`,
    },
  ];

  const rawOverall = indicators.reduce((acc, ind) => acc + (ind.score * ind.weightPct) / 100, 0);
  const overallScore = clampScore(rawOverall);

  const gradeLabel: CarbonProjectIntegrityRating['gradeLabel'] =
    overallScore >= 4.5
      ? 'Sangat Tinggi (Integritas Utama)'
      : overallScore >= 3.8
        ? 'Tinggi (Terverifikasi Baik)'
        : overallScore >= 2.8
          ? 'Menengah (Dalam Pemantauan)'
          : 'Rendah (Perlu Tindakan Korektif)';

  const colorScheme: CarbonProjectIntegrityRating['colorScheme'] =
    overallScore >= 4.5
      ? 'emerald'
      : overallScore >= 3.8
        ? 'teal'
        : overallScore >= 2.8
          ? 'amber'
          : 'rose';

  return {
    overallScore,
    gradeLabel,
    colorScheme,
    indicators,
    methodologySummary:
      'Skor Akhir CPIR (skala 1,0–5,0) dihitung menggunakan rata-rata tertimbang (weighted average): Kepatuhan Hukum & Tenurial (20%) + Akurasi MRV & Anti-Greenwashing (25%) + Transparansi Beneficial Ownership (20%) + Transparansi Transaksi Karbon (15%) + Kepatuhan Penyaluran Benefit-Sharing (20%).',
    disclaimer:
      'Simulasi Demonstrasi Kompetisi (ID FEST 2026) — Rating CPIR ini merupakan model analitik transparansi publik dan BUKAN sertifikasi atau penilaian resmi dari KLH/BPLH, OJK, maupun lembaga pemerintah.',
  };
}

/**
 * Menyusun data Modul 2 (Dokumen), Modul 3 (Validasi & Verifikasi), Modul 4 (Pelacakan Unit),
 * Modul 5 (Transaksi), dan Modul 6 (CPIR) murni dari isian pengguna.
 * Tidak ada angka, tanggal, nama lembaga, atau transaksi karangan: bila kosong, nilainya 0 / "".
 * Rumus CPIR (calculateProjectCpir) tidak berubah.
 */
export function resolveProjectIntegrityModules(
  project: CarbonProject
): ResolvedProjectIntegrityModules {
  const breakdown = calculateBenefitBreakdown(project);

  const claimedReductionTon = Math.max(0, Math.round(Number(project.claimedReductionTon) || 0));
  const verifiedReductionTon = Math.max(0, Math.round(Number(project.verifiedReductionTon) || 0));
  const discrepancyTon = Math.max(0, claimedReductionTon - verifiedReductionTon);
  const verificationRatioPct =
    claimedReductionTon > 0 ? Math.round((verifiedReductionTon / claimedReductionTon) * 100) : 0;
  const hasEmissionData = claimedReductionTon > 0 || verifiedReductionTon > 0;

  const vvbName = project.vvbName?.trim() || '';
  const accreditationCode = project.accreditationCode?.trim() || '';
  const methodology = project.methodology?.trim() || '';
  const validationDate = project.validationDate?.trim() || '';
  const verificationDate = project.verificationDate?.trim() || '';
  const monitoringPeriod = project.projectPeriod?.trim() || '';
  const registrationStage: RegistrationStageName =
    project.registrationStage && REGISTRATION_STAGES.includes(project.registrationStage)
      ? project.registrationStage
      : REGISTRATION_STAGES[0];
  const registrationStageIndex = REGISTRATION_STAGES.indexOf(registrationStage) + 1;

  const verification: ProjectVerificationInfo = {
    vvbName,
    accreditationCode,
    methodology,
    validationDate,
    verificationDate,
    monitoringPeriod,
    registrationStage,
    registrationStageIndex,
    claimedReductionTon,
    verifiedReductionTon,
    discrepancyTon,
    verificationRatioPct,
    auditNotes: !hasEmissionData
      ? 'Klaim pengurangan emisi dan hasil verifikasi belum diisi oleh operator.'
      : claimedReductionTon === 0
        ? 'Hasil verifikasi sudah diisi, tetapi klaim pengurangan emisi perusahaan belum diisi sehingga rasio belum dapat dihitung.'
        : verificationRatioPct >= 95
          ? `Verifikasi lapangan mengonfirmasi ${verificationRatioPct}% klaim proyek (${formatNumberID(verifiedReductionTon)} ton karbon).`
          : `Auditor independen mengoreksi ${formatNumberID(discrepancyTon)} ton karbon (hanya ${verificationRatioPct}% klaim yang disahkan) untuk mencegah over-crediting/greenwashing.`,
  };

  // Pelacakan unit karbon (1 unit = 1 ton karbon terverifikasi)
  const issuedUnits = verifiedReductionTon;
  const bufferPct =
    project.bufferPct === undefined || project.bufferPct === null || Number.isNaN(Number(project.bufferPct))
      ? 0
      : Math.min(30, Math.max(5, Math.round(Number(project.bufferPct))));
  const bufferUnits = Math.round((issuedUnits * bufferPct) / 100);

  const refClean = (project.referenceCode || '').replace(/[^A-Za-z0-9-]/g, '').toUpperCase() || 'TANPA-KODE';
  const vintageYear = project.vintageYear?.trim() || '';
  const vintageClean = vintageYear.replace(/[^0-9]/g, '').slice(0, 4);
  const registryPrefix = `SIM-SRUK-${vintageClean ? `${vintageClean}-` : ''}${refClean}`;
  const range = (start: number, end: number) =>
    end >= start && end > 0 ? `${registryPrefix}-${padSerial(start)} s/d ${padSerial(end)}` : '—';

  // Transaksi: hanya yang diisi pengguna. Nomor seri dibagikan berurutan:
  // buffer → transaksi yang sudah dipensiunkan → transaksi aktif → sisa tersedia.
  const inputs = (project.transactionInputs ?? []).filter((t) => (Number(t.volumeUnits) || 0) > 0);
  const ordered = [...inputs.filter((t) => t.retired), ...inputs.filter((t) => !t.retired)];
  let cursor = bufferUnits;
  const transactions: CarbonTransactionRecord[] = ordered.map((t, idx) => {
    const volumeUnits = Math.max(0, Math.round(Number(t.volumeUnits) || 0));
    const pricePerUnitIDR = Math.max(0, Math.round(Number(t.pricePerUnitIDR) || 0));
    const start = cursor + 1;
    const end = cursor + volumeUnits;
    cursor = end;
    return {
      id: `${project.id}-tx-${t.id}`,
      transactionCode: `TX-SIM-${refClean.slice(-7)}-${String(idx + 1).padStart(2, '0')}`,
      date: t.date?.trim() || '',
      volumeUnits,
      pricePerUnitIDR,
      totalValueIDR: volumeUnits * pricePerUnitIDR,
      channel: t.channel && TRANSACTION_CHANNELS.includes(t.channel) ? t.channel : 'Bursa Karbon',
      buyerType: t.buyerType?.trim() || '',
      offsetPurpose: t.offsetPurpose?.trim() || '',
      retirementStatus: t.retired ? 'Dipensiunkan (Retired)' : 'Tercatat Aktif (Belum Dipensiunkan)',
      serialRange: range(start, end),
    };
  });

  const transferredUnits = transactions.reduce((acc, t) => acc + t.volumeUnits, 0);
  const retiredUnits = transactions
    .filter((t) => t.retirementStatus === 'Dipensiunkan (Retired)')
    .reduce((acc, t) => acc + t.volumeUnits, 0);
  const activeTransferredUnits = Math.max(0, transferredUnits - retiredUnits);
  const availableUnits = Math.max(0, issuedUnits - bufferUnits - transferredUnits);

  const retiredStart = bufferUnits + 1;
  const activeStart = bufferUnits + retiredUnits + 1;
  const availStart = bufferUnits + transferredUnits + 1;
  const share = (units: number) => Math.round((units / Math.max(1, issuedUnits)) * 1000) / 10;

  const serialBlocks: CarbonSerialBlock[] = [
    {
      id: `${project.id}-blk-buffer`,
      label: 'Blok A — Cadangan Risiko (Buffer Pool)',
      status: 'Issued — Buffer Pool',
      serialStart: bufferUnits > 0 ? `${registryPrefix}-${padSerial(1)}` : '—',
      serialEnd: bufferUnits > 0 ? `${registryPrefix}-${padSerial(bufferUnits)}` : '—',
      units: bufferUnits,
      sharePct: share(bufferUnits),
      holderOrNote: 'Rekening Buffer Cadangan Pembalikan Emisi (Tidak Diperdagangkan)',
    },
    {
      id: `${project.id}-blk-retired`,
      label: 'Blok B — Unit Terjual & Telah Dipensiunkan (Retired)',
      status: 'Transferred — Dipensiunkan (Retired)',
      serialStart: retiredUnits > 0 ? `${registryPrefix}-${padSerial(retiredStart)}` : '—',
      serialEnd: retiredUnits > 0 ? `${registryPrefix}-${padSerial(retiredStart + retiredUnits - 1)}` : '—',
      units: retiredUnits,
      sharePct: share(retiredUnits),
      holderOrNote: 'Telah Dipensiunkan Permanen untuk Klaim Offset Pembeli (Bebas Double Counting)',
    },
    {
      id: `${project.id}-blk-active`,
      label: 'Blok C — Unit Terjual Aktif (Transferred / Belum Retired)',
      status: 'Transferred — Aktif (Belum Retired)',
      serialStart: activeTransferredUnits > 0 ? `${registryPrefix}-${padSerial(activeStart)}` : '—',
      serialEnd:
        activeTransferredUnits > 0
          ? `${registryPrefix}-${padSerial(activeStart + activeTransferredUnits - 1)}`
          : '—',
      units: activeTransferredUnits,
      sharePct: share(activeTransferredUnits),
      holderOrNote: 'Tercatat pada Akun Pembeli (Menunggu Jadwal Retirement)',
    },
    {
      id: `${project.id}-blk-avail`,
      label: 'Blok D — Sisa Unit Tersedia di Registri (Available)',
      status: 'Tersedia di Registri (Available)',
      serialStart: availableUnits > 0 ? `${registryPrefix}-${padSerial(availStart)}` : '—',
      serialEnd: availableUnits > 0 ? `${registryPrefix}-${padSerial(issuedUnits)}` : '—',
      units: availableUnits,
      sharePct: share(availableUnits),
      holderOrNote: `Tersedia pada Akun Pelaksana${project.companyName ? ` (${project.companyName})` : ''}`,
    },
  ];

  // Konsisten bila buffer + terjual + tersedia = terbit (terjual tidak melebihi unit yang boleh diperdagangkan).
  const isConsistent =
    bufferUnits + transferredUnits + availableUnits === issuedUnits &&
    retiredUnits + activeTransferredUnits === transferredUnits;

  const unitTracking: CarbonUnitTrackingInfo = {
    vintageYear,
    registryPrefix,
    issuedUnits,
    bufferPct,
    bufferUnits,
    transferredUnits,
    retiredUnits,
    activeTransferredUnits,
    availableUnits,
    isConsistent,
    serialBlocks,
  };

  const documents = resolveProjectDocuments(project, vvbName, validationDate, verificationDate);
  const cpir = calculateProjectCpir({
    project,
    breakdown,
    documents,
    verification,
    unitTracking,
    transactions,
  });

  return {
    documents,
    verification,
    unitTracking,
    transactions,
    cpir,
  };
}

/** Membuat id proyek acak (tidak memuat data pribadi). */
export function newProjectId(): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `proj-${rand}`;
}

/** Proyek kosong: semua angka 0 dan teks kosong, siap diisi pengguna di Ruang Operasional. */
export function createEmptyProject(id: string = newProjectId()): CarbonProject {
  return {
    id,
    referenceCode: '',
    category: undefined,
    projectName: '',
    companyName: '',
    villageLocation: '',
    forestAreaHa: 0,
    totalCarbonValueIDR: 0,
    beneficialOwnerName: '',
    controlPercentage: 0,
    affiliatedCompanies: '',
    integrityStatus: 'menunggu',
    shareCommunityPct: 0,
    sharePatrolPct: 0,
    shareStatePct: 0,
    shareCompanyPct: 0,
    disbursementProgressPct: 0,
    projectPeriod: '',
    newsHeadline: '',
    newsSummary30s: '',
    showForestMap: true,
    showBeneficialOwner: true,
    showCommunityFunds: true,
    publishedAt: '',
    heroImage: '',
    zones: [],
    documentInputs: {},
    transactionInputs: [],
    publicationStatus: 'draft',
    description: '',
    siteLocation: '',
    forestAreaInfo: '',
    restorationInfo: '',
    corporateStructure: '',
  };
}

/** Proyek lama tanpa publicationStatus dianggap sudah terbit. */
export function isPublished(p: Pick<CarbonProject, 'publicationStatus'>): boolean {
  return p.publicationStatus !== 'draft';
}

/** Sektor berbasis lahan (hutan/gambut/mangrove) memakai isian kawasan hutan & restorasi. */
export function isLandBased(category: ProjectCategory | undefined): boolean {
  return category !== 'Energi Bersih';
}

export const PROJECT_CATEGORIES: ProjectCategory[] = ['Hutan & Gambut', 'Mangrove & Pesisir', 'Energi Bersih'];

/** Gambar sampul bawaan (aset desain, bukan data) bila operator tidak memilih gambar. */
export const DEFAULT_HERO_IMAGE = '/assets/sektor/hutan-gambut.svg';

/** Gambar bawaan sesuai sektor (ilustrasi buatan sendiri, bebas dipakai) bila operator tidak memilih gambar. */
export function defaultHeroImage(category?: ProjectCategory | string): string {
  if (category === 'Mangrove & Pesisir') return '/assets/sektor/mangrove-pesisir.svg';
  if (category === 'Energi Bersih') return '/assets/sektor/energi-bersih.svg';
  return DEFAULT_HERO_IMAGE;
}

/** Menyesuaikan alamat aset dengan base path situs (mis. /EcoTrace/ di GitHub Pages). */
export function assetUrl(path: string): string {
  const base = (typeof import.meta !== 'undefined' && (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL) || '/';
  return path.startsWith('/') ? base.replace(/\/$/, '') + path : path;
}

/** Teks pengganti untuk isian yang belum diisi operator. */
export const NOT_FILLED = 'Belum diisi';

/** Mengembalikan teks atau "Belum diisi" bila kosong. */
export function orNotFilled(value: string | undefined | null): string {
  return value && value.trim() ? value : NOT_FILLED;
}

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** Format tanggal ISO (YYYY-MM-DD) menjadi "18 Maret 2026"; teks lain dikembalikan apa adanya; kosong → "Belum diisi". */
export function formatDateID(value: string | undefined | null): string {
  const v = (value || '').trim();
  if (!v) return NOT_FILLED;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return v;
  const month = MONTHS_ID[Number(m[2]) - 1];
  return month ? `${Number(m[3])} ${month} ${m[1]}` : v;
}
