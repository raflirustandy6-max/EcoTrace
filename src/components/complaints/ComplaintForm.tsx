import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, FileText, Image as ImageIcon, Lock, Paperclip, Send, Trash2, Video } from 'lucide-react';
import type { CarbonProject } from '../../utils/carbonCalc';
import {
  COMPLAINT_CATEGORIES,
  EVIDENCE_KINDS,
  EVIDENCE_RULES,
  IDENTITY_MODES,
  PROJECT_SECTORS,
  categoryLabel,
  validateComplaint,
  type ComplaintInput,
  type FieldErrors,
} from '../../../shared/complaints';
import { ApiError, apiForm, formatBytes } from './api';
import { Field, NotOfficialBanner, btnPrimary, btnSecondary, cardCls, inputCls, inputErrCls } from './ui';

export interface SubmitResult {
  ticket: string;
  accessCode: string;
  createdAt: string;
  status: string;
  recommendations: { channel: { id: string; name: string; url: string | null; scope: string }; reason: string; primary: boolean; mode: string }[];
  evidenceNames: string[];
}

const STEPS = ['Informasi Proyek', 'Kategori', 'Detail Kejadian', 'Bukti Pendukung', 'Identitas Pelapor', 'Persetujuan', 'Tinjau dan Kirim'];

interface PendingFile {
  file: File;
  kind: string;
  error?: string;
}

function emptyInput(project?: CarbonProject): ComplaintInput {
  return {
    project: {
      projectId: project?.id,
      name: project?.projectName ?? '',
      registryNo: project?.referenceCode ?? '',
      sector: project?.category ?? '',
      location: project?.villageLocation ?? '',
      developer: project?.companyName ?? '',
    },
    category: '' as any,
    categoryOther: '',
    viaExchange: false,
    involvesOfficial: false,
    incident: { date: '', location: '', partiesInvolved: '', chronology: '', impact: '', expectedAction: '' },
    reporter: { identityMode: 'confidential', name: '', contact: '', organization: '' },
    consents: { dataProcessing: false, goodFaith: false, confidentialityUnderstood: false, dataUseForHandling: false },
  };
}

function checkFile(file: File): string | undefined {
  const okExt = /\.(jpe?g|png|webp|pdf|mp4)$/i.test(file.name);
  if (!okExt) return 'Jenis berkas tidak didukung.';
  const limit = /\.mp4$/i.test(file.name) ? EVIDENCE_RULES.maxVideoBytes : EVIDENCE_RULES.maxFileBytes;
  if (file.size > limit) return `Melebihi batas ${formatBytes(limit)}.`;
  return undefined;
}

