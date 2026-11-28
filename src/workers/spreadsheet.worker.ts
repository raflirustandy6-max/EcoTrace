/// <reference lib="webworker" />
/**
 * Web Worker untuk membaca/membuat berkas Excel. Parsing berkas dari pengguna dijalankan di sini
 * (realm terpisah) sehingga celah pada library pembaca tidak dapat mencemari halaman utama,
 * dan proses yang macet dapat dihentikan oleh halaman (batas waktu).
 */
import * as XLSX from 'xlsx';
import { buildTemplateWorkbook, readWorkbookTables } from '../utils/spreadsheet';

type Req = { id: number; kind: 'read'; data: ArrayBuffer } | { id: number; kind: 'template'; bookType: 'xlsx' | 'xls' };

self.onmessage = (e: MessageEvent<Req>) => {
  const msg = e.data;
  try {
    if (msg.kind === 'read') {
      const sheets = readWorkbookTables(XLSX, msg.data);
      // JSON round-trip: hanya data biasa yang dikirim kembali ke halaman.
      (self as unknown as Worker).postMessage({ id: msg.id, ok: true, sheets: JSON.parse(JSON.stringify(sheets)) });
    } else {
      const buf = buildTemplateWorkbook(XLSX, msg.bookType);
      (self as unknown as Worker).postMessage({ id: msg.id, ok: true, buffer: buf }, [buf]);
    }
  } catch {
    (self as unknown as Worker).postMessage({ id: msg.id, ok: false, error: 'Berkas tidak dapat dibaca. Pastikan formatnya .xlsx, .xls, atau .csv yang valid.' });
  }
};
