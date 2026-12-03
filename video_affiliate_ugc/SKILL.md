# Video Affiliate UGC — Jalur ChatGPT → Flow (ditetapkan pemilik 3 Des 2026)

Model video review UGC AI untuk produk affiliate (mulai dari Shopee):
video vertikal ±25–30 detik gaya review pengguna asli — talent yang sama
memegang, memakai, dan mereaksikan produk — dibuat dari tautan produk saja.
Ditetapkan sebagai jalur baku setelah DUA uji perbandingan head-to-head
melawan jalur storyboard langsung di Flow (Point Coffee 3 Des pagi, kipas
MIYOSHI MYS-199 Ayam 3 Des siang). Mudah diterapkan ulang untuk akun lain:
yang dibutuhkan hanya akun ChatGPT (Go), akun Google Flow (AI Pro), foto
produk resmi, dan perakit lokal (ffmpeg).

## Jalur baku (pemenang perbandingan): ChatGPT → Flow

1. **Riset produk (agen riset).** Dari tautan Shopee catat: nama produk
   persis, varian hero (pilih SATU varian paling visual sebagai bintang
   video), harga coret + harga promo + persen diskon, rating toko/produk,
   klaim resmi penjual (watt, fitur, garansi), dan UNDUH foto produk resmi
   terbaik (satu produk, latar bersih) — foto ini referensi wajib di semua
   tahap, jangan mengarang bentuk produk.
2. **Storyboard di ChatGPT.** Pakai Project khusus "Storyboard Video AI"
   (akun ChatGPT Go), chat baru per produk, foto produk DILAMPIRKAN.
   Minta 2 lembar grid 3×2 = 12 shot, format sama seperti storyboard
   sebelumnya: panel bernomor + label shot + baris referensi
   karakter/lokasi/produk. Wajib masuk prompt:
   - blok karakter tetap (talent sama persis dengan video sebelumnya:
     perempuan Indonesia 23–27 th, hijab pashmina ivory, outfit ivory)
   - "bentuk produk harus setia 100% pada foto produk terlampir"
   - "TANPA gelembung teks, badge harga, atau tulisan apa pun di dalam
     foto panel" (pelajaran kipas Miyoshi: badge & gelembung dari panel
     terbawa masuk video, dan bentuk alas produk berubah jadi boneka —
     keduanya dari panel, bukan dari Flow)
   Cek ejaan merek/model/harga di panel dengan zoom; perbaiki panel yang
   salah sebelum lanjut. Timecode tercetak di lembar diabaikan, pakai
   urutan shot saja.
3. **Potong panel secara lokal** menjadi foto panel saja (buang label dan
   baris referensi). Pilih 6 panel kunci: awal+akhir tiap klip.
4. **Render di Flow** (proyek baru per produk, nama "UGC <Produk> - Versi
   ChatGPT"). Mode Ingredients, Veo 3.1 Lite SAJA (10 kredit/klip, 8 dtk,
   720p, 9:16): Klip 1 = panel 1→6, Klip 2 = panel 7→10, Klip 3 = panel
   11→12. Prompt selalu: blok karakter di awal + aksi + "starts from the
   first image and ends at the second image. Silent video, no dialogue,
   no on-screen text, photorealistic, cinematic UGC". Semua klip BISU —
   audio bawaan Veo tidak pernah dipakai (sering bocor bicara acak);
   kalau muncul kegagalan "Pembuatan audio gagal", aktifkan setelan Flow
   "Tampilkan video senyap" lalu ulangi klip itu sekali.
5. **Voice-over satu take.** Suara wanita Gemini TTS "Aoede" (AI Studio
   Generate Speech, kuota gratis, tanpa API key) dengan style instruction
   reviewer UGC ceria Bahasa Indonesia. Naskah ±55–60 kata untuk ±23–27
   detik, tiga babak mengikuti klip: perkenalan produk → bukti/efek →
   harga + penutup. Kode alfanumerik (mis. MYS-199) akan dieja huruf per
   huruf oleh TTS — wajar, atau tulis fonetis bila mengganggu.
6. **Rakit lokal.** Audio bawaan klip dibuang total; klip diperlambat/
   dipercepat ringan agar pas durasi VO; transisi fade 0,6 dtk antar klip;
   versi BERSIH tanpa subtitle (keputusan pemilik 3 Des 2026 untuk format
   UGC). Keluaran: master + versi ringan.
7. **Overlay harga promosi (WAJIB, keputusan pemilik 3 Des 2026 siang).**
   Harga TIDAK mengandalkan badge bawaan panel AI. Saat editing tambahkan
   overlay harga yang dirender sendiri: harga coret, harga promo besar,
   label persen diskon — angka persis seperti di halaman Shopee produk
   itu, tampil menarik (pil/kartu harga animasi masuk di babak harga dan
   atau kartu penutup), konsisten gaya antar video. Ini nilai jual utama
   format affiliate.
8. **QC sebelum serah.** Cek frame tiap babak: bentuk produk masih setia
   foto asli (tidak berubah jadi benda lain), logo/merek terbaca, wajah
   talent konsisten; dengarkan VO penuh (tidak ada kata terpotong/salah
   ucap); sebutkan cacat apa adanya ke pemilik, jangan ditutupi.

## Data perbandingan (bukti jalur ini)

- **Point Coffee (3 Des):** ChatGPT→Flow ±16 mnt & 30 kredit bersih vs
  Flow langsung ±40 mnt & 64 kredit (34 hangus di render gagal audio).
- **Kipas MIYOSHI (3 Des):** ChatGPT→Flow ±20 mnt & 30 kredit vs Flow
  langsung ±22 mnt & 30 kredit; logo MIYOSHI jauh lebih terbaca dari
  panel ChatGPT, tetapi panel ChatGPT mengubah alas kipas jadi boneka
  ayam 3D dan membawa gelembung teks — karena itu langkah 2 di atas
  diperketat (kesetiaan bentuk + tanpa teks dalam panel) dan langkah 7
  memindahkan harga ke overlay editing.
- Aturan kredit: bila dua tugas Flow jalan paralel, atribusi kredit per
  tugas dari saldo tidak bisa dipercaya — hitung dari total gabungan.

## Pembagian tugas (Kantor Mini Nova)

- **Riset**: mencari kandidat produk affiliate Shopee + data produk
  (langkah 1) — ini jalur masuk ke program video affiliate Shopee.
- **Vino (Video)**: produksi langkah 2–8 dan distribusi/upload.
- **Nova**: koordinasi, verifikasi QC, laporan perbandingan
  waktu/kredit/konsistensi setiap produk.

## Akun & aset tetap

- ChatGPT Go akun ChatGPT Go pemilik, masuk HANYA lewat tombol
  Google; Project "Storyboard Video AI" dipakai semua produk.
- Flow: akun Google AI Pro pemilik; saldo terakhir terverifikasi
  722 kredit (3 Des 2026), reset 26 Des 2026 19.59 WIB.
- Hindari model Omni (24 kredit/klip); Veo 3.1 Lite cukup.
