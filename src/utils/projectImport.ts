/**
 * Impor data proyek dari spreadsheet (XLSX/XLS/CSV): definisi kolom, pemetaan kolom otomatis,
 * pembacaan CSV, konversi angka/tanggal/persen, dan validasi per baris.
 * Modul ini murni (tanpa DOM / tanpa library Excel) sehingga dapat diuji di Node.
 */
import {
  DOCUMENT_STATUSES,
  PROJECT_CATEGORIES,
  PROJECT_DOCUMENT_TYPES,
  REGISTRATION_STAGES,
  TRANSACTION_CHANNELS,
  createEmptyProject,
  newProjectId,
  type CarbonProject,
  type CarbonTransactionInput,
  type DocumentVerificationStatus,
  type ProjectCategory,
  type ProjectDocumentType,
  type TransactionChannel,
} from './carbonCalc';

export type Cell = string | number | boolean | null;
export type Table = Cell[][];

export const IMPORT_LIMITS = { maxFileBytes: 5 * 1024 * 1024, maxRows: 500 } as const;

type FieldType = 'text' | 'number' | 'currency' | 'percent' | 'date' | 'category' | 'stage' | 'docStatus';

export interface ImportField {
  key: string;
  label: string; // judul kolom pada template
  type: FieldType;
  required?: boolean;
  aliases?: string[];
  hint: string;
  example: string | number; // hanya untuk template (data fiktif)
}

const DOC_SHORT: Record<ProjectDocumentType, string> = {
  'DRAM / PDD': 'DRAM/PDD',
  'Laporan Validasi': 'Laporan Validasi',
  'Laporan Verifikasi': 'Laporan Verifikasi',
  'Dokumen Izin / Konsesi': 'Dokumen Izin',
  'Kesepakatan Bagi Hasil Warga': 'Kesepakatan Bagi Hasil',
};

