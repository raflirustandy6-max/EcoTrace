/**
 * Test untuk fungsi carbonCalc.ts yang BENAR-BENAR dipakai aplikasi saat ini.
 *
 * Catatan: versi sebelumnya dari file ini menguji fitur "Registri Publik SRN" dari iterasi AI Studio
 * terdahulu (generateSrnRegistryNumber, getSrnStageStepNumber, calculateNationalSrnSummary, field
 * srnRegistryNumber/carbonUnitsIssued, ekuivalen pohon/mobil). Fitur itu sudah tidak ada di kode maupun
 * UI, sehingga test tersebut dipindahkan apa adanya ke docs/legacy-tests/carbonCalc.srn-legacy.test.ts.txt
 * sebagai acuan bila tim ingin membangun kembali fitur SRN. Tidak ada fitur aplikasi yang dihapus.
 *
 * Aplikasi tidak lagi memuat data proyek bawaan (portal mulai kosong). Angka di file ini hanya
 * FIXTURE UJI yang dibuat di dalam test, bukan data yang ditampilkan ke pengguna.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBenefitBreakdown,
  rebalanceAllocations,
  formatRupiah,
  formatNumberID,
  generateWhatsAppShareText,
  generateCitizenArticleParagraphs,
  createEmptyProject,
  formatDateID,
  resolveProjectIntegrityModules,
  calculateProjectCpir,
  resolveProjectDocuments,
  CarbonProject,
} from './carbonCalc';

test('calculateBenefitBreakdown menghitung bagian Rupiah dan setara lapangan bola', () => {
  const result = calculateBenefitBreakdown({
    totalCarbonValueIDR: 40_000_000_000,
    forestAreaHa: 10_000,
    shareCommunityPct: 35,
    sharePatrolPct: 25,
    shareStatePct: 15,
    shareCompanyPct: 25,
    disbursementProgressPct: 80,
  });
  assert.equal(result.communityIDR, 14_000_000_000);
  assert.equal(result.patrolIDR, 10_000_000_000);
  assert.equal(result.stateIDR, 6_000_000_000);
  assert.equal(result.companyIDR, 10_000_000_000);
  assert.equal(result.disbursedCommunityIDR, 11_200_000_000);
  assert.equal(result.pendingCommunityIDR, 2_800_000_000);
  assert.equal(result.totalPct, 100);
  assert.equal(result.isExact100, true);
  assert.equal(result.footballFieldsEquivalent, 14000);
});

test('calculateBenefitBreakdown aman terhadap input negatif dan pencairan > 100%', () => {
  const r = calculateBenefitBreakdown({
    totalCarbonValueIDR: -5,
    forestAreaHa: 0,
    shareCommunityPct: 50,
    sharePatrolPct: 50,
    shareStatePct: 0,
    shareCompanyPct: 0,
    disbursementProgressPct: 150,
  });
  assert.equal(r.communityIDR, 0);
  assert.equal(r.pendingCommunityIDR, 0);
  assert.equal(r.footballFieldsEquivalent, 0);
});

test('rebalanceAllocations selalu menjaga total 100%', () => {
  const initial = { shareCommunityPct: 35, sharePatrolPct: 25, shareStatePct: 15, shareCompanyPct: 25 };
  const updated = rebalanceAllocations(initial, 'shareCommunityPct', 50);
  const sum = updated.shareCommunityPct + updated.sharePatrolPct + updated.shareStatePct + updated.shareCompanyPct;
  assert.equal(updated.shareCommunityPct, 50);
  assert.equal(sum, 100);
});

test('formatRupiah dan formatNumberID memakai format Indonesia', () => {
  assert.equal(formatRupiah(14_000_000_000), 'Rp 14.000.000.000');
  assert.equal(formatRupiah(14_500_000_000, true), 'Rp 14,50 Miliar');
  assert.equal(formatNumberID(1234567), '1.234.567');
});

/** Fixture uji: proyek lengkap seperti yang diisi operator. */
function fixture(over: Partial<CarbonProject> = {}): CarbonProject {
  return {
    ...createEmptyProject('uji-proyek-1'),
    projectName: 'Proyek Uji',
    companyName: 'PT Uji',
    villageLocation: 'Desa Uji, Wilayah Uji',
    referenceCode: 'UJI-001',
    forestAreaHa: 1000,
    totalCarbonValueIDR: 1_000_000_000,
    beneficialOwnerName: 'Nama Pengendali Uji',
    controlPercentage: 60,
    affiliatedCompanies: 'PT Afiliasi A, PT Afiliasi B',
    integrityStatus: 'lolos',
    shareCommunityPct: 40,
    sharePatrolPct: 20,
    shareStatePct: 15,
    shareCompanyPct: 25,
    disbursementProgressPct: 80,
    claimedReductionTon: 10_000,
    verifiedReductionTon: 9_800,
    bufferPct: 10,
    vvbName: 'LVV Uji',
    zones: [
      { id: 'z1', name: 'Blok 1', ha: 600, x: 30, y: 40, description: 'uji' },
      { id: 'z2', name: 'Blok 2', ha: 400, x: 60, y: 50, description: 'uji' },
    ],
    documentInputs: {
      'DRAM / PDD': { status: 'Terverifikasi', documentCode: 'D-1', issuedDate: '2026-01-10' },
      'Dokumen Izin / Konsesi': { status: 'Terverifikasi' },
      'Laporan Verifikasi': { status: 'Terverifikasi' },
      'Kesepakatan Bagi Hasil Warga': { status: 'Terverifikasi' },
    },
    transactionInputs: [
      { id: 'a', date: '2026-03-18', volumeUnits: 3000, pricePerUnitIDR: 100_000, channel: 'Bursa Karbon', buyerType: 'Pembeli A', offsetPurpose: 'Tujuan A', retired: true },
      { id: 'b', date: '2026-05-01', volumeUnits: 2000, pricePerUnitIDR: 120_000, channel: 'OTC (Perdagangan Langsung)', buyerType: 'Pembeli B', offsetPurpose: 'Tujuan B', retired: false },
      { id: 'c', date: '2026-06-01', volumeUnits: 1000, pricePerUnitIDR: 90_000, channel: 'Bursa Karbon', buyerType: 'Pembeli C', offsetPurpose: 'Tujuan C', retired: true },
    ],
    ...over,
  };
}

