import { hashSecret, verifySecret, type SessionClaims } from './security';

/**
 * Akun petugas. Dibaca dari env COMPLAINT_USERS (JSON, kata sandi nyata).
 * Tanpa COMPLAINT_USERS dan bukan production → MODE DEMO: pengguna memilih peran (petugas/komite/regulator) dan
 * kata sandi apa pun diterima. Tidak ada kata sandi demo yang disimpan di kode.
 * Produksi: ganti dengan SSO/IdP instansi (mis. OIDC) dan MFA. Jangan pernah menaruh akun di frontend.
 *
 * Format COMPLAINT_USERS:
 * [{"id":"off-1","name":"Petugas A","role":"officer","password":"..."},
 *  {"id":"kom-1","name":"Komite Wilayah A","role":"committee","password":"...","projectIds":["<id proyek>"]}]
 * projectIds ["*"] = komite boleh melihat pengaduan semua proyek.
 */
interface StaffUser {
  id: string;
  username: string;
  name: string;
  role: SessionClaims['role'];
  passwordHash: string;
  projectIds?: string[];
}

interface RawUser {
  id: string;
  username?: string;
  name: string;
  role: SessionClaims['role'];
  password: string;
  projectIds?: string[];
}

/** Peran demo. Tanpa kata sandi; komite demo melihat semua proyek yang diisi pengguna. */
export const DEMO_ROLES: { username: string; name: string; role: SessionClaims['role']; label: string; projectIds?: string[] }[] = [
  { username: 'petugas', name: 'Petugas Pengaduan (Demo)', role: 'officer', label: 'Petugas Pengaduan' },
  { username: 'komite', name: 'Komite Manfaat Proyek (Demo)', role: 'committee', label: 'Komite Manfaat Proyek', projectIds: ['*'] },
  { username: 'regulator', name: 'Regulator/Auditor (Demo)', role: 'regulator', label: 'Regulator / Auditor' },
];

function loadUsers(): StaffUser[] {
  let raw: RawUser[] = [];
  if (process.env.COMPLAINT_USERS) {
    try {
      raw = JSON.parse(process.env.COMPLAINT_USERS);
    } catch {
      console.error('[complaints] COMPLAINT_USERS bukan JSON yang valid.');
    }
  } else if (process.env.NODE_ENV !== 'production') {
    console.warn('[complaints] MODE DEMO: pilih peran, kata sandi apa pun diterima. Jangan dipakai di production.');
  }
  return raw.map((u) => ({
    id: u.id,
    username: (u.username || u.id).toLowerCase(),
    name: u.name,
    role: u.role,
    projectIds: u.projectIds,
    passwordHash: hashSecret(u.password),
  }));
}

const USERS = loadUsers();

export function authenticate(username: string, password: string): StaffUser | null {
  if (demoAccountsEnabled()) {
    // Mode demo: kata sandi tidak diperiksa, cukup tidak kosong. Peran tetap menentukan hak akses & audit log.
    const d = DEMO_ROLES.find((x) => x.username === username.trim().toLowerCase());
    if (!d || !password.trim()) return null;
    return { id: `${d.username}-demo`, username: d.username, name: d.name, role: d.role, projectIds: d.projectIds, passwordHash: '' };
  }
  const u = USERS.find((x) => x.username === username.trim().toLowerCase());
  if (!u) {
    verifySecret(password, hashSecret('dummy')); // samakan waktu respons
    return null;
  }
  return verifySecret(password, u.passwordHash) ? u : null;
}

export function demoAccountsEnabled(): boolean {
  return !process.env.COMPLAINT_USERS && process.env.NODE_ENV !== 'production';
}
