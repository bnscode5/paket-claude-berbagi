# Cara Cepat Interaktif — Model Video Matematika (Motlab + Gemini TTS)

Model video "cara cepat" interaktif: trik hitung diajarkan cepat, lalu penonton diberi
tantangan yang jawabannya SENGAJA tidak ditampilkan supaya mereka menjawab di komentar.
Dibangun dari produksi "Cara Cepat × 11" (29 Nov 2026, dinilai pengguna "lumayan bagus")
dan dikunci jadi model tetap atas perintahnya malam yang sama.

Basis karakter & gaya visual: skill `karakter_bicara_motlab` (WAJIB dibaca dulu) —
template pose tanpa kumis, sprite mulut, lip-sync, palet editorial krem. Skill ini
menambah: struktur kuis interaktif, narasi Gemini TTS yang disutradarai, desain gerak
per adegan ala kreator @dmvtkn (jendela UI tiruan, angka kinetik besar, SFX per adegan),
dan paket keluaran tiga berkas.

## Spesifikasi

- Vertikal 720×1280, 30 fps, durasi ±50–65 detik, 6 adegan.
- Mesin: motlab (env CHROME wajib, lihat skill karakter_bicara_motlab).
- Karakter: aset template karakter_bicara_motlab dipakai utuh, pose TIDAK dibuat ulang.
- Subtitle per kalimat mengikuti jeda suara aktual.

## Struktur tetap (alur B — trik dulu, tantangan di akhir)

1. **Hook** (pose senang): judul raksasa "CARA CEPAT × [trik]" di jendela UI
   (mis. "Kuis Matematika") + janji kemudahan ("nggak perlu kalkulator").
2. **Contoh 1** (pose tunjuk): soal pertama, angka dipisah/disiapkan di jendela "Contoh 1".
3. **Trik terungkap** (pose bicara): langkah kunci dianimasikan (angka menyelip/
   berpindah), hasil besar muncul dengan pop + penekanan warna.
4. **Kasus lebih sulit** (pose pikir → bicara): variasi yang butuh langkah ekstra
   (mis. kasus simpan pada ×11: 84 × 11 = 924); langkah ekstra dianimasikan jelas.
5. **Tantangan** (pose pikir): kartu "GILIRANMU!" + soal baru + hitung mundur visual
   5 detik dalam HENING (durasi adegan = narasi + 5 dtk; mulut terkunci X).
   **JAWABAN TIDAK BOLEH MUNCUL DI MANA PUN** — audit teks semua berkas adegan
   (grep angka jawaban = 0 hasil) sebelum render dinyatakan selesai.
6. **Penutup** (pose senang): jendela "Kolom Komentar", CTA "Tulis jawabanmu di
   komentar!", kotak input berisi soal tantangan yang masih kosong.

Semua angka di naskah diverifikasi manual sebelum produksi (contoh acuan:
52 × 11 = 572; 84 × 11 = 924, 8+4=12 tulis 2 simpan 1; tantangan 67 × 11 = 737
— angka terakhir hanya untuk pegangan Muse/pengguna, tidak masuk video).

## Narasi — dua jalur

**Jalur ekspresif (Gemini TTS, dipakai produksi acuan):**
- Dibuat di Google AI Studio (Generate Speech), mode Single speaker, model Gemini
  TTS, suara "Puck" (upbeat). Satu berkas per adegan, teks persis naskah.
- Style instructions (persis yang terbukti): "Act as an energetic young Indonesian
  male teacher hosting a fun math quiz show for students. Speak in Bahasa Indonesia.
  Sound cheerful, warm and lively, like talking with friends. Emphasize key numbers
  with excitement, raise your intonation on questions, and sound amazed at each reveal."
- Alur: browser mengunduh 6 WAV → petakan berurutan s01…s06 → verifikasi isi tiap
  berkas dengan transkrip faster-whisper sebelum produksi.
