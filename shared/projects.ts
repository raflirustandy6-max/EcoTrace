/**
 * Validasi & pembersihan data proyek karbon yang diisi operator.
 * Dipakai oleh server (sebelum menyimpan) dan frontend (saat mengimpor berkas JSON).
 * Tidak ada nilai bawaan karangan: field yang tidak valid menjadi kosong / 0.
 */
import {
  DOCUMENT_STATUSES,
  PROJECT_DOCUMENT_TYPES,
  REGISTRATION_STAGES,
  TRANSACTION_CHANNELS,
  normalizeIntegrityStatus,
  type CarbonProject,
  type CarbonTransactionInput,
  type ForestZonePin,
  type ProjectCategory,
  type ProjectDocumentInput,
  type ProjectDocumentType,
} from '../src/utils/carbonCalc';

export const PROJECT_LIMITS = {
  maxProjects: 200,
  maxZones: 20,
  maxTransactions: 100,
  maxNumber: 1e15, // batas atas nilai numerik (Rupiah/ton) agar tidak meluap
} as const;

const CATEGORIES: ProjectCategory[] = ['Hutan & Gambut', 'Energi Bersih', 'Mangrove & Pesisir'];
const isLandBasedCategory = (c: ProjectCategory | undefined) => c !== 'Energi Bersih';

function str(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  // buang karakter kontrol, rapikan spasi
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

function num(v: unknown, min = 0, max: number = PROJECT_LIMITS.maxNumber): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  if (!Number.isFinite(n)) return 0;
  return Math.min(max, Math.max(min, n));
}

function optNum(v: unknown, min = 0, max: number = PROJECT_LIMITS.maxNumber): number | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined;
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

/** Gambar sampul hanya boleh aset lokal portal (mencegah tautan/skrip eksternal). */
function safeImagePath(v: unknown): string {
  const s = str(v, 200);
  return /^\/assets\/[A-Za-z0-9_\-./]+\.(jpe?g|png|webp)$/i.test(s) && !s.includes('..') ? s : '';
}

const ID_RE = /^[A-Za-z0-9_-]{3,60}$/;
export function isValidProjectId(id: unknown): id is string {
  return typeof id === 'string' && ID_RE.test(id);
}

/* ------------------------------------------------------------------ */
/* Aturan kelengkapan per tahap (dipakai alur 7 tahap & server)          */
/* ------------------------------------------------------------------ */

export type WorkflowStep = 1 | 2 | 3 | 4 | 5 | 6;
export interface FieldIssue {
  field: string;
  message: string;
}

const blank = (v: unknown) => typeof v !== 'string' || !v.trim();

