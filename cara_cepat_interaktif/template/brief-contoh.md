# Brief Produksi — Cara Cepat × 11 (untuk Antigravity)

## Tujuan
Video vertikal 720×1280, 30 fps, ±55–65 detik: tutorial cara cepat ×11 yang interaktif,
bergaya kreator @dmvtkn (motion graphic per adegan, jendela UI tiruan, teks/angka besar
bergerak, efek suara per adegan) TAPI dengan karakter dan palet kita sendiri.

## Dasar wajib
- Pakai skill `karakter_bicara_motlab`: salin aset template-nya (5 pose transparan TANPA
  kumis, 6 sprite mulut, scenes/lib.js, scripts/) ke proyek ini. Pose TIDAK dibuat ulang.
- Gaya: editorial krem #FAF6EF bertitik halus, kartu putih membulat, aksen oranye-merah
  #E4572E + biru langit #4EA8DE, pil header per adegan, subtitle per kalimat. BUKAN neon.
- Mesin: motlab. Render WAJIB dengan env
  CHROME=/home/hatch/workspace/tools/chrome-for-testing/chrome/linux-158.0.8127.88/chrome-linux64/chrome

## Audio
- Narasi SUDAH dibuat dari Gemini TTS: file audio/s01.wav … s06.wav di folder proyek ini.
  Bila file belum ada, BERHENTI dan laporkan (jangan mengganti dengan TTS lain).
- Gabung jadi narasi.wav dengan jeda 0,12 dtk antaradegan; buat timing.json dari durasi
  terukur tiap file.
- KHUSUS adegan 5: tambahkan 5 detik hening SETELAH narasinya selesai (hitung mundur
  penonton) — durasi adegan = narasi + 5 dtk.
- Lip-sync: jalankan pola scripts/build_lipsync.py dari template (transkrip faster-whisper
  atas narasi.wav + gerbang RMS), perbarui SCENE_DURS mengikuti timing baru.
- SFX + musik (ciri gaya referensi): tambahkan efek suara pendek — pop saat angka hasil
  muncul (adegan 3 & 4), whoosh lembut tiap ganti adegan, tik jam selama hitung mundur
  adegan 5, ding ceria di akhir adegan 6 — plus musik latar ceria bervolume rendah di
  bawah narasi bila aset motlab memungkinkan. Jangan menutupi suara narasi.

## Adegan (naskah lengkap di naskah.md — teks layar ringkas)
1. Hook (pose senang): judul raksasa "CARA CEPAT × 11" masuk dengan pop; jendela UI
   berjudul "Kuis Matematika".
2. Contoh 1 (pose tunjuk): jendela "Contoh 1": 52 × 11; angka 5 dan 2 terpisah berjauhan
   (5 _ 2).
3. Trik (pose bicara): 5 + 2 = 7 muncul; 7 MENYELIP ke tengah dengan animasi geser →
   572 besar. Pop + penekanan warna pada 7.
4. Kasus simpan (pose pikir→bicara): 84 × 11; 8 + 4 = 12; angka 2 ditulis, 1 simpanan
   MELOMPAT ke atas 8 → 924.
5. Tantangan (pose pikir): kartu besar "GILIRANMU!" — 67 × 11 = ? ; hitung mundur visual
   5→1 selama jeda hening. JAWABAN (737) TIDAK BOLEH muncul di mana pun dalam video.
6. Penutup (pose senang): kartu "Tulis jawabanmu di komentar!" + karakter melambai/bob.

## Verifikasi sebelum lapor selesai
- ffprobe: 720×1280, ada audio, durasi masuk akal.
- Ekstrak frame tiap adegan: angka benar (572, 924), TIDAK ada angka 737 di mana pun,
  karakter tanpa kumis, mulut bergerak mengikuti narasi, subtitle sesuai kalimat.
- Tulis LAPORAN.md: durasi, ukuran, daftar SFX, kekurangan jujur.
- Keluaran akhir: out/cara-cepat-x11.mp4
