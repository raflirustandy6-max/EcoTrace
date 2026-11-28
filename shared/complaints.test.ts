import test from 'node:test';
import assert from 'node:assert/strict';
import { validateComplaint, recommendChannels, isAllowedTransition, can, buildComplaintSummaryText, type ComplaintInput } from './complaints';

const valid: ComplaintInput = {
  project: { projectId: 'proj-wilayah-a', name: 'Proyek A', registryNo: 'ET-REG-2026', sector: 'Hutan & Gambut', location: 'Desa X' },
  category: 'benefit_delay',
  incident: { date: '2026-10-01', location: 'Desa X', chronology: 'x'.repeat(60), impact: 'Dana belum diterima', expectedAction: 'Audit penyaluran' },
  reporter: { identityMode: 'confidential', name: 'Budi', contact: 'budi@example.org' },
  consents: { dataProcessing: true, goodFaith: true, confidentialityUnderstood: true, dataUseForHandling: true },
};

test('validasi menerima laporan lengkap', () => assert.deepEqual(validateComplaint(valid), {}));
test('validasi menolak kronologi pendek, kontak salah, persetujuan kosong', () => {
  const e = validateComplaint({ ...valid, incident: { ...valid.incident, chronology: 'pendek' }, reporter: { identityMode: 'open', name: 'A', contact: 'bukan-kontak' }, consents: { ...valid.consents, goodFaith: false } });
  assert.ok(e['incident.chronology']);
  assert.ok(e['reporter.contact']);
  assert.ok(e['consents.goodFaith']);
});
test('anonim tidak wajib nama/kontak', () => assert.deepEqual(validateComplaint({ ...valid, reporter: { identityMode: 'anonymous' } }), {}));
test('tanggal masa depan ditolak', () => assert.ok(validateComplaint({ ...valid, incident: { ...valid.incident, date: '2999-01-01' } })['incident.date']));
test('routing: dampak lingkungan -> e-GAKKUM utama', () => {
  const r = recommendChannels({ category: 'env_social_impact' });
  assert.equal(r[0].channel.id, 'egakkum');
  assert.equal(r[0].primary, true);
});
test('routing: transaksi bursa menambah OJK', () => assert.ok(recommendChannels({ category: 'double_counting', viaExchange: true }).some((r) => r.channel.id === 'ojk')));
test('routing: benefit-sharing -> kementerian sektoral utama', () => assert.equal(recommendChannels({ category: 'benefit_agreement', sector: 'Energi Bersih' })[0].channel.id, 'sector_ministry'));
test('transisi status', () => {
  assert.ok(isAllowedTransition('submitted', 'received'));
  assert.ok(isAllowedTransition('under_assessment', 'corrective_action'));
  assert.ok(!isAllowedTransition('corrective_action', 'received'));
  assert.ok(isAllowedTransition('closed', 'under_assessment'));
});
test('role: komite tidak melihat identitas, publik tidak melihat daftar', () => {
  assert.equal(can('committee', 'viewReporterIdentity'), false);
  assert.equal(can('public', 'viewList'), false);
  assert.equal(can('regulator', 'viewEvidence'), true);
});
test('ringkasan tidak memuat identitas kecuali diminta', () => {
  const t = buildComplaintSummaryText({ ticket: 'CIP-1', createdAt: new Date().toISOString(), input: valid, includeIdentity: false, evidenceNames: [] });
  assert.ok(!t.includes('budi@example.org'));
  assert.ok(t.includes('BELUM otomatis menjadi pengaduan resmi'));
});
