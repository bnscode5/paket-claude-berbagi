# YouTube Clipper — Jalur Tetap Muse untuk pengguna (v2)

Membuat klip vertikal dari video/live YouTube: transkrip dulu → pilih momen → unduh
potongannya saja → render. Dikunci 29 Nov 2026 atas perintah pengguna, dari jalur yang
terbukti berhasil hari itu (klip nenek & buaya MiawAug HD, klip GadgetIn v1–v3).

**v2 — 1 Des 2026, atas perintah pengguna:** lapisan analisis & keluaran diperkuat dengan
adopsi dari AutoClip (open-source, MIT; dianalisis & dipindai Muse hari yang sama).
Yang berubah hanya langkah 2 (analisis momen), langkah 5 (aturan kemasan), dan
langkah 7 (paket keluaran). **Resep ambil data dan aturan keras TIDAK berubah.**
Dua versi sengaja dipertahankan untuk pembanding: v1 beku apa adanya di
`versions/SKILL-v1-asli.md`; produksi bawaan memakai v2 ini. Semua adopsi tetap
gratis — analisis dikerjakan Muse/agy dengan membaca subtitle (tanpa API berbayar),
transkripsi lokal, render lokal.

## Aturan keras

- Setiap panggilan yt-dlp dari VM ini WAJIB `--no-check-certificates` (proxy MITM).
- Setelah HTTP 429 dari YouTube: BERHENTI total dari IP ini; jangan mengulang-ulang.
- SaveFrom DITOLAK pengguna (terlalu manual) — jangan pernah mengusulkan/memakainya.
- Cookies tersimpan di `~/.claude-vault-cookies/youtube-cookies.txt` HANYA cadangan;
  jalur web ber-login tidak bekerja dari server ini. Nilai cookie tidak pernah dibaca/dicetak.
- Klip dari konten orang lain tanpa komentar pengguna = "unoriginal content" menurut aturan
  Meta/TikTok/YouTube — ingatkan risiko monetisasinya bila relevan; format aman = ada
  suara/analisis pengguna sendiri sebagai fokus.

## Resep ambil data (fetch) — TERBUKTI 29 Nov 2026

Jalur utama (membuka format sampai 1080p, tanpa login, tanpa cookie):

```
yt-dlp --no-check-certificates \
  --extractor-args "youtube:player_client=tv,web_embedded;player_skip=webpage" ...
```

- Latar: error "page needs to be reloaded" pada jalur cookie adalah bug klien
  tv_downgraded; batas 360p pada klien mobile disebabkan SABR (format adaptif tanpa URL
  unduh). Kombinasi tv+web_embedded + `player_skip=webpage` melewati keduanya.
- Tangga cadangan (berurutan): klien tunggal `android` → `ios` → `tv`; lalu provider
  PO-token bgutil (127.0.0.1:4416, jalankan dari
  `~/workspace/skill-scan/bgutil-ytdlp-pot-provider/server` bila mati); terakhir cookies.
- Deno 2.9.8 di `~/.local/bin/deno` adalah runtime JS yt-dlp; pastikan di PATH.
- yt-dlp 2026.11.23 ada di `~/workspace/video/venv` (symlink `~/.local/bin/yt-dlp`).

## Alur kerja

1. **Info + subtitle saja** (kecil, cepat): ambil info.json dan subtitle/auto-caption
   (`--write-auto-subs --sub-lang id --skip-download`). JANGAN unduh video utuh,
   apalagi live berjam-jam.
2. **Analisis momen bertahap** (v2 — adopsi AutoClip; dikerjakan Muse di chat utama,
   atau agy di Ruang Clipper, dengan membaca transkrip — tanpa API berbayar):
   a. **Tentukan kategori konten:** `pengetahuan` (bawaan untuk kajian, ceramah,
      kursus, pembelajaran), `pidato`, `opini`, `bisnis`, `pengalaman`, `hiburan`,
      `ulasan`. Kategori menentukan sudut penilaian di tahap (d).
   b. **Klaster topik + kerangka:** kelompokkan transkrip menjadi topik-topik; tiap
      topik dicatat judul sementaranya dan poin-poin intinya. Jangan menilai sebelum
      peta topik jadi — momen dinilai sebagai satu kesatuan topik, bukan jendela acak.
   c. **Pra-skor kepadatan hook** (heuristik murah sebelum baca mendalam): per 1.000
      kata hitung angka, kata klaim/penegasan, dan sinyal cerita; beri bonus untuk
      kalimat enumerasi/kerangka ("ada tiga hal…", "pertama… kedua…"). Topik yang
      padat hook dibaca dan dinilai lebih dulu.
   d. **Skor rubrik 0,0–1,0** per topik, dari empat sisi: (1) nilai informasi —
      wawasan unik, kepadatan isi; (2) resonansi emosi — memicu rasa penasaran,
      haru, kaget, atau setuju/tidak setuju yang kuat; (3) potensi sebar — ada
      kalimat emas yang bisa dikutip dan berdiri sendiri, memancing komentar/bagikan;
      (4) kelengkapan struktur — ada awal, isi, dan penutup yang utuh. Ambang usulan
      **≥ 0,7**; bila tidak ada topik yang lolos, turunkan ke 0,5 dan tandai jelas.
      Setiap kandidat wajib **satu kalimat alasan** (padat, ≤ 30 kata) yang menyebut
      kekuatan utamanya.
   e. **Lokasi batas semantik** untuk topik yang lolos (aturan keras pemotongan):
      - `mulai` = awal **kalimat inti pertama** topik itu. Buang sapaan, basa-basi,
        kata pengisi, dan kalimat transisi masuk sebelum kalimat inti itu.
      - `akhir` = akhir **kalimat inti terakhir**, SEBELUM kalimat ringkasan,
        penutup, atau transisi keluar dimulai. Jangan pernah menjadikan akhir blok
        teks sebagai akhir potongan.
      - Ciri pembuka alami: pengantar topik ("soal…", "tentang…", "kita bahas…"),
        belokan pandangan ("tapi…", "sebaliknya…"), kasus/pertanyaan baru.
        Ciri penutup alami: kalimat simpulan ("jadi…", "intinya…", "itulah…"),
        sinyal ganti topik, jeda/lega alami.
      - Jangan memotong di tengah kalimat, di tengah rantai logika, atau saat
        pembahasan sedang mengembang. Durasi jaga untuk Shorts/Reels:
        target 30–90 detik; topik yang lebih panjang dipecah di batas subtopik,
        jangan dipadatkan paksa.
      - Utamakan momen yang **berdiri sendiri tanpa konteks** — penonton yang tidak
        menonton video utuhnya tetap paham dan terpikat.
   f. **Kemas usulan dalam skema rencana klip yang baku**, satu objek per kandidat,
      lalu usulkan ke pengguna dan tunggu pilihannya (pengguna yang memutuskan, seperti
      aturan lama):
      `{mulai, akhir, judul, hook, judul_sampul, caption_usulan, tag, skor, alasan}`
      - `judul`: sebut nama orang + tindakan atau angka konkret (hindari judul umum).
      - `hook`: kalimat pembuka dari kata pembicara sendiri; **tidak boleh lebih
        kuat dari isi sebenarnya** — tanpa hook spekulasi/tebakan isi kepala orang.
