/**
 * Jembatan halaman ↔ Web Worker spreadsheet. Setiap permintaan memakai worker baru yang
 * dihentikan setelah selesai atau setelah batas waktu (mencegah berkas berbahaya membuat halaman macet).
 */
import type { SheetData } from './spreadsheet';
import { IMPORT_LIMITS, parseCsv } from './projectImport';

const TIMEOUT_MS = 15_000;

function runWorker<T>(payload: Record<string, unknown>, transfer: Transferable[] = []): Promise<T> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/spreadsheet.worker.ts', import.meta.url), { type: 'module' });
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error('Berkas terlalu lama diproses dan dihentikan. Coba berkas yang lebih kecil atau simpan ulang sebagai .xlsx/.csv.'));
    }, TIMEOUT_MS);
    worker.onmessage = (e) => {
      clearTimeout(timer);
      worker.terminate();
      if (e.data?.ok) resolve(e.data as T);
      else reject(new Error(e.data?.error || 'Berkas tidak dapat dibaca.'));
    };
    worker.onerror = () => {
      clearTimeout(timer);
      worker.terminate();
      reject(new Error('Berkas tidak dapat dibaca.'));
    };
    worker.postMessage({ id: 1, ...payload }, transfer);
  });
}

export type SpreadsheetKind = 'xlsx' | 'xls' | 'csv';

export function detectKind(fileName: string): SpreadsheetKind | null {
  const m = /\.(xlsx|xls|csv)$/i.exec(fileName);
  return m ? (m[1].toLowerCase() as SpreadsheetKind) : null;
}

/** Membaca berkas pengguna menjadi daftar lembar. CSV dibaca langsung (teks), Excel lewat worker. */
export async function readSpreadsheetFile(file: File): Promise<{ kind: SpreadsheetKind; sheets: SheetData[] }> {
  const kind = detectKind(file.name);
  if (!kind) throw new Error('Format tidak didukung. Gunakan .xlsx, .xls, atau .csv.');
  if (file.size > IMPORT_LIMITS.maxFileBytes) throw new Error('Berkas terlalu besar (maks. 5 MB).');
  if (file.size === 0) throw new Error('Berkas kosong.');
  if (kind === 'csv') {
    return { kind, sheets: [{ name: 'CSV', rows: parseCsv(await file.text()) }] };
  }
  const data = await file.arrayBuffer();
  const res = await runWorker<{ sheets: SheetData[] }>({ kind: 'read', data }, [data]);
  return { kind, sheets: res.sheets };
}

export async function buildExcelTemplate(bookType: 'xlsx' | 'xls'): Promise<Blob> {
  const res = await runWorker<{ buffer: ArrayBuffer }>({ kind: 'template', bookType });
  return new Blob([res.buffer], {
    type: bookType === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/vnd.ms-excel',
  });
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
