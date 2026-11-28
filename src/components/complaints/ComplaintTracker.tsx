import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { categoryLabel, statusInfo, type PublicTrackingView } from '../../../shared/complaints';
import { ApiError, apiSend, formatDateTimeID } from './api';
import { Field, StatusBadge, StatusStepper, btnPrimary, cardCls, inputCls } from './ui';

export const ComplaintTracker: React.FC<{ initialTicket?: string; initialCode?: string }> = ({ initialTicket = '', initialCode = '' }) => {
  const [ticket, setTicket] = useState(initialTicket);
  const [code, setCode] = useState(initialCode);
  const [data, setData] = useState<PublicTrackingView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookup = async (t = ticket, c = code) => {
    if (!t.trim() || !c.trim()) {
      setError('Isi nomor tiket dan kode akses.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setData(await apiSend<PublicTrackingView>('/api/complaints/track', 'POST', { ticket: t.trim(), accessCode: c.trim() }));
    } catch (e) {
      setData(null);
      setError(e instanceof ApiError ? e.message : 'Tidak dapat terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialTicket && initialCode) void lookup(initialTicket, initialCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTicket, initialCode]);

  return (
    <div className="space-y-6">
      <form
        className={`${cardCls} p-5 sm:p-6`}
        onSubmit={(e) => {
          e.preventDefault();
          void lookup();
        }}
      >
        <h3 className="text-lg font-bold text-slate-800 mb-1">Lacak status pengaduan</h3>
        <p className="text-xs text-slate-500 mb-4">Masukkan nomor tiket dan kode akses yang Anda terima setelah mengirim laporan.</p>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
          <Field id="track-ticket" label="Nomor tiket" required>
            <input id="track-ticket" className={`${inputCls} font-mono uppercase`} placeholder="CIP-20261126-XXXXXX" value={ticket} onChange={(e) => setTicket(e.target.value)} />
          </Field>
          <Field id="track-code" label="Kode akses" required>
            <input id="track-code" className={`${inputCls} font-mono uppercase`} placeholder="8 karakter" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
          </Field>
          <button type="submit" className={btnPrimary} disabled={loading}>
            <Search className="w-4 h-4" /> {loading ? 'Mencari…' : 'Lacak'}
          </button>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
      </form>

      {data && (
        <div className={`${cardCls} p-5 sm:p-6`} data-testid="tracking-result">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <div className="font-mono text-sm font-bold text-[#0D3B1E]">{data.ticket}</div>
              <div className="text-sm text-slate-700 mt-0.5">
                {data.projectName} {data.projectRegistryNo && <span className="text-slate-400">({data.projectRegistryNo})</span>}
              </div>
              <div className="text-xs text-slate-500">{categoryLabel(data.category)}</div>
            </div>
            <div className="text-right">
              <StatusBadge status={data.status} />
              <div className="mt-1 text-xs text-slate-500">Diperbarui {formatDateTimeID(data.updatedAt)}</div>
            </div>
          </div>
          <p className="mb-5 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-700">
            <strong>Status saat ini:</strong> {statusInfo(data.status).desc}
          </p>
          <StatusStepper current={data.status} timeline={data.timeline} />
          {(data.referredTo?.length ?? 0) > 0 && (
            <div className="mt-5 text-xs text-slate-600">
              <strong>Dirujuk ke:</strong> {data.referredTo!.join('; ')}
            </div>
          )}
          {data.officialReferences.length > 0 && (
            <div className="mt-2 text-xs text-slate-600">
              <strong>Nomor laporan di kanal resmi:</strong>{' '}
              {data.officialReferences.map((r) => `${r.channel}: ${r.reference}`).join('; ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