export const ComplaintForm: React.FC<{
  projects: CarbonProject[];
  initialProjectId?: string | null;
  onSubmitted: (result: SubmitResult, input: ComplaintInput) => void;
}> = ({ projects, initialProjectId, onSubmitted }) => {
  const initialProject = projects.find((p) => p.id === initialProjectId);
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<ComplaintInput>(() => emptyInput(initialProject));
  const [projectMode, setProjectMode] = useState<'list' | 'manual'>(initialProject || projects.length ? 'list' : 'manual');
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const startedAt = useRef(Date.now());
  const topRef = useRef<HTMLDivElement>(null);

  const set = (path: string, value: unknown) => {
    setInput((prev) => {
      const next: any = structuredClone(prev);
      const keys = path.split('.');
      let obj = next;
      for (let i = 0; i < keys.length - 1; i++) obj = obj[keys[i]];
      obj[keys[keys.length - 1]] = value;
      return next;
    });
    if (errors[path]) setErrors((e) => ({ ...e, [path]: '' }));
  };

  const err = (k: string) => errors[k] || undefined;
  const cls = (k: string) => `${inputCls} ${errors[k] ? inputErrCls : ''}`;
  const aria = (k: string) => ({ 'aria-invalid': !!errors[k], 'aria-describedby': errors[k] ? `${k}-error` : undefined });

  const selectProject = (id: string) => {
    const p = projects.find((x) => x.id === id);
    setInput((prev) => ({ ...prev, project: emptyInput(p).project }));
    setErrors({});
  };

  const scrollTop = () => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const validateStep = (s: number): boolean => {
    let e: FieldErrors = {};
    if (s === 3) {
      if (files.length > EVIDENCE_RULES.maxFiles) e.evidence = `Maksimal ${EVIDENCE_RULES.maxFiles} berkas.`;
      if (files.some((f) => f.error)) e.evidence = 'Hapus berkas yang ditandai tidak valid.';
    } else if (s < 6) {
      e = validateComplaint(input, s);
    }
    const clean = Object.fromEntries(Object.entries(e).filter(([, v]) => v));
    setErrors(clean);
    return Object.keys(clean).length === 0;
  };

  const next = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
    scrollTop();
  };
  const back = () => {
    setStep((s) => Math.max(0, s - 1));
    scrollTop();
  };

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list).map((file) => ({
      file,
      kind: file.type.startsWith('image/') ? 'photo' : file.type === 'video/mp4' ? 'video' : 'document',
      error: checkFile(file),
    }));
    setFiles((prev) => [...prev, ...incoming].slice(0, EVIDENCE_RULES.maxFiles));
    if (files.length + incoming.length > EVIDENCE_RULES.maxFiles) setErrors((e) => ({ ...e, evidence: `Hanya ${EVIDENCE_RULES.maxFiles} berkas pertama yang disertakan.` }));
  };

  const submit = async () => {
    const all = validateComplaint(input);
    if (Object.keys(all).length) {
      setErrors(all);
      const firstStep = Object.keys(all)[0].startsWith('project') ? 0 : Object.keys(all)[0].startsWith('categor') ? 1 : Object.keys(all)[0].startsWith('incident') ? 2 : Object.keys(all)[0].startsWith('reporter') ? 4 : 5;
      setStep(firstStep);
      scrollTop();
      return;
    }
    setSubmitting(true);
    setServerError(null);
    try {
      const fd = new FormData();
      const payload: ComplaintInput =
        input.reporter.identityMode === 'anonymous' ? { ...input, reporter: { identityMode: 'anonymous' } } : input;
      fd.append('payload', JSON.stringify(payload));
      fd.append('startedAt', String(startedAt.current));
      fd.append('website', honeypot);
      fd.append('evidenceKinds', JSON.stringify(files.map((f) => f.kind)));
      files.forEach((f) => fd.append('evidence', f.file));
      const result = await apiForm<SubmitResult>('/api/complaints', fd);
      onSubmitted(result, payload);
    } catch (e) {
      if (e instanceof ApiError) {
        setServerError(e.message);
        if (e.fieldErrors) setErrors(e.fieldErrors);
      } else setServerError('Tidak dapat terhubung ke server. Periksa koneksi Anda dan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const progressPct = useMemo(() => Math.round((step / (STEPS.length - 1)) * 100), [step]);

  return (
    <div ref={topRef} className={`${cardCls} p-5 sm:p-8 scroll-mt-28`}>
      {/* Stepper */}
      <div className="mb-7">
        <div className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-600 mb-2">
          <span>
            Langkah {step + 1} dari {STEPS.length} <span aria-hidden="true" className="text-slate-300">|</span> <span className="text-brand-700">{STEPS[step]}</span>
          </span>
          <span className="tabular-nums text-slate-500">{progressPct}%</span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-label="Kemajuan pengisian formulir" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-brand-600 transition-all" style={{ width: `${Math.max(4, progressPct)}%` }} />
        </div>
        <ol className="hidden md:grid grid-cols-7 mt-4 gap-1" aria-label="Tahapan formulir">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? 'step' : undefined} className="flex flex-col items-center text-center gap-1.5">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  i === step ? 'bg-brand-700 text-white' : i < step ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {i < step ? '✓' : i + 1}
              </span>
              <span className={`text-xs leading-tight font-semibold ${i === step ? 'text-brand-800' : i < step ? 'text-slate-700' : 'text-slate-500'}`}>
                {s}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* Honeypot anti-spam: disembunyikan dari pengguna, diisi bot */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label htmlFor="cip-website">Jangan isi kolom ini</label>
        <input id="cip-website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>

      {step === 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-slate-800">Informasi proyek</h3>
          {projects.length > 0 && (
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cara mengisi proyek">
              {(['list', 'manual'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={projectMode === m}
                  onClick={() => {
                    setProjectMode(m);
                    if (m === 'manual') setInput((prev) => ({ ...prev, project: { ...emptyInput().project } }));
                  }}
                  className={`px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer ${projectMode === m ? 'border-[#146C38] bg-emerald-50 text-[#146C38]' : 'border-slate-300 text-slate-600'}`}
                >
                  {m === 'list' ? 'Pilih dari daftar proyek di dasbor' : 'Proyek tidak ada di daftar'}
                </button>
              ))}
            </div>
          )}
          {projectMode === 'list' && (
            <Field id="project-select" label="Proyek di dasbor" required error={err('project.name')}>
              <select id="project-select" className={cls('project.name')} value={input.project.projectId || ''} onChange={(e) => selectProject(e.target.value)}>
                <option value="">— Pilih proyek —</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectName} {p.referenceCode ? `(${p.referenceCode})` : ''}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="project-name" label="Nama proyek karbon" required error={projectMode === 'manual' ? err('project.name') : undefined}>
              <input id="project-name" className={cls('project.name')} value={input.project.name} onChange={(e) => set('project.name', e.target.value)} readOnly={projectMode === 'list'} {...aria('project.name')} />
            </Field>
            <Field id="project-registry" label="Project ID / No. registrasi SRUK" error={err('project.registryNo')} hint="Lihat di profil proyek atau dokumen proyek, bila ada.">
              <input id="project-registry" className={cls('project.registryNo')} value={input.project.registryNo} onChange={(e) => set('project.registryNo', e.target.value)} {...aria('project.registryNo')} />
            </Field>
            <Field id="project-sector" label="Sektor proyek" required error={err('project.sector')}>
              <select id="project-sector" className={cls('project.sector')} value={input.project.sector} onChange={(e) => set('project.sector', e.target.value)} {...aria('project.sector')}>
                <option value="">— Pilih sektor —</option>
                {PROJECT_SECTORS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="project-location" label="Lokasi proyek (desa/kabupaten/provinsi)" required error={err('project.location')}>
              <input id="project-location" className={cls('project.location')} value={input.project.location} onChange={(e) => set('project.location', e.target.value)} {...aria('project.location')} />
            </Field>
            <Field id="project-developer" label="Nama pengembang (jika diketahui)" error={err('project.developer')}>
              <input id="project-developer" className={cls('project.developer')} value={input.project.developer} onChange={(e) => set('project.developer', e.target.value)} />
            </Field>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-slate-800">Kategori pengaduan</h3>
          <fieldset>
            <legend className="text-xs text-slate-500 mb-3">Pilih satu kategori yang paling sesuai. Petugas dapat menyesuaikannya saat telaah.</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COMPLAINT_CATEGORIES.map((c) => (
                <label
                  key={c.id}
                  className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 cursor-pointer transition ${input.category === c.id ? 'border-[#146C38] bg-emerald-50/60' : 'border-slate-200 hover:border-slate-300'}`}
                >
                  <input type="radio" name="category" value={c.id} checked={input.category === c.id} onChange={() => set('category', c.id)} className="mt-0.5 accent-[#146C38]" />
                  <span>
                    <span className="block text-sm font-semibold text-slate-800">{c.label}</span>
                    <span className="block text-xs text-slate-500">Tahap: {c.stage}</span>
                  </span>
                </label>
              ))}
            </div>
            {err('category') && <p role="alert" className="mt-2 text-xs font-medium text-rose-600">{err('category')}</p>}
          </fieldset>
          {input.category === 'other' && (
            <Field id="category-other" label="Jelaskan kategori lainnya" required error={err('categoryOther')}>
              <input id="category-other" className={cls('categoryOther')} value={input.categoryOther} onChange={(e) => set('categoryOther', e.target.value)} {...aria('categoryOther')} />
            </Field>
          )}
          {input.category === 'retaliation' && (
            <div className="flex gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>Jika Anda berada dalam bahaya langsung, segera hubungi kepolisian setempat (110). Laporan ini akan diberi prioritas tinggi oleh petugas.</p>
            </div>
          )}
          <div className="space-y-2 pt-2">
            <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input type="checkbox" className="mt-1 accent-[#146C38]" checked={!!input.viaExchange} onChange={(e) => set('viaExchange', e.target.checked)} />
              <span>Persoalan terkait transaksi unit karbon <strong>melalui bursa karbon</strong> (kewenangan pengawasan OJK).</span>
            </label>
            <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input type="checkbox" className="mt-1 accent-[#146C38]" checked={!!input.involvesOfficial} onChange={(e) => set('involvesOfficial', e.target.checked)} />
              <span>Diduga melibatkan <strong>pejabat atau penyelenggara negara</strong>.</span>
            </label>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-slate-800">Detail kejadian</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="incident-date" label="Waktu kejadian" required error={err('incident.date')} hint="Perkiraan tanggal jika tidak tahu pasti.">
              <input id="incident-date" type="date" max={new Date().toISOString().slice(0, 10)} className={cls('incident.date')} value={input.incident.date} onChange={(e) => set('incident.date', e.target.value)} {...aria('incident.date')} />
            </Field>
            <Field id="incident-location" label="Lokasi kejadian" required error={err('incident.location')}>
              <input id="incident-location" className={cls('incident.location')} value={input.incident.location} onChange={(e) => set('incident.location', e.target.value)} {...aria('incident.location')} />
            </Field>
          </div>
          <Field id="incident-parties" label="Pihak yang terlibat" error={err('incident.partiesInvolved')} hint="Sebutkan peran/lembaga. Hindari menuduh individu tanpa dasar.">
            <input id="incident-parties" className={cls('incident.partiesInvolved')} value={input.incident.partiesInvolved} onChange={(e) => set('incident.partiesInvolved', e.target.value)} />
          </Field>
          <Field id="incident-chronology" label="Kronologi lengkap" required error={err('incident.chronology')} hint={`Urutkan apa yang terjadi, kapan, dan di mana. ${input.incident.chronology.length}/5000 karakter (min. 50).`}>
            <textarea id="incident-chronology" rows={6} className={cls('incident.chronology')} value={input.incident.chronology} onChange={(e) => set('incident.chronology', e.target.value)} maxLength={5000} {...aria('incident.chronology')} />
          </Field>
          <Field id="incident-impact" label="Dampak yang dialami" required error={err('incident.impact')}>
            <textarea id="incident-impact" rows={3} className={cls('incident.impact')} value={input.incident.impact} onChange={(e) => set('incident.impact', e.target.value)} maxLength={5000} {...aria('incident.impact')} />
          </Field>
          <Field id="incident-expected" label="Harapan atau tindak lanjut yang diminta" required error={err('incident.expectedAction')}>
            <textarea id="incident-expected" rows={3} className={cls('incident.expectedAction')} value={input.incident.expectedAction} onChange={(e) => set('incident.expectedAction', e.target.value)} maxLength={1000} {...aria('incident.expectedAction')} />
          </Field>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-slate-800">Bukti pendukung</h3>
          <p className="text-xs text-slate-500">
            Opsional, tetapi sangat membantu penelaahan. Format: JPG, PNG, WEBP, PDF, MP4. Maksimal {EVIDENCE_RULES.maxFiles} berkas, {formatBytes(EVIDENCE_RULES.maxFileBytes)} per berkas (video {formatBytes(EVIDENCE_RULES.maxVideoBytes)}).
            Berkas diperiksa jenisnya di server, disimpan terenkripsi, dan hanya dapat dibuka petugas berwenang. Metadata lokasi (EXIF) pada foto JPG dihapus otomatis.
          </p>
          <label htmlFor="evidence-input" className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#146C38] bg-slate-50/60 px-4 py-8 text-center cursor-pointer transition">
            <Paperclip className="w-6 h-6 text-[#146C38]" />
            <span className="text-sm font-semibold text-slate-700">Klik untuk memilih berkas</span>
            <span className="text-xs text-slate-500">Foto, video, dokumen PDF, bukti transaksi, atau perjanjian</span>
            <input id="evidence-input" type="file" multiple accept={EVIDENCE_RULES.acceptAttr} className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
          </label>
          {err('evidence') && <p role="alert" className="text-xs font-medium text-rose-600">{err('evidence')}</p>}
          {files.length > 0 && (
            <ul className="space-y-2">
              {files.map((f, i) => {
                const Icon = f.file.type.startsWith('image/') ? ImageIcon : f.file.type === 'video/mp4' ? Video : FileText;
                return (
                  <li key={i} className={`flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5 ${f.error ? 'border-rose-300 bg-rose-50' : 'border-slate-200'}`}>
                    <Icon className="w-4 h-4 text-slate-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-800 truncate">{f.file.name}</div>
                      <div className="text-xs text-slate-500">{formatBytes(f.file.size)} {f.error && <span className="text-rose-600 font-semibold">· {f.error}</span>}</div>
                    </div>
                    <select
                      aria-label={`Jenis bukti untuk ${f.file.name}`}
                      className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      value={f.kind}
                      onChange={(e) => setFiles((prev) => prev.map((x, j) => (j === i ? { ...x, kind: e.target.value } : x)))}
                    >
                      {EVIDENCE_KINDS.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                    <button type="button" onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" aria-label={`Hapus ${f.file.name}`}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-slate-800">Identitas pelapor</h3>
          <fieldset className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <legend className="sr-only">Pilihan identitas</legend>
            {IDENTITY_MODES.map((m) => (
              <label key={m.id} className={`rounded-xl border px-3.5 py-3 cursor-pointer transition ${input.reporter.identityMode === m.id ? 'border-[#146C38] bg-emerald-50/60' : 'border-slate-200 hover:border-slate-300'}`}>
                <span className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <input type="radio" name="identityMode" checked={input.reporter.identityMode === m.id} onChange={() => set('reporter.identityMode', m.id)} className="accent-[#146C38]" />
                  {m.label}
                </span>
                <span className="block mt-1 text-xs text-slate-500 leading-snug">{m.desc}</span>
              </label>
            ))}
          </fieldset>
          {input.reporter.identityMode === 'anonymous' ? (
            <div className="flex gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                <strong>Perhatian:</strong> laporan anonim tetap diterima, tetapi petugas <strong>tidak dapat menghubungi Anda</strong> untuk klarifikasi atau meminta bukti tambahan. Hal ini dapat
                membatasi atau menghentikan tindak lanjut. Simpan nomor tiket dan kode akses untuk memantau status.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="reporter-name" label="Nama" required error={err('reporter.name')}>
                <input id="reporter-name" autoComplete="name" className={cls('reporter.name')} value={input.reporter.name} onChange={(e) => set('reporter.name', e.target.value)} {...aria('reporter.name')} />
              </Field>
              <Field id="reporter-contact" label="Email atau nomor kontak" required error={err('reporter.contact')} hint="Dipakai untuk klarifikasi dan notifikasi status.">
                <input id="reporter-contact" autoComplete="email" className={cls('reporter.contact')} value={input.reporter.contact} onChange={(e) => set('reporter.contact', e.target.value)} {...aria('reporter.contact')} />
              </Field>
              <Field id="reporter-org" label="Organisasi / kelompok" error={err('reporter.organization')}>
                <input id="reporter-org" className={cls('reporter.organization')} value={input.reporter.organization} onChange={(e) => set('reporter.organization', e.target.value)} />
              </Field>
            </div>
          )}
          <p className="flex items-start gap-2 text-xs text-slate-500">
            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            Identitas dan kontak disimpan terenkripsi dan <strong>tidak pernah ditampilkan di halaman publik</strong>. Setiap akses petugas terhadap identitas Anda tercatat di audit log.
          </p>
        </div>
      )}

      {step === 5 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-slate-800">Persetujuan dan pemberitahuan pemrosesan data</h3>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 space-y-2 leading-relaxed">
            <p><strong>Data apa yang kami proses?</strong> Informasi proyek, isi laporan, berkas bukti, serta nama dan kontak Anda (kecuali anonim).</p>
            <p><strong>Untuk apa?</strong> Hanya untuk menelaah, menindaklanjuti, merujuk ke instansi berwenang, dan menyusun statistik agregat tanpa identitas.</p>
            <p><strong>Siapa yang dapat melihat?</strong> Identitas, kontak, kronologi, dan bukti hanya dapat diakses Complaint Officer dan Regulator/Auditor berwenang. Komite manfaat proyek hanya melihat status dan tindakan korektif. Publik hanya melihat statistik agregat.</p>
            <p><strong>Hak Anda</strong> sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi: meminta informasi, akses, perbaikan, dan penghapusan data, serta menarik persetujuan, dengan menghubungi pengelola portal dan menyebutkan nomor tiket. Penarikan persetujuan dapat menghentikan penanganan.</p>
            <p><strong>Penyimpanan:</strong> data disimpan terenkripsi selama penanganan dan masa retensi yang ditetapkan pengelola, lalu dihapus atau dianonimkan.</p>
          </div>
          {(
            [
              ['dataProcessing', 'Saya menyetujui pemrosesan data pribadi saya sebagaimana dijelaskan di atas.'],
              ['goodFaith', 'Saya menyatakan laporan ini disampaikan dengan itikad baik dan sesuai dengan yang saya ketahui. Saya memahami bahwa laporan palsu yang disengaja dapat menimbulkan konsekuensi hukum.'],
              ['confidentialityUnderstood', 'Saya memahami bahwa identitas saya dirahasiakan dari publik, tetapi dapat diakses petugas berwenang dan dapat diminta instansi penegak hukum sesuai ketentuan peraturan perundang-undangan.'],
              ['dataUseForHandling', 'Saya menyetujui penggunaan data laporan untuk penanganan pengaduan, termasuk rujukan ke instansi berwenang, sesuai ketentuan.'],
            ] as const
          ).map(([key, text]) => (
            <div key={key}>
              <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" className="mt-1 accent-[#146C38]" checked={(input.consents as any)[key]} onChange={(e) => set(`consents.${key}`, e.target.checked)} />
                <span>{text}</span>
              </label>
              {err(`consents.${key}`) && <p role="alert" className="ml-6 mt-1 text-xs font-medium text-rose-600">{err(`consents.${key}`)}</p>}
            </div>
          ))}
        </div>
      )}

      {step === 6 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-slate-800">Tinjau laporan Anda</h3>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            {(
              [
                ['Proyek', `${input.project.name}${input.project.registryNo ? ` (${input.project.registryNo})` : ''}`],
                ['Sektor & lokasi', `${input.project.sector} · ${input.project.location}`],
                ['Kategori', categoryLabel(input.category) + (input.category === 'other' ? ` — ${input.categoryOther}` : '')],
                ['Waktu & lokasi kejadian', `${input.incident.date} · ${input.incident.location}`],
                ['Bukti', files.length ? `${files.length} berkas` : 'Tidak ada'],
                ['Identitas', IDENTITY_MODES.find((m) => m.id === input.reporter.identityMode)?.label ?? ''],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{k}</dt>
                <dd className="text-slate-800 break-words">{v}</dd>
              </div>
            ))}
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Kronologi</dt>
              <dd className="text-slate-700 whitespace-pre-wrap text-xs max-h-40 overflow-auto rounded-lg bg-slate-50 p-3">{input.incident.chronology}</dd>
            </div>
          </dl>
          <NotOfficialBanner />
          {serverError && (
            <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {serverError}
            </div>
          )}
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        <button type="button" onClick={back} disabled={step === 0 || submitting} className={btnSecondary}>
          <ArrowLeft className="w-4 h-4" /> Kembali
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" onClick={next} className={btnPrimary}>
            Lanjut <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button type="button" onClick={submit} disabled={submitting} className={btnPrimary}>
            {submitting ? 'Mengirim…' : (<><Send className="w-4 h-4" /> Kirim Pengaduan</>)}
          </button>
        )}
      </div>
    </div>
  );
};