/** Kolom lembar "Proyek". Contoh pada template adalah data FIKTIF sebagai panduan pengisian. */
export const IMPORT_FIELDS: ImportField[] = [
  { key: 'referenceCode', label: 'Project ID', type: 'text', required: true, aliases: ['id proyek', 'kode referensi', 'kode proyek', 'project id', 'registry no'], hint: 'Kode unik proyek. Dipakai untuk mendeteksi duplikasi.', example: 'CONTOH-001' },
  { key: 'projectName', label: 'Nama Proyek', type: 'text', required: true, aliases: ['nama proyek', 'project name', 'proyek'], hint: 'Nama lengkap proyek karbon.', example: 'Contoh Proyek Fiktif (hapus baris ini)' },
  { key: 'companyName', label: 'Nama Pengembang', type: 'text', required: true, aliases: ['pengembang', 'pelaksana', 'badan usaha', 'developer', 'perusahaan'], hint: 'Badan usaha/koperasi pelaksana.', example: 'PT Contoh Lestari' },
  { key: 'category', label: 'Sektor', type: 'category', required: true, aliases: ['sektor proyek', 'kategori', 'sector'], hint: 'Hutan & Gambut, Mangrove & Pesisir, atau Energi Bersih.', example: 'Hutan & Gambut' },
  { key: 'villageLocation', label: 'Lokasi Administrasi', type: 'text', required: true, aliases: ['lokasi', 'desa', 'wilayah', 'lokasi wilayah', 'location'], hint: 'Desa, kecamatan, kabupaten, provinsi.', example: 'Desa Contoh, Kab. Contoh' },
  { key: 'projectPeriod', label: 'Periode Proyek', type: 'text', required: true, aliases: ['periode', 'period', 'periode pemantauan'], hint: 'Mis. Jan 2026 - Des 2030.', example: 'Jan 2026 - Des 2030' },
  { key: 'description', label: 'Deskripsi Proyek', type: 'text', aliases: ['deskripsi', 'description', 'deskripsi singkat'], hint: 'Ringkasan 1 sampai 2 kalimat.', example: 'Contoh deskripsi proyek.' },
  { key: 'siteLocation', label: 'Lokasi Proyek', type: 'text', aliases: ['lokasi kawasan', 'site'], hint: 'Nama kawasan / letak umum.', example: 'Kawasan Contoh Hulu' },
  { key: 'forestAreaHa', label: 'Luas Kawasan (ha)', type: 'number', aliases: ['luas', 'luas kawasan', 'luas hutan', 'area ha', 'luas (ha)'], hint: 'Angka dalam hektare.', example: 1000 },
  { key: 'forestAreaInfo', label: 'Informasi Kawasan', type: 'text', aliases: ['status kawasan', 'informasi kawasan hutan'], hint: 'Status/karakter kawasan.', example: 'Contoh: hutan lindung' },
  { key: 'restorationInfo', label: 'Informasi Restorasi', type: 'text', aliases: ['restorasi'], hint: 'Hanya untuk hutan/mangrove.', example: 'Contoh: penanaman ulang' },
  { key: 'beneficialOwnerName', label: 'Nama Pemilik Manfaat', type: 'text', aliases: ['pemilik manfaat', 'beneficial owner'], hint: 'Orang yang sebenarnya mengendalikan.', example: 'Nama Fiktif' },
  { key: 'controlPercentage', label: 'Persentase Kendali (%)', type: 'percent', aliases: ['kendali', 'persentase kepemilikan', 'porsi kendali'], hint: '0–100.', example: 51 },
  { key: 'corporateStructure', label: 'Struktur Perusahaan', type: 'text', aliases: ['struktur kepemilikan'], hint: 'Ringkasan struktur.', example: 'Contoh: induk → anak usaha' },
  { key: 'affiliatedCompanies', label: 'Perusahaan Terafiliasi', type: 'text', aliases: ['afiliasi', 'perusahaan afiliasi'], hint: 'Pisahkan dengan koma.', example: 'PT Contoh A, PT Contoh B' },
  { key: 'totalCarbonValueIDR', label: 'Nilai Penjualan (Rp)', type: 'currency', aliases: ['nilai penjualan', 'nilai karbon', 'total nilai'], hint: 'Rupiah, tanpa desimal.', example: 1000000000 },
  { key: 'shareCommunityPct', label: 'Bagian Masyarakat (%)', type: 'percent', aliases: ['bagian warga', 'porsi masyarakat'], hint: 'Empat bagian harus berjumlah 100.', example: 40 },
  { key: 'sharePatrolPct', label: 'Bagian Patroli (%)', type: 'percent', aliases: ['patroli', 'bagian pengelolaan'], hint: '', example: 20 },
  { key: 'shareStatePct', label: 'Setoran Negara (%)', type: 'percent', aliases: ['pnbp', 'bagian negara'], hint: '', example: 15 },
  { key: 'shareCompanyPct', label: 'Bagian Pengembang (%)', type: 'percent', aliases: ['bagian perusahaan', 'porsi perusahaan'], hint: '', example: 25 },
  { key: 'disbursementProgressPct', label: 'Realisasi Penyaluran (%)', type: 'percent', aliases: ['progres pencairan', 'realisasi'], hint: '0–100.', example: 50 },
  { key: 'vvbName', label: 'Lembaga Validasi/Verifikasi', type: 'text', aliases: ['lvv', 'vvb', 'lembaga verifikasi'], hint: '', example: 'Lembaga Contoh' },
  { key: 'accreditationCode', label: 'Nomor Akreditasi', type: 'text', aliases: ['akreditasi'], hint: '', example: 'AKR-CONTOH' },
  { key: 'methodology', label: 'Metodologi', type: 'text', aliases: ['metode'], hint: '', example: 'Metodologi Contoh' },
  { key: 'registrationStage', label: 'Tahap Registrasi (1-5)', type: 'stage', aliases: ['tahap registrasi', 'tahapan'], hint: 'Angka 1–5.', example: 2 },
  { key: 'validationDate', label: 'Tanggal Validasi', type: 'date', aliases: [], hint: 'Format tanggal: 18/03/2026 atau 2026-03-18.', example: '2026-02-14' },
  { key: 'verificationDate', label: 'Tanggal Verifikasi', type: 'date', aliases: ['tanggal pemeriksaan'], hint: '', example: '2026-06-01' },
  { key: 'claimedReductionTon', label: 'Klaim Emisi (ton karbon)', type: 'number', aliases: ['klaim', 'klaim pengurangan emisi'], hint: '', example: 10000 },
  { key: 'verifiedReductionTon', label: 'Hasil Verifikasi (ton karbon)', type: 'number', aliases: ['terverifikasi', 'hasil verifikasi independen'], hint: '', example: 9500 },
  { key: 'bufferPct', label: 'Buffer (%)', type: 'percent', aliases: ['buffer'], hint: '5–30.', example: 10 },
  { key: 'vintageYear', label: 'Tahun Vintage', type: 'text', aliases: ['vintage'], hint: '', example: '2026' },
  ...PROJECT_DOCUMENT_TYPES.flatMap((t): ImportField[] => [
    { key: `doc:${t}:status`, label: `Status ${DOC_SHORT[t]}`, type: 'docStatus', aliases: [], hint: DOCUMENT_STATUSES.join(' / '), example: 'Belum Diisi' },
    { key: `doc:${t}:date`, label: `Tanggal ${DOC_SHORT[t]}`, type: 'date', aliases: [], hint: '', example: '' },
  ]),
  { key: 'newsHeadline', label: 'Judul Berita', type: 'text', aliases: ['judul'], hint: '', example: '' },
  { key: 'newsSummary30s', label: 'Ringkasan 30 Detik', type: 'text', aliases: ['ringkasan'], hint: '', example: '' },
];

