/**
 * Impor data proyek dari Excel (.xlsx, .xls) atau CSV:
 * 1 Unggah → 2 Pemetaan kolom (dengan pratinjau isi berkas) → 3 Pratinjau & validasi → 4 Konfirmasi.
 * Data baru hanya disimpan setelah pengguna menekan "Konfirmasi Impor"; proyek hasil impor berstatus draf.
 */
import React, { useMemo, useState } from 'react';
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle2, ArrowLeft, X } from 'lucide-react';
import type { CarbonProject } from '../../utils/carbonCalc';
import { formatNumberID, formatRupiah } from '../../utils/carbonCalc';
import {
  IMPORT_FIELDS,
  autoMap,
  buildImportRows,
  rowToProject,
  type ImportRow,
  type RowIssue,
  type Table,
} from '../../utils/projectImport';
import { readSpreadsheetFile } from '../../utils/spreadsheetClient';
import type { SheetData } from '../../utils/spreadsheet';

type SaveResult = { ok: boolean; error?: string };
type Stage = 'upload' | 'map' | 'preview' | 'done';

const STAGES: { id: Stage; label: string }[] = [
  { id: 'upload', label: 'Unggah' },
  { id: 'map', label: 'Pemetaan Kolom' },
  { id: 'preview', label: 'Pratinjau dan Validasi' },
  { id: 'done', label: 'Hasil' },
];

