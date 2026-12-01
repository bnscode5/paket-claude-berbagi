# Karakter Bicara Motlab — Model Video Fakta dengan Karakter Berbicara

Model produksi resmi (disetujui pengguna 29 Nov 2026, dari video "Keunikan Angka Dua" v3):
video fakta vertikal dengan karakter chibi yang BERBICARA — pose berganti per adegan,
mulut bergerak mengikuti narasi (lip-sync viseme), dirender dengan motlab.
Pakai model ini setiap kali pengguna meminta video fakta/penjelasan dengan karakter ini.

## Spesifikasi tetap

- **Format:** vertikal 720×1280, 30 fps, durasi bebas mengikuti naskah (±50 dtk untuk 10 adegan).
- **Mesin:** motlab. Setiap perintah motlab di VM ini WAJIB dengan env
  `CHROME=/home/hatch/workspace/tools/chrome-for-testing/chrome/linux-158.0.8127.88/chrome-linux64/chrome`.
- **Gaya visual:** editorial krem — latar #FAF6EF bertitik halus, kartu putih membulat,
  aksen oranye-merah #E4572E dan biru langit #4EA8DE, pil header per adegan,
  kata penghubung serif miring, subtitle per kalimat. BUKAN neon.
- **Suara narasi:** TTS laki-laki Bahasa Indonesia pilihan pengguna (29 Nov 2026):
  `/opt/hatch/bin/tts --voice avocado_v2:vd2_r8_rep1k_0363_v068_28k_g5k --language id`
  (nada rendah, lembut, tempo sedang). BUKAN Considerate Bell dan BUKAN kloning suara
  pengguna (kloning ditolaknya: terdengar awam). Suara bicara Muse di chat tidak ada
  hubungannya dengan suara narasi video ini.
- **Karakter (WAJIB persis):** chibi semi-anime gaya stiker dari
  `template/assets/karakter-referensi.png` — pria rambut hitam pendek, seragam khaki,
  **janggut tipis TANPA kumis** (koreksi pengguna 29 Nov 2026), **mata kanan keputihan
  dipertahankan persis** (ciri asli pengguna, jangan "diperbaiki").

## Aset siap pakai (folder template/ di skill ini)

- `template/assets/poses/` — 5 pose transparan 1024×1024: bicara, tunjuk, pikir, kaget,
  senang + `anchors.json` (jangkar mulut di (486,456), sprite 172×124; geometri mata
  untuk kedip). Pose ini JANGAN dibuat ulang kecuali pengguna meminta perubahan karakter.
- `template/assets/mouths/` — 6 sprite mulut: X (tutup/istirahat), A (M/B/P),
  B (konsonan, I/E), C (A/E terbuka), D (A lebar/penekanan), O (O/U/W).
- `template/scenes/lib.js` — pustaka adegan bersama (pose + mulut + kedip ±3,45 dtk +
  anggukan mikro); perbarui SCENE_META mengikuti timing audio proyek baru.
- `template/scripts/` — build_lipsync.py (garis waktu mulut dari transkrip Whisper +
  gerbang RMS), process_poses.py, build_mouths.py.
- Proyek acuan lengkap: `~/workspace/video-projects/motlab-uji/keunikan-angka-dua-v3/`
  (BRIEF.md, LAPORAN.md, 10 adegan, naskah.md).

## Alur produksi

1. Naskah dulu → konfirmasi pengguna (rutinitas reels yang berlaku).
2. Salin template aset ke folder proyek baru; tulis adegan mengikuti pola lib.js
   (pose per makna adegan: hook→kaget/bicara, hitung→tunjuk, pertanyaan→pikir,
   penutup→senang).
3. Narasi per adegan dengan suara TTS di atas → gabung jadi narasi.wav dengan jeda
   0,12 dtk antaradegan + timing.json (speed 1,0 untuk suara ini).
4. Bangun lipsync.json dengan build_lipsync.py (perbarui SCENE_DURS; kata dari
   transkrip faster-whisper + gerbang keheningan RMS).
5. Render: `CHROME=<path di atas> motlab render <proyek>` (±39 dtk untuk 10 adegan).
6. Verifikasi Muse sebelum kirim: ffprobe (resolusi/durasi/audio), cek frame di
   beberapa titik (angka benar, karakter tanpa kumis, mulut bergerak, subtitle benar),
   strip lip-sync. Tulis LAPORAN.md di folder proyek termasuk kekurangan jujur.

## Patokan waktu (terukur 29 Nov 2026)

- Render murni: ±39 detik (10 adegan). Pembuatan aset sekali jadi (pose+mulut) ±16 menit
  — sudah termasuk di template, tidak diulang.
- Video baru dengan aset template: target ±10–20 menit kerja aktif.

## Kekurangan yang diketahui

- Sinkronisasi bibir dari transkrip + energi audio (bukan forced aligner fonem):
  bisa bergeser ±100–200 ms pada ucapan cepat.
- Ganti pose berupa potongan langsung (tanpa frame antara pada lengan).
- Berkas hasil besar (±35 MB untuk 50 dtk); kompres ulang dengan ffmpeg bila perlu
  sebelum diunggah.
- Tanpa BGM/SFX secara bawaan.