/** Field wajib tiap tahap. Mengembalikan daftar masalah (kosong = tahap lengkap). */
export function validateStep(p: CarbonProject, step: WorkflowStep): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const need = (field: string, cond: boolean, message: string) => {
    if (cond) issues.push({ field, message });
  };
  switch (step) {
    case 1:
      need('projectName', blank(p.projectName), 'Nama proyek wajib diisi.');
      need('referenceCode', blank(p.referenceCode), 'Project ID / kode referensi wajib diisi.');
      need('companyName', blank(p.companyName), 'Nama pengembang wajib diisi.');
      need('villageLocation', blank(p.villageLocation), 'Lokasi administrasi wajib diisi.');
      need('projectPeriod', blank(p.projectPeriod), 'Periode proyek wajib diisi.');
      need('category', !p.category || !CATEGORIES.includes(p.category), 'Sektor proyek wajib dipilih.');
      break;
    case 2:
      need('forestAreaHa', !(Number(p.forestAreaHa) > 0), 'Luas kawasan harus lebih dari 0 hektare.');
      break;
    case 3:
      need('beneficialOwnerName', blank(p.beneficialOwnerName), 'Nama pemilik manfaat wajib diisi.');
      need(
        'controlPercentage',
        !(Number(p.controlPercentage) > 0 && Number(p.controlPercentage) <= 100),
        'Persentase kendali harus antara 1 dan 100.'
      );
      break;
    case 4: {
      need('totalCarbonValueIDR', !(Number(p.totalCarbonValueIDR) > 0), 'Nilai penjualan karbon harus lebih dari 0.');
      const total =
        Number(p.shareCommunityPct) + Number(p.sharePatrolPct) + Number(p.shareStatePct) + Number(p.shareCompanyPct);
      need('shares', Math.abs(total - 100) > 0.01, `Total alokasi bagi hasil harus 100% (sekarang ${Math.round(total * 10) / 10}%).`);
      break;
    }
    case 5:
      need('vvbName', blank(p.vvbName), 'Nama lembaga validasi/verifikasi wajib diisi.');
      need('claimedReductionTon', !(Number(p.claimedReductionTon) > 0), 'Klaim pengurangan emisi wajib diisi.');
      need('verifiedReductionTon', !(Number(p.verifiedReductionTon) >= 0) || p.verifiedReductionTon === undefined, 'Hasil verifikasi independen wajib diisi.');
      break;
    case 6: {
      const verified = Math.max(0, Math.round(Number(p.verifiedReductionTon) || 0));
      const bufferPct =
        p.bufferPct === undefined || p.bufferPct === null ? 0 : Math.min(30, Math.max(5, Math.round(Number(p.bufferPct))));
      const tradable = verified - Math.round((verified * bufferPct) / 100);
      const sold = (p.transactionInputs ?? []).reduce((a, t) => a + Math.max(0, Math.round(Number(t.volumeUnits) || 0)), 0);
      need('transactionInputs', sold > tradable, 'Total volume transaksi melebihi unit yang boleh diperdagangkan (terverifikasi dikurangi buffer).');
      for (const t of p.transactionInputs ?? []) {
        if (!(Number(t.volumeUnits) > 0) || !(Number(t.pricePerUnitIDR) > 0) || blank(t.date) || !TRANSACTION_CHANNELS.includes(t.channel as never)) {
          issues.push({ field: 'transactionInputs', message: 'Setiap transaksi perlu tanggal, volume, harga per unit, dan jalur perdagangan (atau hapus baris yang kosong).' });
          break;
        }
      }
      break;
    }
  }
  return issues;
}

/** Semua masalah yang menghalangi publikasi (tahap 1–6). */
export function validateForPublish(p: CarbonProject): (FieldIssue & { step: WorkflowStep })[] {
  return ([1, 2, 3, 4, 5, 6] as WorkflowStep[]).flatMap((step) => validateStep(p, step).map((i) => ({ ...i, step })));
}

export interface SanitizeResult {
  project?: CarbonProject;
  errors: string[];
}

/**
 * mode 'publish' (bawaan): data harus lengkap sesuai validateForPublish.
 * mode 'draft': hanya dibersihkan; boleh belum lengkap.
 */
