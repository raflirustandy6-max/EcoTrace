/**
 * Uji integrasi API modul pengaduan (server Express sungguhan, folder data sementara).
 * Dijalankan oleh `npm test`.
 */
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'cip-test-'));
process.env.COMPLAINT_DATA_DIR = DATA;
delete process.env.COMPLAINT_USERS;
delete process.env.NOTIFY_WEBHOOK_URL;
delete process.env.OFFICIAL_INTEGRATION_ENABLED;

let server: Server;
let B = '';

const jpg = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10]),
  Buffer.from('Exif\0\0GPSDATA!'),
  Buffer.from([0xff, 0xdb, 0x00, 0x04, 0x00, 0x00, 0xff, 0xda, 0x00, 0x02]),
  Buffer.from('IMGDATA'),
  Buffer.from([0xff, 0xd9]),
]);
const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');

const payload = (over: Record<string, unknown> = {}) => ({
  project: { projectId: 'proj-wilayah-a', name: 'Proyek Restorasi Hutan Wilayah A', registryNo: 'ET-REG-2026-WLA-001', sector: 'Hutan & Gambut', location: 'Desa Bukit Damai' },
  category: 'benefit_delay',
  incident: {
    date: '2026-10-01',
    location: 'Balai Desa',
    chronology: 'Dana bagi hasil semester pertama belum diterima kelompok tani hingga November 2026 sesuai kesepakatan.',
    impact: 'Patroli hutan terhenti.',
    expectedAction: 'Audit penyaluran.',
  },
  reporter: { identityMode: 'confidential', name: 'Siti Uji', contact: 'siti.uji@example.org' },
  consents: { dataProcessing: true, goodFaith: true, confidentialityUnderstood: true, dataUseForHandling: true },
  ...over,
});

function form(p: unknown, opts: { startedAt?: number; website?: string; files?: { name: string; buf: Buffer }[] } = {}) {
  const fd = new FormData();
  fd.append('payload', JSON.stringify(p));
  fd.append('startedAt', String(opts.startedAt ?? Date.now() - 10_000));
  fd.append('website', opts.website ?? '');
  fd.append('evidenceKinds', JSON.stringify((opts.files ?? []).map(() => 'document')));
  for (const f of opts.files ?? []) fd.append('evidence', new Blob([new Uint8Array(f.buf)]), f.name);
  return fd;
}

