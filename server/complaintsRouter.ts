import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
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
} from '../shared/complaints';
import {
  createRateLimiter,
  decryptBuffer,
  decryptJson,
  encryptBuffer,
  encryptJson,
  generateAccessCode,
  generateTicket,
  hashIp,
  hashSecret,
  pdfHasActiveContent,
  scanForMalware,
  signToken,
  sniffFileType,
  stripJpegExif,
  verifySecret,
  verifyToken,
  type SessionClaims,
} from './security';
import { audit, complaintStore, readAudit, UPLOAD_DIR, verifyAuditChain, type ComplaintRecord, type EvidenceRecord } from './store';
import { integrationMode, integrationStatus, notifyStatusChange, submitReferral, IntegrationNotAvailableError } from './integrations';
import { authenticate, demoAccountsEnabled, DEMO_ROLES } from './users';
import { listProjectsForReview, setProjectIntegrityStatus } from './projectsRouter';
import { isValidProjectId } from '../shared/projects';

export const complaintsRouter = express.Router();
complaintsRouter.use(express.json({ limit: '64kb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: EVIDENCE_RULES.maxFiles, fileSize: EVIDENCE_RULES.maxVideoBytes, fields: 20, fieldSize: 64 * 1024 },
});

const submitLimiter = createRateLimiter(10, 60 * 60 * 1000); // 10 percobaan / jam / IP
const trackLimiter = createRateLimiter(30, 10 * 60 * 1000);
const loginLimiter = createRateLimiter(10, 15 * 60 * 1000);

function clientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function fail(res: Response, status: number, message: string, fieldErrors?: Record<string, string>) {
  return res.status(status).json({ error: message, fieldErrors });
}

// ---------------------------------------------------------------------------
// Utilitas
// ---------------------------------------------------------------------------
interface IncidentPlain {
  date: string;
  location: string;
  partiesInvolved?: string;
  chronology: string;
  impact: string;
  expectedAction: string;
}
interface ReporterPlain {
  name?: string;
  contact?: string;
  organization?: string;
}

function safeDecrypt<T>(b64: string | null | undefined): T | null {
  if (!b64) return null;
  try {
    return decryptJson<T>(b64);
  } catch {
    // Kunci enkripsi berubah atau data rusak: jangan bocorkan detail, tampilkan sebagai tidak tersedia.
    return null;
  }
}

function clean(v: unknown, max = 5000): string {
  // Simpan sebagai teks polos. React meng-escape saat render; jangan pernah render dengan dangerouslySetInnerHTML.
  return typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max) : '';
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

async function processFiles(
  files: Express.Multer.File[],
  kinds: string[],
  purpose: EvidenceRecord['purpose'],
  uploadedBy: string
): Promise<{ records: EvidenceRecord[]; errors: string[] }> {
  const records: EvidenceRecord[] = [];
  const errors: string[] = [];
  for (let idx = 0; idx < files.length; idx++) {
    const f = files[idx];
    const label = `Berkas "${clean(f.originalname, 80)}"`;
    const sniffed = sniffFileType(f.buffer);
    if (!sniffed || !EVIDENCE_RULES.allowedMime.includes(sniffed)) {
      errors.push(`${label}: jenis berkas tidak diizinkan. Gunakan JPG, PNG, WEBP, PDF, atau MP4.`);
      continue;
    }
    const limit = sniffed === 'video/mp4' ? EVIDENCE_RULES.maxVideoBytes : EVIDENCE_RULES.maxFileBytes;
    if (f.size > limit) {
      errors.push(`${label}: melebihi batas ${Math.round(limit / 1024 / 1024)} MB.`);
      continue;
    }
    if (sniffed === 'application/pdf' && pdfHasActiveContent(f.buffer)) {
      errors.push(`${label}: PDF memuat konten aktif (JavaScript/lampiran tersemat) dan ditolak demi keamanan.`);
      continue;
    }
    const scan = await scanForMalware(f.buffer);
    if (scan === 'infected') {
      errors.push(`${label}: terdeteksi berbahaya oleh pemindai.`);
      continue;
    }
    const body = sniffed === 'image/jpeg' ? stripJpegExif(f.buffer) : f.buffer;
    const storedName = `${crypto.randomUUID()}.bin`;
    await fs.promises.writeFile(path.join(UPLOAD_DIR, storedName), encryptBuffer(body), { mode: 0o600 });
    const kind = EVIDENCE_KINDS.some((k) => k.id === kinds[idx]) ? kinds[idx] : sniffed.startsWith('image/') ? 'photo' : sniffed === 'video/mp4' ? 'video' : 'document';
    records.push({
      id: crypto.randomUUID(),
      purpose,
      kind,
      originalNameEnc: encryptJson(clean(f.originalname, 150) || 'berkas'),
      storedName,
      mime: sniffed,
      size: body.length,
      sha256: crypto.createHash('sha256').update(body).digest('hex'),
      scan,
      uploadedAt: new Date().toISOString(),
      uploadedBy,
    });
  }
  return { records, errors };
}

async function discardFiles(records: EvidenceRecord[]) {
  await Promise.all(records.map((r) => fs.promises.rm(path.join(UPLOAD_DIR, r.storedName), { force: true })));
}

function publicTracking(c: ComplaintRecord): PublicTrackingView {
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

// ---------------------------------------------------------------------------
// PUBLIK
// ---------------------------------------------------------------------------
complaintsRouter.get('/complaints/meta', (_req, res) => {
  res.json({
    integrations: integrationStatus(),
    evidenceRules: EVIDENCE_RULES,
    // Mode demo: hanya daftar peran, tanpa kata sandi.
    demoLogin: demoAccountsEnabled(),
    demoRoles: demoAccountsEnabled() ? DEMO_ROLES.map((r) => ({ username: r.username, label: r.label })) : [],
    notificationsConfigured: !!process.env.NOTIFY_WEBHOOK_URL,
  });
});

complaintsRouter.post('/complaints', (req, res, next) => {
  if (!submitLimiter(clientIp(req))) return fail(res, 429, 'Terlalu banyak laporan dari jaringan Anda. Coba lagi dalam satu jam.');
  upload.array('evidence', EVIDENCE_RULES.maxFiles)(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Ukuran berkas melebihi batas.'
          : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE'
            ? `Maksimal ${EVIDENCE_RULES.maxFiles} berkas.`
            : 'Unggahan tidak valid.';
      return fail(res, 400, msg);
    }
    if (err) return next(err);
    handleSubmit(req, res).catch(next);
  });
});

