import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, Printer, Search } from 'lucide-react';
import { buildComplaintSummaryText, type ComplaintInput } from '../../../shared/complaints';
import { downloadBlob, formatDateTimeID } from './api';
import type { SubmitResult } from './ComplaintForm';
import { ExternalChannelButton, NotOfficialBanner, btnPrimary, btnSecondary, cardCls } from './ui';

export const ComplaintReceipt: React.FC<{
  result: SubmitResult;
  input: ComplaintInput;
  onTrack: (ticket: string, code: string) => void;
  onNew: () => void;
}> = ({ result, input, onTrack, onNew }) => {
  const [copied, setCopied] = useState<'summary' | 'creds' | null>(null);
  const [includeIdentity, setIncludeIdentity] = useState(false);

  const summary = useMemo(
    () =>
      buildComplaintSummaryText({
        ticket: result.ticket,
        createdAt: result.createdAt,
        input,
        includeIdentity: includeIdentity && input.reporter.identityMode !== 'anonymous',
        evidenceNames: result.evidenceNames,
      }),
    [result, input, includeIdentity]
  );

  const copy = async (text: string, which: 'summary' | 'creds') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* clipboard tidak tersedia */
    }
  };

  return (
    <div className="space-y-6 print:space-y-3">
      <div className={`${cardCls} p-6 sm:p-8 text-center`}>
        <CheckCircle2 className="w-14 h-14 text-[#1EB854] mx-auto" />
        <h2 className="mt-3 text-2xl font-extrabold text-slate-800">Pengaduan berhasil disimpan</h2>
        <p className="mt-1 text-sm text-slate-500">Bukti penerimaan · {formatDateTimeID(result.createdAt)}</p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto text-left">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Nomor tiket</div>
            <div className="font-mono text-lg font-bold text-[#0D3B1E] break-all" data-testid="ticket-number">{result.ticket}</div>
          </div>
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-800">Kode akses (rahasia)</div>
            <div className="font-mono text-lg font-bold text-amber-900" data-testid="access-code">{result.accessCode}</div>
          </div>
        </div>
        <p className="mt-3 text-xs text-amber-800 max-w-xl mx-auto">
          Simpan nomor tiket <strong>dan</strong> kode akses sekarang. Kode akses hanya ditampilkan sekali dan diperlukan untuk melacak status. Jangan bagikan kode akses kepada orang lain.
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-2.5 print:hidden">
          <button type="button" className={btnSecondary} onClick={() => copy(`Nomor tiket: ${result.ticket}\nKode akses: ${result.accessCode}`, 'creds')}>
            {copied === 'creds' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} Salin tiket & kode
          </button>
          <button type="button" className={btnSecondary} onClick={() => window.print()}>
            <Printer className="w-4 h-4" /> Cetak bukti
          </button>
          <button type="button" className={btnPrimary} onClick={() => onTrack(result.ticket, result.accessCode)}>
            <Search className="w-4 h-4" /> Lacak status
          </button>
        </div>
      </div>

      <div className={`${cardCls} p-6 sm:p-8 space-y-4`}>
        <h3 className="text-lg font-bold text-slate-800">Langkah berikutnya: ajukan juga ke kanal resmi</h3>
        <NotOfficialBanner />
        <p className="text-sm text-slate-600">
          Berdasarkan kategori laporan Anda, kanal berikut direkomendasikan. Rekomendasi ini bersifat panduan; petugas portal akan menelaah kewenangan sebelum merujuk.
        </p>
        <ul className="space-y-3">
          {result.recommendations.map((r) => (
            <li key={r.channel.id} className={`rounded-xl border px-4 py-3 ${r.primary ? 'border-[#146C38]/40 bg-emerald-50/40' : 'border-slate-200'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-slate-800">
                  {r.channel.name} {r.primary && <span className="ml-1 text-xs font-bold uppercase text-[#146C38]">Utama</span>}
                </div>
                {r.channel.url ? (
                  <ExternalChannelButton name={r.channel.name.split(' (')[0]} url={r.channel.url} primary={r.primary} />
                ) : (
                  <span className="text-xs text-slate-500">Petugas akan memastikan kanal resmi yang berlaku</span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-600">{r.reason}</p>
              <p className="mt-1 text-xs font-semibold text-slate-400">Status integrasi: belum terintegrasi (diajukan sendiri melalui tautan resmi)</p>
            </li>
          ))}
        </ul>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="text-sm font-bold text-slate-800">Ringkasan pengaduan untuk laporan resmi</div>
            {input.reporter.identityMode !== 'anonymous' && (
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input type="checkbox" className="accent-[#146C38]" checked={includeIdentity} onChange={(e) => setIncludeIdentity(e.target.checked)} />
                Sertakan identitas saya
              </label>
            )}
          </div>
          <pre className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap max-h-64 overflow-auto bg-white rounded-lg border border-slate-200 p-3 font-mono">{summary}</pre>
          <div className="mt-3 flex flex-wrap gap-2.5 print:hidden">
            <button type="button" className={btnSecondary} onClick={() => copy(summary, 'summary')}>
              {copied === 'summary' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} Salin ringkasan
            </button>
            <button type="button" className={btnSecondary} onClick={() => downloadBlob(new Blob([summary], { type: 'text/plain;charset=utf-8' }), `ringkasan-pengaduan-${result.ticket}.txt`)}>
              <Download className="w-4 h-4" /> Unduh ringkasan (.txt)
            </button>
          </div>
        </div>
      </div>

      <div className="text-center print:hidden">
        <button type="button" onClick={onNew} className="text-sm font-semibold text-[#146C38] hover:underline cursor-pointer">
          Buat pengaduan baru
        </button>
      </div>
    </div>
  );
};