test('generateWhatsAppShareText memuat lokasi, pelaksana, dan status integritas', () => {
  const first = fixture();
  const waText = generateWhatsAppShareText(first);
  assert.ok(waText.includes(first.villageLocation));
  assert.ok(waText.includes(first.companyName));
  assert.ok(waText.includes('UJI INTEGRITAS') || waText.includes('PENGAWASAN'));
});

test('generateCitizenArticleParagraphs menghasilkan 3 paragraf berisi nama proyek', () => {
  const p = generateCitizenArticleParagraphs(fixture());
  assert.equal(p.length, 3);
  assert.ok(p[0].includes('Proyek Uji'));
});

test('Proyek kosong: semua angka 0, teks kosong, tanpa dokumen/transaksi karangan', () => {
  const empty = createEmptyProject('kosong-1');
  assert.equal(empty.totalCarbonValueIDR, 0);
  assert.equal(empty.forestAreaHa, 0);
  assert.equal(empty.projectName, '');
  assert.deepEqual(empty.zones, []);

  const m = resolveProjectIntegrityModules(empty);
  assert.equal(m.verification.claimedReductionTon, 0);
  assert.equal(m.verification.verifiedReductionTon, 0);
  assert.equal(m.verification.vvbName, '');
  assert.equal(m.verification.validationDate, '');
  assert.equal(m.verification.methodology, '');
  assert.equal(m.unitTracking.issuedUnits, 0);
  assert.equal(m.unitTracking.bufferPct, 0);
  assert.equal(m.unitTracking.vintageYear, '');
  assert.equal(m.transactions.length, 0);
  assert.equal(m.unitTracking.isConsistent, true);
  for (const d of m.documents) {
    assert.equal(d.status, 'Belum Diisi');
    assert.equal(d.issuedDate, '');
  }
  // CPIR tetap dihitung dengan rumus yang sama (skala 1–5), hasilnya rendah karena data belum diisi.
  assert.ok(m.cpir.overallScore >= 1 && m.cpir.overallScore < 2.8);
});

test('Modul 2 (Project Documentation): 5 dokumen wajib, status dari isian pengguna', () => {
  const docs = resolveProjectDocuments(fixture());
  assert.deepEqual(
    docs.map((d) => d.docType),
    ['DRAM / PDD', 'Laporan Validasi', 'Laporan Verifikasi', 'Dokumen Izin / Konsesi', 'Kesepakatan Bagi Hasil Warga']
  );
  assert.equal(docs[0].status, 'Terverifikasi');
  assert.equal(docs[0].documentCode, 'D-1');
  assert.equal(docs[0].issuedDate, '2026-01-10');
  assert.equal(docs[1].status, 'Belum Diisi'); // Laporan Validasi tidak diisi
  assert.equal(docs[1].documentCode, 'VAL-UJI-001'); // kode diturunkan dari kode referensi isian pengguna
});

