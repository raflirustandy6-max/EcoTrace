/** Uji impor spreadsheet: CSV, XLSX, XLS, pemetaan kolom, validasi, duplikasi. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  IMPORT_FIELDS,
  autoMap,
  buildCsvTemplate,
  buildImportRows,
  parseCsv,
  parseDateFlexible,
  parseNumberFlexible,
  rowToProject,
  templateRows,
} from './projectImport';
import { buildTemplateWorkbook, readWorkbookTables } from './spreadsheet';
import { createEmptyProject, resolveProjectIntegrityModules } from './carbonCalc';

const header = ['Project ID', 'Nama Proyek', 'Nama Pengembang', 'Sektor', 'Lokasi Administrasi', 'Periode Proyek', 'Luas Kawasan (ha)', 'Nilai Penjualan (Rp)', 'Bagian Masyarakat (%)', 'Bagian Patroli (%)', 'Setoran Negara (%)', 'Bagian Pengembang (%)', 'Tanggal Validasi'];
const good = ['UJI-1', 'Proyek Uji', 'PT Uji', 'Mangrove', 'Desa Uji', '2026-2030', '1.250', 'Rp 5.000.000.000', '40', '20', '15', '25', '18/03/2026'];

test('parseNumberFlexible memahami format Indonesia & internasional', () => {
  assert.equal(parseNumberFlexible('5.000.000'), 5_000_000);
  assert.equal(parseNumberFlexible('Rp 5.000.000,50'), 5_000_000.5);
  assert.equal(parseNumberFlexible('5,000,000.5'), 5_000_000.5);
  assert.equal(parseNumberFlexible('40,5'), 40.5);
  assert.equal(parseNumberFlexible('40%'), 40);
  assert.equal(parseNumberFlexible('abc'), null);
});

test('parseDateFlexible menerima beberapa format dan menolak tanggal mustahil', () => {
  assert.equal(parseDateFlexible('18/03/2026'), '2026-03-18');
  assert.equal(parseDateFlexible('2026-03-18'), '2026-03-18');
  assert.equal(parseDateFlexible('18 Maret 2026'), '2026-03-18');
  assert.equal(parseDateFlexible('31/02/2026'), null);
});

test('parseCsv: pemisah titik koma, tanda kutip, BOM, dan baris sep=', () => {
  const t = parseCsv('﻿sep=;\r\nA;B\r\n"x;y";"he said ""hi"""\r\n');
  assert.deepEqual(t, [['A', 'B'], ['x;y', 'he said "hi"']]);
  assert.deepEqual(parseCsv('a,b\n1,2\n'), [['a', 'b'], ['1', '2']]);
});

test('autoMap mencocokkan judul kolom dan alias', () => {
  const m = autoMap(['kode proyek', 'Developer', 'Nama Proyek']);
  assert.equal(m.referenceCode, 0);
  assert.equal(m.companyName, 1);
  assert.equal(m.projectName, 2);
  assert.equal(m.category, -1);
});

test('buildImportRows: baris valid dikonversi; kesalahan menyebut baris & kolom', () => {
  const table = [header, good, ['UJI-2', '', 'PT', 'Planet', 'Desa', 'x', 'luas?', '1', '50', '50', '10', '0', '31/02/2026']];
  const { rows, fileIssues } = buildImportRows(table, autoMap(header), []);
  assert.deepEqual(fileIssues, []);
  assert.deepEqual(rows[0].issues, []);
  assert.equal(rows[0].values.forestAreaHa, 1250);
  assert.equal(rows[0].values.totalCarbonValueIDR, 5_000_000_000);
  assert.equal(rows[0].values.category, 'Mangrove & Pesisir');
  assert.equal(rows[0].values.validationDate, '2026-03-18');
  const cols = rows[1].issues.map((i) => i.column);
  assert.ok(cols.includes('Nama Proyek'));
  assert.ok(cols.includes('Sektor'));
  assert.ok(cols.includes('Luas Kawasan (ha)'));
  assert.ok(cols.includes('Tanggal Validasi'));
  assert.ok(rows[1].issues.some((i) => /100%/.test(i.message)));
  assert.ok(rows[1].issues.every((i) => i.row === 3));
});

test('buildImportRows mendeteksi duplikasi di berkas & dengan proyek lama', () => {
  const existing = [{ ...createEmptyProject('proj-lama'), referenceCode: 'UJI-1' }];
  const { rows } = buildImportRows([header, good, good], autoMap(header), existing);
  assert.equal(rows[0].duplicateOfExistingId, 'proj-lama');
  assert.ok(rows[1].issues.some((i) => /Duplikat dengan baris 2/.test(i.message)));
});

test('kolom wajib yang tidak dipetakan dilaporkan; baris contoh template ditolak', () => {
  const { fileIssues } = buildImportRows([['Nama Proyek'], ['x']], autoMap(['Nama Proyek']), []);
  assert.ok(fileIssues.some((i) => i.column === 'Project ID'));
  const tpl = templateRows();
  const r = buildImportRows(tpl, autoMap(tpl[0]), []);
  assert.ok(r.rows[0].issues.some((i) => /baris contoh/.test(i.message)));
});

test('rowToProject menghasilkan draf; menimpa memakai id lama dan kembali draf', () => {
  const { rows } = buildImportRows([header, good], autoMap(header), []);
  const p = rowToProject(rows[0]);
  assert.equal(p.publicationStatus, 'draft');
  assert.equal(p.projectName, 'Proyek Uji');
  assert.equal(p.shareCommunityPct, 40);
  const old = { ...createEmptyProject('proj-lama'), publicationStatus: 'published' as const, referenceCode: 'UJI-1' };
  const over = rowToProject(rows[0], old);
  assert.equal(over.id, 'proj-lama');
  assert.equal(over.publicationStatus, 'draft');
});

function workbookFrom(aoa: unknown[][], tx?: unknown[][], pctCell?: string) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  if (pctCell) {
    ws[pctCell].z = '0%';
  }
  XLSX.utils.book_append_sheet(wb, ws, 'Proyek');
  if (tx) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(tx), 'Transaksi');
  return wb;
}

for (const bookType of ['xlsx', 'biff8'] as const) {
  test(`baca berkas ${bookType === 'biff8' ? 'XLS' : 'XLSX'}: angka, persen berformat %, tanggal, dan lembar Transaksi`, () => {
    const row = ['UJI-9', 'Proyek Excel', 'PT X', 'Hutan & Gambut', 'Desa X', '2026', 1500, 2_000_000_000, 0.4, 20, 15, 25, '2026-03-18'];
    const wb = workbookFrom(
      [header, row],
      [['Project ID', 'Tanggal', 'Volume (unit)', 'Harga per Unit (Rp)', 'Jalur', 'Sudah Dipensiunkan'], ['UJI-9', '18/03/2026', 100, 50000, 'Perdagangan Langsung', 'Ya']],
      'I2'
    );
    const buf = XLSX.write(wb, { type: 'array', bookType }) as ArrayBuffer;
    const sheets = readWorkbookTables(XLSX, buf);
    assert.equal(sheets[0].name, 'Proyek');
    const { rows } = buildImportRows(sheets[0].rows, autoMap(sheets[0].rows[0]), [], sheets[1].rows);
    assert.deepEqual(rows[0].issues, []);
    assert.equal(rows[0].values.shareCommunityPct, 40);
    assert.equal(rows[0].values.forestAreaHa, 1500);
    assert.equal(rows[0].transactions.length, 1);
    assert.equal(rows[0].transactions[0].channel, 'OTC (Perdagangan Langsung)');
    assert.equal(rows[0].transactions[0].retired, true);
    const p = rowToProject(rows[0]);
    assert.equal(resolveProjectIntegrityModules({ ...p, verifiedReductionTon: 1000 }).unitTracking.transferredUnits, 100);
  });
}

test('template Excel & CSV memuat semua kolom', () => {
  const sheets = readWorkbookTables(XLSX, buildTemplateWorkbook(XLSX, 'xlsx'));
  assert.deepEqual(sheets.map((s) => s.name), ['Proyek', 'Transaksi', 'Panduan']);
  assert.equal(sheets[0].rows[0].length, IMPORT_FIELDS.length);
  const csv = parseCsv(buildCsvTemplate());
  assert.equal(csv[0].length, IMPORT_FIELDS.length);
  assert.equal(csv[0][0], 'Project ID');
});