async function handleSubmit(req: Request, res: Response) {
  // Anti-spam: honeypot dan waktu pengisian minimum
  if (clean(req.body.website)) return fail(res, 400, 'Laporan tidak dapat diproses.');
  const startedAt = Number(req.body.startedAt);
  if (!Number.isFinite(startedAt) || Date.now() - startedAt < 5000) {
    return fail(res, 400, 'Form dikirim terlalu cepat. Mohon periksa kembali isian Anda.');
  }

  let input: ComplaintInput;
  try {
    input = JSON.parse(String(req.body.payload || ''));
  } catch {
    return fail(res, 400, 'Format data tidak valid.');
  }
  const fieldErrors = validateComplaint(input);
  if (Object.keys(fieldErrors).length) return fail(res, 422, 'Periksa kembali isian yang ditandai.', fieldErrors);

  const files = (req.files as Express.Multer.File[]) || [];
  let kinds: string[] = [];
  try {
    kinds = JSON.parse(String(req.body.evidenceKinds || '[]'));
  } catch {
    kinds = [];
  }
  const { records: evidence, errors } = await processFiles(files, kinds, 'evidence', 'reporter');
  if (errors.length) {
    await discardFiles(evidence);
    return fail(res, 422, errors.join(' '), { evidence: errors.join(' ') });
  }

  const now = new Date().toISOString();
  let ticket = generateTicket();
  while (complaintStore.byTicket(ticket)) ticket = generateTicket();
  const accessCode = generateAccessCode();
  const anonymous = input.reporter.identityMode === 'anonymous';
  const { priority, flags } = suggestPriority(input, evidence.length > 0);
  const recs = recommendChannels({
    category: input.category,
    sector: input.project.sector,
    viaExchange: !!input.viaExchange,
    involvesOfficial: !!input.involvesOfficial,
  });

  const record: ComplaintRecord = {
    id: crypto.randomUUID(),
    ticket,
    accessCodeHash: hashSecret(accessCode),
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
    incidentEnc: encryptJson({
      date: clean(input.incident.date, 10),
      location: clean(input.incident.location, 200),
      partiesInvolved: clean(input.incident.partiesInvolved, 500) || undefined,
      chronology: clean(input.incident.chronology),
      impact: clean(input.incident.impact),
      expectedAction: clean(input.incident.expectedAction, 1000),
    } satisfies IncidentPlain),
    incidentDate: clean(input.incident.date, 10),
    identityMode: input.reporter.identityMode,
    reporterEnc: anonymous
      ? null
      : encryptJson({
          name: clean(input.reporter.name, 120),
          contact: clean(input.reporter.contact, 120),
          organization: clean(input.reporter.organization, 200) || undefined,
        } satisfies ReporterPlain),
    consents: { dataProcessing: true, goodFaith: true, confidentialityUnderstood: true, dataUseForHandling: true, at: now, version: 'v1-2026-11' },
    evidence,
    notes: [],
    referrals: [],
    timeline: [{ status: 'submitted', at: now, by: 'reporter', publicNote: 'Laporan diterima sistem.' }],
    submitterIpHash: hashIp(clientIp(req)),
  };
  await complaintStore.insert(record);
  await audit({
    actor: 'reporter',
    role: 'public',
    action: 'complaint.submitted',
    complaintId: record.id,
    ticket,
    detail: { category: record.category, evidenceCount: evidence.length, identityMode: record.identityMode },
  });

  res.status(201).json({
    ticket,
    accessCode, // hanya ditampilkan sekali; server hanya menyimpan hash-nya
    createdAt: now,
    status: record.status,
    recommendations: recs.map((r) => ({ channel: r.channel, reason: r.reason, primary: r.primary, mode: integrationMode(r.channel.id) })),
    evidenceNames: evidence.map((e) => decryptJson<string>(e.originalNameEnc)),
  });
}

