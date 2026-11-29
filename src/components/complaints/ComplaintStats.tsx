import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { PublicStats } from '../../../shared/complaints';
import { ApiError, apiGet, formatDateTimeID } from './api';
import { cardCls } from './ui';

/** Statistik publik agregat. Tidak memuat identitas pelapor, kronologi, atau bukti. */
export const ComplaintStats: React.FC<{ refreshKey?: number }> = ({ refreshKey }) => {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setStats(await apiGet<PublicStats>('/api/complaints/stats'));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Statistik tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [refreshKey]);

  if (error) return <div className={`${cardCls} p-6 text-sm text-rose-600`}>{error}</div>;
  if (!stats) return <div className={`${cardCls} p-6 text-sm text-slate-500`}>Memuat statistik…</div>;

  const maxCat = Math.max(1, ...stats.byCategory.map((c) => c.count));
  const tiles = [
    { label: 'Total pengaduan', value: stats.total },
    { label: 'Sedang diproses', value: stats.inProgress },
    { label: 'Selesai', value: stats.resolved },
    { label: 'Persentase tindak lanjut', value: `${stats.followUpPct}%`, hint: 'Laporan yang sudah melewati tahap telaah awal' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map((t) => (
          <div key={t.label} className={`${cardCls} px-5 py-4 border-t-4 border-t-[#146C38]`} title={t.hint}>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t.label}</div>
            <div className="mt-1 text-3xl font-extrabold text-slate-800 tabular-nums">{t.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${cardCls} p-5 sm:p-6`}>
          <h4 className="text-sm font-bold text-slate-800 mb-4">Jumlah pengaduan per kategori</h4>
          <ul className="space-y-2.5" aria-label="Jumlah pengaduan per kategori">
            {stats.byCategory.map((c) => (
              <li key={c.category} className="group" title={`${c.label}: ${c.count} laporan`}>
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="text-slate-600">{c.label}</span>
                  <span className="font-semibold text-slate-800 tabular-nums">{c.count}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-[#146C38] group-hover:bg-[#0D3B1E] transition-colors" style={{ width: `${(c.count / maxCat) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className={`${cardCls} p-5 sm:p-6`}>
          <h4 className="text-sm font-bold text-slate-800 mb-4">Ringkasan tindakan korektif</h4>
          {stats.correctiveActions.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada tindakan korektif yang dipublikasikan.</p>
          ) : (
            <ul className="space-y-3">
              {stats.correctiveActions.map((a) => (
                <li key={a.ticket} className="rounded-xl border border-slate-200 px-4 py-3">
                  <div className="text-xs text-slate-500">
                    {a.projectName} · {a.category} · {formatDateTimeID(a.at)}
                  </div>
                  <p className="text-sm text-slate-700 mt-1">{a.summary}</p>
                </li>
              ))}
            </ul>
          )}
          <h4 className="text-sm font-bold text-slate-800 mt-6 mb-2">Sebaran status</h4>
          <table className="w-full text-xs">
            <tbody>
              {stats.byStatus.filter((s) => s.status !== 'referred').map((s) => (
                <tr key={s.status} className="border-b border-slate-100 last:border-0">
                  <td className="py-1.5 text-slate-600">{s.label}</td>
                  <td className="py-1.5 text-right font-semibold tabular-nums text-slate-800">{s.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>Data agregat, diperbarui {formatDateTimeID(stats.generatedAt)}. Identitas pelapor dan detail investigasi tidak dipublikasikan.</span>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1 font-semibold text-[#146C38] cursor-pointer" disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Muat ulang
        </button>
      </div>
    </div>
  );
};
