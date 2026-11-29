import React, { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react';
import { ComplaintPortal } from './complaints/ComplaintPortal';
import {
  DocumentsModule,
  VerificationModule,
  UnitTrackingModule,
  TransactionsModule,
  CpirModule,
} from './ProjectIntegrityModulesSection';
import { Badge, Card, Disclosure, EmptyState, IconButton, SectionHeader, SimulationBadge, StatTile, Term } from './ui';
import { BrandLogo } from './BrandLogo';
import { GLOSSARY } from '../content/glossary';
import {
  Search,
  TreePine,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
  Share2,
  Check,
  Copy,
  Users,
  Building2,
  Clock,
  ChevronDown,
  ExternalLink,
  X,
  Mail,
  Phone,
  MessageSquareWarning,
  ArrowRight,
  ArrowDown,
  FlaskConical,
  CheckCircle2,
  FolderOpen,
  Wrench,
  LogOut,
} from 'lucide-react';
import {
  CarbonProject,
  ProjectCategory,
  calculateBenefitBreakdown,
  resolveProjectIntegrityModules,
  formatRupiah,
  formatNumberID,
  generateCitizenArticleParagraphs,
  generateWhatsAppShareText,
  orNotFilled,
  integrityLabel,
  type IntegrityStatus,
  defaultHeroImage,
  assetUrl,
} from '../utils/carbonCalc';

interface OpenPublikScreenProps {
  projects: CarbonProject[];
  projectsStatus?: 'loading' | 'ready' | 'error';
  onRetryLoad?: () => void;
  selectedProjectId: string | null;
  onSelectProject: (projectId: string | null) => void;
  onSwitchToLogin: () => void;
  onSwitchToOperasional: (projectToEdit?: CarbonProject) => void;
}

type PublikNavTab = 'beranda' | 'kabar' | 'faq' | 'pengaduan';
type CategoryFilterPill = 'Semua Proyek' | ProjectCategory;

interface CitizenFaqItem {
  id: string;
  question: string;
  answer: string;
}

const CITIZEN_FAQ_LIST: CitizenFaqItem[] = [
  {
    id: 'faq-1',
    question: 'Apa itu Pemilik Manfaat (Beneficial Owner) dan mengapa warga desa perlu tahu?',
    answer:
      'Pemilik Manfaat adalah individu manusia sebenarnya yang mengendalikan dan menikmati keuntungan dari perusahaan pengelola proyek karbon. Dengan membuka nama pengendali utama beserta perusahaan afiliasinya, masyarakat desa dapat memastikan tidak ada perusahaan cangkang atau pihak bermasalah hukum yang mengelola hutan adat dan hutan desa.',
  },
  {
    id: 'faq-2',
    question: 'Bagaimana cara warga mengecek apakah klaim karbon perusahaan itu benar (Anti-Greenwashing)?',
    answer:
      'Pada grafik "Klaim Perusahaan vs. Hasil Verifikasi Lapangan" di portal KarbonKita, warga dapat membandingkan langsung angka ton karbon yang diklaim perusahaan (batang hijau toska) dengan hasil pemeriksaan auditor independen (batang biru). Jika selisihnya jauh lebih rendah, proyek tersebut akan diberi penanda pengawasan agar masyarakat waspada terhadap potensi greenwashing.',
  },
  {
    id: 'faq-3',
    question: 'Berapa persen dana penjualan karbon yang menjadi hak masyarakat lokal & desa penjaga hutan?',
    answer:
      'Besaran alokasi bagi hasil warga ditetapkan secara terbuka di dalam perjanjian proyek karbon desa, di luar biaya operasional patroli dan perawatan hutan. Seluruh nilai Rupiah dan persentase pencairannya ke Kas Desa ditampilkan secara langsung pada Kartu Bagi Hasil Warga.',
  },
  {
    id: 'faq-4',
    question: 'Apa arti status "Lolos Uji Integritas (Hijau)" dan "Dalam Pengawasan Hukum (Merah)"?',
    answer:
      'Status "Lolos Uji Integritas" menandakan badan usaha dan pemilik manfaatnya bebas dari catatan sengketa lahan warga, patuh kewajiban negara (PNBP), serta penyaluran dana desanya berjalan sesuai jadwal. Status "Dalam Pengawasan Hukum" menandakan adanya catatan audit, keterlambatan salur dana desa, atau verifikasi lapangan yang sedang ditinjau bersama masyarakat. Status "Menunggu Verifikasi" berarti proyek belum diperiksa. Ketiga status ini ditetapkan oleh petugas pengawas pemerintah, bukan oleh pengembang proyek.',
  },
  {
    id: 'faq-5',
    question: 'Bagaimana cara menyebarkan laporan bagi hasil karbon ini ke grup WhatsApp warga atau Balai Desa?',
    answer:
      'Klik tombol hijau "Lihat Detail" pada proyek desa Anda, lalu tekan tombol "Bagikan Kabar ke WhatsApp Warga" di bagian bawah dasbor. Sistem otomatis merangkum luas hutan, nama pemilik manfaat, status integritas, dan jumlah Rupiah hak warga ke dalam format pesan singkat yang siap disalin atau dikirim ke WhatsApp.',
  },
];

/** Subtle SVG Honeycomb Pattern inspired by 213807 / 213658 / 213736 */
export const HoneycombWatermark: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-32 h-32',
  color = '#16A34A',
}) => (
  <svg
    viewBox="0 0 140 140"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <g stroke={color} strokeWidth="1.8" opacity="0.22">
      <polygon points="30,10 45,18 45,35 30,43 15,35 15,18" fill={color} fillOpacity="0.08" />
      <polygon points="62,10 77,18 77,35 62,43 47,35 47,18" fill={color} fillOpacity="0.14" />
      <polygon points="94,10 109,18 109,35 94,43 79,35 79,18" fill={color} fillOpacity="0.06" />
      <polygon points="46,38 61,46 61,63 46,71 31,63 31,46" fill={color} fillOpacity="0.12" />
      <polygon points="78,38 93,46 93,63 78,71 63,63 63,46" fill={color} fillOpacity="0.18" />
      <polygon points="110,38 125,46 125,63 110,71 95,63 95,46" fill={color} fillOpacity="0.09" />
      <polygon points="62,66 77,74 77,91 62,99 47,91 47,74" fill={color} fillOpacity="0.07" />
      <polygon points="94,66 109,74 109,91 94,99 79,91 79,74" fill={color} fillOpacity="0.15" />
    </g>
  </svg>
);

/** Label sumbu ringkas: 1.234 → "1 rb", 2.500.000 → "2,5 jt". */
function IntegrityBadge({ status }: { status: IntegrityStatus }) {
  const tone = status === 'lolos' ? 'success' : status === 'pengawasan' ? 'danger' : 'neutral';
  const icon =
    status === 'lolos' ? (
      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
    ) : status === 'pengawasan' ? (
      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
    ) : (
      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
    );
  return (
    <Badge tone={tone} icon={icon}>
      {integrityLabel(status)}
    </Badge>
  );
}

