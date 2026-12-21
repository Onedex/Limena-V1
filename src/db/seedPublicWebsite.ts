import { eq, inArray } from 'drizzle-orm';
import {
  CANONICAL_BOOK_CATEGORIES,
  slugifyText,
} from '../lib/catalogConstants.ts';
import { db } from './index.ts';
import {
  articles,
  authorProfiles,
  bookCategories,
  bookFormats,
  books,
  categories,
  servicesCatalog,
  users,
} from './schema.ts';

interface ServiceRichMeta {
  slug: string;
  name: string;
  summary: string;
  deliverables: string;
  scopeItems: string[];
  processSteps: Array<{ step: string; detail: string }>;
  requirementsList: string[];
  faqs: Array<{ question: string; answer: string }>;
}

const SERVICE_RICH_DETAILS: ServiceRichMeta[] = [
  {
    slug: 'ghostwriting-profesional',
    name: 'Ghostwriting',
    summary:
      'Penulisan buku utuh berbasis wawancara terstruktur dan riset mendalam bersama penulis ahli Limena Karya dengan perjanjian kerahasiaan penuh.',
    deliverables:
      'Outline bab lengkap, transkrip ringkas wawancara 6 sesi, draf naskah utuh 35.000–55.000 kata, dan 2 putaran revisi substantif.',
    scopeItems: [
      'Penyusunan peta konsep dan struktur bab bersama klien',
      'Sesi wawancara mendalam (daring/luring) terjadwal 6–8 kali',
      'Riset literatur pendukung dan verifikasi istilah',
      'Penulisan penuh dengan gaya bahasa sesuai karakter narasumber',
      'Revisi substantif dua putaran hingga naskah final siap sunting',
    ],
    processSteps: [
      { step: '01. Pemetaan Gagasan', detail: 'Diskusi tujuan buku, profil pembaca sasaran, dan penetapan daftar isi tentatif.' },
      { step: '02. Wawancara & Riset', detail: 'Penggalian materi melalui sesi rekaman terstruktur dan pengumpulan dokumen referensi.' },
      { step: '03. Penulisan Bertahap', detail: 'Pengiriman draf per bagian (3 bab sekali kirim) agar klien mudah memberi masukan.' },
      { step: '04. Finalisasi Naskah', detail: 'Penyelarasan nada suara dan serah terima naskah utuh beserta hak cipta penuh kepada klien.' },
    ],
    requirementsList: [
      'Ringkasan topik atau pesan utama buku (minimal 1 halaman)',
      'Kesediaan waktu narasumber 90 menit per pekan selama fase wawancara',
      'Materi referensi internal (bila buku berbasis kisah organisasi/riset pribadi)',
    ],
    faqs: [
      {
        question: 'Apakah hak cipta buku tetap sepenuhnya menjadi milik saya?',
        answer: 'Ya. Berdasarkan perjanjian kerja sama Limena Karya, seluruh hak cipta dan nama penulis pada sampul sepenuhnya milik klien.',
      },
      {
        question: 'Apakah identitas narasumber dan dokumen internal dijaga kerahasiaannya?',
        answer: 'Setiap proyek ghostwriting dilengkapi Non-Disclosure Agreement (NDA) sejak tahap awal konsultasi.',
      },
    ],
  },
  {
    slug: 'editing-dan-proofreading',
    name: 'Editing dan Proofreading',
    summary:
      'Penyuntingan menyeluruh mulai dari koherensi struktur argumen, kelancaran kalimat, hingga koreksi ejaan baku sesuai kaidah EYD V.',
    deliverables:
      'Laporan catatan editorial, naskah teredit dengan lacak-perubahan (track changes), serta berkas final bersih siap tata letak.',
    scopeItems: [
      'Editing substantif untuk alur logika, transisi antarbab, dan konsistensi istilah',
      'Copyediting untuk kejelasan kalimat dan ketepatan gaya bahasa Indonesia baku',
      'Proofreading akhir untuk kesalahan ketik, tanda baca, dan catatan kaki',
      'Penyeragaman daftar pustaka dan kutipan akademik/nonfiksi',
    ],
    processSteps: [
      { step: '01. Audit Naskah Awal', detail: 'Editor membaca sampel dan mengevaluasi tingkat kebutuhan sunting serta estimasi durasi.' },
      { step: '02. Penyuntingan Substantif', detail: 'Perbaikan struktur argumen dan penyelarasan gaya bahasa tanpa mengubah suara khas penulis.' },
      { step: '03. Review Penulis', detail: 'Penulis meninjau perubahan terlacak dan menyetujui penyesuaian redaksi.' },
      { step: '04. Proofreading Akhir', detail: 'Pemeriksaan ketat ejaan dan mekanika penulisan sebelum naik ke tahap layout.' },
    ],
    requirementsList: [
      'Naskah lengkap dalam format Microsoft Word (.docx) atau Google Docs',
      'Informasi target pembaca dan gaya penulisan yang diharapkan (populer, sastra, atau akademik)',
    ],
    faqs: [
      {
        question: 'Apakah editor akan mengubah gaya tulisan pribadi saya?',
        answer: 'Tidak. Editor menjaga keaslian suara penulis sambil memastikan kalimat lebih jernih, akurat, dan nyaman dibaca.',
      },
      {
        question: 'Apakah tersedia contoh hasil sunting sebelum kontrak?',
        answer: 'Untuk naskah di atas 25.000 kata, tim redaksi dapat menyertakan contoh penyuntingan 3 halaman pada tahap penawaran.',
      },
    ],
  },
  {
    slug: 'desain-sampul-editorial',
    name: 'Desain Sampul',
    summary:
      'Perancangan identitas visual sampul depan, punggung, dan sampul belakang berstandar toko buku dengan tiga eksplorasi konsep awal.',
    deliverables:
      '3 konsep desain sampul awal, maksimal 3 kali revisi, master cetak CMYK + PDF/X siap naik cetak, serta mock-up promosi digital.',
    scopeItems: [
      'Riset karakter visual sesuai genre dan posisi pasar buku',
      'Pembuatan 3 alternatif konsep sampul depan yang berbeda pendekatan',
      'Penataan tipografi judul, subjudul, blurb belakang, dan barcode ISBN',
      'Penyiapan paket file cetak resolusi tinggi dan versi sampul e-book',
    ],
    processSteps: [
      { step: '01. Brief Visual', detail: 'Pengisian preferensi warna, referensi nuansa buku, dan teks sampul belakang (blurb).' },
      { step: '02. Eksplorasi 3 Konsep', detail: 'Desainer menyajikan tiga arah visual untuk dipilih satu arah utama.' },
      { step: '03. Penyempurnaan Detail', detail: 'Revisi komposisi, warna, dan ukuran punggung buku mengikuti ketebalan halaman aktual.' },
      { step: '04. Finalisasi Cetak', detail: 'Penyerahan file PDF/X-1a lengkap dengan bleed dan mock-up peluncuran.' },
    ],
    requirementsList: [
      'Judul final, subjudul (jika ada), dan nama penulis',
      'Sinopsis/blurb sampul belakang serta profil singkat penulis',
      'Estimasi jumlah halaman final atau ketebalan punggung buku jika sudah masuk layout',
    ],
    faqs: [
      {
        question: 'Apakah aset ilustrasi atau foto di sampul bebas hak cipta komersial?',
        answer: 'Ya, seluruh aset visual berlisensi komersial penuh atau dibuat orisinal oleh ilustrator Limena Karya.',
      },
      {
        question: 'Bagaimana jika jumlah halaman berubah setelah desain sampul dibuat?',
        answer: 'Kami menyesuaikan lebar punggung (spine) satu kali tanpa biaya tambahan sebelum file dikirim ke percetakan.',
      },
    ],
  },
  {
    slug: 'layout-dan-typesetting',
    name: 'Layout Buku',
    summary:
      'Penataan tipografi halaman isi menggunakan grid editorial klasik, hierarki catatan kaki, dan proporsi margin yang memanjakan mata.',
    deliverables:
      'Master layout Adobe InDesign (.indd), berkas PDF siap cetak dengan bleed & trim marks, serta konversi EPUB reflowable (opsional).',
    scopeItems: [
      'Pemilihan ukuran buku (14×21 cm, 15×23 cm, atau ukuran khusus) dan proporsi margin nyaman baca',
      'Penataan halaman pendahuluan (halaman judul, hak cipta, daftar isi, kata pengantar)',
      'Pengaturan hierarki subbab, tabel, grafik, kutipan blok, dan catatan kaki',
      'Pembersihan widow/orphan dan penyeimbangan akhir halaman setiap bab',
    ],
    processSteps: [
      { step: '01. Spesifikasi Buku', detail: 'Menetapkan dimensi buku, jenis huruf isi, dan contoh halaman gaya (style sheet).' },
      { step: '02. Persetujuan Sampel 15 Halaman', detail: 'Klien meninjau tata letak awal sebelum seluruh naskah ditata.' },
      { step: '03. Penataan Utuh & Koreksi', detail: 'Layout keseluruhan naskah diikuti putaran koreksi (galley proof).' },
      { step: '04. Paket Master Produksi', detail: 'Penyerahan PDF siap cetak berstandar percetakan beserta file sumber terkemas.' },
    ],
    requirementsList: [
      'Naskah final yang telah selesai disunting (.docx)',
      'Aset gambar/grafik resolusi tinggi (minimal 300 DPI) apabila buku memuat ilustrasi',
    ],
    faqs: [
      {
        question: 'Berapa batas halaman standar pada paket layout?',
        answer: 'Tarif dasar mencakup hingga 250 halaman isi; kelebihan halaman dihitung proporsional per 25 halaman pada quotation resmi.',
      },
      {
        question: 'Apakah klien menerima file Adobe InDesign?',
        answer: 'Paket profesional menyertakan PDF siap cetak serta opsi paket file kerja InDesign.',
      },
    ],
  },
  {
    slug: 'paket-penerbitan-terpadu',
    name: 'Paket Penerbitan',
    summary:
      'Solusi penerbitan terpadu satu pintu mulai dari penyuntingan, desain sampul, layout, administrasi ISBN, hingga cetak perdana 100 eksemplar.',
    deliverables:
      'Editing & proofreading, desain sampul & layout lengkap, pengurusan ISBN resmi, cetak offset/POD 100 eksemplar, dan penayangan di Toko Buku LIMENA.',
    scopeItems: [
      'Editing menyeluruh dan final proofreading naskah',
      'Desain sampul eksklusif (3 konsep awal) dan layout halaman isi profesional',
      'Pengurusan nomor ISBN resmi Perpustakaan Nasional dan KDT',
      'Produksi cetak perdana 100 eksemplar kertas bookpaper 72gsm',
      'Distribusi opsional melalui katalog toko buku online LIMENA dengan laporan penjualan berkala',
    ],
    processSteps: [
      { step: '01. Evaluasi Naskah & Quotation', detail: 'Tim Limena Karya memeriksa jumlah kata dan spesifikasi cetak untuk penawaran transparan.' },
      { step: '02. Editorial & Desain Paralel', detail: 'Penyuntingan berlangsung beriringan dengan perancangan konsep sampul dan layout.' },
      { step: '03. ISBN & Dummy Cetak', detail: 'Pendaftaran ISBN dan pengecekan bukti cetak fisik sebelum produksi massal.' },
      { step: '04. Cetak & Distribusi', detail: 'Pengiriman buku fisik ke alamat penulis serta aktivasi halaman penjualan daring bila dikehendaki.' },
    ],
    requirementsList: [
      'Naskah lengkap minimal 15.000 kata',
      'Salinan identitas penulis untuk administrasi pendaftaran ISBN',
      'Pilihan jumlah eksemplar cetak perdana (mulai 50 atau 100 eksemplar)',
    ],
    faqs: [
      {
        question: 'Apa perbedaan terbit di Paket Penerbitan Limena Karya dibanding Limena Pustaka?',
        answer: 'Naskah yang masuk dalam layanan penerbitan Limena ditinjau oleh redaksi; karya yang memenuhi standar kurasi unggulan ditempatkan di Limena Pustaka, sedangkan karya lainnya diterbitkan secara profesional di bawah Limena Karya. Penulis dengan karya yang dinilai potensial secara komersial berkesempatan dihubungi tim scouting untuk kerja sama penerbitan lanjutan.',
      },
      {
        question: 'Apakah buku yang dicetak dapat dijual di toko buku LIMENA?',
        answer: 'Ya, buku dapat ditayangkan di katalog resmi LIMENA dengan pembagian hasil penjualan transparan.',
      },
    ],
  },
  {
    slug: 'percetakan-buku-berkualitas',
    name: 'Percetakan',
    summary:
      'Layanan cetak buku print-on-demand maupun cetak offset skala besar dengan kertas bookpaper premium, art paper, hingga jilid jahit benang.',
    deliverables:
      'Dummy fisik pra-produksi, pencetakan presisi warna terkontrol, penjilidan lem panas/jahit benang/hardcover, dan pengemasan aman kirim.',
    scopeItems: [
      'Konsultasi pemilihan gramatur kertas isi (bookpaper 57/72/90gsm atau HVS/art paper)',
      'Pembuatan 1 eksemplar bukti cetak (dummy) untuk verifikasi warna dan potongan',
      'Pencetakan digital presisi (50–250 eks) atau offset (300+ eks)',
      'Finishing sampul laminasi doff/glossy, spot UV, atau emboss',
    ],
    processSteps: [
      { step: '01. Spesifikasi Teknis', detail: 'Penentuan ukuran, jumlah halaman hitam-putih/berwarna, dan jenis jilid.' },
      { step: '02. Uji File & Dummy', detail: 'Tim pracetak memvalidasi bleed dan menghasilkan dummy fisik untuk persetujuan.' },
      { step: '03. Produksi & Quality Control', detail: 'Pencetakan massal dan inspeksi acak terhadap kekuatan lem serta ketajaman teks.' },
      { step: '04. Pengemasan & Kirim', detail: 'Buku dibungkus plastik shrink satuan dan dikirim dengan ekspedisi terpercaya.' },
    ],
    requirementsList: [
      'File isi buku format PDF siap cetak dengan margin aman',
      'File sampul lengkap punggung dan bleed minimal 3 mm',
      'Jumlah oplah cetak dan alamat tujuan pengiriman',
    ],
    faqs: [
      {
        question: 'Berapa minimal pemesanan cetak buku di Limena Karya?',
        answer: 'Untuk cetak digital berkualitas penerbit, minimal pemesanan dimulai dari 30 eksemplar; cetak offset mulai 300 eksemplar.',
      },
      {
        question: 'Apakah saya bisa mencetak naskah yang layout-nya dikerjakan pihak luar?',
        answer: 'Bisa, selama file PDF memenuhi standar pracetak. Tim kami turut melakukan pemeriksaan pracetak awal sebelum proses cetak dimulai.',
      },
    ],
  },
  {
    slug: 'administrasi-isbn-legal',
    name: 'Bantuan Administrasi ISBN',
    summary:
      'Pendampingan administratif pendaftaran ISBN Perpustakaan Nasional RI, penyusunan Katalog Dalam Terbitan (KDT), dan barcode resmi.',
    deliverables:
      'Nomor ISBN & data KDT resmi, berkas barcode vektor resolusi tinggi, serta pemenuhan pengiriman eksemplar wajib serah simpan.',
    scopeItems: [
      'Verifikasi kelengkapan halaman legalitas (halaman judul, balik judul, kata pengantar, daftar isi)',
      'Pengisian dan pengajuan permohonan ISBN ke sistem Perpusnas',
      'Penyusunan Katalog Dalam Terbitan (KDT) dan pembuatan barcode vektor EPS/SVG',
      'Koordinasi bukti terbit fisik untuk pemenuhan kewajiban serah simpan karya cetak',
    ],
    processSteps: [
      { step: '01. Pemeriksaan Kelengkapan', detail: 'Validasi surat pernyataan keaslian naskah dan halaman pendahuluan buku.' },
      { step: '02. Pengajuan Resmi', detail: 'Pendaftaran berkas penerbitan ke portal ISBN Perpusnas.' },
      { step: '03. Penerbitan KDT & Barcode', detail: 'Penyerahan nomor ISBN dan barcode siap tempel pada sampul belakang.' },
      { step: '04. Deposit Wajib Simpan', detail: 'Pelaporan bukti terbit dan pengiriman eksemplar deposit sesuai regulasi.' },
    ],
    requirementsList: [
      'Draft halaman judul, halaman hak cipta, daftar isi, dan kata pengantar dalam PDF',
      'Surat pernyataan keaslian karya bermeterai dari penulis',
      'Sinopsis ringkas dan biodata penulis',
    ],
    faqs: [
      {
        question: 'Berapa lama proses pengurusan ISBN berlangsung?',
        answer: 'Rata-rata 7–14 hari kerja setelah seluruh dokumen prasyarat dinyatakan lengkap dan valid oleh tim verifikasi.',
      },
      {
        question: 'Apakah ISBN berlaku juga untuk versi buku digital (e-book)?',
        answer: 'Buku cetak dan buku elektronik (EPUB/PDF) memerlukan nomor ISBN yang berbeda; keduanya dapat kami bantu pengurusannya.',
      },
    ],
  },
  {
    slug: 'konsultasi-penerbitan',
    name: 'Konsultasi Penerbitan',
    summary:
      'Sesi pendampingan strategis bersama editor senior untuk memetakan posisi pasar, struktur naskah, opsi imprint, dan rencana biaya terbit.',
    deliverables:
      'Sesi konsultasi privat 90 menit, catatan evaluasi tertulis atas gagasan/naskah awal, serta peta jalan penerbitan dan estimasi anggaran.',
    scopeItems: [
      'Peninjauan konsep buku, daftar isi awal, atau 2 bab sampel sebelum konsultasi',
      'Analisis kecocokan jalur penerbitan: kurasi Limena Pustaka vs layanan Limena Karya',
      'Rekomendasi perbaikan struktur naskah dan strategi segmentasi pembaca',
      'Simulasi estimasi jadwal produksi, spesifikasi cetak, dan skema distribusi',
    ],
    processSteps: [
      { step: '01. Kirim Ringkasan Naskah', detail: 'Klien mengirimkan outline atau sampel tulisan maksimal 3 hari sebelum jadwal sesi.' },
      { step: '02. Telaah Editor Senior', detail: 'Editor membaca materi untuk menyiapkan umpan balik yang konkret.' },
      { step: '03. Sesi Diskusi 90 Menit', detail: 'Pertemuan daring/tatap muka membahas struktur, kualitas tulisan, dan strategi terbit.' },
      { step: '04. Rencana Tindak Lanjut', detail: 'Pengiriman ringkasan rekomendasi tertulis dan opsi anggaran bila ingin melanjutkan produksi.' },
    ],
    requirementsList: [
      'Sinopsis atau outline bab minimal 1 halaman',
      'Sampel tulisan 1.500–3.000 kata (jika sudah ada draf)',
      'Tujuan penerbitan (komersial, buku ajar, dokumentasi organisasi, atau warisan gagasan)',
    ],
    faqs: [
      {
        question: 'Apakah saya harus sudah memiliki naskah lengkap untuk berkonsultasi?',
        answer: 'Tidak perlu. Justru konsultasi pada tahap kerangka gagasan membantu menghindari perombakan besar di akhir penulisan.',
      },
      {
        question: 'Apakah biaya konsultasi bisa dipotong jika lanjut ke Paket Penerbitan?',
        answer: 'Ya, seluruh biaya Konsultasi Penerbitan dapat diperhitungkan sebagai potongan uang muka Paket Penerbitan dalam 60 hari.',
      },
    ],
  },
];