// Token disimpan per pengguna agar uji tidak melampaui batas percobaan masuk (10 per 15 menit).
const tokens = new Map<string, string>();
async function login(username: string, password: string) {
  const cached = tokens.get(username);
  if (cached) return cached;
  const t = await loginFresh(username, password);
  tokens.set(username, t);
  return t;
}
async function loginFresh(username: string, password: string) {
  const r = await fetch(`${B}/api/staff/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
  return ((await r.json()) as { token: string }).token;
}
const auth = (t: string) => ({ Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' });

let ticket = '';
let code = '';
let id = '';

before(async () => {
  const express = (await import('express')).default;
  const { complaintsRouter } = await import('./complaintsRouter');
  const { projectsRouter } = await import('./projectsRouter');
  const app = express();
  app.use('/api', projectsRouter);
  app.use('/api', complaintsRouter);
  server = app.listen(0);
  B = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server?.close();
  fs.rmSync(DATA, { recursive: true, force: true });
});

test('kirim pengaduan valid menghasilkan tiket dan kode akses', async () => {
  const r = await fetch(`${B}/api/complaints`, { method: 'POST', body: form(payload(), { files: [{ name: 'foto.jpg', buf: jpg }, { name: 'bukti.pdf', buf: pdf }] }) });
  assert.equal(r.status, 201);
  const j = (await r.json()) as { ticket: string; accessCode: string };
  assert.match(j.ticket, /^CIP-\d{8}-[A-HJ-NP-Z2-9]{6}$/);
  assert.match(j.accessCode, /^[A-HJ-NP-Z2-9]{8}$/);
  ticket = j.ticket;
  code = j.accessCode;
});

test('anti-spam: honeypot dan pengiriman terlalu cepat ditolak', async () => {
  assert.equal((await fetch(`${B}/api/complaints`, { method: 'POST', body: form(payload(), { website: 'http://spam' }) })).status, 400);
  assert.equal((await fetch(`${B}/api/complaints`, { method: 'POST', body: form(payload(), { startedAt: Date.now() }) })).status, 400);
});

test('berkas berbahaya ditolak: exe berganti nama dan PDF ber-JavaScript', async () => {
  const exe = Buffer.from('MZ\x90\x00 executable renamed to pdf');
  const jsPdf = Buffer.from('%PDF-1.4\n1 0 obj<</S /JavaScript /JS (app.alert(1))>>endobj');
  assert.equal((await fetch(`${B}/api/complaints`, { method: 'POST', body: form(payload(), { files: [{ name: 'a.pdf', buf: exe }] }) })).status, 422);
  assert.equal((await fetch(`${B}/api/complaints`, { method: 'POST', body: form(payload(), { files: [{ name: 'b.pdf', buf: jsPdf }] }) })).status, 422);
});

test('validasi server menolak isian tidak lengkap', async () => {
  const r = await fetch(`${B}/api/complaints`, { method: 'POST', body: form({ project: {}, category: 'x' }) });
  assert.equal(r.status, 422);
  const j = (await r.json()) as { fieldErrors: Record<string, string> };
  assert.ok(j.fieldErrors['project.name']);
});

test('lacak: kode benar berhasil tanpa data pribadi, kode salah ditolak dengan pesan sama', async () => {
  const ok = await fetch(`${B}/api/complaints/track`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket, accessCode: code }) });
  assert.equal(ok.status, 200);
  const body = await ok.text();
  assert.ok(!body.includes('Siti Uji') && !body.includes('siti.uji@example.org') && !body.includes('Dana bagi hasil'));
  const bad = await fetch(`${B}/api/complaints/track`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket, accessCode: 'AAAAAAAA' }) });
  const unknown = await fetch(`${B}/api/complaints/track`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: 'CIP-20000101-AAAAAA', accessCode: code }) });
  assert.equal(bad.status, 404);
  assert.equal(unknown.status, 404);
  assert.deepEqual(await bad.json(), await unknown.json());
});

test('data sensitif terenkripsi di disk dan EXIF dihapus', async () => {
  const files = fs.readdirSync(DATA, { recursive: true }) as string[];
  for (const f of files) {
    const full = path.join(DATA, f);
    if (!fs.statSync(full).isFile()) continue;
    const s = fs.readFileSync(full, 'latin1');
    for (const secret of ['Siti Uji', 'siti.uji@example.org', 'Dana bagi hasil', 'GPSDATA', 'IMGDATA', 'foto.jpg']) {
      assert.ok(!s.includes(secret), `"${secret}" terbaca di ${f}`);
    }
  }
});

test('endpoint petugas tanpa token = 401; mode demo: kata sandi apa pun diterima, kosong/peran asing ditolak', async () => {
  assert.equal((await fetch(`${B}/api/staff/complaints`)).status, 401);
  const post = (body: unknown) => fetch(`${B}/api/staff/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await post({ username: 'petugas', password: 'ketik-apa-saja' })).status, 200);
  assert.equal((await post({ username: 'petugas', password: '' })).status, 401);
  assert.equal((await post({ username: 'admin', password: 'apa saja' })).status, 401);
  const meta = (await (await fetch(`${B}/api/complaints/meta`)).json()) as any;
  assert.equal(meta.demoLogin, true);
  assert.deepEqual(meta.demoRoles.map((r: any) => r.username), ['petugas', 'komite', 'regulator']);
  assert.ok(!JSON.stringify(meta).toLowerCase().includes('password'));
});

