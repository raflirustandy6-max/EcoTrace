import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Globe, ShieldCheck, Download, FileText, History, Lock, LogOut, RefreshCw, Search, ShieldAlert, Upload, UserRound } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { IconButton } from '../ui';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  OFFICIAL_CHANNELS,
  PRIORITIES,
  ROLES,
  can,
  categoryLabel,
  isAllowedTransition,
  statusInfo,
  type ChannelId,
  type ComplaintStatusId,
  type RoleId,
} from '../../../shared/complaints';
import { ApiError, apiDownload, apiForm, apiGet, apiSend, formatBytes, formatDateTimeID } from './api';
import { Field, PRIORITY_COLORS, StatusBadge, StatusStepper, btnPrimary, btnSecondary, cardCls, inputCls } from './ui';

interface StaffUser {
  sub: string;
  name: string;
  role: Exclude<RoleId, 'public'>;
  projectIds?: string[];
}
interface ListRow {
  id: string;
  ticket: string;
  createdAt: string;
  status: ComplaintStatusId;
  priority: string;
  category: string;
  project: { projectId?: string; name: string; registryNo?: string; sector: string };
  identityMode: string;
  evidenceCount?: number;
  assignedChannels: ChannelId[];
}
type Detail = any;

const TOKEN_KEY = 'cip_staff_token';

export const ComplaintAdminScreen: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<StaffUser | null>(null);

  useEffect(() => {
    if (!token) return;
    apiGet<StaffUser>('/api/staff/me', token)
      .then(setUser)
      .catch(() => {
        sessionStorage.removeItem(TOKEN_KEY);
        setToken(null);
      });
  }, [token]);

  const logout = () => {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-10 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="lg" subtitle="Panel Pengawasan" />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <span className="relative inline-flex group">
                <span
                  tabIndex={0}
                  role="img"
                  aria-label={`Masuk sebagai ${user.name}, ${ROLES.find((r) => r.id === user.role)?.label ?? user.role}`}
                  className="w-10 h-10 rounded-xl flex items-center justify-center bg-brand-50 text-brand-800 border border-brand-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                >
                  <UserRound className="w-[18px] h-[18px]" aria-hidden="true" />
                </span>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute right-0 top-full mt-2 z-50 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                >
                  {user.name.replace(/\s*\(Demo\)/i, '')}
                </span>
              </span>
            )}
            <IconButton
              label="Ganti peran / keluar"
              icon={<LogOut className="w-[18px] h-[18px]" />}
              onClick={() => {
                logout();
                onExit();
              }}
            />
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8">
        {!token || !user ? (
          <StaffLogin
            onLogin={(t, u) => {
              sessionStorage.setItem(TOKEN_KEY, t);
              setToken(t);
              setUser(u);
            }}
          />
        ) : (
          <StaffWorkspace token={token} user={user} onUnauthorized={logout} />
        )}
      </main>
    </div>
  );
};