function formatAxisTon(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace('.', ',').replace(/,0$/, '')} jt`;
  if (v >= 1_000) return `${formatNumberID(Math.round(v / 1_000))} rb`;
  return formatNumberID(Math.round(v));
}

function ChartEmpty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-600">
      {children}
    </div>
  );
}

/** Memecah label sumbu grafik menjadi maksimal dua baris agar tidak terpotong. */
function splitChartLabel(label: string, max = 13): [string, string?] {
  if (label.length <= max) return [label];
  const words = label.split(' ');
  let first = '';
  let i = 0;
  while (i < words.length && (first + (first ? ' ' : '') + words[i]).length <= max) {
    first += (first ? ' ' : '') + words[i];
    i++;
  }
  if (!first) return [label.slice(0, max - 1) + '…'];
  let rest = words.slice(i).join(' ');
  if (rest.length > max) rest = rest.slice(0, max - 1) + '…';
  return [first, rest || undefined];
}

export const OpenPublikScreen: React.FC<OpenPublikScreenProps> = ({
  projects,
  projectsStatus = 'ready',
  onRetryLoad,
  selectedProjectId,
  onSelectProject,
  onSwitchToLogin,
  onSwitchToOperasional,
}) => {
  const [activeNavTab, setActiveNavTab] = useState<PublikNavTab>('beranda');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryPill, setActiveCategoryPill] =
    useState<CategoryFilterPill>('Semua Proyek');
  const [tableStatusTab, setTableStatusTab] = useState<'semua' | IntegrityStatus>('semua');
  const [faqSearch, setFaqSearch] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-1');
  const [activeZoneId, setActiveZoneId] = useState<string | null>(null);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [copiedWA, setCopiedWA] = useState(false);
  // Modul 8 — Complaint & Audit
  const [complaintProjectId, setComplaintProjectId] = useState<string | null>(null);
  const [complaintSummary, setComplaintSummary] = useState<Record<string, { total: number; inProgress: number; resolved: number }>>({});
  useEffect(() => {
    fetch('/api/complaints/by-project')
      .then((r) => (r.ok ? r.json() : {}))
      .then(setComplaintSummary)
      .catch(() => setComplaintSummary({}));
  }, [selectedProjectId, activeNavTab]);
  const openComplaintPortal = (projectId: string | null) => {
    setComplaintProjectId(projectId);
    onSelectProject(null);
    setActiveNavTab('pengaduan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  // Filter projects by top hero search + category pills
  const categoryFilteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((proj) => {
      const cat = proj.category || 'Hutan & Gambut';
      const matchesCat =
        activeCategoryPill === 'Semua Proyek' ? true : cat === activeCategoryPill;
      if (!q) return matchesCat;
      const haystack =
        `${proj.projectName} ${proj.companyName} ${proj.villageLocation} ${proj.newsHeadline} ${proj.beneficialOwnerName} ${proj.referenceCode || ''}`.toLowerCase();
      return matchesCat && haystack.includes(q);
    });
  }, [projects, searchQuery, activeCategoryPill]);

  // Saring daftar proyek menurut status integritas (pencarian & kategori sudah diterapkan di atas)
  const tableFilteredProjects = useMemo(
    () =>
      categoryFilteredProjects.filter((proj) =>
        tableStatusTab === 'semua' ? true : proj.integrityStatus === tableStatusTab
      ),
    [categoryFilteredProjects, tableStatusTab]
  );

  // Kamus istilah (halaman Tanya Jawab) ikut tersaring oleh kotak pencarian FAQ
  const filteredGlossary = useMemo(() => {
    const q = faqSearch.trim().toLowerCase();
    const all = Object.values(GLOSSARY);
    if (!q) return all;
    return all.filter((g) => g.term.toLowerCase().includes(q) || g.short.toLowerCase().includes(q));
  }, [faqSearch]);

  // Tinggi header disimpan sebagai variabel CSS agar navigasi modul menempel tepat di bawahnya
  const headerRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const apply = () => document.documentElement.style.setProperty('--publik-header-h', `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Modal WhatsApp dapat ditutup dengan tombol Escape
  useEffect(() => {
    if (!showWhatsAppModal) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setShowWhatsAppModal(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showWhatsAppModal]);

  // Aggregate KPI metrics dynamically from active projects
  const aggregateKPIs = useMemo(() => {
    const list = categoryFilteredProjects;
    let totalCarbonIDR = 0;
    let totalDisbursedVillageIDR = 0;
    let totalAllocatedVillageIDR = 0;
    let sumCommunityPct = 0;
    let sumPatrolPct = 0;
    let sumStatePct = 0;
    let sumCompanyPct = 0;
    let lolosCount = 0;
    let pengawasanCount = 0;
    let menungguCount = 0;

    list.forEach((p) => {
      const b = calculateBenefitBreakdown(p);
      totalCarbonIDR += p.totalCarbonValueIDR;
      totalDisbursedVillageIDR += b.disbursedCommunityIDR;
      totalAllocatedVillageIDR += b.communityIDR;
      sumCommunityPct += p.shareCommunityPct;
      sumPatrolPct += p.sharePatrolPct;
      sumStatePct += p.shareStatePct;
      sumCompanyPct += p.shareCompanyPct;
      if (p.integrityStatus === 'lolos') lolosCount++;
      else if (p.integrityStatus === 'pengawasan') pengawasanCount++;
      else menungguCount++;
    });

    const count = Math.max(1, list.length);
    return {
      totalCarbonIDR,
      totalDisbursedVillageIDR,
      totalAllocatedVillageIDR,
      avgCommunityPct: Math.round((sumCommunityPct / count) * 10) / 10,
      avgPatrolPct: Math.round((sumPatrolPct / count) * 10) / 10,
      avgStatePct: Math.round((sumStatePct / count) * 10) / 10,
      avgCompanyPct: Math.round((sumCompanyPct / count) * 10) / 10,
      lolosCount,
      pengawasanCount,
      menungguCount,
      totalProjects: list.length,
    };
  }, [categoryFilteredProjects, projects]);

  const filteredFaqs = useMemo(() => {
    const q = faqSearch.trim().toLowerCase();
    if (!q) return CITIZEN_FAQ_LIST;
    return CITIZEN_FAQ_LIST.filter(
      (item) =>
        item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q)
    );
  }, [faqSearch]);

  const handleOpenDetail = (projectId: string) => {
    onSelectProject(projectId);
    const target = projects.find((p) => p.id === projectId);
    if (target && target.zones.length > 0) {
      setActiveZoneId(target.zones[0].id);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyWhatsApp = (project: CarbonProject) => {
    const text = generateWhatsAppShareText(project);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedWA(true);
    setTimeout(() => setCopiedWA(false), 2500);
  };

  /** Label sumbu grafik dari isian operator (desa pertama, atau nama proyek). */
  const chartLabelFor = (p: CarbonProject) =>
    (p.villageLocation || '').split(',')[0].trim() || p.projectName || 'Tanpa nama';

  // Grafik klaim vs verifikasi: hanya proyek yang sudah mengisi data emisi (tanpa data rekap contoh).
  const antiGreenwashingSeries = useMemo(() => {
    const activeList = categoryFilteredProjects;
    return activeList
      .map((p, idx) => ({
        label: chartLabelFor(p),
        fullTitle: p.projectName,
        claimed: Math.max(0, Number(p.claimedReductionTon) || 0),
        verified: Math.max(0, Number(p.verifiedReductionTon) || 0),
        status: p.integrityStatus,
        id: p.id || `p-${idx}`,
      }))
      .filter((d) => d.claimed > 0 || d.verified > 0);
  }, [categoryFilteredProjects, projects]);

  // Grafik pencairan dana desa vs hak warga: hanya proyek dengan nilai hak warga > 0.
  const disbursementComboSeries = useMemo(() => {
    const activeList = categoryFilteredProjects;
    return activeList
      .map((p) => {
        const b = calculateBenefitBreakdown(p);
        return {
          label: chartLabelFor(p),
          disbursedJuta: Math.round(b.disbursedCommunityIDR / 1_000_000),
          targetJuta: Math.round(b.communityIDR / 1_000_000),
          pct: p.disbursementProgressPct,
        };
      })
      .filter((d) => d.targetJuta > 0);
  }, [categoryFilteredProjects, projects]);

  const navItems: { id: PublikNavTab; label: string; onClick: () => void }[] = [
    {
      id: 'beranda',
      label: 'Beranda',
      onClick: () => {
        onSelectProject(null);
        setActiveNavTab('beranda');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      id: 'kabar',
      label: 'Daftar Proyek',
      onClick: () => {
        onSelectProject(null);
        setActiveNavTab('kabar');
        setTimeout(() => document.getElementById('daftar-kabar-section')?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
    },
    {
      id: 'faq',
      label: 'Tanya Jawab',
      onClick: () => {
        onSelectProject(null);
        setActiveNavTab('faq');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    { id: 'pengaduan', label: 'Pengaduan', onClick: () => openComplaintPortal(null) },
  ];

  return (
    <div className="min-h-screen w-full bg-white text-slate-900 flex flex-col relative overflow-x-clip">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg"
      >
        Langsung ke konten utama
      </a>

      {/* Header & navigasi utama */}
      <header ref={headerRef} className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={navItems[0].onClick}
            className="flex items-center rounded-xl py-1 cursor-pointer shrink-0"
            aria-label="KarbonKita, kembali ke beranda"
          >
            <BrandLogo size="lg" />
          </button>

          <nav aria-label="Navigasi utama" className="hidden lg:flex flex-1 items-center justify-center gap-1">
            {navItems.map((item) => {
              const active = !selectedProject && activeNavTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  aria-current={active ? 'page' : undefined}
                  className={`relative px-3.5 py-2 rounded-lg text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-brand-800 after:absolute after:left-3 after:right-3 after:-bottom-[13px] after:h-[3px] after:rounded-full after:bg-brand-700'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <IconButton label="Ganti peran / keluar" icon={<LogOut className="w-[18px] h-[18px]" />} onClick={onSwitchToLogin} />
          </div>
        </div>

        {/* Navigasi ponsel/tablet: satu baris yang dapat digeser */}
        <nav aria-label="Navigasi utama (layar kecil)" className="lg:hidden border-t border-slate-100">
          <ul className="flex gap-1 overflow-x-auto px-3 py-1.5 [scrollbar-width:none]">
            {navItems.map((item) => {
              const active = !selectedProject && activeNavTab === item.id;
              return (
                <li key={item.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={item.onClick}
                    aria-current={active ? 'page' : undefined}
                    className={`px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer ${
                      active ? 'bg-brand-50 text-brand-800' : 'text-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      {!selectedProject && activeNavTab === 'pengaduan' ? (
        <div id="konten-utama" className="flex-1">
          <ComplaintPortal key={complaintProjectId ?? 'none'} projects={projects} initialProjectId={complaintProjectId} />
        </div>
      ) : !selectedProject && activeNavTab === 'faq' ? (
        /* ===================================================================== */
        /* TANYA JAWAB + KAMUS ISTILAH                                           */
        /* ===================================================================== */
        <main id="konten-utama" className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-14">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-brand-900 tracking-tight">Tanya jawab warga</h1>
          <p className="mt-2 text-base text-slate-700 max-w-2xl">
            Pahami hak masyarakat dan cara kerja keterbukaan proyek karbon. Di bagian bawah ada kamus istilah teknis dalam
            bahasa sehari-hari.
          </p>

          <div className="mt-6 relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 pointer-events-none" aria-hidden="true" />
            <label htmlFor="faq-search-input" className="sr-only">
              Cari pertanyaan atau istilah
            </label>
            <input
              id="faq-search-input"
              type="search"
              value={faqSearch}
              onChange={(e) => setFaqSearch(e.target.value)}
              placeholder="Cari pertanyaan atau istilah, misalnya: pemilik manfaat, buffer"
              className="w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 py-3.5 text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-700/15"
            />
          </div>

          <section aria-labelledby="faq-title" className="mt-8">
            <h2 id="faq-title" className="text-xl font-extrabold text-slate-900">
              Pertanyaan yang sering diajukan
            </h2>
            {filteredFaqs.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">Tidak ada pertanyaan yang cocok dengan pencarian.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredFaqs.map((item) => {
                  const isOpen = openFaqId === item.id;
                  return (
                    <div key={item.id} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                      <h3>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={`${item.id}-answer`}
                          onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                          className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition cursor-pointer"
                        >
                          <span className="text-[15px] font-semibold text-slate-900">{item.question}</span>
                          <ChevronDown
                            className={`w-5 h-5 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180 text-brand-700' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      </h3>
                      {isOpen && (
                        <div id={`${item.id}-answer`} className="px-5 pb-5 pt-1 text-[15px] text-slate-700 leading-relaxed">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section aria-labelledby="kamus-title" className="mt-12">
            <h2 id="kamus-title" className="text-xl font-extrabold text-slate-900">
              Kamus istilah
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Istilah bergaris titik di seluruh portal dapat diklik untuk membuka penjelasan yang sama.
            </p>
            {filteredGlossary.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">Tidak ada istilah yang cocok dengan pencarian.</p>
            ) : (
              <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredGlossary.map((g) => (
                  <div key={g.term} className="rounded-xl border border-slate-200 bg-white p-4">
                    <dt className="text-[15px] font-bold text-slate-900">{g.term}</dt>
                    <dd className="mt-1 text-sm text-slate-700 leading-relaxed">{g.short}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <div className="mt-10">
            <button
              type="button"
              onClick={navItems[0].onClick}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-900 text-white text-sm font-semibold transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Kembali ke beranda
            </button>
          </div>
        </main>
      ) : !selectedProject ? (
        /* ===================================================================== */
        /* BERANDA PUBLIK: hero penjelas → filter → KPI → grafik → daftar proyek */
        /* ===================================================================== */
        <main id="konten-utama" className="relative z-10 flex-1 w-full">
          {/* Hero: apa itu KarbonKita + cara membaca */}
          <section className="bg-brand-50/70 border-b border-brand-100" aria-labelledby="hero-title" data-kk-reveal="hero">
            <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-8 lg:gap-12 items-center">
              <div className="kk-hero">
                <h1
                  id="hero-title"
                  className="text-3xl sm:text-[2.6rem] font-extrabold text-brand-900 tracking-tight leading-[1.15]"
                  style={{ textWrap: 'balance' }}
                >
                  Portal Keterbukaan Karbon dan Hutan Warga
                </h1>
                <p className="mt-4 text-base sm:text-lg text-slate-700 leading-relaxed max-w-2xl">
                  Proyek karbon menjual hasil menjaga hutan dan energi bersih kepada perusahaan. KarbonKita menyajikan data proyek
                  tersebut secara sederhana, mulai dari pemilik proyek, nilai penjualan, bagian untuk warga, hingga hasil
                  verifikasi atas klaimnya.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href="#daftar-kabar-section"
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-700 hover:bg-brand-900 px-5 py-3 text-sm font-bold text-white transition"
                  >
                    Lihat daftar proyek
                    <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => openComplaintPortal(null)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-3 text-sm font-bold text-slate-800 transition cursor-pointer"
                  >
                    <MessageSquareWarning className="w-4 h-4" aria-hidden="true" />
                    Laporkan dugaan penyimpangan
                  </button>
                </div>
              </div>

              <Card className="!p-5 sm:!p-6 kk-hero-card">
                <h2 className="text-lg font-extrabold text-slate-900">Cara memakai portal ini</h2>
                <ol className="mt-4 space-y-4">
                  {[
                    { t: 'Lihat uang untuk desa', d: 'Angka di bawah menunjukkan uang hasil jual karbon yang sudah sampai ke desa.' },
                    { t: 'Cari proyek di desa Anda', d: 'Pilih nama proyeknya, lalu tekan tombol Lihat detail.' },
                    { t: 'Cek isi proyeknya', d: 'Lihat siapa pemiliknya, berapa hasil penjualannya, dan berapa bagian untuk warga.' },
                    { t: 'Lapor bila ada yang janggal', d: 'Misalnya uang belum sampai ke desa. Nama Anda bisa dirahasiakan.' },
                  ].map((s, i) => (
                    <li key={s.t} className="flex gap-3">
                      <span className="w-7 h-7 rounded-full bg-brand-700 text-white text-sm font-bold flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <div>
                        <div className="text-[15px] font-bold text-slate-900">{s.t}</div>
                        <div className="text-sm text-slate-600 leading-snug">{s.d}</div>
                      </div>
                    </li>
                  ))}
                </ol>
              </Card>
            </div>
          </section>

          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-12">
            {projectsStatus === 'loading' && projects.length === 0 ? (
              <div role="status" className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                Memuat data proyek…
              </div>
            ) : projectsStatus === 'error' && projects.length === 0 ? (
              <EmptyState
                icon={<AlertTriangle className="w-8 h-8" />}
                title="Data proyek gagal dimuat"
                action={
                  onRetryLoad && (
                    <button
                      type="button"
                      onClick={onRetryLoad}
                      className="mt-2 px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-900 text-white text-sm font-semibold cursor-pointer"
                    >
                      Coba lagi
                    </button>
                  )
                }
              >
                Server tidak dapat dihubungi. Periksa koneksi, lalu coba lagi.
              </EmptyState>
            ) : projects.length === 0 ? (
              <section id="daftar-kabar-section" aria-labelledby="kosong-title">
                <h2 id="kosong-title" className="sr-only">Daftar proyek</h2>
                <EmptyState icon={<FolderOpen className="w-8 h-8" />} title="Belum ada data proyek" />
              </section>
            ) : (
            <>
            {/* Filter tunggal: berlaku untuk angka, grafik, dan daftar */}
            <section aria-labelledby="filter-title" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h2 id="filter-title" className="text-base font-bold text-slate-900">
                Cari dan saring proyek
              </h2>
              <div className="mt-3 flex flex-col lg:flex-row gap-3 lg:items-center">
                <div className="relative flex items-center lg:w-[420px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" aria-hidden="true" />
                  <label htmlFor="hero-publik-search" className="sr-only">
                    Cari nama desa, perusahaan, pemilik manfaat, atau kode proyek
                  </label>
                  <input
                    id="hero-publik-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari desa, perusahaan, pemilik, atau kode proyek"
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-3 text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-700/15"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Hapus pencarian"
                      className="absolute right-2 p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div role="group" aria-label="Jenis proyek" className="flex flex-wrap gap-2">
                  {(['Semua Proyek', 'Hutan & Gambut', 'Energi Bersih', 'Mangrove & Pesisir'] as CategoryFilterPill[]).map((pill) => {
                    const isActive = activeCategoryPill === pill;
                    return (
                      <button
                        key={pill}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setActiveCategoryPill(pill)}
                        className={`px-4 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-brand-800 text-white'
                            : 'bg-white border border-slate-300 text-slate-700 hover:border-brand-700 hover:text-brand-700'
                        }`}
                      >
                        {pill}
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="mt-3 text-[13px] text-slate-600" aria-live="polite">
                Menampilkan <strong>{categoryFilteredProjects.length}</strong> dari {projects.length} proyek.
              </p>
            </section>


            {/* KPI utama, urut menurut kepentingan bagi warga */}
            <section aria-labelledby="kpi-title">
              <SectionHeader
                id="kpi-title"
                title="Ringkasan angka utama"
                description="Angka utama dari proyek yang sedang ditampilkan."
              />
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatTile
                  tone="emerald"
                  label="Dana diterima Kas Desa"
                  value={formatRupiah(aggregateKPIs.totalDisbursedVillageIDR, true)}
                  measures={`${
                    aggregateKPIs.totalAllocatedVillageIDR > 0
                      ? Math.round((aggregateKPIs.totalDisbursedVillageIDR / aggregateKPIs.totalAllocatedVillageIDR) * 100)
                      : 0
                  }% dari hak warga ${formatRupiah(aggregateKPIs.totalAllocatedVillageIDR, true)}`}
                />
                <StatTile
                  tone="sky"
                  label="Rata-rata bagian warga"
                  value={`${aggregateKPIs.avgCommunityPct.toFixed(1).replace('.', ',')}%`}
                  measures="Porsi penjualan karbon untuk masyarakat desa."
                />
                <StatTile
                  tone="amber"
                  label="Total nilai karbon terjual"
                  value={formatRupiah(aggregateKPIs.totalCarbonIDR, true)}
                  measures={`Dari ${aggregateKPIs.totalProjects} proyek.`}
                />
                <StatTile
                  tone="violet"
                  label="Proyek dipantau"
                  value={aggregateKPIs.totalProjects}
                  unit="proyek"
                  measures={
                    <span className="mt-1 grid grid-cols-3 gap-1.5 text-center">
                      {[
                        { n: aggregateKPIs.lolosCount, t: 'Lolos', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
                        { n: aggregateKPIs.pengawasanCount, t: 'Diawasi', cls: 'border-rose-200 bg-rose-50 text-rose-700' },
                        { n: aggregateKPIs.menungguCount, t: 'Menunggu', cls: 'border-slate-200 bg-slate-50 text-slate-700' },
                      ].map((x) => (
                        <span key={x.t} className={`block rounded-lg border px-1 py-1.5 ${x.cls}`}>
                          <span className="block text-base font-extrabold tabular-nums leading-none">{x.n}</span>
                          <span className="mt-1 block text-xs font-semibold">{x.t}</span>
                        </span>
                      ))}
                    </span>
                  }
                />
              </div>
            </section>

            {/* Grafik */}
            <section aria-labelledby="grafik-title">
              <SectionHeader
                id="grafik-title"
                title="Distribusi Dana dan Verifikasi Klaim"
                description="Pembagian dana, status integritas, verifikasi emisi, dan penyaluran ke desa."
              />
              <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Grafik 1: pembagian dana */}
                {(() => {
                  const r = 60;
                  const C = 2 * Math.PI * r;
                  const parts = [
                    { label: 'Warga desa penjaga hutan', pct: aggregateKPIs.avgCommunityPct, color: '#146c38' },
                    { label: 'Patroli & perawatan hutan', pct: aggregateKPIs.avgPatrolPct, color: '#4ade80' },
                    { label: 'Setoran negara (PNBP)', pct: aggregateKPIs.avgStatePct, color: '#d97706' },
                    { label: 'Perusahaan pelaksana', pct: aggregateKPIs.avgCompanyPct, color: '#94a3b8' },
                  ];
                  let offset = 0;
                  return (
                    <Card>
                      <h3 className="text-lg font-bold text-slate-900">Pembagian Nilai Penjualan</h3>
                      <p className="mt-1 text-sm text-slate-600">
                        Rata-rata alokasi dari proyek yang ditampilkan.
                      </p>
                      <div className="mt-5 grid grid-cols-1 sm:grid-cols-[176px_1fr] gap-6 items-center">
                        <div className="relative w-44 h-44 mx-auto">
                          <svg className="w-44 h-44 -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
                            <circle cx="80" cy="80" r={r} fill="transparent" stroke="#f1f5f9" strokeWidth="22" />
                            {parts.map((p) => {
                              const len = (p.pct / 100) * C;
                              const el = (
                                <circle
                                  key={p.label}
                                  cx="80"
                                  cy="80"
                                  r={r}
                                  fill="transparent"
                                  stroke={p.color}
                                  strokeWidth="22"
                                  strokeDasharray={`${len} ${C - len}`}
                                  strokeDashoffset={-offset}
                                />
                              );
                              offset += len;
                              return el;
                            })}
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                            <span className="text-2xl font-extrabold text-brand-800 tabular-nums">
                              {aggregateKPIs.avgCommunityPct.toFixed(1).replace('.', ',')}%
                            </span>
                            <span className="text-xs font-semibold text-slate-600">untuk warga</span>
                          </div>
                        </div>
                        <ul className="space-y-3 text-sm">
                          {parts.map((p) => (
                            <li key={p.label}>
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-2 text-slate-700">
                                  <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: p.color }} aria-hidden="true" />
                                  {p.label === 'Setoran negara (PNBP)' ? (
                                    <span>
                                      Setoran negara (<Term k="pnbp">PNBP</Term>)
                                    </span>
                                  ) : (
                                    p.label
                                  )}
                                </span>
                                <span className="font-bold text-slate-900 tabular-nums">{p.pct}%</span>
                              </div>
                              <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
                                <div className="h-full rounded-full" style={{ width: `${p.pct}%`, background: p.color }} />
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </Card>
                  );
                })()}

                {/* Grafik 2: status integritas */}
                {(() => {
                  const r = 60;
                  const C = 2 * Math.PI * r;
                  const total = Math.max(1, aggregateKPIs.totalProjects);
                  const lolosArc = (aggregateKPIs.lolosCount / total) * C;
                  const pengawasanArc = (aggregateKPIs.pengawasanCount / total) * C;
                  const menungguArc = (aggregateKPIs.menungguCount / total) * C;
                  return (
                    <Card>
                      <h3 className="text-lg font-bold text-slate-900">Status Integritas Pemilik Manfaat</h3>
                      <p className="mt-1 text-sm text-slate-600">
                        Hasil pemeriksaan pengawas terhadap <Term k="beneficialOwner">pemilik manfaat</Term> setiap proyek.
                      </p>
                      <div className="mt-5 grid grid-cols-1 sm:grid-cols-[176px_1fr] gap-6 items-center">
                        <div className="relative w-44 h-44 mx-auto">
                          <svg className="w-44 h-44 -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
                            <circle cx="80" cy="80" r={r} fill="transparent" stroke="#f1f5f9" strokeWidth="22" />
                            <circle cx="80" cy="80" r={r} fill="transparent" stroke="#146c38" strokeWidth="22" strokeDasharray={`${lolosArc} ${C - lolosArc}`} />
                            <circle
                              cx="80"
                              cy="80"
                              r={r}
                              fill="transparent"
                              stroke="#e11d48"
                              strokeWidth="22"
                              strokeDasharray={`${pengawasanArc} ${C - pengawasanArc}`}
                              strokeDashoffset={-lolosArc}
                            />
                            <circle
                              cx="80"
                              cy="80"
                              r={r}
                              fill="transparent"
                              stroke="#94a3b8"
                              strokeWidth="22"
                              strokeDasharray={`${menungguArc} ${C - menungguArc}`}
                              strokeDashoffset={-(lolosArc + pengawasanArc)}
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                            <span className="text-2xl font-extrabold text-slate-900 tabular-nums">{aggregateKPIs.totalProjects}</span>
                            <span className="text-xs font-semibold text-slate-600">proyek</span>
                          </div>
                        </div>
                        <ul className="space-y-3 text-sm">
                          <li className="flex items-start justify-between gap-3">
                            <span className="flex items-start gap-2 text-slate-700">
                              <ShieldCheck className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
                              <Term k="integritasLolos">Lolos uji integritas</Term>
                            </span>
                            <span className="font-bold text-slate-900 tabular-nums whitespace-nowrap">{aggregateKPIs.lolosCount} proyek</span>
                          </li>
                          <li className="flex items-start justify-between gap-3">
                            <span className="flex items-start gap-2 text-slate-700">
                              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                              <Term k="dalamPengawasan">Dalam pengawasan</Term>
                            </span>
                            <span className="font-bold text-slate-900 tabular-nums whitespace-nowrap">{aggregateKPIs.pengawasanCount} proyek</span>
                          </li>
                          <li className="flex items-start justify-between gap-3">
                            <span className="flex items-start gap-2 text-slate-700">
                              <Clock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                              Menunggu verifikasi
                            </span>
                            <span className="font-bold text-slate-900 tabular-nums whitespace-nowrap">{aggregateKPIs.menungguCount} proyek</span>
                          </li>
                        </ul>
                      </div>
                    </Card>
                  );
                })()}

                {/* Grafik 3: klaim vs verifikasi */}
                <Card className="flex flex-col">
                  <h3 className="text-lg font-bold text-slate-900">Klaim Emisi dan Hasil Verifikasi</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Dalam ton karbon. Batang abu-abu menunjukkan klaim pengembang dan batang hijau menunjukkan hasil verifikasi independen.
                  </p>
                  <div className="mt-5 w-full overflow-x-auto">
                    {(() => {
                      if (antiGreenwashingSeries.length === 0)
                        return <ChartEmpty>Belum ada proyek yang mengisi klaim dan hasil verifikasi emisi.</ChartEmpty>;
                      const maxVal = Math.max(1, ...antiGreenwashingSeries.flatMap((d) => [d.claimed, d.verified]));
                      const chartH = 190;
                      const chartW = 520;
                      const leftPad = 52;
                      const bottomPad = 44;
                      const topPad = 14;
                      const usableW = chartW - leftPad - 16;
                      const slotW = usableW / Math.max(1, antiGreenwashingSeries.length);
                      return (
                        <svg
                          viewBox={`0 0 ${chartW} ${chartH + bottomPad + topPad}`}
                          className="w-full h-auto min-w-[460px]"
                          role="img"
                          aria-label={`Perbandingan klaim dan hasil verifikasi: ${antiGreenwashingSeries
                            .map((d) => `${d.label} klaim ${formatNumberID(d.claimed)}, terverifikasi ${formatNumberID(d.verified)} ton`)
                            .join('; ')}`}
                        >
                          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                            const y = topPad + chartH - ratio * chartH;
                            return (
                              <g key={i}>
                                <line x1={leftPad} y1={y} x2={chartW - 12} y2={y} stroke="#e2e8f0" strokeWidth="1" />
                                <text x={leftPad - 8} y={y + 4} textAnchor="end" fontSize="12" fill="#64748b">
                                  {formatAxisTon(ratio * maxVal)}
                                </text>
                              </g>
                            );
                          })}
                          {antiGreenwashingSeries.map((item, idx) => {
                            const cx = leftPad + idx * slotW + slotW / 2;
                            const barW = Math.min(22, slotW * 0.34);
                            const hC = Math.max(4, (item.claimed / maxVal) * chartH);
                            const hV = Math.max(4, (item.verified / maxVal) * chartH);
                            const [l1, l2] = splitChartLabel(item.label);
                            return (
                              <g key={item.id}>
                                <title>{`${item.fullTitle}: klaim ${formatNumberID(item.claimed)} t, terverifikasi ${formatNumberID(item.verified)} t`}</title>
                                <rect x={cx - barW - 2} y={topPad + chartH - hC} width={barW} height={hC} rx="3" fill="#94a3b8" />
                                <rect x={cx + 2} y={topPad + chartH - hV} width={barW} height={hV} rx="3" fill="#146c38" />
                                <text x={cx} y={topPad + chartH + 18} textAnchor="middle" fontSize="12" fill="#334155">
                                  {l1}
                                </text>
                                {l2 && (
                                  <text x={cx} y={topPad + chartH + 33} textAnchor="middle" fontSize="12" fill="#334155">
                                    {l2}
                                  </text>
                                )}
                              </g>
                            );
                          })}
                        </svg>
                      );
                    })()}
                  </div>
                  <div className="mt-auto pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-700">
                    <span className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded-sm bg-[#94a3b8]" aria-hidden="true" /> Klaim pengembang
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded-sm bg-[#146c38]" aria-hidden="true" /> Hasil verifikasi independen
                    </span>
                  </div>
                </Card>

                {/* Grafik 4: realisasi pencairan */}
                <Card className="flex flex-col">
                  <h3 className="text-lg font-bold text-slate-900">Penyaluran Dana Desa</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Dalam juta rupiah. Batang hijau menunjukkan dana yang sudah diterima <Term k="kasDesa" /> dan garis oranye menunjukkan jumlah yang disepakati.
                  </p>
                  <div className="mt-5 w-full overflow-x-auto">
                    {(() => {
                      if (disbursementComboSeries.length === 0)
                        return <ChartEmpty>Belum ada proyek dengan nilai hak warga minimal Rp 1 juta.</ChartEmpty>;
                      const maxVal = Math.max(1, ...disbursementComboSeries.flatMap((d) => [d.disbursedJuta, d.targetJuta]));
                      const chartH = 190;
                      const chartW = 520;
                      const leftPad = 56;
                      const bottomPad = 44;
                      const topPad = 14;
                      const usableW = chartW - leftPad - 16;
                      const slotW = usableW / Math.max(1, disbursementComboSeries.length);
                      const pts = disbursementComboSeries.map((item, idx) => ({
                        cx: leftPad + idx * slotW + slotW / 2,
                        cy: topPad + chartH - Math.max(4, (item.targetJuta / maxVal) * chartH),
                      }));
                      return (
                        <svg
                          viewBox={`0 0 ${chartW} ${chartH + bottomPad + topPad}`}
                          className="w-full h-auto min-w-[460px]"
                          role="img"
                          aria-label={`Realisasi pencairan dana desa: ${disbursementComboSeries
                            .map((d) => `${d.label} cair ${formatNumberID(d.disbursedJuta)} juta dari target ${formatNumberID(d.targetJuta)} juta`)
                            .join('; ')}`}
                        >
                          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                            const y = topPad + chartH - ratio * chartH;
                            return (
                              <g key={i}>
                                <line x1={leftPad} y1={y} x2={chartW - 12} y2={y} stroke="#e2e8f0" strokeWidth="1" />
                                <text x={leftPad - 8} y={y + 4} textAnchor="end" fontSize="12" fill="#64748b">
                                  {formatNumberID(Math.round(ratio * maxVal))}
                                </text>
                              </g>
                            );
                          })}
                          {disbursementComboSeries.map((item, idx) => {
                            const cx = leftPad + idx * slotW + slotW / 2;
                            const barW = Math.min(34, slotW * 0.48);
                            const h = Math.max(4, (item.disbursedJuta / maxVal) * chartH);
                            const [l1, l2] = splitChartLabel(item.label);
                            return (
                              <g key={idx}>
                                <title>{`${item.label}: cair ${formatNumberID(item.disbursedJuta)} juta dari ${formatNumberID(item.targetJuta)} juta`}</title>
                                <rect x={cx - barW / 2} y={topPad + chartH - h} width={barW} height={h} rx="3" fill="#146c38" />
                                <text x={cx} y={topPad + chartH + 18} textAnchor="middle" fontSize="12" fill="#334155">
                                  {l1}
                                </text>
                                {l2 && (
                                  <text x={cx} y={topPad + chartH + 33} textAnchor="middle" fontSize="12" fill="#334155">
                                    {l2}
                                  </text>
                                )}
                              </g>
                            );
                          })}
                          <polyline fill="none" stroke="#d97706" strokeWidth="2.5" points={pts.map((p) => `${p.cx},${p.cy}`).join(' ')} />
                          {pts.map((p, i) => (
                            <circle key={i} cx={p.cx} cy={p.cy} r="4.5" fill="#d97706" stroke="#fff" strokeWidth="1.5" />
                          ))}
                        </svg>
                      );
                    })()}
                  </div>
                  <div className="mt-auto pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-700">
                    <span className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded-sm bg-[#146c38]" aria-hidden="true" /> Sudah cair ke Kas Desa
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-0.5 bg-[#d97706]" aria-hidden="true" /> Target yang disepakati
                    </span>
                  </div>
                </Card>
              </div>
            </section>

            {/* Daftar proyek */}
            <section id="daftar-kabar-section" aria-labelledby="daftar-title">
              <SectionHeader
                id="daftar-title"
                title="Daftar proyek karbon"
                description={
                  <>
                    Pilih <strong className="font-semibold text-brand-700">Lihat detail</strong> untuk membuka ringkasan dan informasi integritas setiap proyek.
                  </>
                }
              />
              <div role="group" aria-label="Saring menurut status integritas" className="mt-5 flex flex-wrap gap-2">
                {(
                  [
                    { id: 'semua', label: 'Semua', count: categoryFilteredProjects.length },
                    { id: 'lolos', label: 'Lolos uji integritas', count: categoryFilteredProjects.filter((p) => p.integrityStatus === 'lolos').length },
                    { id: 'pengawasan', label: 'Dalam pengawasan', count: categoryFilteredProjects.filter((p) => p.integrityStatus === 'pengawasan').length },
                    { id: 'menunggu', label: 'Menunggu verifikasi', count: categoryFilteredProjects.filter((p) => p.integrityStatus === 'menunggu').length },
                  ] as { id: 'semua' | IntegrityStatus; label: string; count: number }[]
                ).map((tab) => {
                  const isActive = tableStatusTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setTableStatusTab(tab.id)}
                      className={`px-4 py-2 rounded-full text-sm font-semibold border transition cursor-pointer ${
                        isActive ? 'bg-brand-50 border-brand-700 text-brand-800' : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {tableFilteredProjects.length === 0 ? (
                <div className="mt-5">
                  <EmptyState
                    icon={<Search className="w-8 h-8" />}
                    title="Tidak ada proyek yang cocok"
                    action={
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setActiveCategoryPill('Semua Proyek');
                          setTableStatusTab('semua');
                        }}
                        className="mt-2 px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        Hapus semua filter
                      </button>
                    }
                  >
                    Coba kata pencarian lain atau hapus filter.
                  </EmptyState>
                </div>
              ) : (
                <ul className="mt-5 space-y-4">
                  {tableFilteredProjects.map((proj) => {
                    const b = calculateBenefitBreakdown(proj);
                    const { cpir } = resolveProjectIntegrityModules(proj);
                    return (
                      <li key={proj.id}>
                        <Card className="!p-0 overflow-hidden">
                          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto] gap-4 lg:gap-6 p-5 lg:items-center">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <IntegrityBadge status={proj.integrityStatus} />
                                <span className="text-[13px] text-slate-600">{proj.category || 'Hutan & Gambut'}</span>
                              </div>
                              <h3 className="mt-2 text-lg font-bold text-slate-900 leading-snug">{proj.projectName}</h3>
                              <p className="text-sm text-slate-600">
                                <MapPin className="inline w-3.5 h-3.5 -mt-0.5 mr-0.5 text-slate-500" aria-hidden="true" />
                                {orNotFilled(proj.villageLocation)} · {formatNumberID(proj.forestAreaHa)} ha
                              </p>
                              <p className="mt-2 text-sm text-slate-800 leading-snug">
                                <span className="font-semibold text-brand-700">Kabar: </span>
                                {orNotFilled(proj.newsHeadline)}
                              </p>
                            </div>
                            <dl className="text-sm space-y-1.5">
                              <div>
                                <dt className="text-xs text-slate-500">Pelaksana</dt>
                                <dd className="font-semibold text-slate-900">{orNotFilled(proj.companyName)}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-slate-500">Pemilik manfaat</dt>
                                <dd className="text-slate-800">
                                  {orNotFilled(proj.beneficialOwnerName)} <span className="text-slate-500">· kendali {proj.controlPercentage}%</span>
                                </dd>
                              </div>
                            </dl>
                            <dl className="text-sm space-y-1.5 tabular-nums">
                              <div>
                                <dt className="text-xs text-slate-500">Bagian warga</dt>
                                <dd className="font-extrabold text-brand-700 text-base">
                                  {formatRupiah(b.communityIDR, true)} <span className="font-semibold text-slate-600 text-sm">({proj.shareCommunityPct}%)</span>
                                </dd>
                                <dd className="text-xs text-slate-600">{proj.disbursementProgressPct}% sudah cair ke desa</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-slate-500">Skor CPIR</dt>
                                <dd className="font-bold text-slate-900">{cpir.overallScore.toFixed(1).replace('.', ',')} / 5,0</dd>
                              </div>
                            </dl>
                            <div className="flex lg:flex-col items-center lg:items-end justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenDetail(proj.id)}
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-900 text-white font-semibold text-sm transition cursor-pointer whitespace-nowrap"
                                aria-label={`Lihat detail ${proj.projectName}`}
                              >
                                Lihat detail
                                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <div className="text-right">
                                <div className="font-mono text-xs text-slate-500">{proj.referenceCode || 'Kode belum diisi'}</div>
                                <div className="text-xs text-slate-500">{proj.projectPeriod || 'Periode belum diisi'}</div>
                              </div>
                            </div>
                          </div>
                        </Card>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-4 text-center text-[13px] text-slate-500">
                Menampilkan {tableFilteredProjects.length} proyek.
              </p>
            </section>
            </>
            )}
          </div>
        </main>
      ) : (
        /* ===================================================================== */
        /* DETAIL PROYEK: ringkasan → navigasi modul → Modul 1–8 berurutan       */
        /* ===================================================================== */
        <main id="konten-utama" className="relative z-10 flex-1 w-full">
          {(() => {
            const breakdown = calculateBenefitBreakdown(selectedProject);
            const paragraphs = generateCitizenArticleParagraphs(selectedProject);
            const modules = resolveProjectIntegrityModules(selectedProject);
            const affiliatesList = selectedProject.affiliatedCompanies
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            const currentZone =
              selectedProject.zones.find((z) => z.id === activeZoneId) || selectedProject.zones[0];
            const lolos = selectedProject.integrityStatus === 'lolos';
            const waiting = selectedProject.integrityStatus === 'menunggu';

            const claimedTon = modules.verification.claimedReductionTon;
            const verifiedTon = modules.verification.verifiedReductionTon;
            const verificationRatio = modules.verification.verificationRatioPct;
            const complaintInfo = complaintSummary[selectedProject.id];

            const moduleNav = [
              { n: 1, id: 'modul-1', label: 'Profil' },
              { n: 2, id: 'modul-2', label: 'Dokumen' },
              { n: 3, id: 'modul-3', label: 'Verifikasi' },
              { n: 4, id: 'modul-4', label: 'Unit karbon' },
              { n: 5, id: 'modul-5', label: 'Transaksi' },
              { n: 6, id: 'modul-6', label: 'Skor CPIR' },
              { n: 7, id: 'modul-7', label: 'Bagi hasil' },
              { n: 8, id: 'modul-8', label: 'Pengaduan' },
            ];

            const shares = [
              { label: 'Warga desa', pct: selectedProject.shareCommunityPct, idr: breakdown.communityIDR, color: '#146c38', strong: true },
              { label: 'Patroli & perawatan hutan', pct: selectedProject.sharePatrolPct, idr: breakdown.patrolIDR, color: '#4ade80' },
              { label: 'Setoran negara (PNBP)', pct: selectedProject.shareStatePct, idr: breakdown.stateIDR, color: '#d97706' },
              { label: 'Perusahaan pelaksana', pct: selectedProject.shareCompanyPct, idr: breakdown.companyIDR, color: '#94a3b8' },
            ];

            return (
              <>
                {/* Kepala halaman proyek */}
                <section className="bg-brand-50/60 border-b border-brand-100" aria-labelledby="proyek-title">
                  <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-8">
                    <button
                      type="button"
                      onClick={() => onSelectProject(null)}
                      className="inline-flex items-center gap-2 py-1 text-sm font-semibold text-brand-700 hover:text-brand-900 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      Kembali ke daftar proyek
                    </button>

                    <div className="mt-4 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
                      <div className="min-w-0 max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <IntegrityBadge status={selectedProject.integrityStatus} />
                          <Badge tone="neutral">{selectedProject.category || 'Hutan & Gambut'}</Badge>
                        </div>
                        <h1 id="proyek-title" className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight text-brand-900 leading-tight">
                          {selectedProject.projectName}
                        </h1>
                        <p className="mt-2 text-base text-slate-700">
                          <MapPin className="inline w-4 h-4 -mt-0.5 mr-1 text-slate-500" aria-hidden="true" />
                          {orNotFilled(selectedProject.villageLocation)} · dikelola {orNotFilled(selectedProject.companyName)}
                        </p>
                        <p className="mt-1 font-mono text-xs text-slate-500">{selectedProject.referenceCode || 'Kode belum diisi'}</p>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => openComplaintPortal(selectedProject.id)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-sm font-semibold transition cursor-pointer"
                        >
                          <MessageSquareWarning className="w-4 h-4" aria-hidden="true" />
                          Laporkan dugaan penyimpangan
                        </button>
                      </div>
                    </div>

                    {/* Empat angka kunci */}
                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <StatTile
                        tone="emerald"
                        label="Hak warga desa"
                        value={formatRupiah(breakdown.communityIDR, true)}
                        measures={`${selectedProject.shareCommunityPct}% dari total penjualan ${formatRupiah(selectedProject.totalCarbonValueIDR, true)}.`}
                      />
                      <StatTile
                        tone="sky"
                        label="Sudah cair ke Kas Desa"
                        value={`${selectedProject.disbursementProgressPct}%`}
                        measures={`${formatRupiah(breakdown.disbursedCommunityIDR, true)} diterima, ${formatRupiah(breakdown.pendingCommunityIDR, true)} belum.`}
                      />
                      <StatTile
                        tone="amber"
                        label="Klaim yang terbukti"
                        value={claimedTon > 0 ? `${verificationRatio}%` : 'Belum diisi'}
                        measures={
                          claimedTon > 0
                            ? `${formatNumberID(verifiedTon)} dari ${formatNumberID(claimedTon)} ton karbon lolos pemeriksaan lapangan.`
                            : 'Klaim dan hasil verifikasi emisi belum diisi operator.'
                        }
                      />
                      <StatTile
                        tone="violet"
                        label="Skor integritas (CPIR)"
                        value={modules.cpir.overallScore.toFixed(1).replace('.', ',')}
                        unit="/ 5,0"
                        measures={modules.cpir.gradeLabel.split(' (')[0]}
                      />
                    </div>

                    <div className="mt-4 rounded-2xl bg-white border border-brand-100 p-4 sm:p-5">
                      <div className="flex items-center gap-2 text-sm font-bold text-brand-700">
                        <Clock className="w-4 h-4" aria-hidden="true" />
                        Ringkasan 30 detik
                      </div>
                      <p className="mt-1.5 text-[15px] leading-relaxed text-slate-800">{selectedProject.newsSummary30s || 'Ringkasan belum diisi operator.'}</p>
                    </div>
                  </div>
                </section>

                {/* Navigasi modul */}
                <nav
                  aria-label="Navigasi bagian proyek"
                  className="sticky top-[var(--publik-header-h,0px)] z-30 bg-white/95 backdrop-blur border-b border-slate-200"
                >
                  <div className="max-w-7xl mx-auto px-4 sm:px-8 overflow-x-auto [scrollbar-width:none]">
                    <ol className="flex w-max mx-auto gap-2 py-3">
                      {moduleNav.map((m) => (
                        <li key={m.id} className="shrink-0">
                          <a
                            href={`#${m.id}`}
                            className="inline-flex items-center px-4 py-2 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-700 transition hover:border-brand-700 hover:text-brand-700 whitespace-nowrap"
                          >
                            {m.label}
                          </a>
                        </li>
                      ))}
                    </ol>
                  </div>
                </nav>

                <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
                  {/* MODUL 1 — PROFIL PROYEK */}
                  <div id="modul-1">
                    <Card as="section" aria-labelledby="modul-1-title" data-testid="modul-1-profil">
                      <SectionHeader
                        id="modul-1-title"
                        moduleNumber={1}
                        moduleLabel="Profil Proyek"
                        icon={<TreePine className="w-3.5 h-3.5" aria-hidden="true" />}
                        title="Siapa pengelolanya dan di mana lokasinya?"
                        description="Data dasar proyek, lokasi kawasan, dan pemilik sebenarnya dari perusahaan pengelola."
                      />

                      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div>
                          <img
                            src={assetUrl(selectedProject.heroImage || defaultHeroImage(selectedProject.category))}
                            alt={`Kawasan ${selectedProject.projectName}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-56 sm:h-64 object-cover rounded-2xl border border-slate-200"
                          />
                          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                            <div>
                              <dt className="text-xs text-slate-500">Pelaksana</dt>
                              <dd className="font-semibold text-slate-900">{orNotFilled(selectedProject.companyName)}</dd>
                            </div>
                            <div>
                              <dt className="text-xs text-slate-500">Jenis proyek</dt>
                              <dd className="font-semibold text-slate-900">{selectedProject.category || 'Hutan & Gambut'}</dd>
                            </div>
                            <div>
                              <dt className="text-xs text-slate-500">Luas kawasan</dt>
                              <dd className="font-semibold text-slate-900 tabular-nums">
                                {formatNumberID(selectedProject.forestAreaHa)} ha
                                <span className="block text-xs font-normal text-slate-600">
                                  setara ±{formatNumberID(breakdown.footballFieldsEquivalent)} lapangan sepak bola
                                </span>
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs text-slate-500">Periode proyek</dt>
                              <dd className="font-semibold text-slate-900">{orNotFilled(selectedProject.projectPeriod)}</dd>
                            </div>
                          </dl>
                          {[
                            ['Deskripsi', selectedProject.description],
                            ['Lokasi kawasan', selectedProject.siteLocation],
                            ['Informasi kawasan', selectedProject.forestAreaInfo],
                            ['Restorasi', selectedProject.restorationInfo],
                          ].some(([, v]) => v && v.trim()) && (
                            <dl className="mt-3 space-y-2 text-sm">
                              {[
                                ['Deskripsi', selectedProject.description],
                                ['Lokasi kawasan', selectedProject.siteLocation],
                                ['Informasi kawasan', selectedProject.forestAreaInfo],
                                ['Restorasi', selectedProject.restorationInfo],
                              ]
                                .filter(([, v]) => v && v.trim())
                                .map(([k, v]) => (
                                  <div key={k}>
                                    <dt className="text-xs text-slate-500">{k}</dt>
                                    <dd className="text-slate-800 leading-relaxed">{v}</dd>
                                  </div>
                                ))}
                            </dl>
                          )}
                        </div>

                        <div>
                          <h3 className="text-base font-bold text-slate-900">Kabar terbaru</h3>
                          <p className="mt-1 text-[15px] font-semibold leading-snug text-slate-800">{orNotFilled(selectedProject.newsHeadline)}</p>
                          <ul className="mt-4 space-y-3 text-sm text-slate-700">
                            <li className="flex gap-2.5">
                              <CheckCircle2 className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>
                                <strong className="text-slate-900">Klaim vs pemeriksaan lapangan:</strong> perusahaan mengklaim{' '}
                                <strong className="tabular-nums">{formatNumberID(claimedTon)} ton karbon</strong>; pemeriksa independen
                                mengesahkan <strong className="tabular-nums">{formatNumberID(verifiedTon)} ton karbon</strong> (
                                {verificationRatio}% terbukti).
                              </span>
                            </li>
                            <li className="flex gap-2.5">
                              <CheckCircle2 className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>
                                <strong className="text-slate-900">Hak Kas Desa:</strong> dari{' '}
                                <strong className="tabular-nums">{formatRupiah(selectedProject.totalCarbonValueIDR)}</strong>, warga{' '}
                                {selectedProject.villageLocation} berhak atas{' '}
                                <strong>
                                  {selectedProject.shareCommunityPct}% ({formatRupiah(breakdown.communityIDR)})
                                </strong>
                                ; yang sudah cair {selectedProject.disbursementProgressPct}%.
                              </span>
                            </li>
                          </ul>
                          <Disclosure className="mt-4" summary="Baca kabar lengkap">
                            <div className="space-y-3 text-[15px] leading-relaxed text-slate-700">
                              {paragraphs.map((para, idx) => (
                                <p key={idx}>{para}</p>
                              ))}
                            </div>
                          </Disclosure>
                        </div>
                      </div>

                      {((selectedProject.showForestMap && selectedProject.zones.length > 0) || selectedProject.showBeneficialOwner) && (
                        <div className="mt-6 grid grid-cols-1 gap-6">
                          {/* Peta lokasi hutan */}
                          {selectedProject.showForestMap && selectedProject.zones.length > 0 && (
                            <div className="rounded-2xl border border-slate-200 p-5">
                              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                                <MapPin className="w-4 h-4 text-brand-700" aria-hidden="true" />
                                Peta lokasi hutan
                              </h3>
                              <p className="text-sm text-slate-600">Pilih blok untuk melihat keterangannya. Peta ilustrasi, bukan peta resmi.</p>
                              <div className="relative mt-3 w-full h-56 rounded-xl bg-[#16291B] overflow-hidden">
                                <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`Ilustrasi batas hutan ${selectedProject.villageLocation}`}>
                                  <defs>
                                    <pattern id="topo-grid-white" width="24" height="24" patternUnits="userSpaceOnUse">
                                      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
                                    </pattern>
                                  </defs>
                                  <rect width="320" height="200" fill="url(#topo-grid-white)" />
                                  <path d="M 10 155 Q 95 130 165 100 T 310 45" fill="none" stroke="rgba(56, 189, 248, 0.4)" strokeWidth="5" strokeLinecap="round" />
                                  <polygon points="45,42 135,22 252,38 278,108 228,172 102,168 38,118" fill="rgba(30, 184, 84, 0.24)" stroke="#4ADE80" strokeWidth="2.5" strokeDasharray="6 3" />
                                  <polygon points="78,62 152,48 220,66 232,118 182,146 98,140" fill="rgba(74, 222, 128, 0.18)" stroke="rgba(163, 230, 53, 0.5)" strokeWidth="1.2" />
                                </svg>
                                {selectedProject.zones.length === 0 && (
                                  <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-lg bg-black/60 px-3 py-2 text-center text-sm text-white">
                                    Belum ada blok kawasan yang diisi operator.
                                  </div>
                                )}
                                {selectedProject.zones.map((zone, idx) => {
                                  const isSel = currentZone?.id === zone.id;
                                  return (
                                    <button
                                      key={zone.id}
                                      type="button"
                                      aria-pressed={isSel}
                                      onClick={() => setActiveZoneId(zone.id)}
                                      style={{ left: `${zone.x}%`, top: `${zone.y}%` }}
                                      className={`absolute -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer shadow-md ${
                                        isSel ? 'bg-brand-500 text-white ring-4 ring-white/40' : 'bg-white text-slate-900 hover:bg-emerald-100'
                                      }`}
                                    >
                                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                      Blok {idx + 1}
                                    </button>
                                  );
                                })}
                                <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-xs text-white bg-black/60 px-2.5 py-1 rounded-lg">
                                  <span>Batas wilayah hutan desa</span>
                                  <span className="tabular-nums font-bold text-emerald-300">{formatNumberID(selectedProject.forestAreaHa)} ha</span>
                                </div>
                              </div>
                              {currentZone && (
                                <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5" aria-live="polite">
                                  <div className="flex items-center justify-between gap-2 text-sm font-bold text-brand-800">
                                    <span>{currentZone.name}</span>
                                    <span className="tabular-nums">{formatNumberID(currentZone.ha)} ha</span>
                                  </div>
                                  <p className="text-sm text-slate-700 mt-1 leading-relaxed">{currentZone.description}</p>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Pemilik manfaat */}
                          {selectedProject.showBeneficialOwner && (
                            <div className="rounded-2xl border border-slate-200 p-5">
                              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                                <Building2 className="w-4 h-4 text-brand-700" aria-hidden="true" />
                                <Term k="beneficialOwner">Pemilik manfaat</Term>
                              </h3>
                              <p className="text-sm text-slate-600">Orang yang sebenarnya mengendalikan perusahaan pengelola.</p>
                              <div
                                className={`mt-3 rounded-xl p-3.5 border flex items-start gap-3 ${
                                  lolos ? 'bg-emerald-50 border-emerald-200' : waiting ? 'bg-slate-50 border-slate-200' : 'bg-rose-50 border-rose-200'
                                }`}
                              >
                                {lolos ? (
                                  <ShieldCheck className="w-5 h-5 text-brand-700 shrink-0" aria-hidden="true" />
                                ) : waiting ? (
                                  <Clock className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
                                ) : (
                                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" aria-hidden="true" />
                                )}
                                <div>
                                  <div className={`text-sm font-bold ${lolos ? 'text-emerald-900' : waiting ? 'text-slate-800' : 'text-rose-900'}`}>
                                    {lolos ? 'Lolos uji integritas' : waiting ? 'Menunggu verifikasi' : 'Dalam pengawasan hukum'}
                                  </div>
                                  <div className="text-[13px] text-slate-700">
                                    {lolos
                                      ? 'Bebas tunggakan pajak & tidak ada konflik lahan warga'
                                      : waiting
                                      ? 'Belum diperiksa oleh pengawas pemerintah'
                                      : 'Sedang dalam peninjauan kepatuhan hukum & audit warga'}
                                  </div>
                                </div>
                              </div>
                              <div className="mt-3">
                                <div className="text-xs text-slate-500">Pengendali utama</div>
                                <div className="text-lg font-extrabold text-slate-900">{orNotFilled(selectedProject.beneficialOwnerName)}</div>
                                <div className="text-sm text-slate-700">
                                  Badan usaha: <strong>{orNotFilled(selectedProject.companyName)}</strong>
                                </div>
                                {selectedProject.corporateStructure && (
                                  <div className="mt-1 text-[13px] text-slate-700">Struktur: {selectedProject.corporateStructure}</div>
                                )}
                                <div className="mt-3 flex items-center justify-between text-sm">
                                  <span className="text-slate-700">Porsi kendali & hak suara</span>
                                  <span className="font-extrabold tabular-nums text-brand-700">{selectedProject.controlPercentage}%</span>
                                </div>
                                <div className="mt-1 w-full h-2.5 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
                                  <div className="h-full bg-brand-600 rounded-full" style={{ width: `${selectedProject.controlPercentage}%` }} />
                                </div>
                              </div>
                              {affiliatesList.length > 0 && (
                                <div className="mt-4">
                                  <div className="text-sm font-bold text-slate-800">Perusahaan & entitas terafiliasi</div>
                                  <ul className="mt-2 flex flex-wrap gap-2">
                                    {affiliatesList.map((entity, i) => (
                                      <li key={i} className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-sm text-slate-800">
                                        {entity}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              <p className="mt-4 text-[13px] text-slate-600">
                                Keterbukaan pemilik manfaat melindungi masyarakat desa dari praktik perusahaan cangkang.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </Card>
                  </div>

                  <div id="modul-2">
                    <DocumentsModule modules={modules} />
                  </div>
                  <div id="modul-3">
                    <VerificationModule modules={modules} />
                  </div>
                  <div id="modul-4">
                    <UnitTrackingModule modules={modules} />
                  </div>
                  <div id="modul-5">
                    <TransactionsModule modules={modules} project={selectedProject} />
                  </div>
                  <div id="modul-6">
                    <CpirModule modules={modules} project={selectedProject} />
                  </div>

                  {/* MODUL 7 — BAGI HASIL */}
                  <div id="modul-7">
                    <Card as="section" aria-labelledby="modul-7-title" data-testid="modul-7-bagi-hasil">
                      <SectionHeader
                        id="modul-7-title"
                        moduleNumber={7}
                        moduleLabel="Transparansi Bagi Hasil"
                        icon={<Users className="w-3.5 h-3.5" aria-hidden="true" />}
                        title="Berapa bagian warga, dan berapa yang sudah diterima?"
                        description={
                          <>
                            Uang penjualan karbon dibagi menurut perjanjian (<Term k="benefitSharing">bagi hasil</Term>). Yang
                            terpenting bagi warga: berapa yang sudah benar-benar masuk ke <Term k="kasDesa" />.
                          </>
                        }
                      />
                      {selectedProject.showCommunityFunds ? (
                        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-6">
                          <div className="space-y-4">
                            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 shadow-sm p-5">
                              <div className="text-sm font-semibold text-emerald-800">Hak warga desa</div>
                              <div className="mt-1 text-3xl font-extrabold tabular-nums text-emerald-900">{formatRupiah(breakdown.communityIDR)}</div>
                              <div className="mt-1 text-sm text-slate-600">
                                {selectedProject.shareCommunityPct}% dari total penjualan {formatRupiah(selectedProject.totalCarbonValueIDR)}
                              </div>
                            </div>
                            <div className="rounded-2xl border border-sky-300 bg-sky-50 shadow-sm p-5">
                              <div className="flex items-baseline justify-between gap-2">
                                <div className="text-sm font-bold text-sky-900">Progres pencairan ke Kas Desa</div>
                                <div className="text-2xl font-extrabold tabular-nums text-brand-700">
                                  {selectedProject.disbursementProgressPct}%
                                </div>
                              </div>
                              <div
                                className="mt-2 w-full h-3 rounded-full bg-slate-200 overflow-hidden"
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={selectedProject.disbursementProgressPct}
                                aria-label="Progres pencairan dana ke Kas Desa"
                              >
                                <div className="h-full bg-brand-600 rounded-full" style={{ width: `${selectedProject.disbursementProgressPct}%` }} />
                              </div>
                              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm tabular-nums">
                                <div className="rounded-lg border border-emerald-300 bg-white p-3">
                                  <dt className="text-xs font-semibold text-emerald-800">Sudah cair</dt>
                                  <dd className="font-bold text-emerald-900">{formatRupiah(breakdown.disbursedCommunityIDR)}</dd>
                                </div>
                                <div className="rounded-lg border border-amber-300 bg-white p-3">
                                  <dt className="text-xs font-semibold text-amber-800">Belum cair</dt>
                                  <dd className="font-bold text-slate-900">{formatRupiah(breakdown.pendingCommunityIDR)}</dd>
                                </div>
                              </dl>
                            </div>
                          </div>

                          <div className="rounded-2xl border border-slate-200 p-5">
                            <h3 className="text-base font-bold text-slate-900">Pembagian seluruh nilai penjualan</h3>
                            <div className="mt-3 flex h-4 w-full overflow-hidden rounded-full" aria-hidden="true">
                              {shares.map((s) => (
                                <div key={s.label} style={{ width: `${s.pct}%`, background: s.color }} />
                              ))}
                            </div>
                            <table className="mt-4 w-full text-sm">
                              <caption className="sr-only">Pembagian nilai penjualan karbon</caption>
                              <thead className="sr-only">
                                <tr>
                                  <th scope="col">Penerima</th>
                                  <th scope="col">Persen</th>
                                  <th scope="col">Nilai</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {shares.map((s) => (
                                  <tr key={s.label}>
                                    <th scope="row" className={`py-2.5 pr-2 text-left font-normal ${s.strong ? 'font-bold text-slate-900' : 'text-slate-700'}`}>
                                      <span className="inline-flex items-center gap-2">
                                        <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: s.color }} aria-hidden="true" />
                                        {s.label === 'Setoran negara (PNBP)' ? (
                                          <span>
                                            Setoran negara (<Term k="pnbp">PNBP</Term>)
                                          </span>
                                        ) : (
                                          s.label
                                        )}
                                      </span>
                                    </th>
                                    <td className="py-2.5 px-2 text-right font-semibold tabular-nums text-slate-700">{s.pct}%</td>
                                    <td className={`py-2.5 pl-2 text-right tabular-nums whitespace-nowrap ${s.strong ? 'font-extrabold text-brand-700' : 'font-semibold text-slate-900'}`}>
                                      {formatRupiah(s.idr)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-5">
                          <EmptyState title="Rincian dana warga tidak ditampilkan">
                            Pengelola proyek belum membuka rincian bagi hasil untuk publik.
                          </EmptyState>
                        </div>
                      )}
                    </Card>
                  </div>

                  {/* MODUL 8 — PENGADUAN */}
                  <div id="modul-8">
                    <Card as="section" aria-labelledby="modul-8-title" className="border-amber-200 bg-amber-50/40">
                      <SectionHeader
                        id="modul-8-title"
                        moduleNumber={8}
                        moduleLabel="Pengaduan & Audit"
                        icon={<MessageSquareWarning className="w-3.5 h-3.5" aria-hidden="true" />}
                        title="Menemukan kejanggalan di proyek ini?"
                        description="Laporkan dugaan penyimpangan, misalnya klaim emisi yang tidak sesuai, dana desa yang tidak cair, atau intimidasi. Identitas Anda dilindungi dan bisa dirahasiakan."
                      />
                      <dl className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                        {[
                          { t: 'Laporan untuk proyek ini', n: complaintInfo?.total ?? 0, cls: 'border-sky-300 bg-sky-50 text-sky-900' },
                          { t: 'Sedang diproses', n: complaintInfo?.inProgress ?? 0, cls: 'border-amber-300 bg-amber-50 text-amber-900' },
                          { t: 'Selesai', n: complaintInfo?.resolved ?? 0, cls: 'border-emerald-300 bg-emerald-50 text-emerald-900' },
                        ].map((x) => (
                          <div key={x.t} className={`rounded-xl border px-4 py-4 text-center shadow-sm ${x.cls}`}>
                            <dt className="text-sm font-semibold text-slate-700">{x.t}</dt>
                            <dd className="mt-1 text-3xl font-extrabold">{x.n}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="mt-5 flex justify-center">
                        <button
                          type="button"
                          onClick={() => openComplaintPortal(selectedProject.id)}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-700 hover:bg-brand-900 text-white text-sm font-bold transition cursor-pointer"
                        >
                          <MessageSquareWarning className="w-4 h-4" aria-hidden="true" />
                          Laporkan dugaan penyimpangan
                        </button>
                      </div>
                    </Card>
                  </div>
                </div>
              </>
            );
          })()}
        </main>
      )}

      {/* Footer */}
      <footer className="bg-brand-900 text-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 md:items-start">
          <div className="flex md:justify-start">
            <BrandLogo tone="dark" size="lg" />
          </div>

          {/* Kolom kontak di tengah footer */}
          <div className="space-y-3 text-sm text-emerald-50/90 md:text-center md:flex md:flex-col md:items-center">
            <div className="font-bold text-white">Kontak (contoh prototype)</div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="break-all">pengaduan.warga@karbonkita.id</span>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="tabular-nums">+62 (21) 5730-8899</span>
            </div>
            <p className="text-xs text-emerald-200/80">Alamat dan nomor di atas adalah contoh, bukan kontak yang aktif.</p>
          </div>

          <div className="space-y-2 text-sm text-emerald-50/85 md:text-right">
            <div className="font-bold text-white">Sekretariat Keterbukaan Karbon Warga</div>
            <div>Jaringan Pemantau Hutan dan Kas Desa Nusantara</div>
            <ul className="pt-2 space-y-1.5 font-semibold text-emerald-300">
              <li>
                <button type="button" onClick={navItems.find((n) => n.id === 'faq')!.onClick} className="hover:text-white cursor-pointer">
                  Tanya jawab dan kamus istilah
                </button>
              </li>
              <li>
                <button type="button" onClick={() => openComplaintPortal(null)} className="hover:text-white cursor-pointer">
                  Ajukan pengaduan
                </button>
              </li>
            </ul>
          </div>
        </div>
      </footer>

      {/* ===================================================================== */}
      {/* WHATSAPP CITIZEN SUMMARY SHARE MODAL                                  */}
      {/* ===================================================================== */}
      {showWhatsAppModal && (selectedProject || projects[0]) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wa-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          {(() => {
            const targetProj = selectedProject || projects[0];
            const waBreakdown = calculateBenefitBreakdown(targetProj);
            const waText = generateWhatsAppShareText(targetProj);
            const waUrl = `https://wa.me/?text=${encodeURIComponent(waText)}`;

            return (
              <div className="w-full max-w-md rounded-3xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden">
                <div className="bg-[#0D3B1E] text-white px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Share2 className="w-5 h-5 text-emerald-400" />
                    <div>
                      <h3 id="wa-modal-title" className="text-sm font-bold">
                        Kartu Ringkasan WhatsApp Warga
                      </h3>
                      <span className="text-[11px] text-emerald-200">
                        Siap dibagikan ke Grup WhatsApp Desa &amp; Kelompok Tani
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowWhatsAppModal(false)}
                    aria-label="Tutup pratinjau WhatsApp"
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 bg-[#ECE5DD]">
                  <div className="rounded-2xl bg-[#DCF8C6] text-slate-900 p-4 shadow-xs border border-emerald-200 text-xs space-y-2">
                    <div className="font-extrabold text-emerald-950 text-sm">
                      🌲 {targetProj.newsHeadline}
                    </div>
                    <div className="text-slate-700">
                      📍 <strong>Wilayah:</strong> {targetProj.villageLocation}
                      <br />
                      🏢 <strong>Pelaksana:</strong> {targetProj.companyName}
                      <br />
                      🌳 <strong>Luas Hutan:</strong> {formatNumberID(targetProj.forestAreaHa)} Ha (±
                      {formatNumberID(waBreakdown.footballFieldsEquivalent)} lapangan bola)
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/85 border border-emerald-300/80 space-y-1 tabular-nums">
                      <div className="font-bold text-emerald-900">
                        💰 Hak Masyarakat &amp; Desa ({targetProj.shareCommunityPct}%):{' '}
                        {formatRupiah(waBreakdown.communityIDR)}
                      </div>
                      <div>
                        🛡️ Patroli Hutan ({targetProj.sharePatrolPct}%):{' '}
                        {formatRupiah(waBreakdown.patrolIDR, true)}
                      </div>
                      <div>
                        🏦 Setoran Negara ({targetProj.shareStatePct}%):{' '}
                        {formatRupiah(waBreakdown.stateIDR, true)}
                      </div>
                      <div className="font-bold text-[#146C38]">
                        ✅ Pencairan ke Kas Desa: {targetProj.disbursementProgressPct}% (
                        {formatRupiah(waBreakdown.disbursedCommunityIDR, true)})
                      </div>
                    </div>
                    <div>
                      👤 <strong>Pemilik Manfaat:</strong> {targetProj.beneficialOwnerName} (Kendali{' '}
                      {targetProj.controlPercentage}%)
                      <br />
                      🛡️ <strong>Status Uji Integritas:</strong>{' '}
                      <span
                        className={
                          targetProj.integrityStatus === 'lolos'
                            ? 'text-emerald-800 font-bold'
                            : targetProj.integrityStatus === 'menunggu'
                            ? 'text-slate-700 font-bold'
                            : 'text-rose-700 font-bold'
                        }
                      >
                        {targetProj.integrityStatus === 'lolos'
                          ? '✓ LOLOS UJI INTEGRITAS'
                          : targetProj.integrityStatus === 'menunggu'
                          ? 'MENUNGGU VERIFIKASI'
                          : '! DALAM PENGAWASAN HUKUM'}
                      </span>
                    </div>
                    <p className="italic text-slate-700 pt-1 border-t border-emerald-300/60">
                      &ldquo;{targetProj.newsSummary30s}&rdquo;
                    </p>
                  </div>
                </div>

                <div className="p-5 bg-white flex flex-col sm:flex-row items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopyWhatsApp(targetProj)}
                    className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    {copiedWA ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span>Teks Berhasil Disalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Salin Pesan Ringkasan</span>
                      </>
                    )}
                  </button>

                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full sm:flex-1 py-3 px-4 rounded-xl bg-[#1EB854] hover:bg-[#169C44] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Kirim via WhatsApp</span>
                  </a>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