complaintsRouter.post('/complaints/track', (req, res) => {
  if (!trackLimiter(clientIp(req))) return fail(res, 429, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
  const ticket = clean(req.body?.ticket, 40).toUpperCase();
  const code = clean(req.body?.accessCode, 20).toUpperCase();
  const c = complaintStore.byTicket(ticket);
  // Pesan galat yang sama untuk tiket tak dikenal dan kode salah (mencegah enumerasi tiket)
  if (!c || !verifySecret(code, c.accessCodeHash)) return fail(res, 404, 'Nomor tiket atau kode akses tidak cocok.');
  res.json(publicTracking(c));
});

complaintsRouter.get('/complaints/stats', (_req, res) => {
  const all = complaintStore.all();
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
  res.json(stats);
});

/** Ringkasan per proyek untuk ditampilkan di halaman profil proyek (tanpa detail apa pun). */
complaintsRouter.get('/complaints/by-project', (_req, res) => {
  const out: Record<string, { total: number; inProgress: number; resolved: number }> = {};
  for (const c of complaintStore.all()) {
    if (!c.project.projectId) continue; // nama proyek isian manual = teks bebas pelapor, tidak dipublikasikan
    const key = c.project.projectId;
    out[key] ??= { total: 0, inProgress: 0, resolved: 0 };
    out[key].total++;
    if (c.status === 'closed') out[key].resolved++;
    else out[key].inProgress++;
  }
  res.json(out);
});

// ---------------------------------------------------------------------------
// PETUGAS (berbasis role)
// ---------------------------------------------------------------------------
interface AuthedRequest extends Request {
  user?: SessionClaims;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const claims = verifyToken(header.startsWith('Bearer ') ? header.slice(7) : undefined);
  if (!claims) return fail(res, 401, 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.');
  req.user = claims;
  next();
}

function requirePerm(perm: Permission) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!can(req.user?.role, perm)) {
      void audit({ actor: req.user?.sub || 'unknown', role: req.user?.role || 'unknown', action: 'access.denied', detail: { perm, path: req.path } });
      return fail(res, 403, 'Anda tidak memiliki akses untuk tindakan ini.');
    }
    next();
  };
}

