import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Kunci enkripsi data sensitif (identitas pelapor, kronologi, berkas bukti).
 * Produksi: WAJIB diisi lewat env COMPLAINT_ENCRYPTION_KEY (32 byte, base64) dan disimpan di secret manager.
 * Pengembangan: bila kosong, dibuat kunci acak per proses (data lama tidak bisa dibaca setelah restart).
 */
function loadKey(): Buffer {
  const raw = process.env.COMPLAINT_ENCRYPTION_KEY;
  if (raw) {
    const k = Buffer.from(raw, 'base64');
    if (k.length !== 32) throw new Error('COMPLAINT_ENCRYPTION_KEY harus 32 byte dalam base64.');
    return k;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('COMPLAINT_ENCRYPTION_KEY wajib diisi di production.');
  }
  // Mode pengembangan: kunci dibuat sekali dan disimpan di folder data agar data tetap terbaca setelah restart.
  // Ini HANYA untuk prototype; di production kunci wajib berasal dari secret manager.
  const dir = path.resolve(process.env.COMPLAINT_DATA_DIR || path.join(process.cwd(), 'data'));
  const keyFile = path.join(dir, '.dev-encryption-key');
  fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(keyFile)) {
    const k = Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'base64');
    if (k.length === 32) return k;
  }
  const k = crypto.randomBytes(32);
  fs.writeFileSync(keyFile, k.toString('base64'), { mode: 0o600 });
  console.warn('[complaints] COMPLAINT_ENCRYPTION_KEY kosong: memakai kunci pengembangan di data/.dev-encryption-key (prototype saja).');
  return k;
}

const KEY = loadKey();

export function encryptBuffer(plain: Buffer): Buffer {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]);
}

export function decryptBuffer(blob: Buffer): Buffer {
  const iv = blob.subarray(0, 12);
  const tag = blob.subarray(12, 28);
  const enc = blob.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]);
}

export function encryptJson(obj: unknown): string {
  return encryptBuffer(Buffer.from(JSON.stringify(obj), 'utf8')).toString('base64');
}

export function decryptJson<T>(b64: string): T {
  return JSON.parse(decryptBuffer(Buffer.from(b64, 'base64')).toString('utf8')) as T;
}

// --- Hash kata sandi & kode akses (scrypt) ---------------------------------
export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(secret, salt, 32);
  return `${salt.toString('base64')}:${hash.toString('base64')}`;
}

export function verifySecret(secret: string, stored: string): boolean {
  const [saltB64, hashB64] = stored.split(':');
  if (!saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = crypto.scryptSync(secret, Buffer.from(saltB64, 'base64'), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

// --- Token sesi bertanda tangan HMAC ----------------------------------------
const SESSION_SECRET = (() => {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET (>= 32 karakter) wajib diisi di production.');
  return crypto.randomBytes(32).toString('hex');
})();

export interface SessionClaims {
  sub: string;
  name: string;
  role: 'officer' | 'committee' | 'regulator';
  projectIds?: string[]; // untuk komite: proyek yang boleh diakses
  exp: number;
}

export function signToken(claims: Omit<SessionClaims, 'exp'>, ttlSeconds = 8 * 3600): string {
  const body = Buffer.from(JSON.stringify({ ...claims, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyToken(token: string | undefined): SessionClaims | null {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionClaims;
    if (claims.exp < Date.now() / 1000) return null;
    return claims;
  } catch {
    return null;
  }
}

// --- Nomor tiket & kode akses ----------------------------------------------
const TICKET_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa 0/O/1/I agar mudah dibaca

function randomFrom(alphabet: string, n: number): string {
  let out = '';
  const bytes = crypto.randomBytes(n);
  for (let i = 0; i < n; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export function generateTicket(now = new Date()): string {
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
  return `CIP-${ymd}-${randomFrom(TICKET_ALPHABET, 6)}`;
}

export function generateAccessCode(): string {
  return randomFrom(TICKET_ALPHABET, 8);
}

export function hashIp(ip: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(ip).digest('hex').slice(0, 16);
}

// --- Rate limiter sederhana (in-memory, per IP) -----------------------------
// Produksi multi-instance: ganti dengan Redis / gateway rate limit.
export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  // Bersihkan entri kedaluwarsa berkala agar memori tidak tumbuh tanpa batas.
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [k, arr] of hits) if (!arr.some((t) => now - t < windowMs)) hits.delete(k);
  }, Math.min(windowMs, 10 * 60 * 1000));
  sweep.unref?.();
  return (key: string): boolean => {
    const now = Date.now();
    const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (arr.length >= max) {
      hits.set(key, arr);
      return false;
    }
    arr.push(now);
    hits.set(key, arr);
    return true;
  };
}

// --- Pemeriksaan berkas -----------------------------------------------------
export type SniffedType = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf' | 'video/mp4';

/** Menentukan tipe berkas dari magic bytes, bukan dari ekstensi atau header klien. */
export function sniffFileType(buf: Buffer): SniffedType | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') return 'video/mp4';
  return null;
}

/** PDF dengan JavaScript/aksi otomatis ditolak (risiko konten aktif). */
export function pdfHasActiveContent(buf: Buffer): boolean {
  const s = buf.toString('latin1');
  return /\/JavaScript|\/JS\s|\/Launch|\/EmbeddedFile|\/OpenAction\s*<<[^>]*\/S\s*\/JavaScript/.test(s);
}

/** Hapus segmen EXIF (APP1) dari JPEG agar lokasi GPS/perangkat pelapor tidak ikut tersimpan. */
export function stripJpegExif(buf: Buffer): Buffer {
  if (!(buf[0] === 0xff && buf[1] === 0xd8)) return buf;
  const parts: Buffer[] = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return buf; // struktur tak terduga: kembalikan apa adanya
    const marker = buf[i + 1];
    if (marker === 0xda) {
      parts.push(buf.subarray(i)); // Start of Scan: sisa data gambar
      return Buffer.concat(parts);
    }
    const len = buf.readUInt16BE(i + 2);
    const seg = buf.subarray(i, i + 2 + len);
    if (marker !== 0xe1) parts.push(seg); // buang APP1 (EXIF/XMP)
    i += 2 + len;
  }
  return buf;
}

/**
 * Hook pemindaian malware. Prototype: belum terhubung ke antivirus.
 * Untuk produksi, hubungkan ke ClamAV/layanan pemindai (mis. via env MALWARE_SCAN_URL).
 */
export async function scanForMalware(_buf: Buffer): Promise<'clean' | 'not_scanned' | 'infected'> {
  if (!process.env.MALWARE_SCAN_URL) return 'not_scanned';
  try {
    const res = await fetch(process.env.MALWARE_SCAN_URL, { method: 'POST', body: new Uint8Array(_buf) });
    if (!res.ok) return 'not_scanned';
    const j = (await res.json()) as { infected?: boolean };
    return j.infected ? 'infected' : 'clean';
  } catch {
    return 'not_scanned';
  }
}
