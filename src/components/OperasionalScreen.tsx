/**
 * Ruang Teknisi (Operasional): alur input proyek 7 tahap, impor data spreadsheet, dan daftar proyek.
 * Navigasi atas: logo (kiri) · menu (tengah) · tombol ikon Open Publik & Keluar (kanan).
 */
import React, { useEffect, useState } from 'react';
import { Globe, LogOut, FilePlus2, Trash2, Pencil, Eye, FolderOpen, Calculator, CheckCircle2, X } from 'lucide-react';
import {
  calculateBenefitBreakdown,
  formatNumberID,
  formatRupiah,
  isPublished,
  orNotFilled,
  resolveProjectIntegrityModules,
  type CarbonProject,
} from '../utils/carbonCalc';
import { BrandLogo } from './BrandLogo';
import { Badge, IconButton } from './ui';
import { ProjectWizard, completeness } from './operasional/ProjectWizard';
import { ImportWizard } from './operasional/ImportWizard';
import { loadWizardState, saveWizardState } from '../utils/projectsApi';

type SaveResult = { ok: boolean; error?: string };
type View = 'input' | 'impor' | 'daftar';

interface OperasionalScreenProps {
  operatorName: string;
  projects: CarbonProject[];
  projectsStatus?: 'loading' | 'ready' | 'error';
  draftProject: CarbonProject;
  onUpdateDraft: (updated: CarbonProject) => void;
  onSaveProject: (project: CarbonProject) => Promise<SaveResult>;
  onSaveImported: (project: CarbonProject) => Promise<SaveResult>;
  onDeleteProject: (projectId: string) => Promise<SaveResult>;
  onNewDraft: () => void;
  onSelectProjectToEdit: (project: CarbonProject) => void;
  onSwitchToOpenPublik: (projectId?: string) => void;
  onPreview: (project: CarbonProject) => void;
  onLogout: () => void;
}

