# Promo Produk Gaya Cadence — Model Video Promo UI 2D Datar (disetujui pengguna 28 Nov 2026)

Model video promo produk/aplikasi meniru iklan "Cadence" dari Kuon Studio
(Threads, 16 dtk): motion graphics 2D datar berbasis elemen UI — pil, kartu,
mockup ponsel — dengan voiceover Bahasa Indonesia. Dibangun pertama kali
untuk promo ProdukAnda; versi 2-nya (ikon besar + narasi landing page & fitur
AI) dinilai pengguna "Mantap" dan ditetapkan sebagai model resmi pada
28 Nov 2026.

## Sistem desain (wajib)
- Kanvas vertikal 720×1280, 30fps. Panggung KREM (#F6F1E7) berpola titik
  halus + gelombang pucat di dasar layar, konsisten semua adegan.
- Tipografi display sans tebal (Anton/Archivo Black) hitam pekat; SATU kata
  kunci berwarna ORANYE (~#F06423) per judul/pil penekanan. Pil hitam berisi
  teks kapital dengan kata kunci oranye; pil oranye berisi teks putih.
- Elemen UI: kartu putih berbingkai hitam, pil berbagai ukuran (keluarga
  tinggi/radius seragam dalam satu adegan), bilah progres oranye tipis di
  tepi atas berjalan sepanjang video.
- TANPA subtitle penuh/karaoke — hanya teks kinetik kata kunci per adegan;
  kalimat lengkap dibawa voiceover (Considerate Bell, Bahasa Indonesia).
- Warna merek produk (contoh: ungu ProdukAnda #4B2FD8→#7A5CFF) dipakai
  sebagai aksen pada kunci merek, adegan ponsel, pil resolusi, dan kartu
  penutup — panggung krem/oranye tetap jadi bahasa bersama antaradegan.

## Struktur 6 babak (dari versi 2 yang disetujui)
1. **Landing** — ikon/logo produk BESAR di tengah atas (pahlawan adegan,
   bukan pojok kecil) + judul sambutan + pil oranye tagline; ponsel berisi
   layar sambutan/landing ASLI produk di bawahnya.
2. **Ponsel fungsi inti** — ponsel berganti layar asli (dasbor → absensi/
   fitur inti); pil centang fitur bermunculan mengikuti narasi; stiker
   ringkasan boleh menempel miring sebentar.
3. **Coretan cara lama** — 3 kartu putih berisi cara lama yang menyusahkan,
   masing-masing DICORET garis berwarna (oranye/biru/hijau) tepat saat
   narasi menyebutnya; pil hitam bawah berotasi mengikuti item.
4. **Fitur unggulan** — judul fitur + ponsel menampilkan layar fiturnya
   (menu grid asli); pil-pil nama sub-fitur bermunculan mengikuti daftar
   yang diucapkan narasi; ponsel bergeser ke layar hasil fitur (mis.
   generator dokumen) di frasa terakhir; pil oranye "TINGGAL PAKAI" mendarat
   di kata penutup kalimatnya.
5. **Resolusi** — pil-pil gangguan berbingkai merah melayang miring, lalu
   menyusut hilang; pil ungu merek "SATU DASBOR" (atau frasa resolusi
   produk) muncul sebagai jawaban.
6. **Penutup** — kartu putih besar: ikon + wordmark produk, pil "TERIMA
   BERES", 3 pil centang keunggulan, tombol hitam berisi ALAMAT WEB produk
   yang ditunjuk kursor animasi sampai klik; pil hitam bawah berisi frasa
   rangkuman ("DARI PRESENSI SAMPAI LAPORAN").

## Aturan produksi
- Narasi ditulis untuk MENYEBUT fitur yang ditampilkan — jangan tampilkan
  layar fitur tanpa disebut narasinya (pelajaran v1→v2: tambahan yang hanya
  menempel kecil di akhir terasa "belum ditambahkan" oleh pengguna; elemen
  penting harus jadi pahlawan adegannya sendiri).
- Tangkapan layar produk ASLI di dalam bingkai ponsel: potong bar status HP
  (mulai dari header aplikasi), jangan regangkan piksel, tepi potongan tidak
  boleh memotong kata separuh.
- PRIVASI: layar berisi data pihak ketiga (mis. nama siswa) TIDAK pernah
  tampil — hanya potongan ringkasannya (chip angka) yang boleh, sebagai
  stiker. Data pemilik produk sendiri (nama/foto profilnya) boleh.
- Musik latar lembut di bawah suara (bed dari proyek Pythagoras), fade di
  akhir. TTS per kalimat, ukur durasi nyata, potongan adegan di batas
  kalimat; onset kata dalam daftar tanpa jeda boleh diinterpolasi (±0,2 dtk,
  sebutkan sebagai batasan).
- Polesan senior: ritme jarak 8-pt, margin aman ≥40 px, bayangan lembut
  konsisten, kemiringan kartu selalu "settle" lurus.
- Berkas hasil diberi NAMA BARU setiap revisi besar (film-v2.mp4, dst.) —
  nama sama membuat klien chat menampilkan versi lama dari cache.
- Cek ringan: still dari MP4 akhir untuk SETIAP adegan — ejaan, alamat web
  persis & alamat lama nol temuan (grep halaman juga), label grid terbaca
  utuh, tanpa bar status, tanpa data pihak ketiga, tanpa teks terpotong.

## Berkas
- `template/` — kerangka produksi siap salin dari proyek versi 2
  (page_template.html, build_page.py, build_audio.py, export.cjs, snap.cjs,
  fonts-inline.css, gsap.min.js + contoh naskah & timings).
- Proyek acuan: ~/workspace/video/promo-produkanda-v2/ (versi disetujui,
  output/film-v2.mp4, 40,5 dtk) dan ~/workspace/video/promo-produkanda-cadence/
  (versi 1 — struktur 5 babak, tanpa adegan landing/AI).
