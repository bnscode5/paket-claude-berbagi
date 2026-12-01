# Model Produksi Papercraft via Colab (RESMI — disetujui pengguna 30 Nov 2026)

Model untuk video papercraft pengetahuan/sejarah (vertikal 9:16) dengan render GPU di Google Colab. Terbukti pada dua produksi: "Nikola Tesla — Manusia Petir" (uji, 30 Nov 2026) dan "Al-Khwarizmi — Bapak Aljabar" (produksi penuh pertama, 30 Nov 2026). Gaya visual mengikuti skill papercraft ini; narasi Bahasa Indonesia suara Musing Mirror (jalur TTS Muse).

## Alur tetap (jangan diubah tanpa perintah pengguna)

1. **Naskah dulu** — 6 adegan, ±45 detik, hook di adegan 1. Produksi hanya setelah pengguna menyetujui naskah.
2. **Persiapan lokal** (salin proyek Tesla/Khwarizmi sebagai templat di ~/workspace/video-projects/papercraft-<topik>/):
   - scene.js/film.js baru (kerangka proyek lama dipertahankan), kamera dolly-in, adegan = durasi narasi + bantalan ±1,25 dtk, narasi mulai +0,7 dtk, dibulatkan ke frame 24 fps.
   - Narasi per baris: `/opt/hatch/bin/tts --voice avocado_v2:vd2_r8_rep1k_0363_v068_28k_g5k --language id`; ukur durasi (ffprobe) → audio/timing.json.
   - Musik: sintesis prosedural piano lembut (numpy, pola make_music.py Tesla), ±8 dB di bawah narasi → audio/final-audio.m4a sepanjang total film persis.
   - Subtitle: audio/captions.json + captions.ass — satu baris per adegan mengikuti timing, SATU frasa kunci per baris berwarna kuning.
   - Stills 6 adegan (Playwright + Chrome-for-Testing + SwiftShader lokal) + contact sheet; periksa visual SATU PER SATU sebelum render (teks terbaca benar, tidak ada elemen keluar bingkai).
   - Paket ramping <topik>-colab.zip (<1 MB): film.html, film.js, scene.js, capture_local.py, harness.js, index.html, lib/, vendor/ (three.module.js + three.core.js — keduanya wajib).
   - finish.sh disiapkan (bakar captions.ass + mux final-audio.m4a).
3. **Render Colab** (browser, notebook di Drive akun pengguna):
   - Runtime Tesla T4; unggah zip lewat `google.colab.files.upload()` di sel kode — tombol panel Files GAGAL 2× saat koneksi flap.
   - Resep GPU (wajib per runtime baru; runtime lama yang masih hidup mempertahankannya): Chrome 158 + buat /usr/share/vulkan/icd.d/nvidia_icd.json (libGLX_nvidia.so.0) dan /usr/share/glvnd/egl_vendor.d/10_nvidia.json (/usr/lib64-nvidia/libEGL_nvidia.so.0); argumen Chrome `--no-sandbox --use-angle=gl-egl`; env VK_ICD_FILENAMES, __EGL_VENDOR_LIBRARY_FILENAMES, LD_LIBRARY_PATH=/usr/lib64-nvidia.
   - VERIFIKASI string renderer di halaman film = `ANGLE (NVIDIA Corporation, Tesla T4/PCIe/SSE2, OpenGL ES 3.2)` sebelum render. Bila SwiftShader: perbaiki, jangan render CPU.
   - Render per adegan: film.html?scene=N&dur=<durasi>&capture&size=720x1280, tembak frames<N>:timeline=<frame/24>,24. Rakit ffmpeg image2 (crf 18, veryfast) + concat -c copy → <topik>-colab-silent.mp4; ffprobe: jumlah frame & durasi harus persis.
   - Izin Drive Colab = SEKALI (diberikan 30 Nov 2026); mount ulang per sesi tanpa verifikasi. Salin MP4 bisu + contact sheet ke folder Drive "Colab <Topik>", verifikasi byte + MD5.
   - Hasil render Colab TIDAK membawa subtitle dan TIDAK membawa suara — finishing selalu lokal.
4. **Jalur ambil hasil**: unduhan browser awan TIDAK mencapai disk Muse. Polanya: Colab → Drive → Muse unduh lewat konektor Drive → verifikasi MD5 di disk Muse.
5. **Finishing lokal**: jalankan finish.sh (±1 menit), verifikasi ffprobe (durasi persis, ada stream AAC) + baca 3 frame cuplikan (adegan tengah & penutup: subtitle tampil, frasa kuning benar, teks dalam adegan terbaca). Kirim berkas final di chat + tautan folder Drive.

## Patokan waktu terukur (720×1280, 24 fps)

- Render Colab T4: **0,63 detik/frame** (dua produksi konsisten: 0,629 & 0,632) → film 45 dtk (1.062 frame) ≈ 11,2 menit; rakit ±1 menit.
- Render lokal CPU: ±5,5–6,3 detik/frame (film 42 dtk = 106 menit) — hanya untuk stills/darurat.
- Produksi penuh per video (dinding): proses murni ±36 menit; total dinding realistis ±45–75 menit tergantung revisi stills & koneksi Colab.
- Penyalinan Drive: berkas ±16 MB hitungan detik–menit bila koneksi tenang; verifikasi MD5 wajib.

## Jebakan yang sudah terbukti

- Teks pada paint kit terbalik vertikal → gambar glyph dengan flip-Y di textDraw. `D.circle` tidak ada di draw2 → pakai `D.ell`.
- Koneksi frontend Colab putus-nyambung itu NORMAL; kernel tetap hidup — jangan render ulang adegan yang selnya sudah returncode 0.
- Konflik simpan notebook: selesaikan lewat tampilan diff ("Save your changes").
- Berkas sesi Colab hilang saat runtime mati — selalu salin ke Drive sebelum sesi ditutup.

## Aturan laporan waktu (perintah pengguna 30 Nov 2026)

Setiap produksi dicatat di TIMING.md proyek dan dilaporkan dalam DUA kolom terpisah: **proses murni** vs **gangguan/risiko telat** (koneksi flap, runtime mati, unggah gagal, verifikasi, jeda antar-tahap, ronde revisi). Total dinding = keduanya. Jangan digabung jadi satu angka.

## Penjadwalan

pengguna berencana meminta jadwal produksi MALAM hari (server tidak sibuk) — jadwal dibuat hanya saat ia memintanya; belum ada jadwal aktif per 30 Nov 2026.
