import { OFFICIAL_CHANNELS, type ChannelId } from '../shared/complaints';
import { appendOutbox } from './store';

/**
 * ADAPTER KANAL RESMI (integration-ready).
 *
 * Status saat ini: TIDAK ADA integrasi API dengan KLH/BPLH (e-GAKKUM, SP4N-LAPOR!), OJK,
 * atau instansi lain. Portal ini TIDAK melakukan scraping dan TIDAK mengirim otomatis ke situs pemerintah.
 *
 * Mode 'link-out' (default): pengguna/petugas diarahkan ke kanal resmi dan membawa ringkasan pengaduan.
 * Mode 'api': hanya aktif bila SEMUA syarat terpenuhi:
 *   1. ada perjanjian/izin resmi dengan instansi,
 *   2. spesifikasi API resmi tersedia dan sudah diimplementasikan di submitViaApi(),
 *   3. kredensial diisi lewat environment variable di server (bukan di frontend),
 *   4. OFFICIAL_INTEGRATION_ENABLED=true.
 */

export type IntegrationMode = 'link-out' | 'api';

interface AdapterConfig {
  baseUrlEnv: string;
  apiKeyEnv: string;
}

const ADAPTER_ENV: Partial<Record<ChannelId, AdapterConfig>> = {
  egakkum: { baseUrlEnv: 'EGAKKUM_API_BASE_URL', apiKeyEnv: 'EGAKKUM_API_KEY' },
  sp4n_lapor: { baseUrlEnv: 'SP4N_LAPOR_API_BASE_URL', apiKeyEnv: 'SP4N_LAPOR_API_KEY' },
  ojk: { baseUrlEnv: 'OJK_API_BASE_URL', apiKeyEnv: 'OJK_API_KEY' },
};

/** Daftar adapter yang kodenya SUDAH diimplementasikan sesuai spesifikasi resmi. Saat ini kosong. */
const IMPLEMENTED_API_ADAPTERS: ChannelId[] = [];

export function integrationMode(channel: ChannelId): IntegrationMode {
  const cfg = ADAPTER_ENV[channel];
  if (
    process.env.OFFICIAL_INTEGRATION_ENABLED === 'true' &&
    cfg &&
    process.env[cfg.baseUrlEnv] &&
    process.env[cfg.apiKeyEnv] &&
    IMPLEMENTED_API_ADAPTERS.includes(channel)
  ) {
    return 'api';
  }
  return 'link-out';
}

export function integrationStatus() {
  return (Object.keys(OFFICIAL_CHANNELS) as ChannelId[]).map((id) => ({
    id,
    name: OFFICIAL_CHANNELS[id].name,
    url: OFFICIAL_CHANNELS[id].url,
    mode: integrationMode(id),
    label:
      integrationMode(id) === 'api'
        ? 'Integrasi resmi aktif'
        : 'Belum terintegrasi — pengaduan perlu diajukan sendiri melalui kanal resmi',
  }));
}

export interface ReferralPayload {
  ticket: string;
  category: string;
  projectName: string;
  registryNo?: string;
  summary: string; // ringkasan tanpa identitas pelapor kecuali ada persetujuan & dasar hukum
}

export class IntegrationNotAvailableError extends Error {
  constructor(channel: ChannelId) {
    super(`Integrasi API dengan ${OFFICIAL_CHANNELS[channel].name} belum tersedia. Gunakan rujukan manual melalui kanal resmi.`);
  }
}

/** Dipanggil saat petugas merujuk. Pada mode link-out tidak mengirim apa pun ke luar. */
export async function submitReferral(channel: ChannelId, _payload: ReferralPayload): Promise<{ mode: IntegrationMode; reference?: string }> {
  if (integrationMode(channel) === 'link-out') return { mode: 'link-out' };
  // Tempat implementasi resmi. Sengaja tidak diisi tanpa spesifikasi API dan izin dari instansi.
  throw new IntegrationNotAvailableError(channel);
}

// --- Notifikasi perubahan status ------------------------------------------
/**
 * Notifikasi hanya dikirim bila NOTIFY_WEBHOOK_URL dikonfigurasi (mis. ke layanan email/SMS milik pengelola).
 * Tanpa konfigurasi, pesan dicatat di outbox lokal sebagai simulasi dan tidak dikirim ke siapa pun.
 */
export async function notifyStatusChange(args: { ticket: string; status: string; statusLabel: string; contact?: string | null }): Promise<'sent' | 'queued_simulation' | 'failed' | 'skipped'> {
  if (!args.contact) return 'skipped';
  const message = {
    ticket: args.ticket,
    status: args.status,
    text: `Status pengaduan ${args.ticket} berubah menjadi "${args.statusLabel}". Cek perkembangan di halaman Lacak Pengaduan.`,
  };
  const url = process.env.NOTIFY_WEBHOOK_URL;
  if (!url) {
    appendOutbox({ channel: 'simulation', ...message }); // kontak tidak dicatat di outbox
    return 'queued_simulation';
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.NOTIFY_WEBHOOK_TOKEN ? { Authorization: `Bearer ${process.env.NOTIFY_WEBHOOK_TOKEN}` } : {}),
      },
      body: JSON.stringify({ ...message, to: args.contact }),
    });
    return res.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