interface PublicBookSeed {
  slug: string;
  title: string;
  subtitle: string;
  imprint: 'PUSTAKA' | 'KARYA';
  authorEmail: string;
  authorName: string;
  category: string;
  isbn: string;
  priceIdr: number;
  stock: number;
  pages: number;
  dimensions: string;
  publishYear: number;
  coverUrl: string | null;
  synopsis: string;
  tableOfContents: string;
  previewExcerpt: string;
  salesCount: number;
  isFeatured: boolean;
  includeHardcover?: boolean;
}

const PUBLIC_BOOKS_SEED: PublicBookSeed[] = [
  {
    slug: 'arsitektur-nalar-kota',
    title: 'Arsitektur Nalar Kota',
    subtitle: 'Membaca Ulang Ruang Publik Nusantara Abad ke-21',
    imprint: 'PUSTAKA',
    authorEmail: 'bagas.wiratama@limena-demo.id',
    authorName: 'Bagas Wiratama',
    category: 'Sosial Budaya dan Humaniora',
    isbn: '978-623-8910-01-4',
    priceIdr: 148000,
    stock: 42,
    pages: 284,
    dimensions: '14 x 21 cm',
    publishYear: 2026,
    coverUrl: '/src/assets/images/cover_pustaka_1_1797762634146.jpg',
    synopsis:
      'Sebuah penjelajahan kritis mengenai bagaimana tata kota membentuk cara warga berdialog, mengingat sejarah, dan merawat ruang bersama di Indonesia kontemporer.',
    tableOfContents:
      'Bab 1: Alun-Alun dan Ingatan Kolektif\nBab 2: Trotoar sebagai Demokrasi Sehari-Hari\nBab 3: Kampung Kota dan Ketahanan Ekologis\nBab 4: Peta Masa Depan Ruang Publik',
    previewExcerpt:
      'Bab 1 — Alun-Alun dan Ingatan Kolektif\n\nSetiap kota menyimpan tata bahasa ruangnya sendiri. Di balik lebar jalan raya, garis sepadan bangunan, hingga bangku taman di sudut persimpangan, tersimpan keputusan-keputusan etik tentang siapa yang diundang berhenti dan siapa yang diminta bergegas.\n\nKetika ruang publik menyusut menjadi sekadar koridor lalu lintas dan etalase komersial, warga kehilangan panggung perjumpaan yang setara. Buku ini mengajak kita membaca ulang alun-alun, bantaran sungai, dan pasar tradisional sebagai infrastruktur nalar kewargaan.',
    salesCount: 412,
    isFeatured: true,
    includeHardcover: true,
  },
  {
    slug: 'ekologi-aksara-tropis',
    title: 'Ekologi Aksara Tropis',
    subtitle: 'Sejarah Alam, Botani, dan Pengetahuan Lokal',
    imprint: 'PUSTAKA',
    authorEmail: 'nadira.pratama@limena-demo.id',
    authorName: 'Dr. Nadira Pratama',
    category: 'Sosial Budaya dan Humaniora',
    isbn: '978-623-8910-02-1',
    priceIdr: 165000,
    stock: 28,
    pages: 336,
    dimensions: '15 x 23 cm',
    publishYear: 2026,
    coverUrl: '/src/assets/images/cover_pustaka_2_1797762632909.jpg',
    synopsis:
      'Menelusuri hubungan erat antara naskah-naskah kuno Nusantara, pengetahuan botani masyarakat adat, dan arsip ekologi kolonial hingga masa kini.',
    tableOfContents:
      'Bab 1: Lontar, Dluwang, dan Hutan\nBab 2: Herbarium Nusantara Abad XIX\nBab 3: Bahasa Tumbuhan dalam Tradisi Lisan\nBab 4: Konservasi Pengetahuan di Era Digital',
    previewExcerpt:
      'Bab 1 — Lontar, Dluwang, dan Hutan\n\nSebelum kertas pabrik menggantikan media tulis lokal, setiap lembar naskah Nusantara lahir langsung dari lanskap ekologis di sekitarnya. Daun lontar di pesisir kering timur dan kulit kayu saeh di pegunungan Jawa Barat bukan sekadar alas tinta, melainkan arsip biologis tentang cara masyarakat menjaga keseimbangan hutan.',
    salesCount: 389,
    isFeatured: true,
    includeHardcover: true,
  },
  {
    slug: 'kota-yang-belum-tertulis',
    title: 'Kota yang Belum Tertulis',
    subtitle: 'Sebuah Novel tentang Arsip, Sunyi, dan Peradaban',
    imprint: 'PUSTAKA',
    authorEmail: 'siti.kusuma@limena-demo.id',
    authorName: 'Siti Rahma Kusuma',
    category: 'Novel dan Fiksi',
    isbn: '978-623-8910-03-8',
    priceIdr: 132000,
    stock: 35,
    pages: 256,
    dimensions: '13.5 x 20 cm',
    publishYear: 2026,
    coverUrl: '/src/assets/images/cover_pustaka_3_1797762634392.jpg',
    synopsis:
      'Kisah seorang pustakawan arsip kota yang menemukan sepucuk peta rancangan taman yang tak pernah dibangun, menyingkap ingatan keluarga dan perubahan wajah ibu kota.',
    tableOfContents:
      'Bagian I: Ruang Baca Lantai Tiga\nBagian II: Peta Taman di Tepi Kanal\nBagian III: Surat-Surat yang Tertinggal',
    previewExcerpt:
      'Bagian I — Ruang Baca Lantai Tiga\n\nPukul empat sore, cahaya matahari selalu jatuh miring di atas meja kayu jati panjang tempat Kinan menyortir bundel koran tahun 1968. Dari balik lipatan kertas yang menguning, sebuah sketsa pensil bertanda tangan arsitek tak dikenal menyembul pelan, menandai sebuah taman sunyi yang seharusnya berdiri tepat di bawah simpang layang hari ini.',
    salesCount: 468,
    isFeatured: true,
  },
  {
    slug: 'panduan-kepemimpinan-berbasis-nalar',
    title: 'Kepemimpinan Berbasis Nalar',
    subtitle: 'Refleksi Praktis Membangun Organisasi Pembelajar',
    imprint: 'KARYA',
    authorEmail: 'raka.mahendra@limena-demo.id',
    authorName: 'Raka Mahendra',
    category: 'Bisnis dan Ekonomi',
    isbn: '978-623-8910-04-5',
    priceIdr: 125000,
    stock: 50,
    pages: 212,
    dimensions: '14 x 21 cm',
    publishYear: 2026,
    coverUrl: '/src/assets/images/karya_craft_studio_1797762634061.jpg',
    synopsis:
      'Buku pendamping eksekutif yang disusun bersama tim editorial Limena Karya untuk membantu pemimpin tim merumuskan keputusan jernih di tengah ketidakpastian.',
    tableOfContents:
      'Bab 1: Disiplin Bertanya\nBab 2: Arsitektur Rapat yang Bermakna\nBab 3: Budaya Dokumentasi dan Umpan Balik',
    previewExcerpt:
      'Bab 1 — Disiplin Bertanya\n\nOrganisasi jarang tersesat karena kekurangan data; mereka tersesat karena mengajukan pertanyaan yang keliru dengan terlalu percaya diri. Mengubah kebiasaan rapat dari forum pamer jawaban menjadi ruang pengujian asumsi adalah investasi kepemimpinan paling murah namun paling jarang dilatih.',
    salesCount: 340,
    isFeatured: true,
  },
  {
    slug: 'arsitektur-kebiasaan-tenang',
    title: 'Arsitektur Kebiasaan Tenang',
    subtitle: 'Merawat Fokus dan Pertumbuhan Diri Tanpa Kelelahan Kronis',
    imprint: 'PUSTAKA',
    authorEmail: 'siti.kusuma@limena-demo.id',
    authorName: 'Siti Rahma Kusuma',
    category: 'Pengembangan Diri',
    isbn: '978-623-8910-05-2',
    priceIdr: 118000,
    stock: 64,
    pages: 224,
    dimensions: '14 x 21 cm',
    publishYear: 2025,
    coverUrl: null,
    synopsis:
      'Pendekatan terukur untuk menata ritme kerja harian, membangun kebiasaan menulis dan membaca, serta menjaga keutuhan perhatian di era notifikasi konstan.',
    tableOfContents:
      'Bab 1: Ekonomi Perhatian Sehari-Hari\nBab 2: Ritual Pagi yang Realistis\nBab 3: Evaluasi Mingguan Tanpa Rasa Bersalah',
    previewExcerpt:
      'Bab 1 — Ekonomi Perhatian Sehari-Hari\n\nProduktivitas sejati tidak diukur dari penuhnya kalender, melainkan dari seberapa utuh kehadiran kita pada satu pekerjaan penting yang sedang dikerjakan.',
    salesCount: 520,
    isFeatured: false,
  },
  {
    slug: 'psikologi-jeda-dan-ketahanan',
    title: 'Psikologi Jeda & Ketahanan Batin',
    subtitle: 'Memahami Emosi, Relasi, dan Pemulihan Diri',
    imprint: 'PUSTAKA',
    authorEmail: 'nadira.pratama@limena-demo.id',
    authorName: 'Dr. Nadira Pratama',
    category: 'Psikologi dan Kehidupan',
    isbn: '978-623-8910-06-9',
    priceIdr: 138000,
    stock: 37,
    pages: 264,
    dimensions: '14 x 21 cm',
    publishYear: 2025,
    coverUrl: null,
    synopsis:
      'Kajian psikologi terapan yang menjembatani temuan riset klinis dengan dinamika relasi keluarga, persahabatan, dan tekanan karier generasi dewasa muda.',
    tableOfContents:
      'Bab 1: Anatomi Kelelahan Emosional\nBab 2: Batas Sehat dalam Relasi\nBab 3: Membangun Jaring Penopang Sosial',
    previewExcerpt:
      'Bab 1 — Anatomi Kelelahan Emosional\n\nTubuh sering kali lebih jujur memberi sinyal kelelahan jauh sebelum pikiran kita bersedia mengakuinya.',
    salesCount: 305,
    isFeatured: false,
  },
  {
    slug: 'metodologi-riset-kualitatif-terapan',
    title: 'Metodologi Riset Kualitatif Terapan',
    subtitle: 'Panduan Praktis Penelitian Lapangan untuk Akademisi',
    imprint: 'KARYA',
    authorEmail: 'nadira.pratama@limena-demo.id',
    authorName: 'Dr. Nadira Pratama',
    category: 'Pendidikan dan Akademik',
    isbn: '978-623-8910-07-6',
    priceIdr: 155000,
    stock: 44,
    pages: 312,
    dimensions: '15.5 x 23 cm',
    publishYear: 2025,
    coverUrl: null,
    synopsis:
      'Buku ajar dan referensi metodologis bagi dosen, peneliti, dan mahasiswa pascasarjana dalam merancang wawancara etnografis, koding tematik, dan penulisan jurnal.',
    tableOfContents:
      'Bab 1: Merumuskan Pertanyaan Riset\nBab 2: Etika Observasi Partisipatif\nBab 3: Triangulasi dan Penulisan Temuan',
    previewExcerpt:
      'Bab 1 — Merumuskan Pertanyaan Riset\n\nPertanyaan penelitian yang baik tidak lahir dari keinginan membuktikan prasangka, melainkan dari keberanian mendengarkan kontradiksi di lapangan.',
    salesCount: 278,
    isFeatured: false,
    includeHardcover: true,
  },
  {
    slug: 'literasi-data-dan-sistem-cerdas',
    title: 'Literasi Data & Sistem Cerdas',
    subtitle: 'Keterampilan Analisis Kritis untuk Profesional Era AI',
    imprint: 'KARYA',
    authorEmail: 'hendrawan.wijaya@limena-demo.id',
    authorName: 'Hendrawan Wijaya',
    category: 'Teknologi dan Keterampilan',
    isbn: '978-623-8910-08-3',
    priceIdr: 142000,
    stock: 40,
    pages: 272,
    dimensions: '14.5 x 21.5 cm',
    publishYear: 2026,
    coverUrl: null,
    synopsis:
      'Panduan terstruktur memahami arsitektur data, evaluasi model AI generatif, otomasi alur kerja, serta etika kecerdasan buatan di tempat kerja.',
    tableOfContents:
      'Bab 1: Membaca Kualitas Dataset\nBab 2: Merancang Alur Kerja Berbantuan AI\nBab 3: Audit Akurasi dan Bias Sistem',
    previewExcerpt:
      'Bab 1 — Membaca Kualitas Dataset\n\nKecerdasan sebuah sistem komputasi hanya sebaik disiplin manusia yang merawat kualitas data, definisi metrik, dan pengujian tepinya.',
    salesCount: 396,
    isFeatured: false,
  },
  {
    slug: 'seni-merawat-bengkel-kriya',
    title: 'Seni Merawat Bengkel Kriya & Rumah Produktif',
    subtitle: 'Keterampilan Praktis Menata Ruang Kerja dan Karya Harian',
    imprint: 'KARYA',
    authorEmail: 'bagas.wiratama@limena-demo.id',
    authorName: 'Bagas Wiratama',
    category: 'Gaya Hidup dan Keterampilan Praktis',
    isbn: '978-623-8910-09-0',
    priceIdr: 112000,
    stock: 31,
    pages: 196,
    dimensions: '14 x 21 cm',
    publishYear: 2024,
    coverUrl: null,
    synopsis:
      'Buku panduan praktis tentang ergonomi studio rumahan, pemeliharaan perkakas kayu dan kertas, serta kebiasaan dokumentasi karya kreatif.',
    tableOfContents:
      'Bab 1: Pencahayaan Alami di Meja Kerja\nBab 2: Manajemen Bahan dan Limbah Studio\nBab 3: Dari Sketsa ke Benda Jadi',
    previewExcerpt:
      'Bab 1 — Pencahayaan Alami di Meja Kerja\n\nRuang kerja yang tertata tidak membutuhkan ruangan luas, melainkan kejelasan batas antara zona menyimpan, merancang, dan beristirahat.',
    salesCount: 215,
    isFeatured: false,
  },
];