export const OperasionalScreen: React.FC<OperasionalScreenProps> = ({
  operatorName,
  projects,
  projectsStatus = 'ready',
  draftProject,
  onUpdateDraft,
  onSaveProject,
  onSaveImported,
  onDeleteProject,
  onNewDraft,
  onSelectProjectToEdit,
  onSwitchToOpenPublik,
  onPreview,
  onLogout,
}) => {
  const [view, setView] = useState<View>('input');
  const saved = loadWizardState();
  const [step, setStep] = useState(saved?.projectId === draftProject.id ? saved.step : 1);
  const [maxStep, setMaxStep] = useState(saved?.projectId === draftProject.id ? saved.maxStep : 1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  // Setelah publikasi berhasil, formulir kembali kosong. Pesan ini menunjukkan proyek yang baru terbit.
  const [justPublished, setJustPublished] = useState<{ id: string; name: string } | null>(null);

  // Draf berganti (proyek baru / sunting proyek lain): mulai dari tahap yang tersimpan atau Tahap 1.
  useEffect(() => {
    const w = loadWizardState();
    if (w?.projectId === draftProject.id) {
      setStep(w.step);
      setMaxStep(w.maxStep);
    } else {
      const serverCopy = projects.find((p) => p.id === draftProject.id);
      // Proyek yang sudah terbit boleh langsung melompat ke tahap mana pun.
      setStep(1);
      setMaxStep(serverCopy && isPublished(serverCopy) ? 7 : 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftProject.id]);

  useEffect(() => {
    saveWizardState({ projectId: draftProject.id, step, maxStep });
  }, [draftProject.id, step, maxStep]);

  const serverCopy = projects.find((p) => p.id === draftProject.id);
  const isPublishedOnServer = !!serverCopy && isPublished(serverCopy);
  const breakdown = calculateBenefitBreakdown(draftProject);
  const modules = resolveProjectIntegrityModules(draftProject);
  const comp = completeness(draftProject);
  const publishedCount = projects.filter(isPublished).length;
  const draftCount = projects.length - publishedCount;

  const openProject = (p: CarbonProject) => {
    setJustPublished(null);
    onSelectProjectToEdit(p);
    setView('input');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startNew = () => {
    setJustPublished(null);
    onNewDraft();
    setStep(1);
    setMaxStep(1);
    setView('input');
  };

  const navItems: { id: View; label: string }[] = [
    { id: 'input', label: 'Input Proyek' },
    { id: 'impor', label: 'Impor Data' },
    { id: 'daftar', label: 'Daftar Proyek' },
  ];

  return (
    <div className="min-h-screen w-full bg-slate-50 text-slate-900 flex flex-col">
      <a href="#ops-main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg">
        Langsung ke konten utama
      </a>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
          <BrandLogo size="lg" subtitle="Panel Operator" className="shrink-0" />
          <nav aria-label="Navigasi Panel Operator" className="hidden md:flex flex-1 items-center justify-center gap-1">
            {navItems.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setView(n.id)}
                aria-current={view === n.id ? 'page' : undefined}
                className={`relative px-3.5 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer transition ${
                  view === n.id
                    ? 'text-brand-800 after:absolute after:left-3 after:right-3 after:-bottom-[13px] after:h-[3px] after:rounded-full after:bg-brand-700'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {n.label}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden xl:inline text-xs font-semibold text-slate-600 max-w-[160px] truncate" title={operatorName}>
              {operatorName}
            </span>
            <IconButton label="Ganti peran / keluar" icon={<LogOut className="w-[18px] h-[18px]" />} onClick={onLogout} />
          </div>
        </div>
        <nav aria-label="Navigasi Panel Operator (layar kecil)" className="md:hidden border-t border-slate-100">
          <ul className="flex gap-1 overflow-x-auto px-3 py-1.5">
            {navItems.map((n) => (
              <li key={n.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setView(n.id)}
                  aria-current={view === n.id ? 'page' : undefined}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer ${view === n.id ? 'bg-brand-50 text-brand-800' : 'text-slate-700'}`}
                >
                  {n.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main id="ops-main" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {view === 'input' && (
          <>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  {draftProject.projectName.trim() || 'Proyek baru'}
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 flex flex-wrap items-center gap-2.5">
                  {isPublishedOnServer ? <Badge tone="success">Dipublikasikan</Badge> : <Badge tone="neutral">Draf</Badge>}
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-brand-600" aria-hidden="true" /> Perubahan disimpan otomatis
                  </span>
                </p>
              </div>
              <button type="button" onClick={startNew} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer">
                <FilePlus2 className="w-4 h-4" aria-hidden="true" /> Proyek baru (kosong)
              </button>
            </div>

            {justPublished && (
              <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-brand-50 px-5 py-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0 text-brand-700" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-brand-900">{justPublished.name || 'Proyek'} berhasil dipublikasikan</p>
                    <p className="text-sm text-slate-700">Formulir sudah dikosongkan untuk proyek berikutnya. Proyek tadi tetap bisa disunting lewat Daftar Proyek.</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => onSwitchToOpenPublik(justPublished.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-900 cursor-pointer">
                    <Globe className="w-4 h-4" aria-hidden="true" /> Lihat di Portal Publik
                  </button>
                  <IconButton label="Tutup pesan" icon={<X className="w-4 h-4" />} onClick={() => setJustPublished(null)} />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
              <ProjectWizard
                project={draftProject}
                onChange={onUpdateDraft}
                step={step}
                maxStep={maxStep}
                onStepChange={(s, m) => {
                  setStep(s);
                  setMaxStep(m);
                }}
                isPublishedOnServer={isPublishedOnServer}
                onSaveDraft={onSaveProject}
                onPublish={async (proj) => {
                  const r = await onSaveProject(proj);
                  if (r.ok) {
                    // Proyek sudah tersimpan di server. Formulir dikosongkan untuk proyek berikutnya.
                    startNew();
                    setJustPublished({ id: proj.id, name: proj.projectName });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                  return r;
                }}
                onPreview={onPreview}
                onViewPublic={(id) => onSwitchToOpenPublik(id)}
              />

              {/* Ringkasan langsung (kalkulasi otomatis) */}
              <aside aria-labelledby="live-title" className="rounded-2xl border border-slate-200 bg-white p-5 lg:sticky lg:top-24 space-y-4">
                <h2 id="live-title" className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Calculator className="w-4 h-4 text-brand-700" aria-hidden="true" /> Ringkasan langsung
                </h2>
                <dl className="space-y-2.5 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Hak masyarakat ({draftProject.shareCommunityPct}%)</dt>
                    <dd className="text-xl font-extrabold tabular-nums text-brand-800">{formatRupiah(breakdown.communityIDR, true)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-600">Total alokasi</dt>
                    <dd className={`font-bold tabular-nums ${breakdown.isExact100 ? 'text-brand-800' : 'text-rose-700'}`}>{breakdown.totalPct}%</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-600">Unit diterbitkan</dt>
                    <dd className="font-bold tabular-nums">{formatNumberID(modules.unitTracking.issuedUnits)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-600">Klaim terbukti</dt>
                    <dd className="font-bold tabular-nums">{modules.verification.claimedReductionTon > 0 ? `${modules.verification.verificationRatioPct}%` : '—'}</dd>
                  </div>
                </dl>
                <div className="rounded-xl bg-brand-900 px-4 py-3 text-white">
                  <div className="text-xs text-emerald-200">Pratinjau skor CPIR</div>
                  <div className="text-2xl font-extrabold tabular-nums">{modules.cpir.overallScore.toFixed(1).replace('.', ',')} <span className="text-sm font-semibold">/ 5,0</span></div>
                  <div className="text-xs text-emerald-200">{modules.cpir.gradeLabel.split(' (')[0]} · naik seiring kelengkapan data</div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-600">
                    <span>Kelengkapan</span>
                    <span className="tabular-nums">{comp.pct}%</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
                    <div className="h-full bg-brand-600 rounded-full" style={{ width: `${comp.pct}%` }} />
                  </div>
                </div>
              </aside>
            </div>
          </>
        )}

        {view === 'impor' && (
          <section aria-labelledby="impor-title" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <h1 id="impor-title" className="text-2xl font-extrabold tracking-tight text-slate-900">Impor Data Proyek</h1>
            <p className="mt-1 mb-6 text-[15px] text-slate-600">
              Unggah berkas Excel atau CSV untuk menambahkan beberapa proyek sekaligus. Setiap data akan divalidasi sebelum disimpan.
            </p>
            <ImportWizard
              existing={projects}
              onImport={async (list) => {
                const out: SaveResult[] = [];
                for (const p of list) out.push(await onSaveImported(p));
                return out;
              }}
              onOpenProject={openProject}
            />
          </section>
        )}

        {view === 'daftar' && (
          <section aria-labelledby="daftar-title" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
              <div>
                <h1 id="daftar-title" className="text-2xl font-extrabold tracking-tight text-slate-900">Daftar proyek</h1>
                <p className="mt-0.5 text-sm text-slate-600">
                  {publishedCount} terbit · {draftCount} draf. Draf tidak tampil di Open Publik.
                </p>
              </div>
              <button type="button" onClick={startNew} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-900 cursor-pointer">
                <FilePlus2 className="w-4 h-4" aria-hidden="true" /> Proyek baru
              </button>
            </div>
            {listError && <p role="alert" className="mb-3 text-sm font-semibold text-rose-700">{listError}</p>}
            {projectsStatus === 'loading' && projects.length === 0 ? (
              <p role="status" className="text-sm text-slate-600">Memuat daftar proyek…</p>
            ) : projects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                <FolderOpen className="mx-auto w-7 h-7 text-slate-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-slate-800">Belum ada proyek</p>
                <p className="text-sm text-slate-600">Mulai lewat "Input Proyek" atau "Impor Data".</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {projects.map((p) => {
                  const pub = isPublished(p);
                  const c = completeness(p);
                  return (
                    <li key={p.id} className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 py-3.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={pub ? 'success' : 'neutral'}>{pub ? 'Terbit' : 'Draf'}</Badge>
                          <span className="font-mono text-xs text-slate-500">{orNotFilled(p.referenceCode)}</span>
                        </div>
                        <div className="mt-1 font-bold text-slate-900 truncate">{p.projectName || 'Draf tanpa nama'}</div>
                        <div className="text-xs text-slate-600">
                          {orNotFilled(p.companyName)} · kelengkapan {c.pct}%{p.id === draftProject.id ? ' · sedang dibuka' : ''}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {confirmDeleteId === p.id ? (
                          <>
                            <span className="text-sm font-semibold text-rose-700">Hapus dari server?</span>
                            <button
                              type="button"
                              onClick={async () => {
                                setListError(null);
                                const r = await onDeleteProject(p.id);
                                setConfirmDeleteId(null);
                                if (!r.ok) setListError(r.error || 'Gagal menghapus.');
                              }}
                              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                            >
                              Ya, hapus
                            </button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold cursor-pointer">
                              Batal
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" onClick={() => openProject(p)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer">
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" /> {pub ? 'Sunting' : 'Lanjutkan'}
                            </button>
                            {pub && (
                              <button type="button" onClick={() => onSwitchToOpenPublik(p.id)} className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-900 cursor-pointer">
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" /> Lihat publik
                              </button>
                            )}
                            <button type="button" onClick={() => setConfirmDeleteId(p.id)} aria-label={`Hapus ${p.projectName || 'draf'}`} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Hapus
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </main>

    </div>
  );
};
