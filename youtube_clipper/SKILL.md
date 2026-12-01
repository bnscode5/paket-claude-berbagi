# YouTube Clipper — Jalur Tetap Muse untuk pengguna (v3)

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

**v3 — 1 Des 2026, atas perintah pengguna:** keandalan batas potongan dan disiplin
panen diperkuat dengan adopsi TEKNIK dari Luna (aplikasi lokal AGPL-3.0 karya
Miqdad Badjuber & Fajar Hidayat; dianalisis Muse hari yang sama — hanya idenya yang
diambil dan ditulis ulang di sini, TIDAK ada kode Luna yang disalin/dijalankan).
Yang ditambah: protokol nomor segmen + penjaga mekanis (langkah 2g), potong hening
opsional (langkah 3), koreksi transkrip sebelum render (langkah 4), standar
loudnorm (langkah 5), dan kebersihan teks keluaran (langkah 7). **Resep ambil data
dan aturan keras TETAP tidak berubah.** Tiga versi dipertahankan untuk pembanding:
v1 di `versions/SKILL-v1-asli.md`, v2 beku di `versions/SKILL-v2.md`; produksi
bawaan memakai v3 ini sampai uji banding tiga versi memutuskan.

**v3.1 — 1 Des 2026, atas perintah pengguna (hasil uji banding tiga versi, video
Windah Basudara GTA 6):** putusan uji banding: **pengambilan momen v2 paling bagus**
untuk konten streamer/game — v3 terlalu dipadatkan sehingga ada bagian cerita yang
hilang (untuk podcast belum teruji). Ujung klip v2 dipotong ulang sampai kalimat
terakhir selesai (72,7 detik), tidak lagi menggantung di tengah bicara. Aturan baru
dari panggilan ini: filter subtitle, tipografi frasa cepat, dan kartu pembuka —
lihat langkah 4–5.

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
   g. **Protokol nomor segmen + penjaga mekanis** (v3 — pola Luna; ini yang membuat
      batas potongan tidak bisa dikarang):
      - Transkrip disajikan ke penilai sebagai **segmen bernomor** (satu segmen =
        satu satuan caption/kalimat). Penilai menjawab dengan **nomor segmen awal
        dan akhir**, TIDAK PERNAH dengan timestamp mentah. Timestamp hanya dibaca
        dari tabel segmen oleh Muse — jadi batas klip selalu jatuh di batas
        segmen dan waktu karangan mustahil terjadi. `mulai`/`akhir` pada rencana
        klip (f) adalah hasil terjemahan nomor segmen ini.
      - **Jendela untuk transkrip panjang:** pecah daftar segmen per ±40.000
        karakter dengan tumpang-tindih 8 segmen; kuota kandidat per jendela
        sebanding panjang jendelanya; satu jendela gagal tidak membatalkan
        jendela lain. Hasil semua jendela digabung sebelum penyaringan (h).
      - **Penjaga durasi mekanis** (diterapkan Muse setelah penilaian, bukan
        diserahkan ke penilai): batas keras klip 15–90 detik, target tetap
        30–90 detik. Kepanjangan → pangkas mundur ke **akhir segmen berujung
        tanda kalimat** (. ! ?) terakhir yang masih muat; kependekan → tambah
        segmen sesudahnya, lalu segmen sebelumnya, selama masih di dalam batas.
      - **Udara tepi:** mulai digeser 0,15 detik lebih awal dan akhir 0,35 detik
        lebih akhir agar suku kata pertama/terakhir tidak terpotong — dibatasi
        (clamp) oleh ujung segmen tetangga dan durasi video.
      - **Buang tumpang-tindih:** bila dua kandidat tumpang-tindih lebih dari
        50% dari klip yang lebih pendek, yang skornya lebih rendah dibuang.
      - **Putaran isi-ulang:** bila jumlah kandidat lolos masih di bawah target
        dan ada bentang belum terpakai ≥ 15 detik, jalankan satu putaran lagi
        yang hanya boleh mengambil wilayah belum terpakai, dengan daftar rentang
        yang sudah dipilih dinyatakan terlarang di prompt-nya.
3. **Unduh potongannya saja:** `--download-sections "*MULAI-AKHIR"` format DASH
   (`-f "bv*+ba/b"`) memakai jalur utama di atas.
   - **Potong hening (opsional, v3 — pola Luna):** untuk materi banyak jeda
     (ceramah, kajian, bincang santai), setelah potongan terunduh jalankan deteksi
     senyap FFmpeg (`silencedetect`, ambang ±-35 dB); buang hanya jeda ≥ 1,2 detik
     dan sisakan bantalan ±0,3 detik di kedua sisi potongan hening. Jangan pernah
     memotong di tengah segmen bicara — titik potong hening dibulatkan ke batas
     segmen terdekat. **Peta waktu berubah:** susun ulang daftar potongan
     (cut-list) dan hitung ulang offset semua caption dari peta baru sebelum
     render; klip tanpa potong hening memakai offset asal. Lewati langkah ini
     untuk materi rapat/cepat (musik, streamer, debat) atau bila pengguna tidak
     memintanya.
