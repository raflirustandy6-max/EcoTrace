/**
 * Modul Complaint & Audit — definisi bersama (dipakai frontend dan backend).
 * Tidak boleh berisi kredensial, kunci API, atau logika rahasia.
 */

// ---------------------------------------------------------------------------
// Kategori pengaduan
// ---------------------------------------------------------------------------
export const COMPLAINT_CATEGORIES = [
  { id: 'mrv_data', label: 'Ketidaksesuaian atau manipulasi data emisi/MRV', stage: 'Validasi & Verifikasi' },
  { id: 'vvb_conflict', label: 'Konflik kepentingan lembaga validasi atau verifikasi', stage: 'Validasi & Verifikasi' },
  { id: 'corruption', label: 'Dugaan korupsi, suap, atau kolusi', stage: 'Seluruh siklus' },
  { id: 'double_counting', label: 'Double counting atau ketidaksesuaian penerbitan unit', stage: 'Penerbitan & Transaksi' },
  { id: 'community_rights', label: 'Pelanggaran hak masyarakat atau konflik tenurial', stage: 'Perencanaan & Implementasi' },
  { id: 'benefit_agreement', label: 'Tidak terpenuhinya kesepakatan benefit-sharing', stage: 'Pembagian Manfaat' },
  { id: 'benefit_delay', label: 'Keterlambatan atau ketidaksesuaian penyaluran manfaat', stage: 'Pembagian Manfaat' },
  { id: 'env_social_impact', label: 'Dampak lingkungan atau sosial yang merugikan', stage: 'Implementasi' },
  { id: 'retaliation', label: 'Intimidasi atau pembalasan terhadap pelapor', stage: 'Seluruh siklus' },
  { id: 'other', label: 'Kategori lainnya', stage: 'Lainnya' },
] as const;

export type ComplaintCategoryId = (typeof COMPLAINT_CATEGORIES)[number]['id'];
export const CATEGORY_IDS = COMPLAINT_CATEGORIES.map((c) => c.id) as ComplaintCategoryId[];

