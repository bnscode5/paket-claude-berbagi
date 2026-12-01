# Flat 2D Explainer — Model Video "2D Datar" (disetujui pengguna 28 Nov 2026)

Gaya video penjelasan vertikal meniru gaya kreator Threads @thegoodsvisual:
animasi **2D datar vektor** (semua digambar kode sebagai SVG/DOM), adegan dunia
sehari-hari berwarna flat, satu benda bintang, sebab-akibat DIVISUALKAN
(benda miring/jatuh/mengapung/berputar), narasi Bahasa Indonesia suara
Considerate Bell, subtitle teks utuh dengan hanya KATA KUNCI yang menyala
kuning amber #FFC400 (BUKAN karaoke kata-per-kata).

## Kapan dipakai
- Topik "kenapa/bagaimana" benda sehari-hari dengan inti matematika/sains
  (contoh perdana: kenapa tutup lubang got selalu lingkaran).
- Rutinitas reel fakta unik (Senin/Rabu/Jumat) bila pengguna memilih model ini.

## Alur produksi (jalur terbukti, proyek acuan: ~/workspace/video/flat2d-tutup-got/)
1. Naskah dulu → persetujuan pengguna (alur baku semua video).
2. Salin `template/` ke proyek baru: `page_template.html` (kerangka halaman
   720×1280 + GSAP + font inline), `build_page.py` (merakit index.html dari
   template + konfigurasi timing), `build_audio.py`, `export.cjs`
   (ekspor frame screenshot → ffmpeg), `snap.cjs` (cek still).
3. Gambar adegan sebagai SVG inline di halaman; palet terbatas per video
   (satu suasana warna), bentuk bersih, tanpa gradasi kecuali pita langit/tanah.
4. Gerak = animasi OBJEK di dalam adegan (miring, jatuh, berputar, menggelinding)
   dengan timeline GSAP deterministik dari timing narasi terukur;
   kamera hanya drift ringan (1.00→±1.045). Bukan kerja kamera ala Bang Motion.
5. Audio: TTS per kalimat Considerate Bell (`/opt/hatch/bin/tts speak
   --voice avocado_v2:vg_id_f32 --language id`, buang tag ID3), jeda 0,35 dtk;
   musik/ambience bed lokal dari proyek stickman-pythagoras-mix, gain rendah.
6. Subtitle: jendela frasa dipisah pada jeda senyap nyata (silencedetect);
   1–3 kata kunci per frasa disorot #FFC400, statis di dalam frasanya.
7. Ekspor: `export.cjs` → output/film.mp4 720×1280 30fps H.264+AAC.
   Sangat cepat: 1.270 frame ±93 detik (adegan vektor ringan).
8. Cek ringan (keputusan pengguna 28 Nov 2026): decode penuh; still tiap adegan
   dilihat — sebab-akibat terbaca, ejaan teks layar tepat, sorotan kata kunci
   muncul, tidak ada teks terpotong. Perbaiki cacat sebelum lapor.

## Standar adegan (dari contoh perdana, 42 dtk / 5 kalimat)
- S1: adegan pembuka dunia sehari-hari + hook visual (tanda "?", ikon bentuk).
- Adegan tengah: sebab-akibat divisualkan (garis ukur/diagram sederhana boleh
  muncul di dalam adegan: diagonal putus-putus, garis diameter berputar,
  batang perbandingan SISI vs DIAGONAL).
- Karakter manusia vektor datar sederhana boleh tampil untuk aksi
  (mendorong/menggelindingkan).
- Penutup: kembali ke adegan tenang + kartu teks kesimpulan satu kalimat
  (huruf kapital, satu frasa disapu sorotan amber).

## Batasan jujur (dari contoh perdana)
- Jatuhan/gerakan benda adalah stilisasi diagram tampak depan, bukan simulasi
  fisik 3D — memang begitu gaya genrenya.
- Sorotan kata kunci statis per frasa (sesuai gaya acuan), bukan karaoke.
- Audio dinilai struktural (level/decode), bukan didengarkan manual.

## Berkas
- `template/` — kerangka produksi siap salin (dari proyek acuan, kode sendiri).
- Proyek acuan lengkap: ~/workspace/video/flat2d-tutup-got/ (output/film.mp4).
