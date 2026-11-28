import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  ChannelId,
  ComplaintCategoryId,
  ComplaintStatusId,
  IdentityMode,
  PriorityId,
} from '../shared/complaints';

/**
 * Penyimpanan prototype berbasis berkas JSON (satu proses).
 * Antarmuka sengaja dibuat sempit agar mudah diganti ke PostgreSQL/Firestore
 * tanpa mengubah router. Skema SQL padanannya ada di dokumen spesifikasi.
 */

export const DATA_DIR = path.resolve(process.env.COMPLAINT_DATA_DIR || path.join(process.cwd(), 'data'));
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'complaints.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit-log.jsonl');
const OUTBOX_FILE = path.join(DATA_DIR, 'notification-outbox.jsonl');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export interface EvidenceRecord {
  id: string;
  purpose: 'evidence' | 'resolution';
  kind: string;
  originalNameEnc: string; // nama asli dienkripsi (bisa memuat nama orang)
  storedName: string; // nama acak di disk, berkas terenkripsi
  mime: string;
  size: number;
  sha256: string; // hash berkas asli, untuk integritas bukti
  scan: 'clean' | 'not_scanned' | 'infected';
  uploadedAt: string;
  uploadedBy: string; // 'reporter' atau id petugas
}

export interface NoteRecord {
  id: string;
  at: string;
  by: string;
  byName: string;
  role: string;
  type: 'follow_up' | 'finding' | 'committee';
  visibility: 'internal' | 'public';
  text: string;
}

export interface ReferralRecord {
  id: string;
  channel: ChannelId;
  at: string;
  by: string;
  mode: 'link-out' | 'api';
  officialReference?: string; // nomor tiket di kanal resmi, diisi manual oleh petugas
  note?: string;
}

export interface TimelineRecord {
  status: ComplaintStatusId;
  at: string;
  by: string;
  publicNote?: string;
}

export interface ComplaintRecord {
  id: string;
  ticket: string;
  accessCodeHash: string;
  createdAt: string;
  updatedAt: string;
  status: ComplaintStatusId;
  priority: PriorityId;
  suggestedPriority: PriorityId;
  riskFlags: string[];
  assignedChannels: ChannelId[];
  assignedUnit?: string;
  project: {
    projectId?: string;
    name: string;
    registryNo?: string;
    sector: string;
    location: string;
    developer?: string;
  };
  category: ComplaintCategoryId;
  categoryOther?: string;
  viaExchange: boolean;
  involvesOfficial: boolean;
  incidentEnc: string; // detail kejadian dienkripsi
  incidentDate: string; // disimpan terbuka untuk filter/statistik
  identityMode: IdentityMode;
  reporterEnc: string | null; // null untuk anonim
  consents: { dataProcessing: true; goodFaith: true; confidentialityUnderstood: true; dataUseForHandling: true; at: string; version: string };
  evidence: EvidenceRecord[];
  notes: NoteRecord[];
  referrals: ReferralRecord[];
  timeline: TimelineRecord[];
  correctiveSummary?: string; // ringkasan publik tindakan korektif
  resolutionSummary?: string; // hasil pemeriksaan (internal)
  submitterIpHash: string;
}

interface DbShape {
  complaints: ComplaintRecord[];
}

let db: DbShape = { complaints: [] };
try {
  if (fs.existsSync(DB_FILE)) db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
} catch (err) {
  console.error('[complaints] gagal membaca database, memulai kosong:', err);
}

let writeChain: Promise<void> = Promise.resolve();
function persist(): Promise<void> {
  const snapshot = JSON.stringify(db, null, 2);
  writeChain = writeChain.then(async () => {
    const tmp = `${DB_FILE}.${process.pid}.tmp`;
    await fs.promises.writeFile(tmp, snapshot, { mode: 0o600 });
    await fs.promises.rename(tmp, DB_FILE); // atomic replace
  });
  return writeChain;
}

export const complaintStore = {
  all(): ComplaintRecord[] {
    return db.complaints;
  },
  byId(id: string): ComplaintRecord | undefined {
    return db.complaints.find((c) => c.id === id);
  },
  byTicket(ticket: string): ComplaintRecord | undefined {
    return db.complaints.find((c) => c.ticket === ticket);
  },
  async insert(rec: ComplaintRecord): Promise<void> {
    db.complaints.push(rec);
    await persist();
  },
  async update(rec: ComplaintRecord): Promise<void> {
    rec.updatedAt = new Date().toISOString();
    await persist();
  },
};

// --- Audit log append-only dengan rantai hash (tamper-evident) ---------------
export interface AuditEntry {
  seq: number;
  at: string;
  actor: string; // 'public', 'reporter', atau id petugas
  role: string;
  action: string;
  complaintId?: string;
  ticket?: string;
  detail?: Record<string, unknown>; // TIDAK BOLEH memuat identitas pelapor
  prevHash: string;
  hash: string;
}

let lastAudit: { seq: number; hash: string } = { seq: 0, hash: 'GENESIS' };
try {
  if (fs.existsSync(AUDIT_FILE)) {
    const lines = fs.readFileSync(AUDIT_FILE, 'utf8').trim().split('\n').filter(Boolean);
    if (lines.length) {
      const last = JSON.parse(lines[lines.length - 1]) as AuditEntry;
      lastAudit = { seq: last.seq, hash: last.hash };
    }
  }
} catch {
  /* mulai rantai baru */
}

let auditChain: Promise<void> = Promise.resolve();
export function audit(e: Omit<AuditEntry, 'seq' | 'at' | 'prevHash' | 'hash'>): Promise<void> {
  const entry: Omit<AuditEntry, 'hash'> = {
    seq: lastAudit.seq + 1,
    at: new Date().toISOString(),
    ...e,
    prevHash: lastAudit.hash,
  };
  const hash = crypto.createHash('sha256').update(JSON.stringify(entry)).digest('hex');
  const full: AuditEntry = { ...entry, hash };
  lastAudit = { seq: full.seq, hash };
  auditChain = auditChain.then(() => fs.promises.appendFile(AUDIT_FILE, JSON.stringify(full) + '\n', { mode: 0o600 }));
  return auditChain;
}

export function readAudit(filter?: { complaintId?: string }): AuditEntry[] {
  if (!fs.existsSync(AUDIT_FILE)) return [];
  const rows = fs
    .readFileSync(AUDIT_FILE, 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as AuditEntry);
  return filter?.complaintId ? rows.filter((r) => r.complaintId === filter.complaintId) : rows;
}

/** Memeriksa keutuhan rantai hash audit log. */
export function verifyAuditChain(): { ok: boolean; brokenAt?: number; count: number } {
  const rows = readAudit();
  let prev = 'GENESIS';
  for (const r of rows) {
    const { hash, ...rest } = r;
    const recomputed = crypto.createHash('sha256').update(JSON.stringify(rest)).digest('hex');
    if (r.prevHash !== prev || recomputed !== hash) return { ok: false, brokenAt: r.seq, count: rows.length };
    prev = hash;
  }
  return { ok: true, count: rows.length };
}

export function appendOutbox(msg: Record<string, unknown>): void {
  fs.appendFileSync(OUTBOX_FILE, JSON.stringify({ at: new Date().toISOString(), ...msg }) + '\n', { mode: 0o600 });
}