4. **Transkrip kata:** utamakan subtitle YouTube; fallback faster-whisper (venv video,
   model small, bahasa id) — untuk potongan pendek saja, CPU lambat untuk video panjang.
   - **pycaps DITOLAK pengguna 1 Des 2026:** diuji pada klip v2 Windah (transkrip kata
     Whisper lokal) — hasilnya banyak salah dengar/salah ucap; pengguna memerintahkan
     kembali memakai subtitle YouTube saja karena lebih aman/lebih akurat. Jangan
     mengusulkan atau memakai pycaps untuk subtitle tanpa perintahnya.
   - **Koreksi transkrip (v3 — pola Selene Luna):** sebelum render, periksa kata-kata
     rawan salah di transkrip klip terpilih — terutama istilah Arab/agama, nama
     orang, dan angka — lalu perbaiki TEKS-nya pada data transkrip (timing kata
     tidak diubah). Caption dibuat dari teks yang sudah dikoreksi ini, bukan dari
     caption mentah. Bila pengguna melihat kata yang salah pada hasil akhir, cukup
     perbaiki transkripnya lalu render ulang caption-nya — jangan mengedit berkas
     video secara manual.
   - **Filter subtitle (v3.1 — 1 Des 2026, atas perintah pengguna):** buang penanda
     non-ucapan dari caption (mis. `[berteriak]`, `[tertawa]`, `[musik]`) — caption
     hanya berisi kata yang diucapkan. Samarkan kata kotor dengan sensor huruf
     (mis. `bitch` → `b****`) supaya klip aman diunggah. Filter ini diterapkan pada
     teks caption, bukan pada audio.
5. **Render vertikal 720×1280** memakai skill pendamping di Antigravity:
   - Streamer (ada facecam): skill `gta6-clipper` — deteksi facecam YuNet, layout split
     (facecam atas ±45%, gameplay bawah ±55%), judul hook, caption kata-per-kata.
   - Umum/karaoke: skill `clipify` — caption karaoke gaya Hormozi (kata aktif kuning
     membesar, pil kata kunci), punch-in zoom di momen penekanan.
   - Crop ikut pembicara: skill `wjs-reframing-video`.
   - Pola visual yang disetujui pengguna (klip GadgetIn v3): hook 2 detik pertama,
     chunk caption 2–4 kata, kata aktif pop pegas, dua aksen (kuning = positif/kunci,
     oranye-merah = kejut/negatif), caption di sepertiga bawah, jangan menutupi produk.
   - **Tipografi frasa cepat (v3.1 — 1 Des 2026, atas perintah pengguna):** saat
     pembicara bicara cepat, kata-kata tidak boleh ditumpuk sekaligus di layar.
     Maksimal **5 kata per frasa**; frasa diputus hanya di koma, akhir kalimat,
     atau jeda bicara; **ukuran huruf tetap** dari awal sampai akhir klip (kata
     aktif hanya berubah warna, tidak membesar); satu warna aksen saja (kuning)
     untuk kata aktif; frasa berganti mengikuti irama ucapan. Ini menggantikan
     chunk 2–4 kata lama bila bicaranya cepat.
   - **Kartu pembuka (v3.1 — 1 Des 2026, atas permintaan pengguna, untuk klip
     game/streamer):** awal klip boleh diberi kartu hook ±2,3 detik — gambar momen
     + lencana/logo game + teks hook — sebelum klip berjalan. Kartu harus membawa
     gambar dan teks hook (bukan pembuka kosong), sehingga tetap memenuhi aturan
     "1,5 detik pertama menampilkan wajah/kejadian" di bawah ini.
   - **Aturan kemasan dari riset 158 klip AutoClip** (v2 — "Pick the Moment, Not the
     Effect"): (1) ±1,5 detik pertama harus menampilkan wajah atau kejadian yang
     terlihat — jangan mulai dari layar kosong/pembuka hampa; (2) jangan redupkan
     detik pertama; (3) **tidak ada overlay yang menyentuh wajah**, kapan pun;
     (4) pil topik menetap "siapa + klaim" diperbolehkan asal tidak menutupi wajah;
     (5) momen dan kata-kata yang membawa klip — kemasan adalah lantai dasar yang
     rapi dan konsisten, bukan penyelamat momen lemah; bila momennya lemah, kembali
     ke langkah 2, jangan ditambal efek.
   - **Standar keras suara (v3):** audio klip dinormalkan dengan `loudnorm`
     (I=-16 LUFS, TP=-1,5 dB, LRA=11) pada render final, supaya volume antar-klip
     konsisten dan setara standar Shorts/Reels. Jangan menaikkan gain manual di
     luar loudnorm ini.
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
   - **Kebersihan teks (v3 — pola Luna):** `judul` maksimal 8 kata; `caption_usulan`
     1–2 kalimat bersih — tanpa emoji, tanpa hashtag di dalam kalimat (semua tag
     hidup di kolom `tag`), tanda pisah panjang diganti koma. Teks yang melanggar
     dibersihkan sebelum paket diserahkan, bukan diserahkan apa adanya.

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
- Sumber adopsi v3: repo `miqdadbadjuber/luna` (AGPL-3.0; modul clipper-nya MIT
  hulu) — klon baca-saja di `~/workspace/skill-scan/luna/` (berkas kuncinya
  `luna/clipper/highlights.py` dan `subtitles.py`). Yang diadopsi hanya TEKNIK:
  protokol nomor segmen, penjaga durasi mekanis + udara tepi, buang tumpang-tindih
  + isi-ulang, jendela transkrip, potong hening, koreksi transkrip, kebersihan
  teks. Yang TIDAK diadopsi: aplikasi Luna-nya sendiri (GUI/MCP/studio — arsitek
  tur kita agent-driven), pengunduh Instagram/TikTok (dinding login dari IP
  server; sumber pengguna memang YouTube), pelacakan wajah (sudah punya YuNet yang
  sama), render subtitle gambar Pillow (jalan pintas untuk FFmpeg tanpa libass —
  kita memakai karaoke kata clipify), dan rubrik skor tunggal Luna (rubrik empat
  sisi v2 dipertahankan).
