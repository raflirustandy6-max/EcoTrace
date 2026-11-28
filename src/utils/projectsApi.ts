/**
 * Klien API data proyek. Data disimpan di server (bukan di kode), sehingga portal
 * mulai kosong dan hanya menampilkan apa yang diisi operator.
 */
import { createEmptyProject, type CarbonProject } from './carbonCalc';

const DRAFT_KEY = 'ecotrace-draft-project-v2';
const WIZARD_KEY = 'ecotrace-wizard-state-v1';

/** scope 'public' = hanya proyek terbit (Open Publik); 'all' = termasuk draf (Ruang Teknisi). */
export async function fetchProjects(scope: 'public' | 'all' = 'public'): Promise<CarbonProject[]> {
  const res = await fetch(scope === 'all' ? '/api/projects?status=all' : '/api/projects', {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  return Array.isArray(body?.projects) ? (body.projects as CarbonProject[]) : [];
}

async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    const details = Array.isArray(body?.details) ? ` ${body.details.join(' ')}` : '';
    return `${body?.error || `Server menolak permintaan (HTTP ${res.status}).`}${details}`;
  } catch {
    return `Server menolak permintaan (HTTP ${res.status}).`;
  }
}

export async function saveProject(
  project: CarbonProject
): Promise<{ ok: boolean; project?: CarbonProject; error?: string }> {
  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(project),
    });
    if (!res.ok) return { ok: false, error: await readError(res) };
    const body = await res.json();
    return { ok: true, project: body.project as CarbonProject };
  } catch {
    return { ok: false, error: 'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.' };
  }
}

export async function deleteProject(id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) return { ok: false, error: await readError(res) };
    return { ok: true };
  } catch {
    return { ok: false, error: 'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.' };
  }
}

export function loadLocalDraft(): CarbonProject | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && typeof parsed.id === 'string'
      ? { ...createEmptyProject(parsed.id), ...(parsed as CarbonProject) }
      : null;
  } catch {
    return null;
  }
}

export function saveLocalDraft(project: CarbonProject): void {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(project));
  } catch {
    /* penyimpanan peramban penuh/diblokir: abaikan */
  }
}


/** Posisi alur 7 tahap (tahap aktif & tahap terjauh) agar draf bisa dilanjutkan. */
export interface WizardState {
  projectId: string;
  step: number;
  maxStep: number;
}

export function loadWizardState(): WizardState | null {
  try {
    const raw = window.localStorage.getItem(WIZARD_KEY);
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v.projectId === 'string' && Number.isInteger(v.step) && Number.isInteger(v.maxStep) ? v : null;
  } catch {
    return null;
  }
}

export function saveWizardState(state: WizardState): void {
  try {
    window.localStorage.setItem(WIZARD_KEY, JSON.stringify(state));
  } catch {
    /* abaikan */
  }
}
