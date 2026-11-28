/** Uji validasi data proyek yang diisi operator (shared/projects.ts). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeProject, isValidProjectId, validateStep, validateForPublish } from './projects';
import { createEmptyProject } from '../src/utils/carbonCalc';
import { completeProject } from './testFixtures';

const base = () => completeProject('proj-uji-01');

test('sanitizeProject menerima proyek valid', () => {
  const { project, errors } = sanitizeProject(base());
  assert.deepEqual(errors, []);
  assert.equal(project?.projectName, 'Proyek Uji');
});

test('sanitizeProject menolak nama kosong dan alokasi tidak 100%', () => {
  const { project, errors } = sanitizeProject({ ...base(), projectName: '', shareCompanyPct: 0 });
  assert.equal(project, undefined);
  assert.equal(errors.length, 2);
  assert.ok(errors.some((e) => e.startsWith('Tahap 1:')));
  assert.ok(errors.some((e) => e.startsWith('Tahap 4:')));
});

test('mode draf menerima proyek yang belum lengkap dan menandainya draf', () => {
  const { project, errors } = sanitizeProject({ ...createEmptyProject('proj-draf-1'), projectName: 'Setengah jadi' }, 'draft');
  assert.deepEqual(errors, []);
  assert.equal(project?.publicationStatus, 'draft');
  const pub = sanitizeProject(base());
  assert.equal(pub.project?.publicationStatus, 'published');
});

test('validateStep memeriksa kolom wajib per tahap', () => {
  const empty = createEmptyProject('proj-x');
  assert.deepEqual(validateStep(empty, 1).map((i) => i.field), ['projectName', 'referenceCode', 'companyName', 'villageLocation', 'projectPeriod', 'category']);
  assert.deepEqual(validateStep(empty, 2).map((i) => i.field), ['forestAreaHa']);
  assert.ok(validateStep({ ...base(), controlPercentage: 0 }, 3).some((i) => i.field === 'controlPercentage'));
  assert.ok(validateStep({ ...base(), shareCompanyPct: 30 }, 4).some((i) => i.field === 'shares'));
  assert.ok(validateStep({ ...base(), vvbName: ' ' }, 5).some((i) => i.field === 'vvbName'));
  // Volume transaksi tidak boleh melebihi unit terverifikasi dikurangi buffer.
  const over = { ...base(), bufferPct: 10, transactionInputs: [{ id: 't', date: '2026-01-02', volumeUnits: 361, pricePerUnitIDR: 1, channel: 'Bursa Karbon' as const, retired: false, buyerType: '', offsetPurpose: '' }] };
  assert.ok(validateStep(over, 6).some((i) => i.field === 'transactionInputs'));
  assert.deepEqual(validateStep({ ...over, transactionInputs: [{ ...over.transactionInputs[0], volumeUnits: 360 }] }, 6), []);
  // Jalur perdagangan wajib dipilih untuk setiap transaksi.
  assert.ok(validateStep({ ...over, transactionInputs: [{ ...over.transactionInputs[0], volumeUnits: 360, channel: '' as const }] }, 6).some((i) => i.field === 'transactionInputs'));
  assert.ok(validateStep(empty, 1).some((i) => i.field === 'category' && i.message.includes('Sektor')));
  assert.deepEqual(validateForPublish(base()), []);
});

test('sektor energi tidak menyimpan informasi restorasi', () => {
  const { project } = sanitizeProject({ ...base(), category: 'Energi Bersih', restorationInfo: 'Penanaman' });
  assert.equal(project?.restorationInfo, '');
});

test('sanitizeProject membersihkan angka negatif, persen > 100, dan gambar eksternal', () => {
  const { project } = sanitizeProject({
    ...base(),
    forestAreaHa: -10,
    controlPercentage: 400,
    totalCarbonValueIDR: 'abc',
    heroImage: 'https://contoh.invalid/x.jpg',
  }, 'draft');
  assert.equal(project?.forestAreaHa, 0);
  assert.equal(project?.controlPercentage, 100);
  assert.equal(project?.totalCarbonValueIDR, 0);
  assert.equal(project?.heroImage, '');
});

test('sanitizeProject membatasi panjang teks dan membuang status/kanal tak dikenal', () => {
  const { project } = sanitizeProject({
    ...base(),
    projectName: 'x'.repeat(1000),
    documentInputs: { 'DRAM / PDD': { status: 'Palsu' } },
    transactionInputs: [{ id: 't1', volumeUnits: 5, pricePerUnitIDR: 2, channel: 'Pasar Gelap', retired: 'ya' }],
  }, 'draft');
  assert.equal(project?.projectName.length, 160);
  assert.equal(project?.documentInputs?.['DRAM / PDD']?.status, undefined);
  // Kanal tak dikenal dikosongkan, operator harus memilih ulang.
  assert.equal(project?.transactionInputs?.[0].channel, '');
  assert.equal(project?.transactionInputs?.[0].retired, false);
});

test('isValidProjectId menolak karakter berbahaya', () => {
  assert.equal(isValidProjectId('proj-abc_123'), true);
  assert.equal(isValidProjectId('../etc/passwd'), false);
  assert.equal(isValidProjectId('<script>'), false);
});
