# Panduan Pengguna — LIMENA

## 1. Panduan Admin & Editor (`/admin`)

1. **Kurasi Naskah Limena Pustaka:**
   - Buka tab kurasi/naskah untuk melihat pengajuan baru.
   - Tambahkan penilaian 5 aspek (bobot otomatis: 30/20/20/20/10) dan tetapkan keputusan Grade `A`, `B`, `C`, atau `D` beserta catatan untuk penulis (`AUTHOR_FACING`) atau internal redaksi (`INTERNAL_ONLY`).
   - Untuk naskah Grade `B`, sistem **tidak** otomatis membuat pesanan berbayar; tunggu persetujuan eksplisit dari penulis.
2. **Manajemen Limena Karya:**
   - Tinjau permintaan layanan yang masuk, lalu terbitkan **Quotation** resmi berisi item pekerjaan, estimasi hari, dan masa berlaku.
   - Setelah pelanggan menyetujui quotation, terbitkan **Kontrak Digital** (termasuk klausul hak cipta tertulis wajib untuk *ghostwriting*).
   - Setelah kontrak ditandatangani, terbitkan **Invoice**. Proyek baru aktif dimulai setelah pembayaran diverifikasi lunas.
3. **Produksi Buku 11 Tahap & Manajemen Tugas:**
   - Pantau setiap proyek produksi melalui 11 tahap berurutan: Finalisasi Naskah → Substantive Editing → Copyediting → Proofreading → Desain Cover → Layout & Typesetting → Final Proof → Persetujuan Penulis → Persetujuan Penerbit → Publikasi → Distribusi.
   - Pada setiap tahap, atur PIC, deadline, status, catatan, berkas, komentar, persetujuan, dan tinjau riwayat aktivitas.
   - Buat dan tugaskan tugas produksi ke staf, tambahkan komentar, lalu tandai selesai.
4. **Royalti Berbasis Kontrak:**
   - Pastikan kontrak penerbitan penulis (`PUSTAKA_PUBLISHING`) mencatat persentase royalti yang disepakati.
   - Penjualan yang terverifikasi (manual maupun webhook HMAC) otomatis membuat entri `royalty_ledger` sesuai persentase kontrak (fallback ke `books.royalty_rate_pct` bila belum ada kontrak aktif).
   - Catat pencairan royalti beserta metode, nomor referensi transfer, dan riwayat pembayaran.
5. **Marketplace & Laporan:**
   - Tambahkan kanal marketplace eksternal, URL produk valid (`https://`), harga manual, dan status tayang. Adapter sinkronisasi otomatis saat ini berstatus stub non-otomatis sampai API resmi disetujui.
   - Tinjau tab **Laporan** untuk metrik produksi, penjualan, royalti, pendapatan, distribusi, kinerja buku, imprint, dan marketplace berbasis data aktual database.
6. **E-Commerce & Verifikasi Pembayaran:**
   - Verifikasi bukti transfer invoice secara hati-hati (aksi bersifat idempoten).
   - Perbarui status pesanan dan nomor resi pengiriman; gunakan voucher bila diperlukan.

## 2. Panduan Penulis (`/portal/penulis` atau `/penulis`)

1. **Lengkapi Profil & Rekening Royalti:** Perbarui bio, kontak, dan data rekening pembayaran royalti.
2. **Kirim Naskah ke Limena Pustaka:** Unggah berkas PDF/DOCX beserta sinopsis, kategori, jumlah kata, dan target pembaca.
3. **Pantau Kurasi & Versi Naskah:** Lihat status peninjauan, unggah revisi jika diminta, dan baca catatan editor yang ditujukan kepada penulis.
4. **Keputusan Grade B:** Jika menerima Grade `B` beserta tawaran Limena Karya, Anda bebas memilih **Setuju** atau **Tolak** secara eksplisit.
5. **Kontrak, Produksi & Royalti:** Tinjau dan tanda tangani kontrak digital, pantau progres produksi buku, serta lihat ringkasan penjualan dan status pencairan royalti Anda.

## 3. Panduan Pelanggan (`/portal/pelanggan` atau `/pelanggan`)

1. **Membeli Buku & Mengunduh Ebook:**
   - Jelajahi katalog `/buku`, lihat tombol pembelian internal atau kanal marketplace eksternal.
   - Tambahkan ke keranjang, pilih kurir & metode pembayaran, masukkan voucher jika ada, dan selesaikan checkout.
   - Ongkos kirim dihitung otomatis di server sesuai kurir terpilih.
   - Setelah pembayaran terverifikasi (`PAID`, `SHIPPED`, `DELIVERED`, atau `COMPLETED`), minta tautan unduhan ebook bertanda tangan dari Portal Pelanggan (berlaku 2 jam).
2. **Memesan Layanan Limena Karya (`/karya` atau `/layanan`):**
   - Pilih layanan/paket/add-on dan kirimkan brief proyek (untuk *ghostwriting*, lengkapi ide buku, target pembaca, dan tujuan penulisan).
   - Tinjau quotation di Portal Pelanggan: **Setujui**, **Minta Penyesuaian**, atau **Tolak**.
   - Baca dan tanda tangani kontrak digital sebelum invoice diterbitkan.
   - Kirim bukti pembayaran invoice; setelah diverifikasi, pantau progres proyek, milestone, file deliverable, dan ajukan revisi sesuai batas kontrak.