export const ImportWizard: React.FC<{
  existing: CarbonProject[];
  onImport: (projects: CarbonProject[]) => Promise<SaveResult[]>;
  onOpenProject: (p: CarbonProject) => void;
}> = ({ existing, onImport, onOpenProject }) => {
  const [stage, setStage] = useState<Stage>('upload');
  const [fileName, setFileName] = useState('');
  const [sheets, setSheets] = useState<SheetData[]>([]);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [overwrite, setOverwrite] = useState<Record<number, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<{ ok: CarbonProject[]; failed: { row: number; reason: string }[] } | null>(null);

  const table: Table = sheets[sheetIdx]?.rows ?? [];
  const headers = table[0] ?? [];
  const txSheet = sheets.find((s, i) => i !== sheetIdx && /transaksi/i.test(s.name));

  const built = useMemo(
    () => (stage === 'preview' || stage === 'map' ? buildImportRows(table, mapping, existing, txSheet?.rows) : null),
    [stage, table, mapping, existing, txSheet]
  );

  const reset = () => {
    setStage('upload');
    setFileName('');
    setSheets([]);
    setMapping({});
    setOverwrite({});
    setError(null);
    setResult(null);
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const { sheets: s } = await readSpreadsheetFile(file);
      const firstIdx = Math.max(0, s.findIndex((x) => /proyek/i.test(x.name)));
      const chosen = s[firstIdx] ?? s[0];
      if (!chosen || chosen.rows.length < 2) throw new Error('Berkas tidak berisi data. Baris pertama harus judul kolom, baris berikutnya data proyek.');
      setSheets(s);
      setSheetIdx(firstIdx);
      setMapping(autoMap(chosen.rows[0]));
      setFileName(file.name);
      setStage('map');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Berkas tidak dapat dibaca.');
    } finally {
      setLoading(false);
    }
  };


  const rows = built?.rows ?? [];
  const fileIssues = built?.fileIssues ?? [];
  const blocking = fileIssues.filter((i) => i.row === 1);
  const isImportable = (r: ImportRow) => r.issues.length === 0 && (!r.duplicateOfExistingId || overwrite[r.row]);
  const importable = rows.filter(isImportable);
  const allIssues: RowIssue[] = [...fileIssues, ...rows.flatMap((r) => r.issues)];

  const confirmImport = async () => {
    setLoading(true);
    const projects = importable.map((r) => rowToProject(r, r.duplicateOfExistingId ? existing.find((p) => p.id === r.duplicateOfExistingId) : undefined));
    const res = await onImport(projects);
    const ok: CarbonProject[] = [];
    const failed: { row: number; reason: string }[] = [];
    res.forEach((r, i) => (r.ok ? ok.push(projects[i]) : failed.push({ row: importable[i].row, reason: r.error || 'Ditolak server.' })));
    rows.filter((r) => !isImportable(r)).forEach((r) =>
      failed.push({ row: r.row, reason: r.issues.length ? `${r.issues.length} kesalahan data` : 'Project ID sudah ada; tidak dipilih untuk ditimpa' })
    );
    failed.sort((a, b) => a.row - b.row);
    setResult({ ok, failed });
    setLoading(false);
    setStage('done');
  };

  const stageIdx = STAGES.findIndex((s) => s.id === stage);

  return (
    <div className="space-y-5">
      {/* Tahapan impor: kotak hijau terisi untuk tahap yang sudah/sedang dijalani, putih bergaris hijau untuk tahap berikutnya */}
      <ol className="flex items-center justify-center" aria-label="Tahapan impor">
        {STAGES.map((s, i) => {
          const reached = i <= stageIdx;
          return (
            <React.Fragment key={s.id}>
              {i > 0 && <li aria-hidden="true" className="h-[3px] w-3 sm:w-6 shrink-0 rounded-full bg-brand-500" />}
              <li
                aria-current={s.id === stage ? 'step' : undefined}
                className={`flex-1 min-w-0 sm:max-w-[10rem] h-16 sm:h-24 rounded-2xl flex items-center justify-center px-2 text-center text-xs sm:text-sm font-bold leading-tight transition ${
                  reached ? 'bg-brand-600 text-white ring-4 ring-brand-100' : 'bg-white text-slate-900 border-2 border-brand-500'
                }`}
              >
                <span className="sr-only">{`Tahap ${i + 1}${s.id === stage ? ', sedang berjalan' : i < stageIdx ? ', selesai' : ''}. `}</span>
                {s.label}
              </li>
            </React.Fragment>
          );
        })}
      </ol>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      )}

      {stage === 'upload' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${dragging ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-slate-50'}`}
          >
            <Upload className="mx-auto w-8 h-8 text-brand-700" aria-hidden="true" />
            <h3 className="mt-2 text-lg font-bold text-slate-900">Unggah Data Proyek</h3>
            <p className="mt-1 text-sm text-slate-600">
              Format yang didukung <strong>.xlsx</strong>, <strong>.xls</strong>, dan <strong>.csv</strong> dengan ukuran maksimal 5 MB.
            </p>
            <label className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900 cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700">
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" /> {loading ? 'Membaca berkas…' : 'Pilih berkas'}
              <input
                type="file"
                className="sr-only"
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                disabled={loading}
                onChange={(e) => {
                  handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      )}

      {stage === 'map' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-700">
              Berkas <strong>{fileName}</strong> · {formatNumberID(Math.max(0, table.length - 1))} baris data
              {txSheet ? ` · lembar "${txSheet.name}" terdeteksi` : ''}.
            </p>
            {sheets.length > 1 && (
              <label className="text-sm text-slate-700">
                Lembar data proyek:{' '}
                <select
                  className="ml-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                  value={sheetIdx}
                  onChange={(e) => {
                    const i = Number(e.target.value);
                    setSheetIdx(i);
                    setMapping(autoMap(sheets[i].rows[0] ?? []));
                  }}
                >
                  {sheets.map((s, i) => (
                    <option key={s.name} value={i}>{s.name}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900">Isi berkas (5 baris pertama)</h3>
            <div className="mt-2 max-h-56 overflow-auto rounded-xl border border-slate-200">
              <table className="text-xs">
                <thead className="bg-slate-50 sticky top-0">
                  <tr>
                    {headers.map((h, i) => (
                      <th key={i} scope="col" className="px-2.5 py-2 text-left font-bold text-slate-700 whitespace-nowrap">{String(h ?? `Kolom ${i + 1}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {table.slice(1, 6).map((r, ri) => (
                    <tr key={ri}>
                      {headers.map((_, ci) => (
                        <td key={ci} className="px-2.5 py-1.5 whitespace-nowrap text-slate-800 max-w-[220px] truncate">{String(r[ci] ?? '')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900">Pemetaan kolom</h3>
            <p className="text-sm text-slate-600">Kolom yang namanya sama dengan template dipetakan otomatis. Sesuaikan bila nama kolom di berkas Anda berbeda.</p>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2.5">
              {IMPORT_FIELDS.map((f) => (
                <div key={f.key} className="flex flex-col">
                  <label htmlFor={`map-${f.key}`} className="text-xs font-semibold text-slate-700">
                    {f.label}
                    {f.required && <span className="text-rose-600"> *</span>}
                  </label>
                  <select
                    id={`map-${f.key}`}
                    className={`mt-1 rounded-lg border px-2.5 py-2 text-sm ${f.required && (mapping[f.key] ?? -1) < 0 ? 'border-rose-400 bg-rose-50' : 'border-slate-300'}`}
                    value={mapping[f.key] ?? -1}
                    onChange={(e) => setMapping((m) => ({ ...m, [f.key]: Number(e.target.value) }))}
                  >
                    <option value={-1}>— Tidak diimpor —</option>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>{String(h ?? `Kolom ${i + 1}`)}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-200">
            <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer">
              <X className="w-4 h-4" aria-hidden="true" /> Batalkan Impor
            </button>
            <button type="button" onClick={() => setStage('preview')} className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900 cursor-pointer">
              Terapkan pemetaan &amp; periksa data
            </button>
          </div>
        </div>
      )}

      {stage === 'preview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-2xl font-extrabold tabular-nums">{rows.length}</div>
              <div className="text-xs text-slate-600">baris dibaca</div>
            </div>
            <div className="rounded-xl bg-brand-50 border border-brand-100 p-3">
              <div className="text-2xl font-extrabold tabular-nums text-brand-800">{blocking.length ? 0 : importable.length}</div>
              <div className="text-xs text-brand-800">siap diimpor</div>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3">
              <div className="text-2xl font-extrabold tabular-nums text-rose-700">{rows.filter((r) => r.issues.length).length}</div>
              <div className="text-xs text-rose-700">baris bermasalah</div>
            </div>
          </div>

          <div className="overflow-auto rounded-xl border border-slate-200 max-h-[420px]">
            <table className="w-full text-sm">
              <caption className="sr-only">Pratinjau data proyek yang akan diimpor</caption>
              <thead className="bg-slate-50 text-xs text-slate-700 sticky top-0">
                <tr>
                  {['Baris', 'Status', 'Project ID', 'Nama proyek', 'Pengembang', 'Sektor', 'Lokasi', 'Luas (ha)', 'Periode', 'Nilai penjualan', 'Bagian warga', 'Transaksi'].map((h) => (
                    <th key={h} scope="col" className="px-3 py-2 text-left font-bold whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.row} className={r.issues.length ? 'bg-rose-50/50' : ''}>
                    <td className="px-3 py-2 tabular-nums">{r.row}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {r.issues.length ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-semibold"><AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />{r.issues.length} kesalahan</span>
                      ) : r.duplicateOfExistingId ? (
                        <label className="inline-flex items-center gap-1.5 text-amber-800 font-semibold cursor-pointer">
                          <input type="checkbox" checked={!!overwrite[r.row]} onChange={(e) => setOverwrite((o) => ({ ...o, [r.row]: e.target.checked }))} />
                          Timpa proyek lama?
                        </label>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-brand-800 font-semibold"><CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />Valid</span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">{String(r.values.referenceCode ?? '—')}</td>
                    <td className="px-3 py-2 min-w-[180px]">{String(r.values.projectName ?? '—')}</td>
                    <td className="px-3 py-2">{String(r.values.companyName ?? '—')}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{String(r.values.category ?? '—')}</td>
                    <td className="px-3 py-2 min-w-[140px]">{String(r.values.villageLocation ?? '—')}</td>
                    <td className="px-3 py-2 tabular-nums text-right">{r.values.forestAreaHa != null ? Number(r.values.forestAreaHa).toLocaleString('id-ID', { maximumFractionDigits: 2 }) : '—'}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{String(r.values.projectPeriod ?? '—')}</td>
                    <td className="px-3 py-2 tabular-nums whitespace-nowrap">{r.values.totalCarbonValueIDR != null ? formatRupiah(Number(r.values.totalCarbonValueIDR), true) : '—'}</td>
                    <td className="px-3 py-2 tabular-nums">{r.values.shareCommunityPct != null ? `${r.values.shareCommunityPct}%` : '—'}</td>
                    <td className="px-3 py-2 tabular-nums">{r.transactions.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {allIssues.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
              <h3 className="text-sm font-bold text-rose-800">Kesalahan yang ditemukan ({allIssues.length})</h3>
              <p className="text-xs text-rose-800/80">Baris yang bermasalah tidak akan diimpor. Perbaiki di berkas lalu unggah ulang, atau ubah pemetaan kolom.</p>
              <div className="mt-2 max-h-80 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-rose-900">
                    <tr>
                      <th scope="col" className="text-left py-1 pr-3">Baris</th>
                      <th scope="col" className="text-left py-1 pr-3">Kolom</th>
                      <th scope="col" className="text-left py-1">Penjelasan</th>
                    </tr>
                  </thead>
                  <tbody className="text-rose-900">
                    {allIssues.slice(0, 300).map((i, k) => (
                      <tr key={k} className="align-top">
                        <td className="py-1 pr-3 tabular-nums">{i.row}</td>
                        <td className="py-1 pr-3 font-semibold">{i.column}</td>
                        <td className="py-1">{i.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <p className="text-sm text-slate-600">
            Proyek hasil impor disimpan sebagai <strong>draf</strong>. Draf tidak tampil di Open Publik sampai Anda meninjau dan mempublikasikannya lewat alur 7 tahap.
            Proyek lama dengan Project ID sama hanya diganti bila Anda mencentang "Timpa proyek lama?", dan proyek tersebut kembali menjadi draf.
          </p>

          <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-200">
            <button type="button" onClick={() => setStage('map')} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Kembali dan Perbaiki
            </button>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={reset} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer">
                Batalkan Impor
              </button>
              <button
                type="button"
                onClick={confirmImport}
                disabled={loading || blocking.length > 0 || importable.length === 0}
                className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? 'Mengimpor…' : `Konfirmasi Impor (${blocking.length ? 0 : importable.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {stage === 'done' && result && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-brand-50 border border-brand-100 p-4">
              <div className="text-3xl font-extrabold tabular-nums text-brand-800">{result.ok.length}</div>
              <div className="text-sm text-brand-800">berhasil diimpor (draf)</div>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-4">
              <div className="text-3xl font-extrabold tabular-nums text-rose-700">{result.failed.length}</div>
              <div className="text-sm text-rose-700">gagal / dilewati</div>
            </div>
          </div>
          {result.failed.length > 0 && (
            <ul className="rounded-xl border border-slate-200 p-4 text-sm space-y-1">
              {result.failed.map((f) => (
                <li key={f.row}>Baris {f.row}: {f.reason}</li>
              ))}
            </ul>
          )}
          {result.ok.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-slate-900">Lanjutkan ke alur 7 tahap</h3>
              <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                {result.ok.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="text-sm font-semibold text-slate-900">{p.projectName}</span>
                    <button type="button" onClick={() => onOpenProject(p)} className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-900 cursor-pointer">
                      Tinjau &amp; lengkapi
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button type="button" onClick={reset} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer">
            Impor berkas lain
          </button>
        </div>
      )}
    </div>
  );
};