export function categoryLabel(id: string): string {
  return COMPLAINT_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

// ---------------------------------------------------------------------------
// Sektor proyek (mengikuti kategori di dasbor + sektor offset Perpres 110/2025)
// ---------------------------------------------------------------------------
export const PROJECT_SECTORS = [
  'Hutan & Gambut',
  'Mangrove & Pesisir',
  'Energi Bersih',
  'Industri / Proses Produksi',
  'Limbah',
  'Pertanian',
  'Lainnya / Tidak tahu',
] as const;
export type ProjectSector = (typeof PROJECT_SECTORS)[number];

// ---------------------------------------------------------------------------
// Alur status
// ---------------------------------------------------------------------------
export const COMPLAINT_STATUSES = [
  { id: 'submitted', label: 'Submitted', labelId: 'Terkirim', desc: 'Laporan tersimpan di sistem dan nomor tiket telah dibuat.' },
  { id: 'received', label: 'Received', labelId: 'Diterima', desc: 'Petugas pengaduan telah mencatat dan mengonfirmasi penerimaan laporan.' },
  { id: 'initial_review', label: 'Initial Review', labelId: 'Telaah Awal', desc: 'Petugas memeriksa kelengkapan, kewenangan, dan tingkat urgensi laporan.' },
  { id: 'under_assessment', label: 'Under Assessment', labelId: 'Dalam Penilaian', desc: 'Substansi laporan dinilai bersama data proyek, verifikasi, transaksi, dan manfaat.' },
  { id: 'referred', label: 'Referred to Authority', labelId: 'Dirujuk ke Instansi', desc: 'Laporan diteruskan ke instansi berwenang (mis. KLH, OJK, kementerian sektoral, pemda).' },
  { id: 'under_investigation', label: 'Under Investigation', labelId: 'Dalam Pemeriksaan', desc: 'Instansi/auditor berwenang sedang memeriksa atau menginvestigasi.' },
  { id: 'corrective_action', label: 'Corrective Action', labelId: 'Tindakan Korektif', desc: 'Pihak terkait sedang melaksanakan tindakan perbaikan yang ditetapkan.' },
  { id: 'closed', label: 'Resolved/Closed', labelId: 'Selesai/Ditutup', desc: 'Penanganan selesai. Ringkasan hasil dan tindakan korektif dicatat.' },
] as const;

export type ComplaintStatusId = (typeof COMPLAINT_STATUSES)[number]['id'];
export const STATUS_IDS = COMPLAINT_STATUSES.map((s) => s.id) as ComplaintStatusId[];

export function statusInfo(id: string) {
  return COMPLAINT_STATUSES.find((s) => s.id === id) ?? COMPLAINT_STATUSES[0];
}

/** Transisi yang diizinkan. Mundur satu langkah diizinkan untuk koreksi, lompat ke 'closed' diizinkan (mis. laporan tidak dapat ditindaklanjuti). */
export function isAllowedTransition(from: ComplaintStatusId, to: ComplaintStatusId): boolean {
  if (from === to) return false;
  if (from === 'closed') return to === 'under_assessment'; // pembukaan kembali
  if (to === 'closed') return true;
  const a = STATUS_IDS.indexOf(from);
  const b = STATUS_IDS.indexOf(to);
  // maju bebas (boleh melompati tahap yang tidak relevan, mis. tidak perlu dirujuk), mundur hanya 1 langkah
  return b > a || b === a - 1;
}

export const PRIORITIES = [
  { id: 'low', label: 'Rendah' },
  { id: 'medium', label: 'Sedang' },
  { id: 'high', label: 'Tinggi' },
  { id: 'critical', label: 'Kritis' },
] as const;
export type PriorityId = (typeof PRIORITIES)[number]['id'];

export const IDENTITY_MODES = [
  { id: 'open', label: 'Terbuka', desc: 'Nama Anda dapat dicantumkan dalam komunikasi resmi penanganan. Tidak pernah ditampilkan di halaman publik.' },
  { id: 'confidential', label: 'Dirahasiakan dari publik', desc: 'Identitas hanya dapat dilihat petugas pengaduan dan regulator/auditor berwenang, dan disimpan terenkripsi.' },
  { id: 'anonymous', label: 'Anonim', desc: 'Nama dan kontak tidak disimpan. Anda hanya dapat memantau melalui nomor tiket dan kode akses.' },
] as const;
export type IdentityMode = (typeof IDENTITY_MODES)[number]['id'];

// ---------------------------------------------------------------------------
// Role
// ---------------------------------------------------------------------------
export const ROLES = [
  { id: 'public', label: 'Public User' },
  { id: 'officer', label: 'Complaint Officer' },
  { id: 'committee', label: 'Project Benefit Committee' },
  { id: 'regulator', label: 'Authorized Regulator/Auditor' },
] as const;
export type RoleId = (typeof ROLES)[number]['id'];

export const PERMISSIONS = {
  viewList: ['officer', 'committee', 'regulator'],
  viewReporterIdentity: ['officer', 'regulator'],
  viewEvidence: ['officer', 'regulator'],
  viewChronology: ['officer', 'regulator'],
  viewConfidentialNotes: ['officer', 'regulator'],
  updateStatus: ['officer', 'regulator'],
  setPriority: ['officer'],
  assignAuthority: ['officer'],
  addNote: ['officer', 'committee', 'regulator'],
  recordFinding: ['officer', 'regulator'],
  uploadResolution: ['officer', 'regulator'],
  viewAuditLog: ['officer', 'regulator'],
  setProjectIntegrity: ['regulator'],
} as const satisfies Record<string, readonly RoleId[]>;

export type Permission = keyof typeof PERMISSIONS;
export function can(role: RoleId | undefined, perm: Permission): boolean {
  return !!role && (PERMISSIONS[perm] as readonly string[]).includes(role);
}

// ---------------------------------------------------------------------------
// Routing ke kanal resmi
// ---------------------------------------------------------------------------
export type ChannelId = 'egakkum' | 'sp4n_lapor' | 'ojk' | 'sector_ministry' | 'local_gov' | 'kpk';

export interface OfficialChannel {
  id: ChannelId;
  name: string;
  url: string | null;
  scope: string;
}

export const OFFICIAL_CHANNELS: Record<ChannelId, OfficialChannel> = {
  egakkum: {
    id: 'egakkum',
    name: 'e-GAKKUM LH (Penegakan Hukum KLH/BPLH)',
    url: 'https://egakkum.kemenlh.go.id/aduan',
    scope: 'Dugaan pelanggaran hukum lingkungan hidup seperti pencemaran, perusakan lingkungan, dan pelanggaran izin lingkungan.',
  },
  sp4n_lapor: {
    id: 'sp4n_lapor',
    name: 'SP4N-LAPOR! KLH/BPLH',
    url: 'https://kemenlh.lapor.go.id/',
    scope: 'Pengaduan lingkungan dan pelayanan publik KLH/BPLH, termasuk layanan SRUK dan administrasi registri.',
  },
  ojk: {
    id: 'ojk',
    name: 'OJK (pengawas Bursa Karbon)',
    url: null, // diisi petugas setelah memastikan kanal resmi yang berlaku; tidak di-hardcode tanpa verifikasi
    scope: 'Persoalan perdagangan unit karbon melalui bursa karbon (POJK 10/2026).',
  },
  sector_ministry: {
    id: 'sector_ministry',
    name: 'Kementerian sektoral berwenang',
    url: null,
    scope: 'Persetujuan proyek, pembagian manfaat, dan pengaduan sektoral (mis. Kemenhut untuk sektor kehutanan, Kementerian ESDM untuk energi).',
  },
  local_gov: {
    id: 'local_gov',
    name: 'Pemerintah daerah',
    url: null,
    scope: 'Konflik tenurial, persoalan sosial setempat, dan koordinasi komite manfaat di daerah.',
  },
  kpk: {
    id: 'kpk',
    name: 'Aparat penegak hukum tindak pidana korupsi',
    url: null,
    scope: 'Dugaan suap, gratifikasi, atau korupsi yang melibatkan penyelenggara negara.',
  },
};

export interface RoutingInput {
  category: ComplaintCategoryId;
  sector?: string;
  viaExchange?: boolean; // transaksi terjadi melalui bursa karbon
  involvesOfficial?: boolean; // melibatkan penyelenggara negara
}

export interface RoutingRecommendation {
  channel: OfficialChannel;
  reason: string;
  primary: boolean;
}

function sectorMinistryReason(sector?: string): string {
  if (!sector) return 'Kementerian sektoral sesuai sektor proyek.';
  if (sector.startsWith('Hutan') || sector.startsWith('Mangrove')) return 'Sektor kehutanan/pesisir: kementerian kehutanan dan/atau KKP sesuai kewenangan.';
  if (sector.startsWith('Energi')) return 'Sektor energi: Kementerian ESDM (aturan teknis offset energi masih disusun).';
  return `Kementerian sektoral untuk sektor "${sector}".`;
}

/**
 * Rekomendasi kanal tindak lanjut. Ini hanya REKOMENDASI untuk petugas dan pelapor,
 * bukan keputusan kewenangan. Petugas tetap memverifikasi kewenangan sebelum merujuk.
 */
export function recommendChannels(input: RoutingInput): RoutingRecommendation[] {
  const out: RoutingRecommendation[] = [];
  const add = (id: ChannelId, reason: string, primary = false) => {
    if (!out.some((r) => r.channel.id === id)) out.push({ channel: OFFICIAL_CHANNELS[id], reason, primary });
  };

  switch (input.category) {
    case 'env_social_impact':
      add('egakkum', 'Dugaan dampak/pelanggaran hukum lingkungan masuk ruang lingkup penegakan hukum KLH.', true);
      add('sp4n_lapor', 'Bila menyangkut pelayanan publik KLH atau belum jelas unsur pelanggaran hukumnya.');
      add('local_gov', 'Dampak sosial setempat perlu koordinasi pemerintah daerah.');
      break;
    case 'mrv_data':
    case 'vvb_conflict':
      add('sp4n_lapor', 'Integritas data MRV dan registri SRUK berada di bawah pengelolaan KLH/BPLH.', true);
      add('sector_ministry', sectorMinistryReason(input.sector));
      break;
    case 'double_counting':
      add('sp4n_lapor', 'Penerbitan dan pencatatan unit dikelola melalui SRUK (KLH/BPLH).', true);
      break;
    case 'community_rights':
      add('sector_ministry', sectorMinistryReason(input.sector) + ' Kesepakatan dengan pemegang hak diatur di peraturan sektoral.', true);
      add('local_gov', 'Konflik tenurial memerlukan peran pemerintah daerah.');
      add('sp4n_lapor', 'Sebagai kanal pengaduan pelayanan publik lingkungan.');
      break;
    case 'benefit_agreement':
    case 'benefit_delay':
      add('sector_ministry', sectorMinistryReason(input.sector) + ' Laporan pembagian manfaat diawasi kementerian sektoral.', true);
      add('local_gov', 'Koordinasi komite manfaat di daerah.');
      break;
    case 'corruption':
      add('kpk', 'Dugaan suap/korupsi perlu diteruskan ke aparat penegak hukum yang berwenang.', true);
      add('sp4n_lapor', 'Untuk penyimpangan pelayanan publik di lingkungan KLH/BPLH.');
      break;
    case 'retaliation':
      add('local_gov', 'Perlindungan segera di tingkat daerah; pertimbangkan juga lembaga perlindungan saksi/korban.', true);
      add('egakkum', 'Bila intimidasi terkait upaya penegakan hukum lingkungan.');
      break;
    default:
      add('sp4n_lapor', 'Kanal umum pengaduan pelayanan publik KLH/BPLH.', true);
  }

  if (input.viaExchange) add('ojk', 'Transaksi melalui bursa karbon berada dalam kewenangan pengawasan OJK.', input.category === 'double_counting');
  if (input.involvesOfficial && input.category !== 'corruption') add('kpk', 'Melibatkan penyelenggara negara.');
  return out;
}

// ---------------------------------------------------------------------------
// Validasi input (dipakai di frontend untuk UX dan di backend sebagai sumber kebenaran)
// ---------------------------------------------------------------------------
export interface ComplaintInput {
  project: {
    projectId?: string; // id internal dasbor bila dipilih dari daftar
    name: string;
    registryNo?: string;
    sector: string;
    location: string;
    developer?: string;
  };
  category: ComplaintCategoryId;
  categoryOther?: string;
  viaExchange?: boolean;
  involvesOfficial?: boolean;
  incident: {
    date: string; // YYYY-MM-DD
    location: string;
    partiesInvolved?: string;
    chronology: string;
    impact: string;
    expectedAction: string;
  };
  reporter: {
    identityMode: IdentityMode;
    name?: string;
    contact?: string;
    organization?: string;
  };
  consents: {
    dataProcessing: boolean;
    goodFaith: boolean;
    confidentialityUnderstood: boolean;
    dataUseForHandling: boolean;
  };
}

export type FieldErrors = Record<string, string>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{7,16}$/;

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

export const LIMITS = {
  shortText: 200,
  mediumText: 500,
  longText: 5000,
  minChronology: 50,
};

export function validateComplaint(raw: any, step?: number): FieldErrors {
  const e: FieldErrors = {};
  const p = raw?.project ?? {};
  const i = raw?.incident ?? {};
  const r = raw?.reporter ?? {};
  const c = raw?.consents ?? {};
  const maxLen = (key: string, val: string, n: number) => {
    if (val.length > n) e[key] = `Maksimal ${n} karakter.`;
  };

  if (step === undefined || step === 0) {
    if (!str(p.name)) e['project.name'] = 'Nama proyek wajib diisi.';
    maxLen('project.name', str(p.name), LIMITS.shortText);
    if (str(p.registryNo) && !/^[A-Za-z0-9./_-]{3,60}$/.test(str(p.registryNo)))
      e['project.registryNo'] = 'Gunakan huruf, angka, titik, garis miring, atau tanda hubung (3–60 karakter).';
    if (!str(p.sector)) e['project.sector'] = 'Pilih sektor proyek.';
    if (!str(p.location)) e['project.location'] = 'Lokasi proyek wajib diisi.';
    maxLen('project.location', str(p.location), LIMITS.shortText);
    maxLen('project.developer', str(p.developer), LIMITS.shortText);
  }

  if (step === undefined || step === 1) {
    if (!CATEGORY_IDS.includes(raw?.category)) e['category'] = 'Pilih satu kategori pengaduan.';
    if (raw?.category === 'other' && !str(raw?.categoryOther)) e['categoryOther'] = 'Jelaskan kategori lainnya.';
    maxLen('categoryOther', str(raw?.categoryOther), LIMITS.shortText);
  }

  if (step === undefined || step === 2) {
    const d = str(i.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) e['incident.date'] = 'Isi tanggal kejadian.';
    else if (Date.parse(d) > Date.now() + 86_400_000) e['incident.date'] = 'Tanggal kejadian tidak boleh di masa depan.';
    else if (Date.parse(d) < Date.parse('2000-01-01')) e['incident.date'] = 'Tanggal kejadian tidak valid.';
    if (!str(i.location)) e['incident.location'] = 'Lokasi kejadian wajib diisi.';
    maxLen('incident.location', str(i.location), LIMITS.shortText);
    maxLen('incident.partiesInvolved', str(i.partiesInvolved), LIMITS.mediumText);
    const chrono = str(i.chronology);
    if (chrono.length < LIMITS.minChronology) e['incident.chronology'] = `Kronologi minimal ${LIMITS.minChronology} karakter agar dapat ditelaah.`;
    maxLen('incident.chronology', chrono, LIMITS.longText);
    if (!str(i.impact)) e['incident.impact'] = 'Jelaskan dampak yang dialami.';
    maxLen('incident.impact', str(i.impact), LIMITS.longText);
    if (!str(i.expectedAction)) e['incident.expectedAction'] = 'Jelaskan tindak lanjut yang Anda harapkan.';
    maxLen('incident.expectedAction', str(i.expectedAction), LIMITS.mediumText * 2);
  }

  // step 3 = bukti (divalidasi terpisah karena berupa file)

  if (step === undefined || step === 4) {
    const mode = r.identityMode;
    if (!IDENTITY_MODES.some((m) => m.id === mode)) e['reporter.identityMode'] = 'Pilih mode identitas.';
    if (mode === 'open' || mode === 'confidential') {
      if (!str(r.name)) e['reporter.name'] = 'Nama wajib diisi untuk mode ini.';
      maxLen('reporter.name', str(r.name), 120);
      const contact = str(r.contact);
      if (!contact) e['reporter.contact'] = 'Email atau nomor kontak wajib diisi untuk mode ini.';
      else if (!EMAIL_RE.test(contact) && !PHONE_RE.test(contact)) e['reporter.contact'] = 'Masukkan email atau nomor telepon yang valid.';
    }
    maxLen('reporter.organization', str(r.organization), LIMITS.shortText);
  }

  if (step === undefined || step === 5) {
    if (c.dataProcessing !== true) e['consents.dataProcessing'] = 'Persetujuan pemrosesan data pribadi diperlukan.';
    if (c.goodFaith !== true) e['consents.goodFaith'] = 'Pernyataan itikad baik diperlukan.';
    if (c.confidentialityUnderstood !== true) e['consents.confidentialityUnderstood'] = 'Mohon konfirmasi bahwa Anda memahami ketentuan kerahasiaan.';
    if (c.dataUseForHandling !== true) e['consents.dataUseForHandling'] = 'Persetujuan penggunaan data untuk penanganan diperlukan.';
  }
  return e;
}

// ---------------------------------------------------------------------------
// Bukti
// ---------------------------------------------------------------------------
export const EVIDENCE_RULES = {
  maxFiles: 5,
  maxFileBytes: 10 * 1024 * 1024, // 10 MB per file
  maxVideoBytes: 25 * 1024 * 1024, // 25 MB untuk video
  allowedMime: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'video/mp4'],
  acceptAttr: '.jpg,.jpeg,.png,.webp,.pdf,.mp4',
};

