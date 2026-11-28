/**
 * VERSI DEMO STATIS (GitHub Pages).
 *
 * GitHub Pages hanya menyajikan berkas statis, sehingga server Express tidak ikut berjalan.
 * Modul ini meniru endpoint /api/* langsung di peramban dan menyimpan data di localStorage
 * milik pengunjung. Tidak ada data yang dikirim ke server mana pun, tidak ada integrasi
 * dengan instansi pemerintah, dan tidak ada kredensial. Aktif hanya bila build memakai
 * VITE_STATIC_DEMO=true. Versi lengkap tetap memakai server (npm run dev / npm start).
 */
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  EVIDENCE_KINDS,
  EVIDENCE_RULES,
  OFFICIAL_CHANNELS,
  PRIORITIES,
  STATUS_IDS,
  can,
  categoryLabel,
  isAllowedTransition,
  recommendChannels,
  statusInfo,
  validateComplaint,
  type ChannelId,
  type ComplaintInput,
  type ComplaintStatusId,
  type Permission,
  type PriorityId,
  type PublicStats,
  type PublicTrackingView,
} from '../../shared/complaints';
import { PROJECT_LIMITS, isValidProjectId, sanitizeProject } from '../../shared/projects';
import { normalizeIntegrityStatus, type CarbonProject } from '../utils/carbonCalc';
import seedProject from './seedProject.json';

const STORE_KEY = 'ecotrace-static-demo-v1';
const SESSION_PREFIX = 'demo.';

type Role = 'officer' | 'committee' | 'regulator';
interface Claims {
  sub: string;
  name: string;
  role: Role;
  projectIds?: string[];
}

const DEMO_ROLES: { username: string; name: string; role: Role; label: string; projectIds?: string[] }[] = [
  { username: 'petugas', name: 'Petugas Pengaduan (Demo)', role: 'officer', label: 'Petugas Pengaduan' },
  { username: 'komite', name: 'Komite Manfaat Proyek (Demo)', role: 'committee', label: 'Komite Manfaat Proyek', projectIds: ['*'] },
  { username: 'regulator', name: 'Regulator/Auditor (Demo)', role: 'regulator', label: 'Regulator / Auditor' },
];

interface Evidence {
  id: string;
  purpose: 'evidence' | 'resolution';
  kind: string;
  name: string;
  mime: string;
  size: number;
  sha256: string;
  scan: 'not_scanned';
  uploadedAt: string;
  uploadedBy: string;
  dataUrl?: string;
}

interface Complaint {
  id: string;
  ticket: string;
  accessCode: string;
  createdAt: string;
  updatedAt: string;
  status: ComplaintStatusId;
  priority: PriorityId;
  suggestedPriority: PriorityId;
  riskFlags: string[];
  assignedChannels: ChannelId[];
  assignedUnit?: string;
  project: { projectId?: string; name: string; registryNo?: string; sector: string; location: string; developer?: string };
  category: ComplaintInput['category'];
  categoryOther?: string;
  viaExchange: boolean;
  involvesOfficial: boolean;
  incident: { date: string; location: string; partiesInvolved?: string; chronology: string; impact: string; expectedAction: string };
  incidentDate: string;
  identityMode: ComplaintInput['reporter']['identityMode'];
  reporter: { name?: string; contact?: string; organization?: string } | null;
  evidence: Evidence[];
  notes: { id: string; at: string; by: string; byName: string; role: string; type: 'follow_up' | 'finding' | 'committee'; visibility: 'internal' | 'public'; text: string }[];
  referrals: { id: string; channel: ChannelId; at: string; by: string; mode: 'link-out'; officialReference?: string; note?: string }[];
  timeline: { status: ComplaintStatusId; at: string; by: string; publicNote?: string }[];
  correctiveSummary?: string;
  resolutionSummary?: string;
}

interface AuditEntry {
  seq: number;
  at: string;
  actor: string;
  role: string;
  action: string;
  complaintId?: string;
  ticket?: string;
  detail?: Record<string, unknown>;
  prevHash: string;
  hash: string;
}

interface DemoDb {
  projects: CarbonProject[];
  complaints: Complaint[];
  audit: AuditEntry[];
  sessions: Record<string, Claims>;
}

// ---------------------------------------------------------------------------
// Penyimpanan
// ---------------------------------------------------------------------------
let db: DemoDb;

function load(): DemoDb {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDb;
      if (Array.isArray(parsed.projects) && Array.isArray(parsed.complaints)) return { ...parsed, audit: parsed.audit ?? [], sessions: parsed.sessions ?? {} };
    }
  } catch {
    /* data rusak: mulai ulang dengan data contoh */
  }
  return seed();
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
  } catch {
    // Penyimpanan penuh (biasanya karena lampiran besar): simpan tanpa isi berkas.
    for (const c of db.complaints) for (const e of c.evidence) delete e.dataUrl;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(db));
    } catch {
      /* abaikan */
    }
  }
}