test('Modul 3, 4, 5: neraca unit, blok nomor seri, dan transaksi konsisten dengan isian', () => {
  const project = fixture();
  const { verification, unitTracking, transactions } = resolveProjectIntegrityModules(project);

  assert.equal(verification.verificationRatioPct, 98);
  assert.equal(unitTracking.issuedUnits, 9_800);
  assert.equal(unitTracking.bufferUnits, 980);
  assert.equal(unitTracking.transferredUnits, 6_000);
  assert.equal(unitTracking.retiredUnits, 4_000);
  assert.equal(unitTracking.activeTransferredUnits, 2_000);
  assert.equal(unitTracking.availableUnits, 9_800 - 980 - 6_000);
  assert.equal(unitTracking.isConsistent, true);

  const serialTotal = unitTracking.serialBlocks.reduce((acc, b) => acc + b.units, 0);
  assert.equal(serialTotal, unitTracking.issuedUnits);

  // Nilai transaksi = volume × harga yang diisi
  assert.equal(transactions.length, 3);
  const txTotal = transactions.reduce((acc, t) => acc + t.totalValueIDR, 0);
  assert.equal(txTotal, 3000 * 100_000 + 2000 * 120_000 + 1000 * 90_000);

  // Nomor seri: buffer dulu, lalu transaksi retired, lalu aktif — tanpa tumpang tindih
  assert.ok(transactions[0].serialRange.endsWith('0000981 s/d 0003980'));
  assert.ok(transactions[1].serialRange.endsWith('0003981 s/d 0004980'));
  assert.ok(transactions[2].serialRange.endsWith('0004981 s/d 0006980'));
});

test('Modul 4: volume transaksi melebihi unit tersedia ditandai tidak konsisten', () => {
  const project = fixture({
    transactionInputs: [
      { id: 'x', date: '', volumeUnits: 50_000, pricePerUnitIDR: 1, channel: 'Bursa Karbon', buyerType: '', offsetPurpose: '', retired: false },
    ],
  });
  assert.equal(resolveProjectIntegrityModules(project).unitTracking.isConsistent, false);
});

test('Modul 6 (CPIR): skala 1.0–5.0, 5 indikator berbobot 100%, proyek lengkap > proyek kosong', () => {
  const full = resolveProjectIntegrityModules(fixture()).cpir;
  const weak = resolveProjectIntegrityModules(
    fixture({ integrityStatus: 'pengawasan', verifiedReductionTon: 5_000, transactionInputs: [], documentInputs: {} })
  ).cpir;

  assert.equal(full.indicators.length, 5);
  assert.equal(full.indicators.reduce((acc, ind) => acc + ind.weightPct, 0), 100);
  for (const ind of [...full.indicators, ...weak.indicators]) {
    assert.ok(ind.score >= 1.0 && ind.score <= 5.0, `Skor indikator di luar rentang 1-5: ${ind.score}`);
    assert.ok(ind.shortExplanation.length > 10);
    assert.ok(ind.assessmentBasis.length > 10);
  }
  assert.ok(full.overallScore > weak.overallScore);
  assert.ok(full.disclaimer.toLowerCase().includes('simulasi'));
});

test('calculateProjectCpir tetap dapat dipanggil langsung (rumus tidak berubah)', () => {
  const project = fixture();
  const m = resolveProjectIntegrityModules(project);
  const again = calculateProjectCpir({
    project,
    breakdown: calculateBenefitBreakdown(project),
    documents: m.documents,
    verification: m.verification,
    unitTracking: m.unitTracking,
    transactions: m.transactions,
  });
  assert.equal(again.overallScore, m.cpir.overallScore);
});

test('formatDateID mengubah tanggal ISO ke format Indonesia dan menandai yang kosong', () => {
  assert.equal(formatDateID('2026-03-18'), '18 Maret 2026');
  assert.equal(formatDateID(''), 'Belum diisi');
  assert.equal(formatDateID('Triwulan I'), 'Triwulan I');
});

test('Backward compatibility: proyek lama tanpa field opsional tetap ter-resolve tanpa error', () => {
  const minimalLegacyProject: CarbonProject = {
    id: 'legacy-proj-01',
    projectName: 'Proyek Lama',
    villageLocation: 'Desa Lama',
    forestAreaHa: 5000,
    totalCarbonValueIDR: 10_000_000_000,
    companyName: 'PT Lama',
    beneficialOwnerName: 'Nama Uji',
    controlPercentage: 60,
    affiliatedCompanies: 'PT Afiliasi Satu',
    integrityStatus: 'lolos',
    shareCommunityPct: 35,
    sharePatrolPct: 25,
    shareStatePct: 15,
    shareCompanyPct: 25,
    disbursementProgressPct: 70,
    newsHeadline: 'Berita Lama',
    newsSummary30s: 'Ringkasan lama',
    showForestMap: true,
    showBeneficialOwner: true,
    showCommunityFunds: true,
    publishedAt: 'Kemarin',
    heroImage: '',
    zones: [],
  };
  const resolved = resolveProjectIntegrityModules(minimalLegacyProject);
  assert.equal(resolved.documents.length, 5);
  assert.equal(resolved.verification.vvbName, ''); // tidak lagi diisi nama karangan
  assert.equal(resolved.unitTracking.issuedUnits, 0); // tidak lagi ditebak dari luas hutan
  assert.equal(resolved.transactions.length, 0); // tidak lagi dibuat transaksi karangan
  assert.ok(resolved.cpir.overallScore >= 1 && resolved.cpir.overallScore <= 5);
});
