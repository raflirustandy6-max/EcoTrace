/**
 * Uji integrasi API data proyek (/api/projects) dengan folder data sementara.
 * Portal harus mulai kosong dan hanya menyimpan isian yang valid.
 */
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { completeProject } from '../shared/testFixtures';

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'cip-proj-test-'));
process.env.COMPLAINT_DATA_DIR = DATA;

let server: Server;
let B = '';

const valid = { ...completeProject('proj-api-uji-1'), projectName: 'Proyek API Uji' };
const put = (id: string, body: unknown, contentType = 'application/json') =>
  fetch(`${B}/api/projects/${id}`, { method: 'PUT', headers: { 'Content-Type': contentType }, body: JSON.stringify(body) });

before(async () => {
  const express = (await import('express')).default;
  const { projectsRouter } = await import('./projectsRouter');
  const app = express();
  app.use('/api', projectsRouter);
  server = app.listen(0);
  B = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server?.close();
  fs.rmSync(DATA, { recursive: true, force: true });
});

test('GET /api/projects mulai kosong', async () => {
  const r = await fetch(`${B}/api/projects`);
  assert.equal(r.status, 200);
  assert.deepEqual(((await r.json()) as { projects: unknown[] }).projects, []);
});

test('PUT menyimpan proyek valid ke berkas data dan GET mengembalikannya', async () => {
  const r = await put(valid.id, valid);
  assert.equal(r.status, 201);
  const list = ((await (await fetch(`${B}/api/projects`)).json()) as { projects: { id: string; totalCarbonValueIDR: number }[] }).projects;
  assert.equal(list.length, 1);
  assert.equal(list[0].totalCarbonValueIDR, 1000);
  const onDisk = JSON.parse(fs.readFileSync(path.join(DATA, 'projects.json'), 'utf8'));
  assert.equal(onDisk.projects[0].id, valid.id);
});

test('PUT memperbarui proyek yang sama (bukan menggandakan)', async () => {
  const r = await put(valid.id, { ...valid, totalCarbonValueIDR: 2000 });
  assert.equal(r.status, 200);
  const list = ((await (await fetch(`${B}/api/projects`)).json()) as { projects: { totalCarbonValueIDR: number }[] }).projects;
  assert.equal(list.length, 1);
  assert.equal(list[0].totalCarbonValueIDR, 2000);
});

test('PUT menolak data tidak valid, id berbahaya, dan bukan JSON', async () => {
  assert.equal((await put('proj-api-uji-2', { ...valid, projectName: '' })).status, 400);
  assert.equal((await put('proj-api-uji-3', { ...valid, shareCompanyPct: 0 })).status, 400);
  assert.equal((await put('bad%20id%3C', valid)).status, 400);
  assert.equal((await put('proj-api-uji-4', valid, 'text/plain')).status, 415);
});

test('draf boleh belum lengkap, tidak tampil di GET publik, tampil dengan ?status=all', async () => {
  const draft = { id: 'proj-api-draf-1', projectName: 'Draf', publicationStatus: 'draft' };
  assert.equal((await put(draft.id, draft)).status, 201);
  const pub = ((await (await fetch(`${B}/api/projects`)).json()) as { projects: { id: string }[] }).projects;
  assert.ok(!pub.some((p) => p.id === draft.id));
  const all = ((await (await fetch(`${B}/api/projects?status=all`)).json()) as { projects: { id: string; publicationStatus: string }[] }).projects;
  assert.equal(all.find((p) => p.id === draft.id)?.publicationStatus, 'draft');
  // Publikasi draf yang belum lengkap ditolak.
  assert.equal((await put(draft.id, { ...draft, publicationStatus: 'published' })).status, 400);
  assert.equal((await fetch(`${B}/api/projects/${draft.id}`, { method: 'DELETE' })).status, 204);
});

test('DELETE menghapus proyek', async () => {
  const r = await fetch(`${B}/api/projects/${valid.id}`, { method: 'DELETE' });
  assert.equal(r.status, 204);
  const list = ((await (await fetch(`${B}/api/projects`)).json()) as { projects: unknown[] }).projects;
  assert.equal(list.length, 0);
  assert.equal((await fetch(`${B}/api/projects/${valid.id}`, { method: 'DELETE' })).status, 404);
});