export function resetDemoData() {
  localStorage.removeItem(STORE_KEY);
  localStorage.removeItem('ecotrace-draft-project-v2');
  localStorage.removeItem('ecotrace-wizard-state-v1');
  sessionStorage.removeItem('cip_staff_token');
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randomFrom(n: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}
function uuid() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${randomFrom(12)}`;
}
function newTicket(now = new Date()) {
  return `CIP-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${randomFrom(6)}`;
}

/** Hash sederhana sinkron (FNV-1a 64-bit) untuk rantai audit demo. Server asli memakai SHA-256. */
function fnv(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0xcbf29ce4;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x01000193 ^ i) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).repeat(4);
}

function audit(e: Omit<AuditEntry, 'seq' | 'at' | 'prevHash' | 'hash'>, at = new Date().toISOString()) {
  const last = db.audit[db.audit.length - 1];
  const entry = { seq: (last?.seq ?? 0) + 1, at, ...e, prevHash: last?.hash ?? 'GENESIS' };
  db.audit.push({ ...entry, hash: fnv(JSON.stringify(entry)) });
}

function verifyAudit() {
  let prev = 'GENESIS';
  for (const r of db.audit) {
    const { hash, ...rest } = r;
    if (r.prevHash !== prev || fnv(JSON.stringify(rest)) !== hash) return { ok: false, brokenAt: r.seq, count: db.audit.length };
    prev = hash;
  }
  return { ok: true, count: db.audit.length };
}

// ---------------------------------------------------------------------------
// Data contoh
// ---------------------------------------------------------------------------
function seed(): DemoDb {
  db = { projects: [], complaints: [], audit: [], sessions: {} };
  const p = sanitizeProject(seedProject, 'publish').project ?? (seedProject as unknown as CarbonProject);
  p.integrityStatus = 'lolos';
  db.projects.push(p);

  const day = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
  const base = {
    project: { projectId: p.id, name: p.projectName, sector: p.category || 'Hutan & Gambut', location: p.villageLocation || '' },
    viaExchange: false,
    involvesOfficial: false,
    notes: [],
    referrals: [],
    evidence: [],
    assignedChannels: [] as ChannelId[],
  };
  const c1: Complaint = {
    ...base,
    id: uuid(),
    ticket: newTicket(new Date(day(6))),
    accessCode: randomFrom(8),
    createdAt: day(6),
    updatedAt: day(4),
    status: 'initial_review',
    priority: 'medium',
    suggestedPriority: 'medium',
    riskFlags: [],
    category: 'benefit_delay',
    incident: {
      date: day(20).slice(0, 10),
      location: 'Balai Desa Sungai Asam',
      chronology: 'Contoh laporan demo. Dana bagi hasil semester pertama belum diterima kelompok tani sesuai jadwal dalam kesepakatan manfaat.',
      impact: 'Kegiatan patroli gambut warga tertunda.',
      expectedAction: 'Pemeriksaan jadwal dan bukti penyaluran dana.',
    },
    incidentDate: day(20).slice(0, 10),
    identityMode: 'anonymous',
    reporter: null,
    timeline: [
      { status: 'submitted', at: day(6), by: 'reporter', publicNote: 'Laporan diterima sistem.' },
      { status: 'initial_review', at: day(4), by: 'petugas-demo', publicNote: statusInfo('initial_review').desc },
    ],
  };
  const c2: Complaint = {
    ...base,
    id: uuid(),
    ticket: newTicket(new Date(day(15))),
    accessCode: randomFrom(8),
    createdAt: day(15),
    updatedAt: day(2),
    status: 'closed',
    priority: 'high',
    suggestedPriority: 'high',
    riskFlags: ['Risiko integritas unit/verifikasi'],
    category: 'mrv_data',
    incident: {
      date: day(30).slice(0, 10),
      location: 'Blok restorasi utara',
      chronology: 'Contoh laporan demo. Jumlah sekat kanal di lapangan berbeda dengan angka pada laporan pemantauan.',
      impact: 'Klaim penyerapan karbon berpotensi lebih tinggi dari kondisi lapangan.',
      expectedAction: 'Pemeriksaan lapangan bersama komite desa.',
    },
    incidentDate: day(30).slice(0, 10),
    identityMode: 'anonymous',
    reporter: null,
    correctiveSummary: 'Pengembang memperbarui laporan pemantauan dan menambah titik pemeriksaan lapangan bersama komite desa.',
    resolutionSummary: 'Selisih data terkonfirmasi dan sudah dikoreksi.',
    timeline: [
      { status: 'submitted', at: day(15), by: 'reporter', publicNote: 'Laporan diterima sistem.' },
      { status: 'initial_review', at: day(13), by: 'petugas-demo', publicNote: statusInfo('initial_review').desc },
      { status: 'closed', at: day(2), by: 'petugas-demo', publicNote: statusInfo('closed').desc },
    ],
  };
  db.complaints.push(c1, c2);
  audit({ actor: 'system', role: 'system', action: 'demo.seeded', detail: { projects: 1, complaints: 2 } });
  save();
  return db;
}

// ---------------------------------------------------------------------------
// Utilitas HTTP
// ---------------------------------------------------------------------------
function json(status: number, body?: unknown, headers: Record<string, string> = {}) {
  if (status === 204) return new Response(null, { status });
  return new Response(JSON.stringify(body ?? {}), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}
function fail(status: number, error: string, fieldErrors?: Record<string, string>) {
  return json(status, { error, fieldErrors });
}
function clean(v: unknown, max = 5000): string {
  return typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max) : '';
}
const delay = () => new Promise((r) => setTimeout(r, 120));

function integrationStatus() {
  return (Object.keys(OFFICIAL_CHANNELS) as ChannelId[]).map((id) => ({
    id,
    name: OFFICIAL_CHANNELS[id].name,
    url: OFFICIAL_CHANNELS[id].url,
    mode: 'link-out' as const,
    label: 'Belum terintegrasi — pengaduan perlu diajukan sendiri melalui kanal resmi',
  }));
}

function suggestPriority(input: ComplaintInput, hasEvidence: boolean): { priority: PriorityId; flags: string[] } {
  const flags: string[] = [];
  let score = 0;
  if (input.category === 'retaliation') {
    score += 4;
    flags.push('Risiko keselamatan pelapor');
  }
  if (input.category === 'corruption') {
    score += 3;
    flags.push('Dugaan korupsi');
  }
  if (['double_counting', 'mrv_data', 'vvb_conflict'].includes(input.category)) {
    score += 2;
    flags.push('Risiko integritas unit/verifikasi');
  }
  if (['community_rights', 'env_social_impact'].includes(input.category)) {
    score += 2;
    flags.push('Dampak pada masyarakat/lingkungan');
  }
  if (['benefit_agreement', 'benefit_delay'].includes(input.category)) score += 1;
  if (input.viaExchange) {
    score += 1;
    flags.push('Transaksi melalui bursa');
  }
  if (input.involvesOfficial) {
    score += 1;
    flags.push('Melibatkan penyelenggara negara');
  }
  if (hasEvidence) score += 1;
  const priority: PriorityId = score >= 5 ? 'critical' : score >= 3 ? 'high' : score >= 2 ? 'medium' : 'low';
  return { priority, flags };
}

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  try {
    const d = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return fnv(String(buf.byteLength));
  }
}

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

const MAX_STORED_BYTES = 700 * 1024; // isi berkas di atas batas ini tidak disimpan agar localStorage tidak penuh

async function processFiles(files: File[], kinds: string[], purpose: Evidence['purpose'], uploadedBy: string) {
  const records: Evidence[] = [];
  const errors: string[] = [];
  for (let idx = 0; idx < files.length; idx++) {
    const f = files[idx];
    const label = `Berkas "${clean(f.name, 80)}"`;
    const mime = f.type;
    if (!EVIDENCE_RULES.allowedMime.includes(mime as never)) {
      errors.push(`${label}: jenis berkas tidak diizinkan. Gunakan JPG, PNG, WEBP, PDF, atau MP4.`);
      continue;
    }
    const limit = mime === 'video/mp4' ? EVIDENCE_RULES.maxVideoBytes : EVIDENCE_RULES.maxFileBytes;
    if (f.size > limit) {
      errors.push(`${label}: melebihi batas ${Math.round(limit / 1024 / 1024)} MB.`);
      continue;
    }
    const buf = await f.arrayBuffer();
    const kind = EVIDENCE_KINDS.some((k) => k.id === kinds[idx]) ? kinds[idx] : mime.startsWith('image/') ? 'photo' : mime === 'video/mp4' ? 'video' : 'document';
    records.push({
      id: uuid(),
      purpose,
      kind,
      name: clean(f.name, 150) || 'berkas',
      mime,
      size: f.size,
      sha256: await sha256Hex(buf),
      scan: 'not_scanned',
      uploadedAt: new Date().toISOString(),
      uploadedBy,
      dataUrl: f.size <= MAX_STORED_BYTES ? await readDataUrl(f) : undefined,
    });
  }
  return { records, errors };
}

function publicTracking(c: Complaint): PublicTrackingView {
  return {
    ticket: c.ticket,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    status: c.status,
    category: c.category,
    projectName: c.project.name,
    projectRegistryNo: c.project.registryNo,
    referredTo: c.assignedChannels.map((ch) => OFFICIAL_CHANNELS[ch].name),
    timeline: c.timeline.map((t) => ({ status: t.status, at: t.at, publicNote: t.publicNote })),
    officialReferences: c.referrals
      .filter((r) => r.officialReference)
      .map((r) => ({ channel: OFFICIAL_CHANNELS[r.channel].name, reference: r.officialReference!, at: r.at })),
  };
}

function inScope(user: Claims, c: Complaint) {
  if (user.role !== 'committee') return true;
  if (user.projectIds?.includes('*')) return true;
  return !!c.project.projectId && !!user.projectIds?.includes(c.project.projectId);
}

function touch(c: Complaint) {
  c.updatedAt = new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
interface Req {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: () => Promise<any>;
  form: () => Promise<FormData>;
}

async function route(req: Req): Promise<Response> {
  const { method, path, query } = req;
  let m: RegExpMatchArray | null;

  // ---- Proyek ----
  if (path === '/api/projects' && method === 'GET') {
    const all = query.get('status') === 'all';
    return json(200, { projects: all ? db.projects : db.projects.filter((p) => p.publicationStatus !== 'draft') });
  }
  if ((m = path.match(/^\/api\/projects\/([^/]+)$/))) {
    const id = decodeURIComponent(m[1]);
    if (!isValidProjectId(id)) return fail(400, 'ID proyek tidak valid.');
    if (method === 'PUT') {
      const body = await req.body();
      const mode = body?.publicationStatus === 'draft' ? 'draft' : 'publish';
      const { project, errors } = sanitizeProject({ ...body, id }, mode);
      if (!project) return json(400, { error: 'Data proyek belum lengkap untuk dipublikasikan.', details: errors });
      const idx = db.projects.findIndex((p) => p.id === id);
      project.integrityStatus = idx >= 0 ? normalizeIntegrityStatus(db.projects[idx].integrityStatus) : 'menunggu';
      if (idx < 0 && db.projects.length >= PROJECT_LIMITS.maxProjects) {
        return fail(409, `Batas prototype ${PROJECT_LIMITS.maxProjects} proyek tercapai. Hapus proyek lama terlebih dahulu.`);
      }
      if (idx >= 0) db.projects.splice(idx, 1);
      db.projects.unshift(project);
      save();
      return json(idx >= 0 ? 200 : 201, { project });
    }
    if (method === 'DELETE') {
      const idx = db.projects.findIndex((p) => p.id === id);
      if (idx < 0) return fail(404, 'Proyek tidak ditemukan.');
      db.projects.splice(idx, 1);
      save();
      return json(204);
    }
  }

  // ---- Pengaduan publik ----
  if (path === '/api/complaints/meta' && method === 'GET') {
    return json(200, {
      integrations: integrationStatus(),
      evidenceRules: EVIDENCE_RULES,
      demoLogin: true,
      demoRoles: DEMO_ROLES.map((r) => ({ username: r.username, label: r.label })),
      notificationsConfigured: false,
    });
  }
  if (path === '/api/complaints' && method === 'POST') return submitComplaint(await req.form());
  if (path === '/api/complaints/track' && method === 'POST') {
    const body = await req.body();
    const ticket = clean(body?.ticket, 40).toUpperCase();
    const code = clean(body?.accessCode, 20).toUpperCase();
    const c = db.complaints.find((x) => x.ticket === ticket);
    if (!c || c.accessCode !== code) return fail(404, 'Nomor tiket atau kode akses tidak cocok.');
    return json(200, publicTracking(c));
  }
  if (path === '/api/complaints/stats' && method === 'GET') {
    const all = db.complaints;
    const total = all.length;
    const resolved = all.filter((c) => c.status === 'closed').length;
    const followedUp = all.filter((c) => STATUS_IDS.indexOf(c.status) >= STATUS_IDS.indexOf('initial_review')).length;
    const stats: PublicStats = {
      total,
      resolved,
      inProgress: total - resolved,
      followUpPct: total ? Math.round((followedUp / total) * 100) : 0,
      byCategory: COMPLAINT_CATEGORIES.map((cat) => ({ category: cat.id, label: cat.label, count: all.filter((c) => c.category === cat.id).length })),
      byStatus: COMPLAINT_STATUSES.map((s) => ({ status: s.id, label: s.labelId, count: all.filter((c) => c.status === s.id).length })),
      correctiveActions: all
        .filter((c) => c.correctiveSummary && (c.status === 'corrective_action' || c.status === 'closed'))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 10)
        .map((c) => ({ ticket: c.ticket, projectName: c.project.projectId ? c.project.name : 'Proyek di luar daftar dasbor', category: categoryLabel(c.category), summary: c.correctiveSummary!, at: c.updatedAt })),
      generatedAt: new Date().toISOString(),
    };
    return json(200, stats);
  }
  if (path === '/api/complaints/by-project' && method === 'GET') {
    const out: Record<string, { total: number; inProgress: number; resolved: number }> = {};
    for (const c of db.complaints) {
      if (!c.project.projectId) continue;
      const k = c.project.projectId;
      out[k] ??= { total: 0, inProgress: 0, resolved: 0 };
      out[k].total++;
      if (c.status === 'closed') out[k].resolved++;
      else out[k].inProgress++;
    }
    return json(200, out);
  }

  // ---- Petugas ----
  if (path === '/api/staff/login' && method === 'POST') {
    const body = await req.body();
    const username = clean(body?.username, 80).toLowerCase();
    const password = String(body?.password || '');
    const d = DEMO_ROLES.find((x) => x.username === username);
    if (!d || !password.trim()) {
      audit({ actor: username || 'unknown', role: 'unknown', action: 'auth.failed' });
      save();
      return fail(401, 'Nama pengguna atau kata sandi salah.');
    }
    const claims: Claims = { sub: `${d.username}-demo`, name: d.name, role: d.role, projectIds: d.projectIds };
    const token = SESSION_PREFIX + randomFrom(24);
    db.sessions[token] = claims;
    audit({ actor: claims.sub, role: claims.role, action: 'auth.login' });
    save();
    return json(200, { token, user: claims });
  }

  if (path.startsWith('/api/staff/')) {
    const auth = req.headers.get('Authorization') || '';
    const user = auth.startsWith('Bearer ') ? db.sessions[auth.slice(7)] : undefined;
    if (!user) return fail(401, 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.');
    const deny = (perm: Permission) => {
      if (can(user.role, perm)) return null;
      audit({ actor: user.sub, role: user.role, action: 'access.denied', detail: { perm, path } });
      save();
      return fail(403, 'Anda tidak memiliki akses untuk tindakan ini.');
    };
    const res = await staffRoute(req, user, deny);
    save();
    return res;
  }

  return fail(404, 'Endpoint tidak tersedia pada versi demo.');
}

async function submitComplaint(form: FormData): Promise<Response> {
  if (clean(form.get('website'))) return fail(400, 'Laporan tidak dapat diproses.');
  const startedAt = Number(form.get('startedAt'));
  if (!Number.isFinite(startedAt) || Date.now() - startedAt < 5000) {
    return fail(400, 'Form dikirim terlalu cepat. Mohon periksa kembali isian Anda.');
  }
  let input: ComplaintInput;
  try {
    input = JSON.parse(String(form.get('payload') || ''));
  } catch {
    return fail(400, 'Format data tidak valid.');
  }
  const fieldErrors = validateComplaint(input);
  if (Object.keys(fieldErrors).length) return fail(422, 'Periksa kembali isian yang ditandai.', fieldErrors);
  const files = form.getAll('evidence').filter((f): f is File => f instanceof File);
  if (files.length > EVIDENCE_RULES.maxFiles) return fail(400, `Maksimal ${EVIDENCE_RULES.maxFiles} berkas.`);
  let kinds: string[] = [];
  try {
    kinds = JSON.parse(String(form.get('evidenceKinds') || '[]'));
  } catch {
    kinds = [];
  }
  const { records: evidence, errors } = await processFiles(files, kinds, 'evidence', 'reporter');
  if (errors.length) return fail(422, errors.join(' '), { evidence: errors.join(' ') });

  const now = new Date().toISOString();
  let ticket = newTicket();
  while (db.complaints.some((c) => c.ticket === ticket)) ticket = newTicket();
  const accessCode = randomFrom(8);
  const anonymous = input.reporter.identityMode === 'anonymous';
  const { priority, flags } = suggestPriority(input, evidence.length > 0);
  const recs = recommendChannels({ category: input.category, sector: input.project.sector, viaExchange: !!input.viaExchange, involvesOfficial: !!input.involvesOfficial });
  const c: Complaint = {
    id: uuid(),
    ticket,
    accessCode,
    createdAt: now,
    updatedAt: now,
    status: 'submitted',
    priority,
    suggestedPriority: priority,
    riskFlags: flags,
    assignedChannels: [],
    project: {
      projectId: clean(input.project.projectId, 80) || undefined,
      name: clean(input.project.name, 200),
      registryNo: clean(input.project.registryNo, 60) || undefined,
      sector: clean(input.project.sector, 80),
      location: clean(input.project.location, 200),
      developer: clean(input.project.developer, 200) || undefined,
    },
    category: input.category,
    categoryOther: input.category === 'other' ? clean(input.categoryOther, 200) : undefined,
    viaExchange: !!input.viaExchange,
    involvesOfficial: !!input.involvesOfficial,
    incident: {
      date: clean(input.incident.date, 10),
      location: clean(input.incident.location, 200),
      partiesInvolved: clean(input.incident.partiesInvolved, 500) || undefined,
      chronology: clean(input.incident.chronology),
      impact: clean(input.incident.impact),
      expectedAction: clean(input.incident.expectedAction, 1000),
    },
    incidentDate: clean(input.incident.date, 10),
    identityMode: input.reporter.identityMode,
    reporter: anonymous
      ? null
      : { name: clean(input.reporter.name, 120), contact: clean(input.reporter.contact, 120), organization: clean(input.reporter.organization, 200) || undefined },
    evidence,
    notes: [],
    referrals: [],
    timeline: [{ status: 'submitted', at: now, by: 'reporter', publicNote: 'Laporan diterima sistem.' }],
  };
  db.complaints.push(c);
  audit({ actor: 'reporter', role: 'public', action: 'complaint.submitted', complaintId: c.id, ticket, detail: { category: c.category, evidenceCount: evidence.length, identityMode: c.identityMode } });
  save();
  return json(201, {
    ticket,
    accessCode,
    createdAt: now,
    status: c.status,
    recommendations: recs.map((r) => ({ channel: r.channel, reason: r.reason, primary: r.primary, mode: 'link-out' })),
    evidenceNames: evidence.map((e) => e.name),
  });
}

async function staffRoute(req: Req, user: Claims, deny: (p: Permission) => Response | null): Promise<Response> {
  const { method, path, query } = req;
  let m: RegExpMatchArray | null;
  const role = user.role;

  if (path === '/api/staff/me' && method === 'GET') return json(200, user);

  if (path === '/api/staff/complaints' && method === 'GET') {
    const d = deny('viewList');
    if (d) return d;
    const q = clean(query.get('q'), 100).toLowerCase();
    const category = clean(query.get('category'), 40);
    const status = clean(query.get('status'), 40);
    const priority = clean(query.get('priority'), 20);
    const from = clean(query.get('from'), 10);
    const to = clean(query.get('to'), 10);
    const rows = db.complaints
      .filter((c) => inScope(user, c))
      .filter((c) => !category || c.category === category)
      .filter((c) => !status || c.status === status)
      .filter((c) => !priority || c.priority === priority)
      .filter((c) => !from || c.createdAt.slice(0, 10) >= from)
      .filter((c) => !to || c.createdAt.slice(0, 10) <= to)
      .filter((c) => !q || [c.ticket, c.project.name, c.project.registryNo, c.project.projectId, c.project.location].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((c) => ({
        id: c.id,
        ticket: c.ticket,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        status: c.status,
        priority: c.priority,
        category: c.category,
        project: { projectId: c.project.projectId, name: c.project.name, registryNo: c.project.registryNo, sector: c.project.sector },
        identityMode: c.identityMode,
        evidenceCount: can(role, 'viewEvidence') ? c.evidence.filter((e) => e.purpose === 'evidence').length : undefined,
        assignedChannels: c.assignedChannels,
      }));
    audit({ actor: user.sub, role, action: 'complaint.list', detail: { count: rows.length } });
    return json(200, rows);
  }

  if ((m = path.match(/^\/api\/staff\/complaints\/([^/]+)(?:\/(notes|referrals|resolution-files|evidence)(?:\/([^/]+))?)?$/))) {
    const c = db.complaints.find((x) => x.id === decodeURIComponent(m![1]));
    if (!c || !inScope(user, c)) return fail(404, 'Pengaduan tidak ditemukan.');
    const sub = m[2];

    if (!sub && method === 'GET') {
      const d = deny('viewList');
      if (d) return d;
      const notes = c.notes.filter((n) => can(role, 'viewConfidentialNotes') || n.visibility === 'public' || n.type === 'committee');
      audit({ actor: user.sub, role, action: 'complaint.view', complaintId: c.id, ticket: c.ticket, detail: { identityRevealed: !!(can(role, 'viewReporterIdentity') && c.reporter) } });
      return json(200, {
        id: c.id,
        ticket: c.ticket,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        status: c.status,
        priority: c.priority,
        suggestedPriority: c.suggestedPriority,
        riskFlags: c.riskFlags,
        assignedChannels: c.assignedChannels,
        assignedUnit: c.assignedUnit,
        project: c.project,
        category: c.category,
        categoryOther: c.categoryOther,
        viaExchange: c.viaExchange,
        involvesOfficial: c.involvesOfficial,
        incidentDate: c.incidentDate,
        incident: can(role, 'viewChronology') ? c.incident : null,
        identityMode: c.identityMode,
        reporter: can(role, 'viewReporterIdentity') ? c.reporter : null,
        evidence: can(role, 'viewEvidence')
          ? c.evidence.map((e) => ({ id: e.id, purpose: e.purpose, kind: e.kind, name: e.name, mime: e.mime, size: e.size, sha256: e.sha256, scan: e.scan, uploadedAt: e.uploadedAt }))
          : [],
        notes,
        referrals: c.referrals,
        timeline: c.timeline,
        correctiveSummary: c.correctiveSummary,
        resolutionSummary: can(role, 'recordFinding') ? c.resolutionSummary : undefined,
        recommendations: recommendChannels({ category: c.category, sector: c.project.sector, viaExchange: c.viaExchange, involvesOfficial: c.involvesOfficial }).map((r) => ({ ...r, mode: 'link-out' })),
      });
    }

    if (!sub && method === 'PATCH') {
      const body = (await req.body()) || {};
      const changes: Record<string, unknown> = {};
      if (body.priority !== undefined) {
        if (!can(role, 'setPriority')) return fail(403, 'Role Anda tidak dapat mengubah prioritas.');
        if (!PRIORITIES.some((p) => p.id === body.priority)) return fail(400, 'Prioritas tidak valid.');
        changes.priority = { from: c.priority, to: body.priority };
        c.priority = body.priority;
      }
      if (body.assignedChannels !== undefined || body.assignedUnit !== undefined) {
        if (!can(role, 'assignAuthority')) return fail(403, 'Role Anda tidak dapat menentukan instansi.');
        if (body.assignedChannels !== undefined) {
          const list = Array.isArray(body.assignedChannels) ? body.assignedChannels : [];
          if (!list.every((x: string) => x in OFFICIAL_CHANNELS)) return fail(400, 'Instansi tidak valid.');
          changes.assignedChannels = { from: c.assignedChannels, to: list };
          c.assignedChannels = list;
        }
        if (body.assignedUnit !== undefined) {
          changes.assignedUnit = { from: c.assignedUnit, to: clean(body.assignedUnit, 200) };
          c.assignedUnit = clean(body.assignedUnit, 200) || undefined;
        }
      }
      if (body.correctiveSummary !== undefined) {
        if (!can(role, 'recordFinding')) return fail(403, 'Role Anda tidak dapat mengisi ringkasan tindakan korektif.');
        c.correctiveSummary = clean(body.correctiveSummary, 1000) || undefined;
        changes.correctiveSummary = true;
      }
      if (body.resolutionSummary !== undefined) {
        if (!can(role, 'recordFinding')) return fail(403, 'Role Anda tidak dapat mencatat hasil pemeriksaan.');
        c.resolutionSummary = clean(body.resolutionSummary, 5000) || undefined;
        changes.resolutionSummary = true;
      }
      let statusChanged = false;
      if (body.status !== undefined) {
        if (!can(role, 'updateStatus')) return fail(403, 'Role Anda tidak dapat mengubah status.');
        const to = body.status as ComplaintStatusId;
        if (!STATUS_IDS.includes(to)) return fail(400, 'Status tidak valid.');
        if (!isAllowedTransition(c.status, to)) return fail(409, `Perubahan status dari "${statusInfo(c.status).label}" ke "${statusInfo(to).label}" tidak diizinkan.`);
        if (to === 'closed' && !c.resolutionSummary && !clean(body.resolutionSummary)) return fail(422, 'Isi hasil pemeriksaan sebelum menutup pengaduan.');
        if (to === 'referred' && c.assignedChannels.length === 0) return fail(422, 'Tentukan instansi tujuan sebelum mengubah status menjadi "Referred to Authority".');
        changes.status = { from: c.status, to };
        c.status = to;
        c.timeline.push({ status: to, at: new Date().toISOString(), by: user.sub, publicNote: clean(body.publicNote, 500) || statusInfo(to).desc });
        statusChanged = true;
      }
      if (!Object.keys(changes).length) return fail(400, 'Tidak ada perubahan.');
      touch(c);
      audit({ actor: user.sub, role, action: 'complaint.update', complaintId: c.id, ticket: c.ticket, detail: changes });
      let notification: string | undefined;
      if (statusChanged) {
        notification = 'skipped';
        audit({ actor: 'system', role: 'system', action: 'notification.skipped', complaintId: c.id, ticket: c.ticket });
      }
      return json(200, { ok: true, status: c.status, priority: c.priority, notification });
    }

    if (sub === 'notes' && method === 'POST') {
      const d = deny('addNote');
      if (d) return d;
      const body = (await req.body()) || {};
      const text = clean(body.text, 3000);
      if (text.length < 3) return fail(422, 'Catatan terlalu pendek.');
      let type: 'follow_up' | 'finding' | 'committee' = body.type === 'finding' ? 'finding' : 'follow_up';
      if (role === 'committee') type = 'committee';
      if (type === 'finding' && !can(role, 'recordFinding')) return fail(403, 'Role Anda tidak dapat mencatat hasil pemeriksaan.');
      const visibility = body.visibility === 'public' && role !== 'committee' ? 'public' : 'internal';
      c.notes.push({ id: uuid(), at: new Date().toISOString(), by: user.sub, byName: user.name, role, type, visibility, text });
      touch(c);
      audit({ actor: user.sub, role, action: 'complaint.note', complaintId: c.id, ticket: c.ticket, detail: { type, visibility } });
      return json(201, { ok: true });
    }

    if (sub === 'referrals' && method === 'POST') {
      const d = deny('assignAuthority');
      if (d) return d;
      const body = (await req.body()) || {};
      const channel = body.channel as ChannelId;
      if (!(channel in OFFICIAL_CHANNELS)) return fail(400, 'Kanal tidak valid.');
      const ref = {
        id: uuid(),
        channel,
        at: new Date().toISOString(),
        by: user.sub,
        mode: 'link-out' as const,
        officialReference: clean(body.officialReference, 80) || undefined,
        note: clean(body.note, 500) || undefined,
      };
      c.referrals.push(ref);
      if (!c.assignedChannels.includes(channel)) c.assignedChannels.push(channel);
      touch(c);
      audit({ actor: user.sub, role, action: 'complaint.referral', complaintId: c.id, ticket: c.ticket, detail: { channel, mode: ref.mode, hasOfficialReference: !!ref.officialReference } });
      return json(201, ref);
    }

    if (sub === 'resolution-files' && method === 'POST') {
      const d = deny('uploadResolution');
      if (d) return d;
      const form = await req.form();
      const files = form.getAll('files').filter((f): f is File => f instanceof File);
      if (!files.length) return fail(422, 'Pilih minimal satu berkas.');
      const { records, errors } = await processFiles(files, files.map(() => 'document'), 'resolution', user.sub);
      if (errors.length) return fail(422, errors.join(' '));
      c.evidence.push(...records);
      touch(c);
      audit({ actor: user.sub, role, action: 'complaint.resolution_upload', complaintId: c.id, ticket: c.ticket, detail: { count: records.length, sha256: records.map((r) => r.sha256) } });
      return json(201, { ok: true, count: records.length });
    }

    if (sub === 'evidence' && m[3] && method === 'GET') {
      const d = deny('viewEvidence');
      if (d) return d;
      const ev = c.evidence.find((e) => e.id === decodeURIComponent(m![3]));
      if (!ev) return fail(404, 'Berkas tidak ditemukan.');
      if (!ev.dataUrl) return fail(404, 'Isi berkas tidak disimpan pada versi demo karena ukurannya besar.');
      audit({ actor: user.sub, role, action: 'evidence.download', complaintId: c.id, ticket: c.ticket, detail: { evidenceId: ev.id } });
      const blob = await (await fetchOriginal(ev.dataUrl)).blob();
      const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf', 'video/mp4': 'mp4' } as Record<string, string>)[ev.mime] || 'bin';
      return new Response(blob, {
        status: 200,
        headers: { 'Content-Type': ev.mime, 'Content-Disposition': `attachment; filename="${c.ticket}-${ev.id.slice(0, 8)}.${ext}"` },
      });
    }
  }

  if (path === '/api/staff/audit' && method === 'GET') {
    const d = deny('viewAuditLog');
    if (d) return d;
    const complaintId = clean(query.get('complaintId'), 80) || undefined;
    const rows = complaintId ? db.audit.filter((r) => r.complaintId === complaintId) : db.audit;
    return json(200, rows.slice(-500).reverse());
  }
  if (path === '/api/staff/audit/verify' && method === 'GET') {
    const d = deny('viewAuditLog');
    if (d) return d;
    return json(200, verifyAudit());
  }

  if (path === '/api/staff/project-integrity' && method === 'GET') {
    const d = deny('setProjectIntegrity');
    if (d) return d;
    return json(
      200,
      db.projects.map((p) => ({
        id: p.id,
        projectName: p.projectName,
        companyName: p.companyName,
        beneficialOwnerName: p.beneficialOwnerName,
        controlPercentage: p.controlPercentage,
        publicationStatus: p.publicationStatus ?? 'publish',
        integrityStatus: normalizeIntegrityStatus(p.integrityStatus),
      }))
    );
  }
  if ((m = path.match(/^\/api\/staff\/project-integrity\/([^/]+)$/)) && method === 'POST') {
    const d = deny('setProjectIntegrity');
    if (d) return d;
    const id = decodeURIComponent(m[1]);
    if (!isValidProjectId(id)) return fail(400, 'ID proyek tidak valid.');
    const body = (await req.body()) || {};
    const status = body.status;
    if (status !== 'lolos' && status !== 'pengawasan' && status !== 'menunggu') return fail(400, 'Status integritas tidak dikenal.');
    const p = db.projects.find((x) => x.id === id);
    if (!p) return fail(404, 'Proyek tidak ditemukan.');
    const previous = normalizeIntegrityStatus(p.integrityStatus);
    p.integrityStatus = status;
    audit({ actor: user.sub, role, action: 'project.integrity_status', detail: { projectId: id, from: previous, to: status, note: clean(body.note, 500) || undefined } });
    return json(200, { id, integrityStatus: status });
  }

  return fail(404, 'Endpoint tidak tersedia pada versi demo.');
}

// ---------------------------------------------------------------------------
// Pemasangan
// ---------------------------------------------------------------------------
const fetchOriginal: typeof fetch = window.fetch.bind(window);

export function installMockApi() {
  db = load();
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) return fetchOriginal(input, init);
    const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    const rawBody = init?.body;
    const req: Req = {
      method,
      path: url.pathname,
      query: url.searchParams,
      headers,
      body: async () => {
        try {
          return typeof rawBody === 'string' ? JSON.parse(rawBody) : null;
        } catch {
          return null;
        }
      },
      form: async () => (rawBody instanceof FormData ? rawBody : new FormData()),
    };
    await delay();
    try {
      return await route(req);
    } catch (err) {
      console.error('[demo] galat API tiruan:', err);
      return fail(500, 'Terjadi kesalahan pada versi demo. Silakan muat ulang halaman.');
    }
  };
}