export const EVIDENCE_KINDS = [
  { id: 'photo', label: 'Foto' },
  { id: 'video', label: 'Video' },
  { id: 'document', label: 'Dokumen PDF' },
  { id: 'transaction', label: 'Bukti transaksi / perjanjian' },
] as const;

// ---------------------------------------------------------------------------
// Bentuk data yang dikirim API
// ---------------------------------------------------------------------------
export interface PublicTimelineEntry {
  status: ComplaintStatusId;
  at: string;
  publicNote?: string;
}

export interface PublicTrackingView {
  ticket: string;
  createdAt: string;
  updatedAt: string;
  status: ComplaintStatusId;
  category: ComplaintCategoryId;
  projectName: string;
  projectRegistryNo?: string;
  referredTo?: string[];
  timeline: PublicTimelineEntry[];
  officialReferences: { channel: string; reference: string; at: string }[];
}

export interface PublicStats {
  total: number;
  inProgress: number;
  resolved: number;
  followUpPct: number;
  byCategory: { category: ComplaintCategoryId; label: string; count: number }[];
  byStatus: { status: ComplaintStatusId; label: string; count: number }[];
  correctiveActions: { ticket: string; projectName: string; category: string; summary: string; at: string }[];
  generatedAt: string;
}

export interface ProjectComplaintSummary {
  total: number;
  inProgress: number;
  resolved: number;
}

