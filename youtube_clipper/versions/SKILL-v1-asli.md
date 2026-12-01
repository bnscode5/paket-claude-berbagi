# YouTube Clipper — Jalur Tetap Muse untuk pengguna

Membuat klip vertikal dari video/live YouTube: transkrip dulu → pilih momen → unduh
potongannya saja → render. Dikunci 29 Nov 2026 atas perintah pengguna, dari jalur yang
terbukti berhasil hari itu (klip nenek & buaya MiawAug HD, klip GadgetIn v1–v3).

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
2. **Cari momen dari teks:** skor jendela transkrip (seruan, tawa, kata kunci sesuai
   konteks) → usulkan momen ke pengguna lengkap dengan alasannya → tunggu pilihannya.
   (Di Ruang Clipper, analisis ini dikerjakan agy; di chat utama Muse yang membaca.)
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
6. **Verifikasi sebelum kirim:** ffprobe (resolusi/durasi/audio), cek frame di beberapa
   titik (caption terbaca, timing tidak meleset jauh, wajah/produk tidak tertutup).
   Timing kata hasil interpolasi caption bisa bergeser ±100–200 ms pada bicara cepat —
   sampaikan sebagai kekurangan jujur.
7. **Keluaran:** simpan di `~/workspace/clips/<nama-proyek>/`; daftarkan ke papan
   Ruang Clipper bila diproduksi di luar ruangan itu.

## Lingkungan

- ffmpeg 8.1.2 di PATH; skill ffmpeg (ffmpeg-essentials, platform-export, ffmpeg-skill)
  juga terpasang di Antigravity.
- Tiga skill pendamping terpasang global di `~/.gemini/config/skills/` (clipify,
  gta6-clipper, wjs-reframing-video) dan masing-masing memuat addendum resep fetch ini.
- Ruang Clipper (Space, slug `ruang-clipper`) memakai resep ini sebagai bawaan utamanya.