3. **Unduh potongannya saja:** `--download-sections "*MULAI-AKHIR"` format DASH
   (`-f "bv*+ba/b"`) memakai jalur utama di atas.
4. **Transkrip kata:** utamakan subtitle YouTube; fallback faster-whisper (venv video,
   model small, bahasa id) — untuk potongan pendek saja, CPU lambat untuk video panjang.
5. **Render vertikal 720×1280** memakai skill pendamping di Antigravity:
   - Streamer (ada facecam): skill `gta6-clipper` — deteksi facecam YuNet, layout split
     (facecam atas ±45%, gameplay bawah ±55%), judul hook, caption kata-per-kata.
   - Umum/karaoke: skill `clipify` — caption karaoke gaya Hormozi (kata aktif kuning
     membesar, pil kata kunci), punch-in zoom di momen penekanan.
   - Crop ikut pembicara: skill `wjs-reframing-video`.
   - Pola visual yang disetujui pengguna (klip GadgetIn v3): hook 2 detik pertama,
     chunk caption 2–4 kata, kata aktif pop pegas, dua aksen (kuning = positif/kunci,
     oranye-merah = kejut/negatif), caption di sepertiga bawah, jangan menutupi produk.
   - **Aturan kemasan dari riset 158 klip AutoClip** (v2 — "Pick the Moment, Not the
     Effect"): (1) ±1,5 detik pertama harus menampilkan wajah atau kejadian yang
     terlihat — jangan mulai dari layar kosong/pembuka hampa; (2) jangan redupkan
     detik pertama; (3) **tidak ada overlay yang menyentuh wajah**, kapan pun;
     (4) pil topik menetap "siapa + klaim" diperbolehkan asal tidak menutupi wajah;
     (5) momen dan kata-kata yang membawa klip — kemasan adalah lantai dasar yang
     rapi dan konsisten, bukan penyelamat momen lemah; bila momennya lemah, kembali
     ke langkah 2, jangan ditambal efek.
6. **Verifikasi sebelum kirim:** ffprobe (resolusi/durasi/audio), cek frame di beberapa
   titik (caption terbaca, timing tidak meleset jauh, wajah/produk tidak tertutup).
   Timing kata hasil interpolasi caption bisa bergeser ±100–200 ms pada bicara cepat —
   sampaikan sebagai kekurangan jujur.
7. **Paket keluaran lengkap** (v2 — adopsi AutoClip): setiap klip diserahkan sebagai
   satu paket dalam `~/workspace/clips/<nama-proyek>/`, berisi:
   - berkas video final,
   - **sampul** (frame terbaik dengan wajah/pose jelas + `judul_sampul` dari rencana),
   - **judul unggahan** dan **teks unggahan** (`caption_usulan` + `tag` dari rencana,
     disesuaikan setelah pengguna memilih),
   - daftarkan paketnya ke papan Ruang Clipper bila diproduksi di luar ruangan itu.

## Lingkungan

- ffmpeg 8.1.2 di PATH; skill ffmpeg (ffmpeg-essentials, platform-export, ffmpeg-skill)
  juga terpasang di Antigravity.
- Tiga skill pendamping terpasang global di `~/.gemini/config/skills/` (clipify,
  gta6-clipper, wjs-reframing-video) dan masing-masing memuat addendum resep fetch ini.
- Ruang Clipper (Space, slug `ruang-clipper`) memakai resep ini sebagai bawaan utamanya.
- Sumber adopsi v2: repo `zhouxiaoka/autoclip` (MIT) — prompt kategori di
  `~/workspace/skill-scan/autoclip/prompt/`, riset di
  `~/workspace/skill-scan/autoclip/docs/research/2026-10-what-drives-views/`.
  Yang TIDAK diadopsi: penerbitan otomatis (Upload-Post — pengguna unggah manual),
  analitik/diagnostik pihak ketiga, dan mesin template AutoClip (tidak portabel).