function inScope(user: SessionClaims, c: ComplaintRecord): boolean {
  if (user.role !== 'committee') return true;
  if (user.projectIds?.includes('*')) return true;
  return !!c.project.projectId && !!user.projectIds?.includes(c.project.projectId);
}

function loadComplaint(req: AuthedRequest, res: Response): ComplaintRecord | null {
  const c = complaintStore.byId(String(req.params.id));
  if (!c || !inScope(req.user!, c)) {
    fail(res, 404, 'Pengaduan tidak ditemukan.');
    return null;
  }
  return c;
}

complaintsRouter.post('/staff/login', (req, res) => {
  if (!loginLimiter(clientIp(req))) return fail(res, 429, 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.');
  const u = authenticate(clean(req.body?.username, 80), String(req.body?.password || '').slice(0, 200));
  if (!u) {
    void audit({ actor: clean(req.body?.username, 80) || 'unknown', role: 'unknown', action: 'auth.failed' });
    return fail(res, 401, 'Nama pengguna atau kata sandi salah.');
  }
  const claims = { sub: u.id, name: u.name, role: u.role, projectIds: u.projectIds };
  void audit({ actor: u.id, role: u.role, action: 'auth.login' });
  res.json({ token: signToken(claims), user: claims });
});

complaintsRouter.use('/staff', requireAuth);

complaintsRouter.get('/staff/me', (req: AuthedRequest, res) => res.json(req.user));

complaintsRouter.get('/staff/complaints', requirePerm('viewList'), (req: AuthedRequest, res) => {
  const q = clean(req.query.q, 100).toLowerCase();
  const category = clean(req.query.category, 40);
  const status = clean(req.query.status, 40);
  const priority = clean(req.query.priority, 20);
  const from = clean(req.query.from, 10);
  const to = clean(req.query.to, 10);
  const rows = complaintStore
    .all()
    .filter((c) => inScope(req.user!, c))
    .filter((c) => !category || c.category === category)
    .filter((c) => !status || c.status === status)
    .filter((c) => !priority || c.priority === priority)
    .filter((c) => !from || c.createdAt.slice(0, 10) >= from)
    .filter((c) => !to || c.createdAt.slice(0, 10) <= to)
    .filter(
      (c) =>
        !q ||
        [c.ticket, c.project.name, c.project.registryNo, c.project.projectId, c.project.location]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
    )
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
      evidenceCount: can(req.user!.role, 'viewEvidence') ? c.evidence.filter((e) => e.purpose === 'evidence').length : undefined,
      assignedChannels: c.assignedChannels,
    }));
  void audit({ actor: req.user!.sub, role: req.user!.role, action: 'complaint.list', detail: { count: rows.length } });
  res.json(rows);
});