/** Kolom lembar "Transaksi" (opsional, hanya XLSX/XLS). */
export const TRANSACTION_FIELDS: ImportField[] = [
  { key: 'projectRef', label: 'Project ID', type: 'text', required: true, hint: 'Sama dengan Project ID di lembar Proyek.', example: 'CONTOH-001' },
  { key: 'date', label: 'Tanggal', type: 'date', required: true, hint: '', example: '2026-03-18' },
  { key: 'volumeUnits', label: 'Volume (unit)', type: 'number', required: true, hint: '1 unit = 1 ton karbon.', example: 1000 },
  { key: 'pricePerUnitIDR', label: 'Harga per Unit (Rp)', type: 'currency', required: true, hint: '', example: 100000 },
  { key: 'channel', label: 'Jalur', type: 'text', hint: 'Bursa Karbon atau Perdagangan Langsung.', example: 'Bursa Karbon' },
  { key: 'buyerType', label: 'Jenis Pembeli', type: 'text', hint: '', example: 'Pembeli Contoh' },
  { key: 'offsetPurpose', label: 'Tujuan Offset', type: 'text', hint: '', example: 'Tujuan Contoh' },
  { key: 'retired', label: 'Sudah Dipensiunkan', type: 'text', hint: 'Ya / Tidak.', example: 'Tidak' },
];

/* ------------------------------------------------------------------ */
/* Pembacaan & konversi                                                 */
/* ------------------------------------------------------------------ */