const StaffLogin: React.FC<{ onLogin: (token: string, user: StaffUser) => void }> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Mode demo (tanpa COMPLAINT_USERS di server): pilih peran, kata sandi apa pun diterima.
  const [demoRoles, setDemoRoles] = useState<{ username: string; label: string }[]>([]);
  useEffect(() => {
    apiGet<{ demoLogin?: boolean; demoRoles?: { username: string; label: string }[] }>('/api/complaints/meta')
      .then((m) => {
        if (m.demoLogin && m.demoRoles?.length) {
          setDemoRoles(m.demoRoles);
          setUsername((u) => u || m.demoRoles![0].username);
        }
      })
      .catch(() => undefined);
  }, []);
  const isDemo = demoRoles.length > 0;
  return (
    <div className="max-w-md mx-auto space-y-4">
      <form
        className={`${cardCls} p-6 sm:p-8 space-y-4`}
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          if (!password.trim()) {
            setError('Kata sandi wajib diisi.');
            return;
          }
          setBusy(true);
          try {
            const r = await apiSend<{ token: string; user: StaffUser }>('/api/staff/login', 'POST', { username, password });
            onLogin(r.token, r.user);
          } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Gagal masuk.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="flex items-center gap-2 text-lg font-bold">
          <Lock className="w-5 h-5 text-[#146C38]" aria-hidden="true" /> Masuk Petugas
        </div>
        {isDemo ? (
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-slate-800">Masuk sebagai</legend>
            <div className="grid gap-2">
              {demoRoles.map((r) => (
                <label
                  key={r.username}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm cursor-pointer transition ${
                    username === r.username ? 'border-brand-700 bg-brand-50 font-semibold text-brand-900' : 'border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <input type="radio" name="staff-role" value={r.username} checked={username === r.username} onChange={() => setUsername(r.username)} className="accent-brand-700" />
                  {r.label}
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <Field id="staff-user" label="Nama pengguna" required>
            <input id="staff-user" className={inputCls} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
          </Field>
        )}
        <Field id="staff-pass" label="Kata sandi" required>
          <input id="staff-pass" type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={isDemo ? 'off' : 'current-password'} />
        </Field>
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full disabled:opacity-60`}>
          {busy ? 'Memproses…' : 'Masuk'}
        </button>
      </form>
    </div>
  );
};

const StaffWorkspace: React.FC<{ token: string; user: StaffUser; onUnauthorized: () => void }> = ({ token, user, onUnauthorized }) => {
  const [rows, setRows] = useState<ListRow[]>([]);
  const [filters, setFilters] = useState({ q: '', category: '', status: '', priority: '', from: '', to: '' });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'audit' | 'integrity'>('list');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const guard = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onUnauthorized();
      setError(e instanceof ApiError ? e.message : 'Terjadi kesalahan.');
    },
    [onUnauthorized]
  );

  const loadList = useCallback(async () => {
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();
    setLoading(true);
    try {
      setRows(await apiGet<ListRow[]>(`/api/staff/complaints?${qs}`, token));
      setError(null);
    } catch (e) {
      guard(e);
    } finally {
      setLoading(false);
    }
  }, [filters, token, guard]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  if (selectedId) {
    return <ComplaintDetail id={selectedId} token={token} user={user} onBack={() => { setSelectedId(null); void loadList(); }} onError={guard} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">Dasbor Pengaduan</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={view === 'list' ? btnPrimary : btnSecondary} onClick={() => setView('list')}>
            Daftar pengaduan
          </button>
          {can(user.role, 'setProjectIntegrity') && (
            <button type="button" className={view === 'integrity' ? btnPrimary : btnSecondary} onClick={() => setView('integrity')}>
              <ShieldCheck className="w-4 h-4" /> Status Integritas Proyek
            </button>
          )}
          {can(user.role, 'viewAuditLog') && (
            <button type="button" className={view === 'audit' ? btnPrimary : btnSecondary} onClick={() => setView('audit')}>
              <History className="w-4 h-4" /> Riwayat Aktivitas
            </button>
          )}
        </div>
      </div>
      {user.role === 'committee' && (
        <p className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-800">
          Sebagai Komite Manfaat, Anda hanya melihat pengaduan untuk proyek Anda, tanpa identitas pelapor, kronologi, atau bukti. Anda dapat menambahkan catatan komite.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}

      {view === 'audit' ? (
        <AuditLogView token={token} onError={guard} />
      ) : view === 'integrity' ? (
        <ProjectIntegrityView token={token} onError={guard} />
      ) : (
        <>
          {/* Ringkasan beban kerja (dari daftar yang sedang tampil) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total sesuai filter', value: rows.length, tone: 'text-slate-900' },
              { label: 'Baru masuk', value: rows.filter((r) => r.status === 'submitted' || r.status === 'received').length, tone: 'text-sky-800' },
              { label: 'Sedang diproses', value: rows.filter((r) => r.status !== 'submitted' && r.status !== 'received' && r.status !== 'closed').length, tone: 'text-amber-800' },
              { label: 'Prioritas tinggi', value: rows.filter((r) => r.priority === 'high' || r.priority === 'critical').length, tone: 'text-rose-700' },
            ].map((t) => (
              <div key={t.label} className={`${cardCls} p-4`}>
                <div className="text-sm font-semibold text-slate-600">{t.label}</div>
                <div className={`mt-1 text-2xl font-extrabold tabular-nums ${t.tone}`}>{loading ? '…' : t.value}</div>
              </div>
            ))}
          </div>

          <div className={`${cardCls} p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3`}>
            <div className="sm:col-span-2 lg:col-span-2">
              <label htmlFor="flt-q" className="block text-xs font-semibold text-slate-700 mb-1">Cari</label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" aria-hidden="true" />
                <input id="flt-q" className={`${inputCls} pl-9`} placeholder="Tiket, Project ID, nama proyek…" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
              </div>
            </div>
            <div>
              <label htmlFor="flt-cat" className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
              <select id="flt-cat" className={inputCls} value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
                <option value="">Semua kategori</option>
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="flt-status" className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select id="flt-status" className={inputCls} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                <option value="">Semua status</option>
                {COMPLAINT_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label} · {s.labelId}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="flt-from" className="block text-xs font-semibold text-slate-700 mb-1">Dari tanggal</label>
              <input id="flt-from" type="date" className={inputCls} value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
            </div>
            <div>
              <label htmlFor="flt-to" className="block text-xs font-semibold text-slate-700 mb-1">Sampai tanggal</label>
              <input id="flt-to" type="date" className={inputCls} value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
            </div>
          </div>

          {loading && rows.length === 0 ? (
            <div className={`${cardCls} px-4 py-10 text-center text-sm text-slate-600`} role="status">Memuat daftar pengaduan…</div>
          ) : rows.length === 0 ? (
            <div className={`${cardCls} px-4 py-10 text-center text-sm text-slate-600`}>Belum ada pengaduan.</div>
          ) : (
            <>
              {/* Tablet/desktop */}
              <div className={`${cardCls} hidden md:block overflow-x-auto`}>
                <table className="w-full text-sm">
                  <caption className="sr-only">Daftar pengaduan</caption>
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                    <tr>
                      <th scope="col" className="text-left px-4 py-3">Tiket & masuk</th>
                      <th scope="col" className="text-left px-4 py-3">Proyek & kategori</th>
                      <th scope="col" className="text-left px-4 py-3">Prioritas</th>
                      <th scope="col" className="text-left px-4 py-3">Status</th>
                      <th scope="col" className="px-4 py-3"><span className="sr-only">Aksi</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50/60 align-top">
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs font-bold text-slate-900">{r.ticket}</div>
                          <div className="text-xs text-slate-600 whitespace-nowrap">{formatDateTimeID(r.createdAt)}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{r.project.name}</div>
                          <div className="text-xs text-slate-600">{r.project.registryNo || r.project.projectId || '—'} · {r.project.sector}</div>
                          <div className="mt-1 text-[13px] text-slate-700">{categoryLabel(r.category)}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-xs font-bold ${PRIORITY_COLORS[r.priority]}`}>{PRIORITIES.find((p) => p.id === r.priority)?.label}</span>
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => setSelectedId(r.id)} className="px-4 py-2 rounded-lg bg-brand-700 hover:bg-brand-900 text-white text-sm font-semibold cursor-pointer" aria-label={`Buka pengaduan ${r.ticket}`}>
                            Buka
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Ponsel */}
              <ul className="md:hidden space-y-3">
                {rows.map((r) => (
                  <li key={r.id} className={`${cardCls} p-4`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-mono text-xs font-bold text-slate-900 break-all">{r.ticket}</div>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold shrink-0 ${PRIORITY_COLORS[r.priority]}`}>{PRIORITIES.find((p) => p.id === r.priority)?.label}</span>
                    </div>
                    <div className="mt-2 font-semibold text-slate-900">{r.project.name}</div>
                    <div className="text-[13px] text-slate-700">{categoryLabel(r.category)}</div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge status={r.status} />
                      <span className="text-xs text-slate-600">{formatDateTimeID(r.createdAt)}</span>
                    </div>
                    <button type="button" onClick={() => setSelectedId(r.id)} className="mt-3 w-full px-4 py-2.5 rounded-lg bg-brand-700 hover:bg-brand-900 text-white text-sm font-semibold cursor-pointer" aria-label={`Buka pengaduan ${r.ticket}`}>
                      Buka pengaduan
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
};

const ComplaintDetail: React.FC<{ id: string; token: string; user: StaffUser; onBack: () => void; onError: (e: unknown) => void }> = ({ id, token, user, onBack, onError }) => {
  const [d, setD] = useState<Detail | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [statusTo, setStatusTo] = useState('');
  const [publicNote, setPublicNote] = useState('');
  const [note, setNote] = useState({ text: '', type: 'follow_up', visibility: 'internal' });
  const [referral, setReferral] = useState({ channel: '', officialReference: '', note: '' });
  const [resolution, setResolution] = useState({ resolutionSummary: '', correctiveSummary: '' });
  const [files, setFiles] = useState<FileList | null>(null);
  const [audit, setAudit] = useState<any[]>([]);

  const load = useCallback(async () => {
    try {
      const detail = await apiGet<Detail>(`/api/staff/complaints/${id}`, token);
      setD(detail);
      setResolution({ resolutionSummary: detail.resolutionSummary || '', correctiveSummary: detail.correctiveSummary || '' });
      if (can(user.role, 'viewAuditLog')) setAudit(await apiGet<any[]>(`/api/staff/audit?complaintId=${id}`, token));
    } catch (e) {
      onError(e);
    }
  }, [id, token, user.role, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, success: string) => {
    setMsg(null);
    try {
      await fn();
      setMsg(success);
      await load();
    } catch (e) {
      setMsg(e instanceof ApiError ? `Gagal: ${e.message}` : 'Gagal.');
    }
  };

  if (!d) return <div className="text-sm text-slate-500">Memuat…</div>;
  const nextStatuses = COMPLAINT_STATUSES.filter((s) => isAllowedTransition(d.status, s.id));

  return (
    <div className="space-y-5">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-semibold text-[#146C38] cursor-pointer">
        <ArrowLeft className="w-4 h-4" /> Kembali ke daftar
      </button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-mono text-sm font-bold text-[#0D3B1E]">{d.ticket}</div>
          <h1 className="text-xl font-extrabold text-slate-800">{d.project.name}</h1>
          <div className="text-xs text-slate-500">
            {d.project.registryNo || '—'} · {d.project.sector} · {d.project.location} {d.project.developer && `· ${d.project.developer}`}
          </div>
        </div>
        <div className="text-right space-y-1">
          <StatusBadge status={d.status} />
          <div>
            <span className={`px-2 py-1 rounded-full text-xs font-bold ${PRIORITY_COLORS[d.priority]}`}>Prioritas {PRIORITIES.find((p) => p.id === d.priority)?.label}</span>
          </div>
        </div>
      </div>
      {msg && <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm" role="status">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <section className={`${cardCls} p-5`}>
            <h2 className="text-sm font-bold mb-3">Laporan</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-slate-400 uppercase font-semibold">Kategori</dt><dd>{categoryLabel(d.category)}{d.categoryOther && ` — ${d.categoryOther}`}</dd></div>
              <div><dt className="text-xs text-slate-400 uppercase font-semibold">Tanggal kejadian</dt><dd>{d.incidentDate}</dd></div>
              <div><dt className="text-xs text-slate-400 uppercase font-semibold">Indikator risiko</dt><dd className="text-xs">{d.riskFlags.join(', ') || '—'}</dd></div>
              <div><dt className="text-xs text-slate-400 uppercase font-semibold">Melalui bursa / pejabat</dt><dd className="text-xs">{d.viaExchange ? 'Ya' : 'Tidak'} / {d.involvesOfficial ? 'Ya' : 'Tidak'}</dd></div>
            </dl>
            {d.incident ? (
              <div className="mt-4 space-y-3 text-sm">
                <div><div className="text-xs text-slate-400 uppercase font-semibold">Lokasi kejadian</div>{d.incident.location}</div>
                {d.incident.partiesInvolved && <div><div className="text-xs text-slate-400 uppercase font-semibold">Pihak terlibat</div>{d.incident.partiesInvolved}</div>}
                <div><div className="text-xs text-slate-400 uppercase font-semibold">Kronologi</div><p className="whitespace-pre-wrap">{d.incident.chronology}</p></div>
                <div><div className="text-xs text-slate-400 uppercase font-semibold">Dampak</div><p className="whitespace-pre-wrap">{d.incident.impact}</p></div>
                <div><div className="text-xs text-slate-400 uppercase font-semibold">Harapan tindak lanjut</div><p className="whitespace-pre-wrap">{d.incident.expectedAction}</p></div>
              </div>
            ) : (
              <p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Lock className="w-3.5 h-3.5" /> Kronologi dan detail kejadian tidak tersedia untuk peran Anda.</p>
            )}
          </section>

          <section className={`${cardCls} p-5`}>
            <h2 className="text-sm font-bold mb-3">Identitas pelapor</h2>
            {d.identityMode === 'anonymous' ? (
              <p className="text-sm text-slate-500">Anonim — tidak ada saluran komunikasi kembali.</p>
            ) : d.reporter ? (
              <div className="text-sm space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700"><ShieldAlert className="w-3.5 h-3.5" /> Rahasia · akses Anda tercatat di riwayat aktivitas</div>
                <div>{d.reporter.name}</div>
                <div className="font-mono text-xs">{d.reporter.contact}</div>
                {d.reporter.organization && <div className="text-xs text-slate-500">{d.reporter.organization}</div>}
                <div className="text-xs text-slate-500">Mode: {d.identityMode === 'open' ? 'Terbuka' : 'Dirahasiakan dari publik'}</div>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-xs text-slate-500"><Lock className="w-3.5 h-3.5" /> Tidak tersedia untuk peran Anda.</p>
            )}
          </section>

          {can(user.role, 'viewEvidence') && (
            <section className={`${cardCls} p-5`}>
              <h2 className="text-sm font-bold mb-3">Bukti pendukung &amp; bukti penyelesaian</h2>
              {d.evidence.length === 0 ? (
                <p className="text-sm text-slate-500">Tidak ada berkas.</p>
              ) : (
                <ul className="space-y-2">
                  {d.evidence.map((e: any) => (
                    <li key={e.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 px-3 py-2">
                      <FileText className="w-4 h-4 text-slate-500" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{e.name}</div>
                        <div className="text-xs text-slate-500">
                          {e.purpose === 'resolution' ? 'Bukti penyelesaian' : 'Bukti pelapor'} · {e.mime} · {formatBytes(e.size)} · pemindaian: {e.scan === 'not_scanned' ? 'belum dipindai (antivirus belum dikonfigurasi)' : e.scan} · SHA-256 {e.sha256.slice(0, 12)}…
                        </div>
                      </div>
                      <button type="button" className={btnSecondary} onClick={() => apiDownload(`/api/staff/complaints/${id}/evidence/${e.id}`, token, e.name).catch(onError)}>
                        <Download className="w-4 h-4" /> Unduh
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className={`${cardCls} p-5`}>
            <h2 className="text-sm font-bold mb-3">Catatan tindak lanjut</h2>
            <ul className="space-y-2 mb-4">
              {d.notes.length === 0 && <li className="text-sm text-slate-500">Belum ada catatan.</li>}
              {d.notes.map((n: any) => (
                <li key={n.id} className="rounded-xl border border-slate-200 px-3 py-2">
                  <div className="text-xs text-slate-500">
                    {formatDateTimeID(n.at)} · {n.byName} · {n.type === 'finding' ? 'Hasil pemeriksaan' : n.type === 'committee' ? 'Catatan komite' : 'Tindak lanjut'} · {n.visibility === 'public' ? 'Publik' : 'Internal'}
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{n.text}</p>
                </li>
              ))}
            </ul>
            {can(user.role, 'addNote') && (
              <div className="space-y-2">
                <textarea aria-label="Catatan baru" rows={3} className={inputCls} placeholder="Tulis catatan…" value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} />
                <div className="flex flex-wrap gap-2">
                  {user.role !== 'committee' && (
                    <>
                      <select aria-label="Jenis catatan" className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" value={note.type} onChange={(e) => setNote({ ...note, type: e.target.value })}>
                        <option value="follow_up">Tindak lanjut</option>
                        {can(user.role, 'recordFinding') && <option value="finding">Hasil pemeriksaan</option>}
                      </select>
                      <select aria-label="Visibilitas catatan" className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" value={note.visibility} onChange={(e) => setNote({ ...note, visibility: e.target.value })}>
                        <option value="internal">Internal</option>
                        <option value="public">Boleh dilihat publik</option>
                      </select>
                    </>
                  )}
                  <button type="button" className={btnPrimary} onClick={() => act(() => apiSend(`/api/staff/complaints/${id}/notes`, 'POST', note, token).then(() => setNote({ ...note, text: '' })), 'Catatan disimpan.')}>
                    Simpan catatan
                  </button>
                </div>
              </div>
            )}
          </section>

          {can(user.role, 'recordFinding') && (
            <section className={`${cardCls} p-5 space-y-3`}>
              <h2 className="text-sm font-bold">Hasil pemeriksaan &amp; tindakan korektif</h2>
              <Field id="res-summary" label="Hasil pemeriksaan (internal)" hint="Wajib diisi sebelum menutup pengaduan.">
                <textarea id="res-summary" rows={3} className={inputCls} value={resolution.resolutionSummary} onChange={(e) => setResolution({ ...resolution, resolutionSummary: e.target.value })} />
              </Field>
              <Field id="corr-summary" label="Ringkasan tindakan korektif (dipublikasikan)" hint="Akan tampil di halaman transparansi publik. Jangan cantumkan identitas pelapor.">
                <textarea id="corr-summary" rows={2} className={inputCls} value={resolution.correctiveSummary} onChange={(e) => setResolution({ ...resolution, correctiveSummary: e.target.value })} />
              </Field>
              <button type="button" className={btnPrimary} onClick={() => act(() => apiSend(`/api/staff/complaints/${id}`, 'PATCH', resolution, token), 'Hasil pemeriksaan disimpan.')}>
                Simpan hasil
              </button>
              {can(user.role, 'uploadResolution') && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <input aria-label="Berkas bukti penyelesaian" type="file" multiple accept=".jpg,.jpeg,.png,.webp,.pdf,.mp4" onChange={(e) => setFiles(e.target.files)} className="text-xs" />
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={!files?.length}
                    onClick={() =>
                      act(() => {
                        const fd = new FormData();
                        Array.from(files || []).forEach((f) => fd.append('files', f));
                        return apiForm(`/api/staff/complaints/${id}/resolution-files`, fd, token);
                      }, 'Bukti penyelesaian diunggah.')
                    }
                  >
                    <Upload className="w-4 h-4" /> Unggah bukti penyelesaian
                  </button>
                </div>
              )}
            </section>
          )}
        </div>

        <div className="space-y-5">
          {can(user.role, 'updateStatus') && (
            <section className={`${cardCls} p-5 space-y-3`}>
              <h2 className="text-sm font-bold">Perbarui status</h2>
              <select aria-label="Status baru" className={inputCls} value={statusTo} onChange={(e) => setStatusTo(e.target.value)}>
                <option value="">— Pilih status berikutnya —</option>
                {nextStatuses.map((s) => (
                  <option key={s.id} value={s.id}>{s.label} · {s.labelId}</option>
                ))}
              </select>
              <textarea aria-label="Keterangan untuk pelapor" rows={2} className={inputCls} placeholder="Keterangan yang dapat dilihat pelapor (opsional)" value={publicNote} onChange={(e) => setPublicNote(e.target.value)} />
              <button
                type="button"
                className={`${btnPrimary} w-full`}
                disabled={!statusTo}
                onClick={() =>
                  act(async () => {
                    const r: any = await apiSend(`/api/staff/complaints/${id}`, 'PATCH', { status: statusTo, publicNote }, token);
                    setStatusTo('');
                    setPublicNote('');
                    if (r.notification === 'queued_simulation') setTimeout(() => setMsg('Status diperbarui. Notifikasi belum dikirim karena layanan notifikasi belum dikonfigurasi (dicatat sebagai simulasi).'), 0);
                  }, 'Status diperbarui.')
                }
              >
                Simpan status
              </button>
            </section>
          )}

          {can(user.role, 'setPriority') && (
            <section className={`${cardCls} p-5 space-y-2`}>
              <h2 className="text-sm font-bold">Prioritas</h2>
              <p className="text-xs text-slate-500">Saran sistem: {PRIORITIES.find((p) => p.id === d.suggestedPriority)?.label}</p>
              <select aria-label="Prioritas" className={inputCls} value={d.priority} onChange={(e) => act(() => apiSend(`/api/staff/complaints/${id}`, 'PATCH', { priority: e.target.value }, token), 'Prioritas diperbarui.')}>
                {PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </section>
          )}

          <section className={`${cardCls} p-5 space-y-3`}>
            <h2 className="text-sm font-bold">Instansi tujuan &amp; rujukan</h2>
            <ul className="space-y-2">
              {d.recommendations.map((r: any) => (
                <li key={r.channel.id} className="text-xs rounded-lg border border-slate-200 px-3 py-2">
                  <div className="font-semibold">{r.channel.name} {r.primary && <span className="text-[#146C38]">(utama)</span>}</div>
                  <div className="text-slate-500">{r.reason}</div>
                  <div className="mt-1 text-xs font-semibold text-amber-700">Mode: {r.mode === 'api' ? 'integrasi API' : 'rujukan manual (link-out) — belum terintegrasi'}</div>
                  {r.channel.url && (
                    <a className="text-[#146C38] font-semibold underline" href={r.channel.url} target="_blank" rel="noopener noreferrer">Buka kanal resmi</a>
                  )}
                </li>
              ))}
            </ul>
            {d.referrals.length > 0 && (
              <div className="text-xs">
                <div className="font-semibold mb-1">Riwayat rujukan</div>
                {d.referrals.map((r: any) => (
                  <div key={r.id} className="text-slate-600">
                    {formatDateTimeID(r.at)} · {OFFICIAL_CHANNELS[r.channel as ChannelId].name} {r.officialReference && `· No. resmi ${r.officialReference}`}
                  </div>
                ))}
              </div>
            )}
            {can(user.role, 'assignAuthority') && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <select aria-label="Kanal rujukan" className={inputCls} value={referral.channel} onChange={(e) => setReferral({ ...referral, channel: e.target.value })}>
                  <option value="">— Catat rujukan ke… —</option>
                  {Object.values(OFFICIAL_CHANNELS).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input aria-label="Nomor laporan resmi" className={inputCls} placeholder="No. tiket di kanal resmi (jika sudah diajukan)" value={referral.officialReference} onChange={(e) => setReferral({ ...referral, officialReference: e.target.value })} />
                <input aria-label="Unit penanggung jawab" className={inputCls} placeholder="Catatan rujukan / unit penanggung jawab" value={referral.note} onChange={(e) => setReferral({ ...referral, note: e.target.value })} />
                <button type="button" className={`${btnSecondary} w-full`} disabled={!referral.channel} onClick={() => act(() => apiSend(`/api/staff/complaints/${id}/referrals`, 'POST', referral, token).then(() => setReferral({ channel: '', officialReference: '', note: '' })), 'Rujukan dicatat. Pengajuan ke kanal resmi tetap dilakukan manual oleh petugas.')}>
                  Catat rujukan
                </button>
                <p className="text-xs text-slate-500">Mencatat rujukan tidak mengirim data ke instansi. Ajukan melalui kanal resmi, lalu isi nomor laporannya di sini.</p>
              </div>
            )}
          </section>

          <section className={`${cardCls} p-5`}>
            <h2 className="text-sm font-bold mb-3">Riwayat status</h2>
            <StatusStepper current={d.status} timeline={d.timeline} />
          </section>

          {can(user.role, 'viewAuditLog') && (
            <section className={`${cardCls} p-5`}>
              <h2 className="text-sm font-bold mb-3 flex items-center gap-1.5"><History className="w-4 h-4" /> Riwayat aktivitas pengaduan ini</h2>
              <ul className="space-y-1.5 max-h-72 overflow-auto text-xs">
                {audit.map((a) => (
                  <li key={a.seq} className="border-b border-slate-100 pb-1">
                    <span className="font-mono text-slate-400">#{a.seq}</span> {formatDateTimeID(a.at)} · <strong>{a.action}</strong> · {a.actor} ({a.role})
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      <p className="text-xs text-slate-400">Status saat ini: {statusInfo(d.status).desc}</p>
    </div>
  );
};

const AUDIT_ACTION_LABELS: Record<string, string> = {
  'project.integrity_status': 'Status integritas proyek diubah',
};

type IntegrityStatusId = 'menunggu' | 'lolos' | 'pengawasan';
const INTEGRITY_OPTIONS: { id: IntegrityStatusId; label: string; tone: string }[] = [
  { id: 'menunggu', label: 'Menunggu verifikasi', tone: 'bg-slate-100 text-slate-700' },
  { id: 'lolos', label: 'Lolos uji integritas', tone: 'bg-brand-50 text-brand-800' },
  { id: 'pengawasan', label: 'Dalam pengawasan', tone: 'bg-rose-50 text-rose-700' },
];

interface IntegrityRow {
  id: string;
  projectName: string;
  companyName: string;
  beneficialOwnerName: string;
  controlPercentage: number;
  publicationStatus: string;
  integrityStatus: IntegrityStatusId;
}

/** Hanya pengawas (regulator) yang menetapkan status integritas pemilik manfaat. Setiap perubahan tercatat di Riwayat Aktivitas. */
const ProjectIntegrityView: React.FC<{ token: string; onError: (e: unknown) => void }> = ({ token, onError }) => {
  const [rows, setRows] = useState<IntegrityRow[]>([]);
  const [draft, setDraft] = useState<Record<string, { status: IntegrityStatusId; note: string }>>({});
  const [saved, setSaved] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setRows(await apiGet<IntegrityRow[]>('/api/staff/project-integrity', token));
    } catch (e) {
      onError(e);
    }
  }, [token, onError]);
  useEffect(() => {
    void load();
  }, [load]);

  const save = async (r: IntegrityRow) => {
    const d = draft[r.id] ?? { status: r.integrityStatus, note: '' };
    setBusyId(r.id);
    try {
      await apiSend(`/api/staff/project-integrity/${encodeURIComponent(r.id)}`, 'POST', { status: d.status, note: d.note }, token);
      setSaved(`Status ${r.projectName} disimpan.`);
      setDraft((x) => {
        const n = { ...x };
        delete n[r.id];
        return n;
      });
      await load();
    } catch (e) {
      onError(e);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={`${cardCls} p-5 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Status integritas pemilik manfaat</h2>
          <p className="text-xs text-slate-600">Status ditetapkan oleh pengawas setelah pemeriksaan dan langsung tampil di Portal Publik.</p>
        </div>
        <button type="button" className={btnSecondary} onClick={() => void load()}>
          <RefreshCw className="w-4 h-4" /> Muat ulang
        </button>
      </div>
      {saved && <p role="status" className="text-sm font-semibold text-brand-800">{saved}</p>}
      {rows.length === 0 ? (
        <p className="text-sm text-slate-600">Belum ada proyek.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => {
            const d = draft[r.id] ?? { status: r.integrityStatus, note: '' };
            const current = INTEGRITY_OPTIONS.find((o) => o.id === r.integrityStatus) ?? INTEGRITY_OPTIONS[0];
            const changed = d.status !== r.integrityStatus;
            return (
              <li key={r.id} className="py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] gap-3 lg:items-end">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{r.projectName || r.id}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${current.tone}`}>{current.label}</span>
                    {r.publicationStatus === 'draft' && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">Draf</span>}
                  </div>
                  <p className="text-sm text-slate-600">
                    {r.companyName || 'Pengembang belum diisi'} · Pemilik manfaat {r.beneficialOwnerName || 'belum diisi'}
                    {r.controlPercentage ? ` (${r.controlPercentage}%)` : ''}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label htmlFor={`int-${r.id}`} className="block text-xs font-semibold text-slate-700 mb-1">Tetapkan status</label>
                    <select id={`int-${r.id}`} className={inputCls} value={d.status} onChange={(e) => setDraft({ ...draft, [r.id]: { ...d, status: e.target.value as IntegrityStatusId } })}>
                      {INTEGRITY_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`int-note-${r.id}`} className="block text-xs font-semibold text-slate-700 mb-1">Catatan pemeriksaan</label>
                    <input id={`int-note-${r.id}`} className={inputCls} maxLength={500} value={d.note} onChange={(e) => setDraft({ ...draft, [r.id]: { ...d, note: e.target.value } })} />
                  </div>
                </div>
                <button type="button" className={`${btnPrimary} disabled:opacity-50`} disabled={!changed || busyId === r.id} onClick={() => void save(r)}>
                  {busyId === r.id ? 'Menyimpan…' : 'Simpan'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const AuditLogView: React.FC<{ token: string; onError: (e: unknown) => void }> = ({ token, onError }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [verify, setVerify] = useState<{ ok: boolean; count: number; brokenAt?: number } | null>(null);
  const load = useCallback(async () => {
    try {
      setRows(await apiGet<any[]>('/api/staff/audit', token));
      setVerify(await apiGet('/api/staff/audit/verify', token));
    } catch (e) {
      onError(e);
    }
  }, [token, onError]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div className={`${cardCls} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="text-sm font-bold text-slate-900">Riwayat aktivitas</h2>
        {/* Rantai hash tetap diperiksa; peringatan hanya muncul bila ada catatan yang diubah. */}
        {verify && !verify.ok && (
          <div role="alert" className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" /> Riwayat tidak utuh: ada perubahan pada catatan #{verify.brokenAt}
          </div>
        )}
        <button type="button" className={btnSecondary} onClick={() => void load()}>
          <RefreshCw className="w-4 h-4" /> Muat ulang
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs min-w-[720px]">
          <thead className="text-slate-500 uppercase text-xs">
            <tr>
              <th className="text-left py-2">#</th>
              <th className="text-left py-2">Waktu</th>
              <th className="text-left py-2">Aktor</th>
              <th className="text-left py-2">Aksi</th>
              <th className="text-left py-2">Tiket</th>
              <th className="text-left py-2">Hash</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.seq} className="border-t border-slate-100">
                <td className="py-1.5 font-mono">{a.seq}</td>
                <td className="py-1.5">{formatDateTimeID(a.at)}</td>
                <td className="py-1.5">{a.actor} ({a.role})</td>
                <td className="py-1.5 font-semibold">{AUDIT_ACTION_LABELS[a.action] ?? a.action}</td>
                <td className="py-1.5 font-mono">{a.ticket || a.detail?.projectId || '—'}</td>
                <td className="py-1.5 font-mono text-slate-400">{a.hash.slice(0, 10)}…</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