complaintsRouter.get('/staff/complaints/:id', requirePerm('viewList'), (req: AuthedRequest, res) => {
  const c = loadComplaint(req, res);
  if (!c) return;
  const role = req.user!.role;
  const notes = c.notes.filter((n) => can(role, 'viewConfidentialNotes') || n.visibility === 'public' || n.type === 'committee');
  res.json({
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
    incident: can(role, 'viewChronology') ? safeDecrypt<IncidentPlain>(c.incidentEnc) : null,
    identityMode: c.identityMode,
    reporter: can(role, 'viewReporterIdentity') ? safeDecrypt<ReporterPlain>(c.reporterEnc) : null,
    evidence: can(role, 'viewEvidence')
      ? c.evidence.map((e) => ({ id: e.id, purpose: e.purpose, kind: e.kind, name: safeDecrypt<string>(e.originalNameEnc) ?? 'berkas', mime: e.mime, size: e.size, sha256: e.sha256, scan: e.scan, uploadedAt: e.uploadedAt }))
      : [],
    notes,
    referrals: c.referrals,
    timeline: c.timeline,
    correctiveSummary: c.correctiveSummary,
    resolutionSummary: can(role, 'recordFinding') ? c.resolutionSummary : undefined,
    recommendations: recommendChannels({ category: c.category, sector: c.project.sector, viaExchange: c.viaExchange, involvesOfficial: c.involvesOfficial }).map((r) => ({
      ...r,
      mode: integrationMode(r.channel.id),
    })),
  });
  void audit({
    actor: req.user!.sub,
    role,
    action: 'complaint.view',
    complaintId: c.id,
    ticket: c.ticket,
    detail: { identityRevealed: !!(can(role, 'viewReporterIdentity') && c.reporterEnc) },
  });
});

complaintsRouter.patch('/staff/complaints/:id', async (req: AuthedRequest, res, next) => {
  try {
    const c = loadComplaint(req, res);
    if (!c) return;
    const role = req.user!.role;
    const changes: Record<string, unknown> = {};
    const body = req.body || {};

    if (body.priority !== undefined) {
      if (!can(role, 'setPriority')) return fail(res, 403, 'Role Anda tidak dapat mengubah prioritas.');
      if (!PRIORITIES.some((p) => p.id === body.priority)) return fail(res, 400, 'Prioritas tidak valid.');
      changes.priority = { from: c.priority, to: body.priority };
      c.priority = body.priority;
    }
    if (body.assignedChannels !== undefined || body.assignedUnit !== undefined) {
      if (!can(role, 'assignAuthority')) return fail(res, 403, 'Role Anda tidak dapat menentukan instansi.');
      if (body.assignedChannels !== undefined) {
        const list = Array.isArray(body.assignedChannels) ? body.assignedChannels : [];
        if (!list.every((x: string) => x in OFFICIAL_CHANNELS)) return fail(res, 400, 'Instansi tidak valid.');
        changes.assignedChannels = { from: c.assignedChannels, to: list };
        c.assignedChannels = list as ChannelId[];
      }
      if (body.assignedUnit !== undefined) {
        changes.assignedUnit = { from: c.assignedUnit, to: clean(body.assignedUnit, 200) };
        c.assignedUnit = clean(body.assignedUnit, 200) || undefined;
      }
    }
    if (body.correctiveSummary !== undefined) {
      if (!can(role, 'recordFinding')) return fail(res, 403, 'Role Anda tidak dapat mengisi ringkasan tindakan korektif.');
      c.correctiveSummary = clean(body.correctiveSummary, 1000) || undefined;
      changes.correctiveSummary = true;
    }
    if (body.resolutionSummary !== undefined) {
      if (!can(role, 'recordFinding')) return fail(res, 403, 'Role Anda tidak dapat mencatat hasil pemeriksaan.');
      c.resolutionSummary = clean(body.resolutionSummary, 5000) || undefined;
      changes.resolutionSummary = true;
    }
    let statusChanged = false;
    if (body.status !== undefined) {
      if (!can(role, 'updateStatus')) return fail(res, 403, 'Role Anda tidak dapat mengubah status.');
      const to = body.status as ComplaintStatusId;
      if (!STATUS_IDS.includes(to)) return fail(res, 400, 'Status tidak valid.');
      if (!isAllowedTransition(c.status, to)) return fail(res, 409, `Perubahan status dari "${statusInfo(c.status).label}" ke "${statusInfo(to).label}" tidak diizinkan.`);
      if (to === 'closed' && !c.resolutionSummary && !clean(body.resolutionSummary)) {
        return fail(res, 422, 'Isi hasil pemeriksaan sebelum menutup pengaduan.');
      }
      if (to === 'referred' && c.assignedChannels.length === 0) {
        return fail(res, 422, 'Tentukan instansi tujuan sebelum mengubah status menjadi "Referred to Authority".');
      }
      changes.status = { from: c.status, to };
      c.status = to;
      c.timeline.push({ status: to, at: new Date().toISOString(), by: req.user!.sub, publicNote: clean(body.publicNote, 500) || statusInfo(to).desc });
      statusChanged = true;
    }
    if (!Object.keys(changes).length) return fail(res, 400, 'Tidak ada perubahan.');
    await complaintStore.update(c);
    await audit({ actor: req.user!.sub, role, action: 'complaint.update', complaintId: c.id, ticket: c.ticket, detail: changes });

    let notification: string | undefined;
    if (statusChanged) {
      const contact = safeDecrypt<ReporterPlain>(c.reporterEnc)?.contact ?? null;
      notification = await notifyStatusChange({ ticket: c.ticket, status: c.status, statusLabel: statusInfo(c.status).labelId, contact });
      await audit({ actor: 'system', role: 'system', action: 'notification.' + notification, complaintId: c.id, ticket: c.ticket });
    }
    res.json({ ok: true, status: c.status, priority: c.priority, notification });
  } catch (err) {
    next(err);
  }
});

