import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, Printer, Search } from 'lucide-react';
import { type ComplaintInput } from '../../../shared/complaints';
import { formatDateTimeID } from './api';
import type { SubmitResult } from './ComplaintForm';
import { btnPrimary, btnSecondary, cardCls } from './ui';

export const ComplaintReceipt: React.FC<{
  result: SubmitResult;
  input: ComplaintInput;
  onTrack: (ticket: string, code: string) => void;
  onNew: () => void;
}> = ({ result, input, onTrack, onNew }) => {
  const [copied, setCopied] = useState<'creds' | null>(null);
  const copy = async (text: string, which: 'creds') => {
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

      <div className="text-center print:hidden">
        <button type="button" onClick={onNew} className="text-sm font-semibold text-[#146C38] hover:underline cursor-pointer">
          Buat pengaduan baru
        </button>
      </div>
    </div>
  );
};
