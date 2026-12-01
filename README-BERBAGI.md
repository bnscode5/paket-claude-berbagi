# Paket Skill untuk Dibagikan

Paket ini berisi kumpulan *skill* (folder berisi `SKILL.md` + skrip/aset pendukung)
untuk Muse. Semua isi sudah dibersihkan dari data pribadi pemilik asal, jadi aman
dibagikan dan dipakai di akun Muse mana pun.

## Cara memasang

1. Unduh/clone paket ini.
2. Salin folder skill yang diinginkan ke folder skill kustom di akun Muse tujuan:
   `~/workspace/custom-skills/<nama-skill>/`
   Cara termudah: berikan foldernya (atau arsipnya) ke Muse di akun tujuan dan minta
   ia mengekstraknya ke folder tersebut.
3. Buka sesi baru agar skill terbaca/terindeks, lalu panggil skill-nya dengan nama
   atau cukup jelaskan tugasnya — Muse akan mencocokkan skill yang relevan.
4. Ulangi untuk setiap skill yang ingin dipasang; tidak harus semuanya.

## Daftar skill (23)

**Dokumen & berkas**
- `docx`, `pdf`, `pptx`, `xlsx` — membuat/mengedit dokumen Word, PDF, PowerPoint, Excel.
- `pdf_muse` — PDF profesional dengan rumus LaTeX (pandoc + xelatex).
- `epub_math_books` — pipeline EPUB buku matematika dengan rumus SVG (anti MathML rusak).
- `skill-creator` — membuat dan menguji skill baru.

**Video (semua dirender dari kode, tanpa video generatif AI)**
- `muse_video_director` — alur video animasi kode bertahap dengan persetujuan sebelum render.
- `anything2explainer` — video explainer motion-graphics (Remotion) dari topik apa pun.
- `cara_cepat_interaktif` — model video trik matematika interaktif (motlab + TTS).
- `karakter_bicara_motlab` — model video fakta dengan karakter berbicara (lip-sync).
- `flat2d_explainer` — model explainer 2D datar gaya editorial krem.
- `tipografi_lirik_poster` — model video lirik gaya poster editorial.
- `promo_cadence` — model video promo produk UI 2D gaya Cadence.
- `directing-stickman-videos` — video animasi stickman (Code Engine saja).
- `papercraft` — video diorama papercraft, termasuk model produksi via Colab GPU.
- `google_flow_director` — perencanaan video Google Flow dengan storyboard dulu.
- `video-shotcraft` — 124 kartu resep shot sinematik Remotion (Apache-2.0).
- `youtube_clipper` — memotong klip vertikal YouTube dari transkrip (analisis momen + render).

**WebGL / efek**
- `threejs-animation`, `shader-glsl`, `particle-system` — animasi 3D, shader GLSL, sistem partikel.

**Lainnya**
- `kaggle_gpu_jobs` — menjalankan job Python di GPU Kaggle lewat konektor khusus.

## Catatan penting untuk penerima

- **Kredensial tidak termasuk.** Paket ini tidak berisi kunci API, token, cookies,
  kata sandi, atau berkas `.env` apa pun. Koneksi akun (Google, GitHub, Kaggle, dll.)
  harus disiapkan sendiri di akun tujuan lewat alur aman Muse.
- **Nama contoh di dalam template bersifat placeholder** (mis. nama produk contoh
  "ProdukAnda" pada template promo) — ganti dengan nama produk/karya Anda sendiri.
- **Sebagian skill butuh perangkat lokal**: ffmpeg, Node.js, Chrome/Chromium headless,
  Python, atau akun layanan tertentu (mis. Google Colab/Kaggle untuk render GPU).
  Baca bagian prasyarat di `SKILL.md` masing-masing sebelum memakai.
- Pilihan suara narasi, palet warna, dan gaya di beberapa model video adalah contoh
  dari alur kerja pemilik asal — silakan sesuaikan dengan selera Anda.
- Skill adalah berkas teks biasa: Anda bebas membaca isinya sebelum memasang.