export function normalizeHeader(h: unknown): string {
  return String(h ?? '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Pemetaan otomatis: indeks kolom berkas untuk setiap field (-1 bila tidak ditemukan). */
export function autoMap(headers: Cell[], fields: ImportField[] = IMPORT_FIELDS): Record<string, number> {
  const norm = headers.map(normalizeHeader);
  const used = new Set<number>();
  const map: Record<string, number> = {};
  for (const f of fields) {
    const candidates = [f.label, ...(f.aliases ?? [])].map(normalizeHeader);
    let idx = norm.findIndex((h, i) => !used.has(i) && candidates.includes(h));
    if (idx < 0) idx = -1;
    else used.add(idx);
    map[f.key] = idx;
  }
  return map;
}

/** Parser CSV (RFC 4180) dengan deteksi pemisah ; , atau tab, BOM, dan baris "sep=;". */
export function parseCsv(text: string): Table {
  let src = text.replace(/^﻿/, '');
  let delimiter = '';
  const sepLine = /^sep=(.)\r?\n/i.exec(src);
  if (sepLine) {
    delimiter = sepLine[1];
    src = src.slice(sepLine[0].length);
  }
  if (!delimiter) {
    const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
    const counts = [';', ',', '\t'].map((d) => [d, firstLine.split(d).length] as const);
    counts.sort((a, b) => b[1] - a[1]);
    delimiter = counts[0][1] > 1 ? counts[0][0] : ',';
  }
  const rows: Table = [];
  let row: Cell[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"' && field === '') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => String(c ?? '').trim() !== ''));
}

const isEmpty = (v: Cell) => v === null || v === undefined || String(v).trim() === '';

/** Angka format Indonesia/internasional: "5.000.000", "5.000.000,5", "5,000,000.5", "Rp 1.000", "40%". */
export function parseNumberFlexible(v: Cell): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let s = v.trim().replace(/^rp\.?/i, '').replace(/%$/, '').replace(/\s/g, '');
  if (!s) return null;
  if (!/^-?[\d.,]+$/.test(s)) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lastDot >= 0) {
    // "5.000.000" atau "1.500" = pemisah ribuan (format Indonesia); "1.5" = desimal
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  } else if (lastComma >= 0) {
    // "5,000,000" = ribuan (format internasional); "40,5" = desimal (format Indonesia)
    if (/^-?\d{1,3}(,\d{3}){2,}$/.test(s)) s = s.replace(/,/g, '');
    else s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4,
  mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12,
};

function iso(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Tanggal → "YYYY-MM-DD". Menerima 2026-03-18, 18/03/2026, 18-03-2026, 18 Maret 2026. */
export function parseDateFlexible(v: Cell): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = /^(\d{1,2})\s+([a-zA-Z]+)\.?\s+(\d{4})$/.exec(s);
  if (m && MONTHS[m[2].toLowerCase()]) return iso(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  return null;
}

function parseCategory(v: Cell): ProjectCategory | null {
  const s = normalizeHeader(v);
  if (!s) return null;
  if (s.includes('energi') || s.includes('energy')) return 'Energi Bersih';
  if (s.includes('mangrove') || s.includes('pesisir')) return 'Mangrove & Pesisir';
  if (s.includes('hutan') || s.includes('gambut') || s.includes('forest')) return 'Hutan & Gambut';
  return PROJECT_CATEGORIES.find((c) => normalizeHeader(c) === s) ?? null;
}

function parseDocStatus(v: Cell): DocumentVerificationStatus | null {
  const s = normalizeHeader(v);
  return DOCUMENT_STATUSES.find((d) => normalizeHeader(d) === s || normalizeHeader(d).startsWith(s)) ?? null;
}

function parseChannel(v: Cell): TransactionChannel | null {
  const s = normalizeHeader(v);
  if (!s || s.includes('bursa')) return 'Bursa Karbon';
  if (s.includes('otc') || s.includes('langsung') || s.includes('direct')) return 'OTC (Perdagangan Langsung)';
  return TRANSACTION_CHANNELS.find((c) => normalizeHeader(c) === s) ?? null;
}

/* ------------------------------------------------------------------ */
/* Validasi baris                                                       */
/* ------------------------------------------------------------------ */

export interface RowIssue {
  row: number; // nomor baris di berkas (baris judul = 1)
  column: string;
  message: string;
}

export interface ImportRow {
  row: number;
  values: Record<string, string | number | null>;
  issues: RowIssue[];
  duplicateOfExistingId?: string; // id proyek lama dengan Project ID sama
  transactions: CarbonTransactionInput[];
}

/** Mengubah tabel + pemetaan menjadi baris proyek yang sudah dikonversi & divalidasi. */
export function buildImportRows(
  table: Table,
  mapping: Record<string, number>,
  existing: CarbonProject[],
  txTable?: Table
): { rows: ImportRow[]; fileIssues: RowIssue[] } {
  const fileIssues: RowIssue[] = [];
  const body = table.slice(1).slice(0, IMPORT_LIMITS.maxRows);
  if (table.length - 1 > IMPORT_LIMITS.maxRows) {
    fileIssues.push({ row: IMPORT_LIMITS.maxRows + 2, column: '-', message: `Hanya ${IMPORT_LIMITS.maxRows} baris pertama yang diproses.` });
  }
  for (const f of IMPORT_FIELDS) {
    if (f.required && (mapping[f.key] ?? -1) < 0) {
      fileIssues.push({ row: 1, column: f.label, message: 'Kolom wajib belum dipetakan ke kolom mana pun di berkas.' });
    }
  }

  const rows: ImportRow[] = body.map((cells, i) => {
    const rowNo = i + 2;
    const values: ImportRow['values'] = {};
    const issues: RowIssue[] = [];
    for (const f of IMPORT_FIELDS) {
      const idx = mapping[f.key] ?? -1;
      const raw: Cell = idx >= 0 ? (cells[idx] ?? null) : null;
      if (isEmpty(raw)) {
        values[f.key] = null;
        if (f.required) issues.push({ row: rowNo, column: f.label, message: 'Wajib diisi, tetapi kosong.' });
        continue;
      }
      const bad = (msg: string) => issues.push({ row: rowNo, column: f.label, message: msg });
      switch (f.type) {
        case 'text':
          values[f.key] = String(raw).trim();
          break;
        case 'number':
        case 'currency': {
          const n = parseNumberFlexible(raw);
          if (n === null) bad(`"${raw}" bukan angka.`);
          else if (n < 0) bad('Tidak boleh negatif.');
          else values[f.key] = f.type === 'currency' ? Math.round(n) : n;
          break;
        }
        case 'percent': {
          const n = parseNumberFlexible(raw);
          if (n === null) bad(`"${raw}" bukan angka persen.`);
          else if (n < 0 || n > 100) bad(`Persentase harus 0–100 (tertulis ${raw}).`);
          else values[f.key] = n;
          break;
        }
        case 'date': {
          const d = parseDateFlexible(String(raw));
          if (!d) bad(`"${raw}" bukan tanggal yang dikenali (gunakan 18/03/2026 atau 2026-03-18).`);
          else values[f.key] = d;
          break;
        }
        case 'category': {
          const c = parseCategory(raw);
          if (!c) bad(`"${raw}" bukan sektor yang dikenal (${PROJECT_CATEGORIES.join(', ')}).`);
          else values[f.key] = c;
          break;
        }
        case 'stage': {
          const n = parseNumberFlexible(raw);
          if (n === null || !Number.isInteger(n) || n < 1 || n > 5) bad('Tahap registrasi harus angka bulat 1–5.');
          else values[f.key] = n;
          break;
        }
        case 'docStatus': {
          const c = parseDocStatus(raw);
          if (!c) bad(`"${raw}" bukan status dokumen yang dikenal (${DOCUMENT_STATUSES.join(', ')}).`);
          else values[f.key] = c;
          break;
        }
      }
    }
    const shareKeys = ['shareCommunityPct', 'sharePatrolPct', 'shareStatePct', 'shareCompanyPct'];
    if (shareKeys.some((k) => values[k] !== null && values[k] !== undefined)) {
      const total = shareKeys.reduce((a, k) => a + (Number(values[k]) || 0), 0);
      if (Math.abs(total - 100) > 0.01) {
        issues.push({ row: rowNo, column: 'Bagian Masyarakat/Patroli/Negara/Pengembang', message: `Empat bagian harus berjumlah 100% (tertulis ${Math.round(total * 10) / 10}%).` });
      }
    }
    if (values.bufferPct !== null && values.bufferPct !== undefined && (Number(values.bufferPct) < 5 || Number(values.bufferPct) > 30)) {
      issues.push({ row: rowNo, column: 'Buffer (%)', message: 'Buffer harus 5–30%.' });
    }
    const ref = String(values.referenceCode ?? '');
    if (/^contoh-/i.test(ref)) {
      issues.push({ row: rowNo, column: 'Project ID', message: 'Ini baris contoh dari template. Hapus atau ganti dengan data Anda.' });
    }
    if (ref && !/^[A-Za-z0-9./_-]{3,60}$/.test(ref)) {
      issues.push({ row: rowNo, column: 'Project ID', message: 'Hanya huruf, angka, titik, garis bawah, garis miring, atau tanda hubung (3–60 karakter).' });
    }
    const dup = ref
      ? existing.find((p) => (p.referenceCode || '').trim().toLowerCase() === ref.trim().toLowerCase())
      : undefined;
    return { row: rowNo, values, issues, duplicateOfExistingId: dup?.id, transactions: [] };
  });

  // Duplikasi Project ID di dalam berkas
  const seen = new Map<string, number>();
  for (const r of rows) {
    const ref = String(r.values.referenceCode ?? '').trim().toLowerCase();
    if (!ref) continue;
    if (seen.has(ref)) {
      r.issues.push({ row: r.row, column: 'Project ID', message: `Duplikat dengan baris ${seen.get(ref)} di berkas yang sama.` });
    } else seen.set(ref, r.row);
  }

  // Lembar Transaksi (opsional)
  if (txTable && txTable.length > 1) {
    const txMap = autoMap(txTable[0], TRANSACTION_FIELDS);
    for (const f of TRANSACTION_FIELDS) {
      if (f.required && txMap[f.key] < 0) {
        fileIssues.push({ row: 1, column: `Transaksi: ${f.label}`, message: 'Kolom wajib di lembar Transaksi tidak ditemukan.' });
      }
    }
    if (!fileIssues.some((x) => x.column.startsWith('Transaksi:'))) {
      txTable.slice(1).forEach((cells, i) => {
        const rowNo = i + 2;
        const get = (k: string) => (txMap[k] >= 0 ? (cells[txMap[k]] ?? null) : null);
        const ref = String(get('projectRef') ?? '').trim().toLowerCase();
        const target = rows.find((r) => String(r.values.referenceCode ?? '').trim().toLowerCase() === ref);
        const col = (label: string) => `Transaksi baris ${rowNo}: ${label}`;
        if (!target) {
          fileIssues.push({ row: rowNo, column: 'Transaksi: Project ID', message: `Project ID "${get('projectRef') ?? ''}" tidak ada di lembar Proyek.` });
          return;
        }
        const date = parseDateFlexible(String(get('date') ?? ''));
        const vol = parseNumberFlexible(get('volumeUnits'));
        const price = parseNumberFlexible(get('pricePerUnitIDR'));
        const channel = parseChannel(get('channel'));
        if (!date) target.issues.push({ row: target.row, column: col('Tanggal'), message: 'Tanggal tidak valid.' });
        if (vol === null || vol <= 0) target.issues.push({ row: target.row, column: col('Volume'), message: 'Volume harus angka > 0.' });
        if (price === null || price <= 0) target.issues.push({ row: target.row, column: col('Harga'), message: 'Harga harus angka > 0.' });
        if (!channel) target.issues.push({ row: target.row, column: col('Jalur'), message: 'Jalur harus Bursa Karbon atau Perdagangan Langsung.' });
        if (date && vol && price && channel) {
          target.transactions.push({
            id: `tx-imp-${rowNo}`,
            date,
            volumeUnits: Math.round(vol),
            pricePerUnitIDR: Math.round(price),
            channel,
            buyerType: String(get('buyerType') ?? '').trim(),
            offsetPurpose: String(get('offsetPurpose') ?? '').trim(),
            retired: /^(ya|y|yes|true|1|sudah)$/i.test(String(get('retired') ?? '').trim()),
          });
        }
      });
    }
  }

  return { rows, fileIssues };
}

/** Membuat proyek draf dari baris impor. Bila menimpa proyek lama, id lama dipakai dan statusnya kembali draf. */
export function rowToProject(row: ImportRow, overwrite?: CarbonProject): CarbonProject {
  const base = overwrite ? { ...overwrite } : createEmptyProject(newProjectId());
  const v = row.values;
  const text = (k: string) => (v[k] === null || v[k] === undefined ? undefined : String(v[k]));
  const num = (k: string) => (v[k] === null || v[k] === undefined ? undefined : Number(v[k]));
  const p: CarbonProject = { ...base, publicationStatus: 'draft' };
  const assignText = (k: keyof CarbonProject) => {
    const t = text(k as string);
    if (t !== undefined) (p as unknown as Record<string, unknown>)[k as string] = t;
  };
  const assignNum = (k: keyof CarbonProject) => {
    const n = num(k as string);
    if (n !== undefined) (p as unknown as Record<string, unknown>)[k as string] = n;
  };
  (['referenceCode', 'projectName', 'companyName', 'villageLocation', 'projectPeriod', 'description', 'siteLocation', 'forestAreaInfo', 'restorationInfo', 'beneficialOwnerName', 'corporateStructure', 'affiliatedCompanies', 'vvbName', 'accreditationCode', 'methodology', 'validationDate', 'verificationDate', 'vintageYear', 'newsHeadline', 'newsSummary30s'] as (keyof CarbonProject)[]).forEach(assignText);
  (['forestAreaHa', 'controlPercentage', 'totalCarbonValueIDR', 'shareCommunityPct', 'sharePatrolPct', 'shareStatePct', 'shareCompanyPct', 'disbursementProgressPct', 'claimedReductionTon', 'verifiedReductionTon', 'bufferPct'] as (keyof CarbonProject)[]).forEach(assignNum);
  if (v.category) p.category = v.category as ProjectCategory;
  if (v.registrationStage) p.registrationStage = REGISTRATION_STAGES[Number(v.registrationStage) - 1];
  const docs = { ...(p.documentInputs ?? {}) };
  for (const t of PROJECT_DOCUMENT_TYPES) {
    const st = v[`doc:${t}:status`];
    const dt = v[`doc:${t}:date`];
    if (st || dt) {
      docs[t] = { ...(docs[t] ?? {}), ...(st ? { status: st as DocumentVerificationStatus } : {}), ...(dt ? { issuedDate: String(dt) } : {}) };
    }
  }
  p.documentInputs = docs;
  if (row.transactions.length) p.transactionInputs = row.transactions;
  return p;
}

/* ------------------------------------------------------------------ */
/* Template                                                             */
/* ------------------------------------------------------------------ */

/** Baris judul + 1 baris contoh fiktif (ditolak saat impor bila tidak dihapus). */
export function templateRows(fields: ImportField[] = IMPORT_FIELDS): Cell[][] {
  return [fields.map((f) => f.label), fields.map((f) => f.example)];
}

/** Template CSV: pemisah ";" (bawaan Excel berbahasa Indonesia) + baris "sep=;" agar Excel lain juga membaca benar. */
export function buildCsvTemplate(): string {
  const esc = (c: Cell) => {
    const s = String(c ?? '');
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿sep=;\r\n' + templateRows().map((r) => r.map(esc).join(';')).join('\r\n') + '\r\n';
}