test('role: officer melihat identitas; komite tidak melihat identitas, kronologi, bukti, dan tidak bisa ubah status', async () => {
  const off = await login('petugas', 'apa saja');
  const kom = await login('komite', 'x');
  const list = (await (await fetch(`${B}/api/staff/complaints?q=ET-REG-2026-WLA`, { headers: auth(off) })).json()) as { id: string }[];
  id = list[0].id;
  const d = (await (await fetch(`${B}/api/staff/complaints/${id}`, { headers: auth(off) })).json()) as any;
  assert.equal(d.reporter.name, 'Siti Uji');
  assert.equal(d.evidence.length, 2);
  const dl = await fetch(`${B}/api/staff/complaints/${id}/evidence/${d.evidence[0].id}`, { headers: auth(off) });
  const bytes = Buffer.from(await dl.arrayBuffer());
  assert.ok(bytes.includes(Buffer.from('IMGDATA')) && !bytes.includes(Buffer.from('GPSDATA')));
  assert.equal(dl.headers.get('x-content-type-options'), 'nosniff');

  const k = (await (await fetch(`${B}/api/staff/complaints/${id}`, { headers: auth(kom) })).json()) as any;
  assert.equal(k.reporter, null);
  assert.equal(k.incident, null);
  assert.deepEqual(k.evidence, []);
  assert.equal((await fetch(`${B}/api/staff/complaints/${id}`, { method: 'PATCH', headers: auth(kom), body: JSON.stringify({ status: 'received' }) })).status, 403);
  assert.equal((await fetch(`${B}/api/staff/complaints/${id}/evidence/${d.evidence[0].id}`, { headers: auth(kom) })).status, 403);
  assert.equal((await fetch(`${B}/api/staff/audit`, { headers: auth(kom) })).status, 403);
});

test('alur status: referred butuh instansi, closed butuh hasil pemeriksaan, sampai Closed', async () => {
  const off = await login('petugas', 'apa saja');
  const reg = await login('regulator', '123');
  const patch = (t: string, b: unknown) => fetch(`${B}/api/staff/complaints/${id}`, { method: 'PATCH', headers: auth(t), body: JSON.stringify(b) });
  for (const s of ['received', 'initial_review', 'under_assessment']) assert.equal((await patch(off, { status: s })).status, 200);
  assert.equal((await patch(off, { status: 'referred' })).status, 422);
  const ref = await fetch(`${B}/api/staff/complaints/${id}/referrals`, { method: 'POST', headers: auth(off), body: JSON.stringify({ channel: 'sp4n_lapor', officialReference: 'LAPOR-123' }) });
  assert.equal(((await ref.json()) as any).mode, 'link-out');
  assert.equal((await patch(off, { status: 'referred' })).status, 200);
  assert.equal((await patch(off, { status: 'received' })).status, 409);
  assert.equal((await patch(reg, { status: 'closed' })).status, 422);
  assert.equal((await patch(reg, { status: 'corrective_action', correctiveSummary: 'Dana tertunda disalurkan.' })).status, 200);
  assert.equal((await patch(reg, { status: 'closed', resolutionSummary: 'Terbukti terlambat; sudah disalurkan.' })).status, 200);
  const tr = (await (await fetch(`${B}/api/complaints/track`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket, accessCode: code }) })).json()) as any;
  assert.equal(tr.status, 'closed');
  assert.equal(tr.officialReferences[0].reference, 'LAPOR-123');
});

test('statistik publik dan ringkasan per proyek tanpa identitas', async () => {
  const s = (await (await fetch(`${B}/api/complaints/stats`)).json()) as any;
  assert.equal(s.total, 1);
  assert.equal(s.resolved, 1);
  assert.equal(s.correctiveActions[0].summary, 'Dana tertunda disalurkan.');
  assert.ok(!JSON.stringify(s).includes('Siti'));
  const bp = (await (await fetch(`${B}/api/complaints/by-project`)).json()) as any;
  assert.equal(bp['proj-wilayah-a'].total, 1);
});

