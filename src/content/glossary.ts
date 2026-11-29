/**
 * Glosarium istilah teknis karbon dalam bahasa sehari-hari.
 * Dipakai oleh komponen <Term> (penjelasan singkat saat istilah diklik)
 * dan oleh bagian "Kamus Istilah" di halaman Tanya Jawab.
 * Penjelasan bersifat umum; tidak memuat angka atau klaim tentang proyek tertentu.
 */
export interface GlossaryEntry {
  term: string;
  short: string;
}

export const GLOSSARY: Record<string, GlossaryEntry> = {
  karbon: {
    term: 'Kredit / unit karbon',
    short:
      'Sertifikat yang mewakili 1 ton karbon, yaitu 1 ton gas rumah kaca yang berhasil dicegah atau diserap, misalnya karena hutan dijaga. Unit ini bisa dijual kepada pihak yang ingin mengimbangi emisinya.',
  },
  tco2e: {
    term: 'ton karbon',
    short:
      'Satuan jumlah gas rumah kaca (penyebab pemanasan bumi) yang dicegah atau diserap proyek, 1 ton karbon = 1 unit karbon.',
  },
  offset: {
    term: 'Offset karbon',
    short:
      'Cara perusahaan "menebus" emisinya dengan membeli unit karbon dari proyek yang mengurangi atau menyerap emisi di tempat lain.',
  },
  beneficialOwner: {
    term: 'Pemilik manfaat (beneficial owner)',
    short:
      'Orang yang sebenarnya mengendalikan perusahaan dan menikmati keuntungannya, meskipun namanya tidak tercantum sebagai pemilik resmi. Penting diketahui agar tidak ada pihak tersembunyi.',
  },
  greenwashing: {
    term: 'Greenwashing',
    short:
      'Klaim ramah lingkungan yang dilebih-lebihkan atau tidak terbukti. Di proyek karbon, misalnya mengaku mengurangi emisi lebih besar dari hasil pemeriksaan lapangan.',
  },
  mrv: {
    term: 'MRV',
    short:
      'Measurement, Reporting, Verification: proses mengukur, melaporkan, dan memeriksa ulang berapa emisi yang benar-benar berkurang.',
  },
  lvv: {
    term: 'LVV / VVB',
    short:
      'Lembaga Validasi dan Verifikasi: pihak independen yang memeriksa rancangan proyek (validasi) dan hasil pengurangan emisinya (verifikasi). Lembaga ini tidak boleh dibayar untuk memihak pengembang.',
  },
  validasi: {
    term: 'Validasi',
    short: 'Pemeriksaan awal apakah rancangan proyek dan cara menghitung emisinya masuk akal, sebelum proyek berjalan.',
  },
  verifikasi: {
    term: 'Verifikasi',
    short: 'Pemeriksaan sesudah proyek berjalan untuk memastikan pengurangan emisi yang diklaim memang terjadi di lapangan.',
  },
  dram: {
    term: 'DRAM / PDD',
    short:
      'Dokumen Rancangan Aksi Mitigasi (Project Design Document): dokumen utama yang menjelaskan lokasi, cara kerja, dan cara menghitung pengurangan emisi proyek.',
  },
  metodologi: {
    term: 'Metodologi',
    short: 'Aturan baku cara menghitung pengurangan emisi untuk jenis proyek tertentu, misalnya perlindungan hutan atau energi terbarukan.',
  },
  sruk: {
    term: 'SRUK',
    short:
      'Sistem Registri Unit Karbon: buku catatan resmi nasional tempat proyek dan unit karbon didaftarkan agar tidak dihitung dua kali.',
  },
  spegrk: {
    term: 'Sertifikat resmi unit karbon',
    short:
      'Sertifikat Pengurangan Emisi Gas Rumah Kaca (disingkat SPE-GRK): bukti resmi dari pemerintah bahwa sebuah proyek benar-benar mengurangi gas rumah kaca. Setiap unit punya nomor seri.',
  },
  nomorSeri: {
    term: 'Nomor seri unit',
    short:
      'Nomor unik untuk setiap unit karbon, seperti nomor seri uang kertas. Dengan nomor ini satu unit bisa dilacak dan tidak bisa dijual dua kali.',
  },
  issued: {
    term: 'Diterbitkan (issued)',
    short: 'Unit karbon yang sudah resmi dibuat setelah hasil verifikasi disetujui.',
  },
  buffer: {
    term: 'Cadangan risiko (buffer)',
    short:
      'Sebagian unit yang sengaja disisihkan dan tidak dijual, sebagai jaminan bila hutan rusak (misalnya terbakar) dan emisi kembali terlepas.',
  },
  transferred: {
    term: 'Ditransfer (transferred)',
    short: 'Unit yang sudah dijual dan dipindahkan ke akun pembeli.',
  },
  retired: {
    term: 'Dipensiunkan (retired)',
    short:
      'Unit yang sudah dipakai pembeli untuk mengimbangi emisinya. Setelah dipensiunkan, unit tidak bisa dijual lagi.',
  },
  doubleCounting: {
    term: 'Penghitungan ganda (double counting)',
    short: 'Ketika satu pengurangan emisi diklaim atau dijual lebih dari sekali. Ini salah satu bentuk kecurangan yang paling dicegah.',
  },
  bursaKarbon: {
    term: 'Bursa Karbon',
    short: 'Pasar resmi tempat unit karbon diperjualbelikan secara terbuka dan diawasi OJK.',
  },
  otc: {
    term: 'OTC',
    short: 'Over the counter: jual beli langsung antara penjual dan pembeli di luar bursa, berdasarkan kontrak.',
  },
  cpir: {
    term: 'CPIR',
    short:
      'Carbon Project Integrity Rating: skor 1–5 yang merangkum seberapa jujur, terbuka, dan adil sebuah proyek karbon.',
  },
  benefitSharing: {
    term: 'Bagi hasil (benefit-sharing)',
    short: 'Pembagian uang hasil penjualan unit karbon kepada masyarakat sekitar proyek, pemerintah, dan pengelola.',
  },
  kasDesa: {
    term: 'Kas Desa',
    short: 'Rekening keuangan desa. Di portal ini dipakai untuk melihat berapa dana bagi hasil yang sudah benar-benar diterima desa.',
  },
  pnbp: {
    term: 'PNBP',
    short: 'Penerimaan Negara Bukan Pajak: setoran wajib kepada negara di luar pajak.',
  },
  fpic: {
    term: 'FPIC / PADIATAPA',
    short:
      'Persetujuan atas dasar informasi di awal tanpa paksaan: hak masyarakat adat dan lokal untuk setuju atau menolak proyek setelah mendapat informasi lengkap.',
  },
  tenurial: {
    term: 'Konflik tenurial',
    short: 'Sengketa mengenai siapa yang berhak atas tanah atau hutan.',
  },
  integritasLolos: {
    term: 'Lolos Uji Integritas',
    short:
      'Label di portal ini untuk proyek yang pemilik manfaatnya tidak memiliki catatan sengketa lahan atau pelanggaran.',
  },
  dalamPengawasan: {
    term: 'Dalam Pengawasan',
    short: 'Label untuk proyek yang sedang diperiksa karena ada catatan atau dugaan masalah.',
  },
};

export type GlossaryKey = keyof typeof GLOSSARY;