- Biaya waktu terukur: ±7 menit langkah audio + produksi ±14 menit (total video
  acuan ±27 menit dari naskah sampai terkirim). Ini jalur "2 kali kerja".

**Jalur cepat (TTS sendiri, suara Musing Mirror):** ikuti skill karakter_bicara_motlab;
narasi dibuat di dalam produksi, satu kali kerja, target ±10–15 menit per video,
tetapi intonasi tidak bisa disutradarai per kalimat.
Pemilihan jalur per video mengikuti keputusan pengguna; bila belum ditentukan,
tanyakan singkat atau pakai jalur ekspresif untuk format kuis/tantangan.

## Desain gerak & suara (ciri model ini)

- Jendela UI tiruan di setiap adegan: bar judul dengan tiga titik + label
  ("Kuis Matematika", "Contoh 1", "Trik Cepat", "Kasus Simpan", "GILIRANMU!",
  "Kolom Komentar") + pil header per adegan dari model dasar.
- Angka besar kinetik: masuk dengan pop/menggeser; digit hasil diberi aksen warna
  (oranye-merah #E4572E untuk kunci/kejut, biru langit #4EA8DE pendamping).
- SFX sintetis (produksi acuan: 27 cue, trek terpisah yang di-duck di bawah narasi):
  whoosh lembut tiap ganti adegan, pop ceria saat hasil besar muncul, pop ringan UI
  untuk elemen kecil, boing untuk langkah "melompat" (simpanan), tik jam tepat 5×
  selama hitung mundur, ding arpeggio di penutup.
- BGM: marimba/kalimba ringan (acuan 112 BPM, C–G–Am–F), low-pass agar tidak
  menabrak vokal, di-duck ±5,5 dB saat narasi, sedikit naik saat hitung mundur.
- Campuran akhir acuan: ± −13 LUFS, true peak ≤ −0,5 dBTP.

## Alur produksi

1. Tulis naskah (pola: `template/naskah-contoh.md`) → konfirmasi pengguna.
2. Buat narasi (pilih jalur di atas) → gabung narasi.wav (jeda 0,12 dtk) + timing.json;
   adegan tantangan +5 dtk hening.
3. Susun brief produksi (pola: `template/brief-contoh.md`) → kerjakan via Antigravity
   + motlab memakai aset template karakter_bicara_motlab → render.
4. Verifikasi Muse sebelum kirim: ffprobe; lembar kontak frame semua adegan
   (angka contoh benar, jawaban tantangan TIDAK ada, karakter tanpa kumis,
   subtitle cocok); strip lip-sync (mulut berubah saat bicara, X saat hitung mundur);
   tulis LAPORAN.md di folder proyek.
5. Keluaran tiga berkas dari master: (a) master 720×1280 apa adanya (arsip);
   (b) versi WA: CRF 21 + audio AAC 128k, faststart (±7–8 MB per 58 dtk);
   (c) versi sosmed: upscale 1080×1920 lanczos, CRF 19, AAC 160k, faststart.
   Ingatkan: WA kualitas utuh = kirim sebagai Dokumen; sosmed = unggah versi 1080.

## Kekurangan yang diketahui

- Lip-sync dari transkrip + energi suara: bisa bergeser ±100–200 ms pada bicara cepat.
- Pose berganti dengan potongan keras (tanpa frame antara).
- Jalur Gemini bergantung pada langkah browser AI Studio (login akun
  email pengguna); bila sesi/login bermasalah, jalur cepat adalah cadangan.
- Berkas master motlab besar (±35 MB/menit) — versi WA/sosmed di atas adalah
  berkas yang dibagikan, master hanya arsip.

## Proyek acuan

`~/workspace/video-projects/cara-cepat-x11/` — naskah.md, BRIEF.md, LAPORAN.md,
dan out/ (master + versi WA + versi 1080) adalah contoh lengkap model ini.