test('integrasi resmi tetap link-out / belum terintegrasi tanpa izin & kredensial', async () => {
  const m = (await (await fetch(`${B}/api/complaints/meta`)).json()) as any;
  for (const ch of m.integrations) assert.equal(ch.mode, 'link-out');
  assert.equal(m.notificationsConfigured, false);
});

test('status integritas proyek hanya ditetapkan regulator dan tercatat di riwayat aktivitas', async () => {
  const pid = 'proj-integritas-uji';
  const put = (body: unknown) => fetch(`${B}/api/projects/${pid}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  // Operator mencoba mengirim status "lolos": diabaikan, proyek baru selalu "menunggu".
  const r0 = (await (await put({ id: pid, projectName: 'Uji Integritas', publicationStatus: 'draft', integrityStatus: 'lolos' })).json()) as any;
  assert.equal(r0.project.integrityStatus, 'menunggu');

  const off = await login('petugas', 'x');
  const kom = await login('komite', 'x');
  const reg = await login('regulator', 'x');
  const set = (t: string, body: unknown) => fetch(`${B}/api/staff/project-integrity/${pid}`, { method: 'POST', headers: auth(t), body: JSON.stringify(body) });
  assert.equal((await set(off, { status: 'lolos' })).status, 403);
  assert.equal((await set(kom, { status: 'lolos' })).status, 403);
  assert.equal((await set(reg, { status: 'tidak-ada' })).status, 400);
  assert.equal((await fetch(`${B}/api/staff/project-integrity/proj-tidak-ada`, { method: 'POST', headers: auth(reg), body: JSON.stringify({ status: 'lolos' }) })).status, 404);
  const ok = await set(reg, { status: 'pengawasan', note: 'Ada catatan sengketa lahan' });
  assert.equal(ok.status, 200);

  const list = (await (await fetch(`${B}/api/staff/project-integrity`, { headers: auth(reg) })).json()) as any[];
  assert.equal(list.find((p) => p.id === pid)?.integrityStatus, 'pengawasan');

  // Simpan ulang oleh operator tidak mengubah status yang ditetapkan regulator.
  const r1 = (await (await put({ id: pid, projectName: 'Uji Integritas 2', publicationStatus: 'draft', integrityStatus: 'lolos' })).json()) as any;
  assert.equal(r1.project.integrityStatus, 'pengawasan');

  const log = (await (await fetch(`${B}/api/staff/audit`, { headers: auth(reg) })).json()) as any[];
  const e = log.find((x) => x.action === 'project.integrity_status');
  assert.equal(e?.detail?.projectId, pid);
  assert.equal(e?.detail?.from, 'menunggu');
  assert.equal(e?.detail?.to, 'pengawasan');
  assert.ok(log.some((x) => x.action === 'access.denied' && x.detail?.perm === 'setProjectIntegrity'));
});

test('audit log berantai hash utuh dan mencatat akses identitas', async () => {
  const off = await login('petugas', 'apa saja');
  const v = (await (await fetch(`${B}/api/staff/audit/verify`, { headers: auth(off) })).json()) as any;
  assert.equal(v.ok, true);
  const log = (await (await fetch(`${B}/api/staff/audit?complaintId=${id}`, { headers: auth(off) })).json()) as any[];
  assert.ok(log.some((e) => e.action === 'complaint.view' && e.detail?.identityRevealed === true));
  assert.ok(!JSON.stringify(log).includes('Siti'));
  // Ubah satu baris -> rantai rusak
  const f = path.join(DATA, 'audit-log.jsonl');
  const lines = fs.readFileSync(f, 'utf8').trim().split('\n');
  lines[0] = lines[0].replace('"reporter"', '"pemalsu"');
  fs.writeFileSync(f, lines.join('\n') + '\n');
  const v2 = (await (await fetch(`${B}/api/staff/audit/verify`, { headers: auth(off) })).json()) as any;
  assert.equal(v2.ok, false);
});
