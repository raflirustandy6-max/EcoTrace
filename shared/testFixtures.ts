/** Data uji fiktif yang lengkap untuk publikasi (dipakai oleh berkas *.test.ts). */
import { createEmptyProject, type CarbonProject } from '../src/utils/carbonCalc';

export function completeProject(id = 'proj-uji-01'): CarbonProject {
  return {
    ...createEmptyProject(id),
    publicationStatus: 'published',
    projectName: 'Proyek Uji',
    category: 'Hutan & Gambut',
    referenceCode: 'UJI-001',
    companyName: 'PT Contoh Fiktif',
    villageLocation: 'Desa Contoh, Kab. Fiktif',
    projectPeriod: '2025–2035',
    forestAreaHa: 1000,
    beneficialOwnerName: 'Pemilik Fiktif',
    controlPercentage: 60,
    totalCarbonValueIDR: 1000,
    shareCommunityPct: 40,
    sharePatrolPct: 20,
    shareStatePct: 15,
    shareCompanyPct: 25,
    vvbName: 'LVV Fiktif',
    claimedReductionTon: 500,
    verifiedReductionTon: 400,
  };
}
