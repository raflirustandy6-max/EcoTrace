/**
 * Pembaca & pembuat berkas Excel memakai SheetJS (paket npm `xlsx`).
 * Di peramban fungsi ini HANYA dijalankan di Web Worker (src/workers/spreadsheet.worker.ts)
 * agar parsing berkas dari pengguna terisolasi dari halaman utama. Lihat README bagian
 * "Catatan keamanan library Excel".
 */
import type * as XLSXNS from 'xlsx';
import { IMPORT_FIELDS, TRANSACTION_FIELDS, templateRows, type Table } from './projectImport';

type XLSXLib = typeof XLSXNS;

/** Format angka Excel bertipe tanggal (mengandung d/m/y di luar teks berkutip & warna). */
function isDateFormat(fmt: string): boolean {
  const cleaned = fmt.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '');
  return /[dy]/i.test(cleaned) || /m{3,}/i.test(cleaned);
}

/** Nomor seri tanggal Excel (sistem 1900) → "YYYY-MM-DD". */
function serialToIso(serial: number): string {
  const ms = Math.round((serial - 25569) * 86400000);
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export interface SheetData {
  name: string;
  rows: Table;
}

/** Membaca semua lembar menjadi tabel sel. Sel tanggal → "YYYY-MM-DD", sel persen (0,4 berformat %) → 40. */
export function readWorkbookTables(XLSX: XLSXLib, data: ArrayBuffer, maxRows = 1001): SheetData[] {
  const wb = XLSX.read(new Uint8Array(data), { type: 'array', sheetRows: maxRows, cellDates: false, cellNF: true, cellHTML: false, cellFormula: false });
  return wb.SheetNames.slice(0, 5).map((name) => {
    const ws = wb.Sheets[name];
    const ref = ws['!ref'];
    if (!ref) return { name, rows: [] };
    const range = XLSX.utils.decode_range(ref);
    const lastCol = Math.min(range.e.c, 80);
    const rows: Table = [];
    for (let r = range.s.r; r <= range.e.r; r++) {
      const row: Table[number] = [];
      for (let c = range.s.c; c <= lastCol; c++) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })] as XLSXNS.CellObject | undefined;
        if (!cell || cell.v === undefined || cell.v === null) {
          row.push(null);
          continue;
        }
        const fmt = typeof cell.z === 'string' ? cell.z : '';
        if (cell.t === 'n' && typeof cell.v === 'number') {
          if (fmt && isDateFormat(fmt)) row.push(serialToIso(cell.v));
          else if (fmt.includes('%')) row.push(Math.round(cell.v * 100 * 1e6) / 1e6);
          else row.push(cell.v);
        } else if (cell.t === 'd' && cell.v instanceof Date) {
          const d = cell.v;
          row.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
        } else if (cell.t === 'b') {
          row.push(cell.v ? 'Ya' : 'Tidak');
        } else {
          row.push(String(cell.v));
        }
      }
      if (row.some((v) => v !== null && String(v).trim() !== '')) rows.push(row);
    }
    return { name, rows };
  });
}

/** Template Excel: lembar Proyek, Transaksi, dan Panduan (contoh = data fiktif). */
export function buildTemplateWorkbook(XLSX: XLSXLib, bookType: 'xlsx' | 'xls' = 'xlsx'): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(templateRows(IMPORT_FIELDS)), 'Proyek');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(templateRows(TRANSACTION_FIELDS)), 'Transaksi');
  const guide = [
    ['Kolom', 'Lembar', 'Wajib', 'Keterangan', 'Contoh (fiktif)'],
    ...IMPORT_FIELDS.map((f) => [f.label, 'Proyek', f.required ? 'Ya' : 'Tidak', f.hint, String(f.example)]),
    ...TRANSACTION_FIELDS.map((f) => [f.label, 'Transaksi', f.required ? 'Ya' : 'Tidak', f.hint, String(f.example)]),
    [],
    ['Catatan', '', '', 'Satu baris = satu proyek. Hapus baris contoh (Project ID diawali "CONTOH-") sebelum mengimpor. Data contoh adalah fiktif.', ''],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(guide), 'Panduan');
  return XLSX.write(wb, { type: 'array', bookType }) as ArrayBuffer;
}
