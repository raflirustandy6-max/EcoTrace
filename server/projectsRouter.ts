/**
 * API data proyek karbon (dasbor Open Publik).
 * Prototype: disimpan di berkas JSON `data/projects.json` (satu proses). Portal mulai KOSONG;
 * semua angka berasal dari isian operator di Ruang Operasional.
 *
 * Catatan keamanan prototype: Ruang Operasional belum memakai login berpassword, sehingga
 * endpoint tulis dilindungi validasi ketat, batas ukuran, rate limit, dan wajib JSON
 * (permintaan lintas-situs tidak bisa mengirim JSON tanpa preflight CORS, yang tidak diizinkan).
 * Produksi: wajibkan autentikasi operator (SSO/IdP) + RBAC sebelum menulis.
 */
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './store';
import { createRateLimiter, hashIp } from './security';
import { PROJECT_LIMITS, isValidProjectId, sanitizeProject } from '../shared/projects';
import { normalizeIntegrityStatus, type CarbonProject, type IntegrityStatus } from '../src/utils/carbonCalc';

const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');

let projects: CarbonProject[] = [];
try {
  if (fs.existsSync(PROJECTS_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(PROJECTS_FILE, 'utf8'));
    const list: unknown[] = Array.isArray(parsed?.projects) ? parsed.projects : [];
    projects = list
      .map((p) => {
        const status = (p as { publicationStatus?: string })?.publicationStatus === 'draft' ? 'draft' : 'publish';
        return sanitizeProject(p, status).project ?? sanitizeProject(p, 'draft').project;
      })
      .filter((p): p is CarbonProject => !!p);
  }
} catch (err) {
  console.error('[projects] gagal membaca data proyek, memulai kosong:', err);
}

let writeChain: Promise<void> = Promise.resolve();
function persist(): Promise<void> {
  const snapshot = JSON.stringify({ projects }, null, 2);
  writeChain = writeChain.then(async () => {
    const tmp = `${PROJECTS_FILE}.${process.pid}.tmp`;
    await fs.promises.writeFile(tmp, snapshot, { mode: 0o600 });
    await fs.promises.rename(tmp, PROJECTS_FILE);
  });
  return writeChain;
}

const writeLimiter = createRateLimiter(60, 10 * 60 * 1000);

export const projectsRouter = express.Router();
const jsonBody = express.json({ limit: '256kb' });

// Publik: hanya proyek yang sudah dipublikasikan. Ruang Teknisi memakai ?status=all (termasuk draf).
projectsRouter.get('/projects', (req, res) => {
  const all = req.query.status === 'all';
  res.json({ projects: all ? projects : projects.filter((p) => p.publicationStatus !== 'draft') });
});

function guardWrite(req: express.Request, res: express.Response): boolean {
  if (!writeLimiter(hashIp(req.ip || 'unknown'))) {
    res.status(429).json({ error: 'Terlalu banyak perubahan. Coba lagi beberapa menit lagi.' });
    return false;
  }
  if (!isValidProjectId(req.params.id)) {
    res.status(400).json({ error: 'ID proyek tidak valid.' });
    return false;
  }
  return true;
}

projectsRouter.put('/projects/:id', jsonBody, async (req, res) => {
  if (!req.is('application/json')) {
    res.status(415).json({ error: 'Gunakan Content-Type application/json.' });
    return;
  }
  if (!guardWrite(req, res)) return;
  const mode = req.body?.publicationStatus === 'draft' ? 'draft' : 'publish';
  const { project, errors } = sanitizeProject({ ...req.body, id: req.params.id }, mode);
  if (!project) {
    res.status(400).json({ error: 'Data proyek belum lengkap untuk dipublikasikan.', details: errors });
    return;
  }
  const idx = projects.findIndex((p) => p.id === project.id);
  // Status integritas hanya boleh diubah pengawas (Panel Pengawasan). Nilai dari operator diabaikan.
  project.integrityStatus = idx >= 0 ? normalizeIntegrityStatus(projects[idx].integrityStatus) : 'menunggu';
  if (idx < 0 && projects.length >= PROJECT_LIMITS.maxProjects) {
    res.status(409).json({ error: `Batas prototype ${PROJECT_LIMITS.maxProjects} proyek tercapai. Hapus proyek lama terlebih dahulu.` });
    return;
  }
  // Proyek terbaru/diperbarui tampil paling atas.
  if (idx >= 0) projects.splice(idx, 1);
  projects.unshift(project);
  try {
    await persist();
  } catch (err) {
    console.error('[projects] gagal menyimpan:', err);
    res.status(500).json({ error: 'Gagal menyimpan data di server.' });
    return;
  }
  res.status(idx >= 0 ? 200 : 201).json({ project });
});

projectsRouter.delete('/projects/:id', async (req, res) => {
  if (!guardWrite(req, res)) return;
  const idx = projects.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    return;
  }
  projects.splice(idx, 1);
  try {
    await persist();
  } catch (err) {
    console.error('[projects] gagal menyimpan:', err);
    res.status(500).json({ error: 'Gagal menyimpan data di server.' });
    return;
  }
  res.status(204).end();
});

/** Ringkasan proyek untuk Panel Pengawasan (tanpa data pribadi tambahan). */
export function listProjectsForReview() {
  return projects.map((p) => ({
    id: p.id,
    projectName: p.projectName,
    companyName: p.companyName,
    beneficialOwnerName: p.beneficialOwnerName,
    controlPercentage: p.controlPercentage,
    publicationStatus: p.publicationStatus ?? 'publish',
    integrityStatus: normalizeIntegrityStatus(p.integrityStatus),
  }));
}

/** Dipanggil dari rute petugas yang sudah memeriksa izin (lihat complaintsRouter). */
export async function setProjectIntegrityStatus(id: string, status: IntegrityStatus): Promise<{ previous: IntegrityStatus } | null> {
  const p = projects.find((x) => x.id === id);
  if (!p) return null;
  const previous = normalizeIntegrityStatus(p.integrityStatus);
  p.integrityStatus = status;
  await persist();
  return { previous };
}