export async function syncPrompt4PublicData(): Promise<void> {
  // 1. Canonical 8 Book Categories (strictly remove legacy 4 categories if present)
  const canonicalSlugs = new Set<string>(CANONICAL_BOOK_CATEGORIES.map((c) => c.slug));
  const existingCats = await db.select().from(categories);
  const legacyCatIds = existingCats
    .filter((c) => !canonicalSlugs.has(c.slug))
    .map((c) => c.id);

  if (legacyCatIds.length > 0) {
    await db
      .delete(bookCategories)
      .where(inArray(bookCategories.categoryId, legacyCatIds));
    await db.delete(categories).where(inArray(categories.id, legacyCatIds));
  }

  for (const cat of CANONICAL_BOOK_CATEGORIES) {
    await db
      .insert(categories)
      .values({
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
      })
      .onConflictDoUpdate({
        target: categories.slug,
        set: {
          name: cat.name,
          description: cat.description,
          updatedAt: new Date(),
        },
      });
  }

  // 2. Ensure all seed authors exist in users + authorProfiles (with slug)
  const extraUsers = [
    {
      uid: 'seed-author-siti',
      email: 'siti.kusuma@limena-demo.id',
      name: 'Siti Rahma Kusuma',
      role: 'AUTHOR',
      bio: 'Novelis dan esais pengembangan diri yang menulis tentang kota, keseharian, dan fokus kerja.',
    },
    {
      uid: 'seed-author-hendrawan',
      email: 'hendrawan.wijaya@limena-demo.id',
      name: 'Hendrawan Wijaya',
      role: 'AUTHOR',
      bio: 'Arsitek sistem informasi, penulis buku teknologi terapan, dan mentor literasi data.',
    },
  ];

  for (const u of extraUsers) {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, u.email))
      .limit(1);
    if (!existing[0]) {
      await db.insert(users).values(u);
    }
  }

  const allUsers = await db.select().from(users);
  const userByEmail = new Map(allUsers.map((u) => [u.email.toLowerCase(), u]));

  const authorProfileSeeds = [
    {
      email: 'nadira.pratama@limena-demo.id',
      slug: 'dr-nadira-pratama',
      penName: 'Dr. Nadira Pratama',
      expertise: 'Historiografi Botani, Metodologi Riset & Psikologi Sosial',
      affiliation: 'Peneliti Senior Sejarah Ekologi & Penulis Utama Limena Pustaka',
      biography:
        'Dr. Nadira Pratama menyelesaikan studi doktoralnya di bidang kajian budaya dan ekologi sejarah. Karya-karyanya memadukan pembacaan arsip manuskrip Nusantara dengan pertanyaan kontemporer mengenai kesehatan sosial dan metodologi penelitian.',
    },
    {
      email: 'bagas.wiratama@limena-demo.id',
      slug: 'bagas-wiratama',
      penName: 'Bagas Wiratama',
      expertise: 'Arsitektur Kota, Ruang Publik & Kriya Studio',
      affiliation: 'Arsitek Lanskap & Kurator Ruang Kota Jakarta',
      biography:
        'Bagas Wiratama telah menulis empat buku seputar ruang publik, kampung kota, dan praktik desain berkelanjutan. Ia juga mengajar studio perancangan ruang warga dan mendampingi komunitas arsip kota.',
    },
    {
      email: 'raka.mahendra@limena-demo.id',
      slug: 'raka-mahendra',
      penName: 'Raka Mahendra',
      expertise: 'Strategi Organisasi & Ekonomi Kreatif',
      affiliation: 'Managing Partner Mahendra Advisory & Penulis Mitra Limena Karya',
      biography:
        'Raka Mahendra mendampingi berbagai organisasi bertumbuh di Indonesia dalam menata tata kelola tim, dokumentasi pengetahuan, dan transformasi budaya kerja.',
    },
    {
      email: 'siti.kusuma@limena-demo.id',
      slug: 'siti-rahma-kusuma',
      penName: 'Siti Rahma Kusuma',
      expertise: 'Fiksi Sastra Kontemporer & Kebiasaan Produktif',
      affiliation: 'Novelis & Pengajar Penulisan Kreatif',
      biography:
        'Siti Rahma Kusuma menulis fiksi urban dan nonfiksi reflektif tentang perhatian manusia di era digital. Novel-novelnya menyoroti arsip keluarga, sunyi, dan lanskap kota Indonesia.',
    },
    {
      email: 'hendrawan.wijaya@limena-demo.id',
      slug: 'hendrawan-wijaya',
      penName: 'Hendrawan Wijaya',
      expertise: 'Rekayasa Data & Kecerdasan Buatan Terapan',
      affiliation: 'Principal Data Architect & Penulis Mitra Limena Karya',
      biography:
        'Hendrawan Wijaya memiliki pengalaman lebih dari lima belas tahun membangun infrastruktur analitik dan melatih tim profesional memahami sistem cerdas secara kritis.',
    },
  ];

  for (const ap of authorProfileSeeds) {
    const user = userByEmail.get(ap.email);
    if (!user) continue;
    const existing = await db
      .select()
      .from(authorProfiles)
      .where(eq(authorProfiles.userId, user.id))
      .limit(1);

    if (existing[0]) {
      await db
        .update(authorProfiles)
        .set({
          slug: ap.slug,
          penName: ap.penName,
          expertise: ap.expertise,
          affiliation: ap.affiliation,
          biography: ap.biography,
          updatedAt: new Date(),
        })
        .where(eq(authorProfiles.id, existing[0].id));
    } else {
      await db.insert(authorProfiles).values({
        userId: user.id,
        slug: ap.slug,
        penName: ap.penName,
        expertise: ap.expertise,
        affiliation: ap.affiliation,
        biography: ap.biography,
      });
    }
  }

  // 3. Upsert all 9 Books across all 8 Canonical Categories + Formats + Category Mapping
  const allCats = await db.select().from(categories);
  const catByName = new Map(allCats.map((c) => [c.name, c]));

  for (const b of PUBLIC_BOOKS_SEED) {
    const authorUser = userByEmail.get(b.authorEmail);
    const existingBook = await db
      .select()
      .from(books)
      .where(eq(books.slug, b.slug))
      .limit(1);

    let bookId: number;
    if (existingBook[0]) {
      const [updated] = await db
        .update(books)
        .set({
          title: b.title,
          subtitle: b.subtitle,
          imprint: b.imprint,
          authorName: b.authorName,
          authorUserId: authorUser?.id ?? existingBook[0].authorUserId,
          category: b.category,
          isbn: b.isbn,
          priceIdr: b.priceIdr,
          stock: b.stock,
          pages: b.pages,
          dimensions: b.dimensions,
          publishYear: b.publishYear,
          coverUrl: b.coverUrl ?? existingBook[0].coverUrl,
          synopsis: b.synopsis,
          tableOfContents: b.tableOfContents,
          previewExcerpt: b.previewExcerpt,
          salesCount: Math.max(existingBook[0].salesCount ?? 0, b.salesCount),
          isFeatured: b.isFeatured,
          isPublished: true,
          updatedAt: new Date(),
        })
        .where(eq(books.id, existingBook[0].id))
        .returning();
      bookId = updated.id;
    } else {
      const [inserted] = await db
        .insert(books)
        .values({
          slug: b.slug,
          title: b.title,
          subtitle: b.subtitle,
          imprint: b.imprint,
          authorName: b.authorName,
          authorUserId: authorUser?.id ?? null,
          category: b.category,
          isbn: b.isbn,
          priceIdr: b.priceIdr,
          stock: b.stock,
          pages: b.pages,
          dimensions: b.dimensions,
          publishYear: b.publishYear,
          coverUrl: b.coverUrl,
          synopsis: b.synopsis,
          tableOfContents: b.tableOfContents,
          previewExcerpt: b.previewExcerpt,
          salesCount: b.salesCount,
          royaltyRatePct: b.imprint === 'PUSTAKA' ? 15 : 20,
          isFeatured: b.isFeatured,
          isPublished: true,
        })
        .returning();
      bookId = inserted.id;
    }

    const matchedCategory = catByName.get(b.category);
    if (matchedCategory) {
      await db
        .insert(bookCategories)
        .values({ bookId, categoryId: matchedCategory.id })
        .onConflictDoNothing();
    }

    const existingFormats = await db
      .select()
      .from(bookFormats)
      .where(eq(bookFormats.bookId, bookId));

    const existingTypes = new Set(existingFormats.map((f) => f.formatType));
    const formatsToInsert: Array<{
      bookId: number;
      formatType: string;
      isbn: string;
      priceIdr: number;
      weightGrams: number;
      dimensions: string;
      isAvailable: boolean;
    }> = [];

    if (!existingTypes.has('PAPERBACK')) {
      formatsToInsert.push({
        bookId,
        formatType: 'PAPERBACK',
        isbn: b.isbn,
        priceIdr: b.priceIdr,
        weightGrams: 340,
        dimensions: b.dimensions,
        isAvailable: true,
      });
    }
    if (!existingTypes.has('EPUB')) {
      formatsToInsert.push({
        bookId,
        formatType: 'EPUB',
        isbn: `${b.isbn}-E`,
        priceIdr: Math.round(b.priceIdr * 0.65),
        weightGrams: 0,
        dimensions: 'Reflowable Digital',
        isAvailable: true,
      });
    }
    if (b.includeHardcover && !existingTypes.has('HARDCOVER')) {
      formatsToInsert.push({
        bookId,
        formatType: 'HARDCOVER',
        isbn: `${b.isbn}-HC`,
        priceIdr: b.priceIdr + 65000,
        weightGrams: 520,
        dimensions: b.dimensions,
        isAvailable: true,
      });
    }

    if (formatsToInsert.length > 0) {
      await db.insert(bookFormats).values(formatsToInsert);
    }
  }

  // 4. Enrich all 8 Services Catalog entries with complete scope, process, requirements & FAQ
  for (const meta of SERVICE_RICH_DETAILS) {
    await db
      .update(servicesCatalog)
      .set({
        name: meta.name,
        summary: meta.summary,
        deliverables: meta.deliverables,
        scopeItems: meta.scopeItems,
        processSteps: meta.processSteps,
        requirementsList: meta.requirementsList,
        faqs: meta.faqs,
        updatedAt: new Date(),
      })
      .where(eq(servicesCatalog.slug, meta.slug));
  }

  // 5. Ensure Rich Editorial Articles across Categories (including featured articles)
  const nadiraUser = userByEmail.get('nadira.pratama@limena-demo.id');
  const bagasUser = userByEmail.get('bagas.wiratama@limena-demo.id');
  const sitiUser = userByEmail.get('siti.kusuma@limena-demo.id');
  const hendrawanUser = userByEmail.get('hendrawan.wijaya@limena-demo.id');

  const articleSeeds = [
    {
      slug: 'mengapa-kurasi-editorial-tetap-relevan',
      title: 'Mengapa Kurasi Editorial Tetap Relevan di Era Banjir Informasi',
      excerpt:
        'Di tengah kemudahan menerbitkan teks secara instan, proses penyuntingan berjenjang menjadi penentu daya tahan sebuah gagasan.',
      body: 'Setiap gagasan punya ruang untuk tumbuh, namun tidak semua draf mentah siap menemui pembacanya tanpa dialog editorial yang jujur.\n\nDi Limena Pustaka, kurasi bukanlah gerbang eksklusif yang dingin, melainkan proses merawat argumen agar jernih, terverifikasi, dan bertahan melampaui siklus tren sesaat.\n\nEditor bekerja bersama penulis memeriksa struktur bab, ketepatan sumber primer, hingga ritme kalimat sehingga buku tetap relevan bertahun-tahun setelah terbit.',
      category: 'Esai Redaksi',
      imprintCode: 'PUSTAKA',
      authorUserId: nadiraUser?.id ?? null,
      coverImageUrl: '/src/assets/images/hero_limena_atelier_1797762632483.jpg',
      readMinutes: 6,
      isFeatured: true,
      publishedAt: new Date('2026-04-12T08:00:00Z'),
    },
    {
      slug: 'memilih-kertas-bookpaper-dan-tipografi-baca',
      title: 'Merancang Kenyamanan Baca: Dari Margin Halaman hingga Kertas Bookpaper',
      excerpt:
        'Bagaimana tim tata letak Limena Karya memadukan proporsi klasik dan keterbacaan modern pada buku cetak.',
      body: 'Buku yang baik menghormati mata pembaca. Pemilihan huruf serif dengan x-height proporsional, spasi antarbaris yang lega, serta kertas bookpaper 72gsm berwarna gading hangat mengurangi kelelahan membaca dalam sesi panjang.\n\nPada setiap proyek Limena Karya, desainer tata letak menghitung ulang proporsi margin dalam (gutter) agar tulisan tidak terhisap lipatan lem saat buku dibuka lebar.',
      category: 'Kerajinan Buku',
      imprintCode: 'KARYA',
      authorUserId: bagasUser?.id ?? null,
      coverImageUrl: '/src/assets/images/karya_craft_studio_1797762634061.jpg',
      readMinutes: 5,
      isFeatured: true,
      publishedAt: new Date('2026-04-08T08:00:00Z'),
    },
    {
      slug: 'jalur-kurasi-dan-scouting-limena-pustaka',
      title: 'Mengenal Penempatan Lini Limena Pustaka dan Limena Karya',
      excerpt:
        'Bagaimana dewan redaksi meninjau naskah dalam ekosistem penerbitan Limena serta peluang kerja sama penerbitan lanjutan.',
      body: 'Limena Pustaka adalah lini unggulan untuk karya-karya pilihan redaksi. Limena Pustaka tidak membuka jalur pengajuan terpisah—penempatan di lini ini ditentukan melalui kurasi internal terhadap naskah di ekosistem penerbitan Limena.\n\nNaskah yang masuk dalam layanan penerbitan Limena ditinjau secara cermat oleh redaksi. Karya yang memenuhi standar kurasi unggulan ditempatkan di Limena Pustaka, sedangkan karya lainnya diterbitkan secara profesional di bawah Limena Karya.\n\nPenulis dengan karya yang dinilai potensial secara komersial berkesempatan dihubungi tim scouting kami untuk kerja sama penerbitan lanjutan.',
      category: 'Panduan Mitra',
      imprintCode: 'PUSTAKA',
      authorUserId: nadiraUser?.id ?? null,
      coverImageUrl: '/src/assets/images/cover_pustaka_1_1797762634146.jpg',
      readMinutes: 5,
      isFeatured: false,
      publishedAt: new Date('2026-04-02T08:00:00Z'),
    },
    {
      slug: 'dari-wawancara-ke-buku-utuh-proses-ghostwriting',
      title: 'Dari Wawancara Terstruktur Menjadi Buku Utuh: Di Balik Dapur Ghostwriting',
      excerpt:
        'Bagaimana praktisi sibuk mendokumentasikan pengalaman puluhan tahun menjadi buku bermutu tanpa kehilangan keaslian suara.',
      body: 'Tidak sedikit pemimpin industri, dokter, maupun pendidik memiliki gagasan penting namun terkendala waktu menulis ratusan halaman.\n\nPendekatan ghostwriting di Limena Karya diawali dengan pemetaan ingatan dan kerangka argumen melalui wawancara rekaman yang sistematis, sehingga setiap bab tetap terdengar autentik seperti narasumbernya sendiri.',
      category: 'Layanan & Produksi',
      imprintCode: 'KARYA',
      authorUserId: sitiUser?.id ?? null,
      coverImageUrl: '/src/assets/images/cover_pustaka_2_1797762632909.jpg',
      readMinutes: 4,
      isFeatured: false,
      publishedAt: new Date('2026-03-25T08:00:00Z'),
    },
    {
      slug: 'panduan-persiapan-isbn-dan-kdt-penerbit',
      title: 'Checklist Administrasi ISBN dan KDT untuk Penulis Buku Perdana',
      excerpt:
        'Dokumen prasyarat yang wajib disiapkan agar pendaftaran ISBN Perpustakaan Nasional berjalan lancar tanpa revisi berulang.',
      body: 'Nomor ISBN bukan sekadar deretan angka di sampul belakang, melainkan identitas bibliografis yang menghubungkan buku Anda dengan perpustakaan, toko buku, dan katalog nasional.\n\nPastikan halaman judul, halaman hak cipta, daftar isi, dan surat pernyataan keaslian karya telah konsisten sebelum berkas diajukan melalui tim Limena Karya.',
      category: 'Panduan Penulis',
      imprintCode: 'KARYA',
      authorUserId: hendrawanUser?.id ?? null,
      coverImageUrl: '/src/assets/images/cover_pustaka_3_1797762634392.jpg',
      readMinutes: 4,
      isFeatured: false,
      publishedAt: new Date('2026-03-18T08:00:00Z'),
    },
  ];

  for (const art of articleSeeds) {
    const existing = await db
      .select()
      .from(articles)
      .where(eq(articles.slug, art.slug))
      .limit(1);

    if (existing[0]) {
      await db
        .update(articles)
        .set({
          title: art.title,
          excerpt: art.excerpt,
          body: art.body,
          category: art.category,
          imprintCode: art.imprintCode,
          authorUserId: art.authorUserId ?? existing[0].authorUserId,
          coverImageUrl: art.coverImageUrl,
          readMinutes: art.readMinutes,
          isFeatured: art.isFeatured,
          isPublished: true,
          publishedAt: existing[0].publishedAt ?? art.publishedAt,
          updatedAt: new Date(),
        })
        .where(eq(articles.id, existing[0].id));
    } else {
      await db.insert(articles).values({
        slug: art.slug,
        title: art.title,
        excerpt: art.excerpt,
        body: art.body,
        category: art.category,
        imprintCode: art.imprintCode,
        authorUserId: art.authorUserId,
        coverImageUrl: art.coverImageUrl,
        readMinutes: art.readMinutes,
        isFeatured: art.isFeatured,
        isPublished: true,
        publishedAt: art.publishedAt,
      });
    }
  }

  // Ensure any authorProfile missing slug gets one cleanly
  const allProfiles = await db.select().from(authorProfiles);
  for (const p of allProfiles) {
    if (!p.slug) {
      await db
        .update(authorProfiles)
        .set({ slug: slugifyText(p.penName) })
        .where(eq(authorProfiles.id, p.id));
    }
  }
}