complaintsRouter.post('/staff/complaints/:id/notes', requirePerm('addNote'), async (req: AuthedRequest, res, next) => {
  try {
    const c = loadComplaint(req, res);
    if (!c) return;
    const role = req.user!.role;
    const text = clean(req.body?.text, 3000);
    if (text.length < 3) return fail(res, 422, 'Catatan terlalu pendek.');
    let type = req.body?.type === 'finding' ? 'finding' : 'follow_up';
    if (role === 'committee') type = 'committee';
    if (type === 'finding' && !can(role, 'recordFinding')) return fail(res, 403, 'Role Anda tidak dapat mencatat hasil pemeriksaan.');
    const visibility = req.body?.visibility === 'public' && role !== 'committee' ? 'public' : 'internal';
    c.notes.push({ id: crypto.randomUUID(), at: new Date().toISOString(), by: req.user!.sub, byName: req.user!.name, role, type: type as any, visibility, text });
    await complaintStore.update(c);
    await audit({ actor: req.user!.sub, role, action: 'complaint.note', complaintId: c.id, ticket: c.ticket, detail: { type, visibility } });
    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

complaintsRouter.post('/staff/complaints/:id/referrals', requirePerm('assignAuthority'), async (req: AuthedRequest, res, next) => {
  try {
    const c = loadComplaint(req, res);
    if (!c) return;
    const channel = req.body?.channel as ChannelId;
    if (!(channel in OFFICIAL_CHANNELS)) return fail(res, 400, 'Kanal tidak valid.');
    let result;
    try {
      result = await submitReferral(channel, { ticket: c.ticket, category: categoryLabel(c.category), projectName: c.project.name, registryNo: c.project.registryNo, summary: '' });
    } catch (err) {
      if (err instanceof IntegrationNotAvailableError) return fail(res, 501, err.message);
      throw err;
    }
    const ref = {
      id: crypto.randomUUID(),
      channel,
      at: new Date().toISOString(),
      by: req.user!.sub,
      mode: result.mode,
      officialReference: clean(req.body?.officialReference, 80) || result.reference,
      note: clean(req.body?.note, 500) || undefined,
    };
    c.referrals.push(ref);
    if (!c.assignedChannels.includes(channel)) c.assignedChannels.push(channel);
    await complaintStore.update(c);
    await audit({ actor: req.user!.sub, role: req.user!.role, action: 'complaint.referral', complaintId: c.id, ticket: c.ticket, detail: { channel, mode: ref.mode, hasOfficialReference: !!ref.officialReference } });
    res.status(201).json(ref);
  } catch (err) {
    next(err);
  }
});

complaintsRouter.post('/staff/complaints/:id/resolution-files', requirePerm('uploadResolution'), (req: AuthedRequest, res, next) => {
  upload.array('files', EVIDENCE_RULES.maxFiles)(req, res, async (err: unknown) => {
    try {
      if (err) return fail(res, 400, 'Unggahan tidak valid atau melebihi batas.');
      const c = loadComplaint(req, res);
      if (!c) return;
      const files = (req.files as Express.Multer.File[]) || [];
      if (!files.length) return fail(res, 422, 'Pilih minimal satu berkas.');
      const { records, errors } = await processFiles(files, files.map(() => 'document'), 'resolution', req.user!.sub);
      if (errors.length) {
        await discardFiles(records);
        return fail(res, 422, errors.join(' '));
      }
      c.evidence.push(...records);
      await complaintStore.update(c);
      await audit({ actor: req.user!.sub, role: req.user!.role, action: 'complaint.resolution_upload', complaintId: c.id, ticket: c.ticket, detail: { count: records.length, sha256: records.map((r) => r.sha256) } });
      res.status(201).json({ ok: true, count: records.length });
    } catch (e) {
      next(e);
    }
  });
});

complaintsRouter.get('/staff/complaints/:id/evidence/:evidenceId', requirePerm('viewEvidence'), async (req: AuthedRequest, res, next) => {
  try {
    const c = loadComplaint(req, res);
    if (!c) return;
    const ev = c.evidence.find((e) => e.id === req.params.evidenceId);
    if (!ev) return fail(res, 404, 'Berkas tidak ditemukan.');
    const blob = await fs.promises.readFile(path.join(UPLOAD_DIR, ev.storedName));
    const body = decryptBuffer(blob);
    await audit({ actor: req.user!.sub, role: req.user!.role, action: 'evidence.download', complaintId: c.id, ticket: c.ticket, detail: { evidenceId: ev.id } });
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf', 'video/mp4': 'mp4' }[ev.mime] || 'bin';
    res.setHeader('Content-Type', ev.mime);
    res.setHeader('Content-Disposition', `attachment; filename="${c.ticket}-${ev.id.slice(0, 8)}.${ext}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.send(body);
  } catch (err) {
    next(err);
  }
});

complaintsRouter.get('/staff/audit', requirePerm('viewAuditLog'), (req: AuthedRequest, res) => {
  const complaintId = clean(req.query.complaintId, 80) || undefined;
  res.json(readAudit({ complaintId }).slice(-500).reverse());
});

complaintsRouter.get('/staff/audit/verify', requirePerm('viewAuditLog'), (_req, res) => res.json(verifyAuditChain()));

// Status integritas pemilik manfaat ditetapkan oleh pengawas pemerintah, bukan oleh pengembang proyek.
complaintsRouter.get('/staff/project-integrity', requirePerm('setProjectIntegrity'), (_req, res) => res.json(listProjectsForReview()));

complaintsRouter.post('/staff/project-integrity/:id', requirePerm('setProjectIntegrity'), async (req: AuthedRequest, res, next) => {
  try {
    const id = String(req.params.id);
    if (!isValidProjectId(id)) return fail(res, 400, 'ID proyek tidak valid.');
    const status = req.body?.status;
    if (status !== 'lolos' && status !== 'pengawasan' && status !== 'menunggu') return fail(res, 400, 'Status integritas tidak dikenal.');
    const note = clean(req.body?.note, 500);
    const r = await setProjectIntegrityStatus(id, status);
    if (!r) return fail(res, 404, 'Proyek tidak ditemukan.');
    await audit({ actor: req.user!.sub, role: req.user!.role, action: 'project.integrity_status', detail: { projectId: id, from: r.previous, to: status, note: note || undefined } });
    res.json({ id, integrityStatus: status });
  } catch (err) {
    next(err);
  }
});

// Penanganan galat terakhir: jangan bocorkan stack trace ke klien
complaintsRouter.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[complaints] error:', err);
  fail(res, 500, 'Terjadi kesalahan pada server. Silakan coba lagi.');
});