export function sanitizeProject(raw: unknown, mode: 'publish' | 'draft' = 'publish'): SanitizeResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { errors: ['Data proyek harus berupa objek JSON.'] };
  }
  const r = raw as Record<string, unknown>;
  if (!isValidProjectId(r.id)) errors.push('ID proyek tidak valid.');

  const projectName = str(r.projectName, 160);

  const zonesRaw = Array.isArray(r.zones) ? r.zones.slice(0, PROJECT_LIMITS.maxZones) : [];
  const zones: ForestZonePin[] = zonesRaw
    .filter((z): z is Record<string, unknown> => !!z && typeof z === 'object')
    .map((z, i) => ({
      id: isValidProjectId(z.id) ? (z.id as string) : `zona-${i + 1}`,
      name: str(z.name, 120),
      ha: num(z.ha),
      x: num(z.x, 0, 100),
      y: num(z.y, 0, 100),
      description: str(z.description, 400),
    }))
    .filter((z) => z.name);

  const docsRaw = r.documentInputs && typeof r.documentInputs === 'object' ? (r.documentInputs as Record<string, unknown>) : {};
  const documentInputs: Partial<Record<ProjectDocumentType, ProjectDocumentInput>> = {};
  for (const t of PROJECT_DOCUMENT_TYPES) {
    const d = docsRaw[t];
    if (!d || typeof d !== 'object') continue;
    const dd = d as Record<string, unknown>;
    const status = DOCUMENT_STATUSES.includes(dd.status as never) ? (dd.status as ProjectDocumentInput['status']) : undefined;
    documentInputs[t] = {
      documentCode: str(dd.documentCode, 80),
      issuedDate: str(dd.issuedDate, 40),
      issuer: str(dd.issuer, 160),
      status,
    };
  }

  const txRaw = Array.isArray(r.transactionInputs) ? r.transactionInputs.slice(0, PROJECT_LIMITS.maxTransactions) : [];
  const transactionInputs: CarbonTransactionInput[] = txRaw
    .filter((t): t is Record<string, unknown> => !!t && typeof t === 'object')
    .map((t, i) => ({
      id: isValidProjectId(t.id) ? (t.id as string) : `tx-${i + 1}`,
      date: str(t.date, 40),
      volumeUnits: Math.round(num(t.volumeUnits)),
      pricePerUnitIDR: Math.round(num(t.pricePerUnitIDR)),
      channel: TRANSACTION_CHANNELS.includes(t.channel as never) ? (t.channel as CarbonTransactionInput['channel']) : '',
      buyerType: str(t.buyerType, 160),
      offsetPurpose: str(t.offsetPurpose, 200),
      retired: bool(t.retired, false),
    }));

  const stage = REGISTRATION_STAGES.includes(r.registrationStage as never)
    ? (r.registrationStage as CarbonProject['registrationStage'])
    : undefined;

  const project: CarbonProject = {
    id: isValidProjectId(r.id) ? r.id : '',
    referenceCode: str(r.referenceCode, 60),
    category: CATEGORIES.includes(r.category as ProjectCategory) ? (r.category as ProjectCategory) : undefined,
    projectName,
    companyName: str(r.companyName, 160),
    villageLocation: str(r.villageLocation, 200),
    forestAreaHa: num(r.forestAreaHa),
    totalCarbonValueIDR: Math.round(num(r.totalCarbonValueIDR)),
    beneficialOwnerName: str(r.beneficialOwnerName, 160),
    controlPercentage: num(r.controlPercentage, 0, 100),
    affiliatedCompanies: str(r.affiliatedCompanies, 400),
    integrityStatus: normalizeIntegrityStatus(r.integrityStatus),
    shareCommunityPct: num(r.shareCommunityPct, 0, 100),
    sharePatrolPct: num(r.sharePatrolPct, 0, 100),
    shareStatePct: num(r.shareStatePct, 0, 100),
    shareCompanyPct: num(r.shareCompanyPct, 0, 100),
    disbursementProgressPct: num(r.disbursementProgressPct, 0, 100),
    claimedReductionTon: optNum(r.claimedReductionTon),
    verifiedReductionTon: optNum(r.verifiedReductionTon),
    projectPeriod: str(r.projectPeriod, 60),
    newsHeadline: str(r.newsHeadline, 200),
    newsSummary30s: str(r.newsSummary30s, 800),
    showForestMap: bool(r.showForestMap, true),
    showBeneficialOwner: bool(r.showBeneficialOwner, true),
    showCommunityFunds: bool(r.showCommunityFunds, true),
    publishedAt: str(r.publishedAt, 80),
    heroImage: safeImagePath(r.heroImage),
    zones,
    vintageYear: str(r.vintageYear, 20),
    documentInputs,
    transactionInputs,
    vvbName: str(r.vvbName, 160),
    accreditationCode: str(r.accreditationCode, 80),
    methodology: str(r.methodology, 200),
    validationDate: str(r.validationDate, 40),
    verificationDate: str(r.verificationDate, 40),
    registrationStage: stage,
    bufferPct: optNum(r.bufferPct, 0, 100),
    publicationStatus: mode === 'draft' ? 'draft' : 'published',
    description: str(r.description, 1000),
    siteLocation: str(r.siteLocation, 200),
    forestAreaInfo: str(r.forestAreaInfo, 400),
    restorationInfo: str(r.restorationInfo, 600),
    corporateStructure: str(r.corporateStructure, 600),
  };
  if (!isLandBasedCategory(project.category)) project.restorationInfo = '';

  if (mode === 'publish') {
    for (const issue of validateForPublish(project)) errors.push(`Tahap ${issue.step}: ${issue.message}`);
  }

  return errors.length ? { errors } : { project, errors };
}