/** Ringkasan teks yang dapat diunduh/disalin untuk dipakai saat melapor di kanal resmi. */
export function buildComplaintSummaryText(args: {
  ticket: string;
  createdAt: string;
  input: ComplaintInput;
  includeIdentity: boolean;
  evidenceNames: string[];
}): string {
  const { ticket, createdAt, input, includeIdentity, evidenceNames } = args;
  const recs = recommendChannels({
    category: input.category,
    sector: input.project.sector,
    viaExchange: input.viaExchange,
    involvesOfficial: input.involvesOfficial,
  });
  const lines = [
    'RINGKASAN PENGADUAN — Carbon Integrity Portal (EcoTrace)',
    'CATATAN: Laporan ini tercatat di portal. Laporan ini BELUM otomatis menjadi pengaduan resmi di KLH/BPLH atau instansi lain.',
    '',
    `Nomor tiket portal : ${ticket}`,
    `Tanggal laporan    : ${new Date(createdAt).toLocaleString('id-ID')}`,
    '',
    '[A] INFORMASI PROYEK',
    `Nama proyek        : ${input.project.name}`,
    `ID/No. registrasi  : ${input.project.registryNo || '-'}`,
    `Sektor             : ${input.project.sector}`,
    `Lokasi proyek      : ${input.project.location}`,
    `Pengembang         : ${input.project.developer || '-'}`,
    '',
    '[B] KATEGORI',
    `${categoryLabel(input.category)}${input.category === 'other' && input.categoryOther ? ` — ${input.categoryOther}` : ''}`,
    `Melalui bursa karbon: ${input.viaExchange ? 'Ya' : 'Tidak/Tidak tahu'}`,
    '',
    '[C] DETAIL KEJADIAN',
    `Tanggal kejadian   : ${input.incident.date}`,
    `Lokasi kejadian    : ${input.incident.location}`,
    `Pihak terlibat     : ${input.incident.partiesInvolved || '-'}`,
    'Kronologi:',
    input.incident.chronology,
    '',
    'Dampak:',
    input.incident.impact,
    '',
    'Tindak lanjut yang diharapkan:',
    input.incident.expectedAction,
    '',
    '[D] BUKTI YANG DILAMPIRKAN DI PORTAL',
    ...(evidenceNames.length ? evidenceNames.map((n) => `- ${n}`) : ['- (tidak ada)']),
    '',
  ];
  if (includeIdentity) {
    lines.push(
      '[E] IDENTITAS PELAPOR (simpan secara pribadi; jangan dibagikan ke pihak yang tidak berwenang)',
      `Nama       : ${input.reporter.name || '-'}`,
      `Kontak     : ${input.reporter.contact || '-'}`,
      `Organisasi : ${input.reporter.organization || '-'}`,
      ''
    );
  }
  lines.push('[F] KANAL RESMI YANG DIREKOMENDASIKAN');
  for (const r of recs) lines.push(`- ${r.channel.name}${r.channel.url ? ` (${r.channel.url})` : ''}: ${r.reason}`);
  return lines.join('\n');
}
