# Boom Clap — Charli XCX · Tipografi Lirik Poster

Video tipografi lirik vertikal 720×1280 memakai model **Tipografi Lirik Poster**
(~/workspace/custom-skills/tipografi_lirik_poster/) — poster editorial
Bauhaus-Swiss: dasar hitam #111 / krem #F2EAD8 bergantian, satu aksen per
adegan (koral #E8490F, mustard #E3A008, biru #2456C8), kata kunci raksasa
(Anton), kata latar raksasa pudar, label samping >> / <<, baris bawah lirik
asli lengkap (tanpa terjemahan), chip "■ BOOM CLAP · CHARLI XCX" di semua
adegan.

## Sumber & potongan audio
- Sumber: video tren TikTok yang dikirim pengguna (guru lip-sync tren Boom Clap),
  16,55 dtk — audionya diekstrak utuh sebagai master timing
  (work/source_audio.wav).
- Analisis envelope: vokal terakhir "now" selesai 12,22; level jatuh ke
  −27,6 dB pada 12,25–12,50; ledakan keras (puncak 0,0 dB) pada 12,50–13,40 =
  jingle outro TikTok; senyap sesudahnya.
- Potongan lagu: 0,00–12,48 dengan fade-out 12,18–12,48 (0,30 dtk) →
  song_trim.wav (12,48 dtk). Jingle outro dibuang seluruhnya; terverifikasi
  pada film akhir (RMS 12,25s = −30 dB, tidak ada sisa ledakan jingle).

## Penyelarasan lirik
faster-whisper small (en) dengan word timestamps pada audio sumber,
dicocokkan ke teks chorus terbit. ASR mendengar "Boom, bang" (kata "clap"
terdengar sebagai "bang" karena bunyi tepukannya) dan "It makes me feel
good" — keduanya dicocokkan ke lirik resmi "Boom clap" / "you make me feel
good". Potongan ternyata diawali baris penutup verse 1:

| # | Mulai | Baris | Bukti onset |
|---|-------|-------|-------------|
| 1 | 0,00 | This must be love | love @1,20 |
| 2 | 1,70 | Boom clap, the sound of my heart | Boom @1,70 · clap @2,66 · Sound @2,92 · heart @3,84 |
| 3 | 4,24 | The beat goes on and on and on and on and | beat @4,48 · on @5,10 / 5,70 / 6,16 / 6,46 |
| 4 | 6,86 | Boom clap, you make me feel good | Boom @6,86 · clap @7,86 · feel @8,74 · good @9,02 |
| 5 | 9,26 | Come on to me, come on to me now | Come @9,26 · pengulangan @10,48 · now @11,76–12,22 |

Detail lengkap: work/timings.json; transkrip ASR: work/asr_out2.txt.

## Desain per adegan
1. **LOVE** — kertas bergaris krem, pita biru, LOVE krem raksasa meluncur
   masuk @1,16; watermark baris "LOVE".
2. **BOOM / CLAP** — hitam; BOOM tinta di kartu krem ber-handle koral
   (slam @1,74), CLAP outline krem + offset koral (slam @2,62), frasa
   "the sound of my heart" @2,94; latar pudar "HEART".
3. **ON ×4** — hitam; "THE BEAT GOES" @4,30 lalu empat ON menumpuk membesar
   (96→136→182→238 px, terakhir mustard) tepat pada tiap pengulangan yang
   dinyanyikan (5,10 / 5,70 / 6,16 / 6,46) dengan "and" mustard kecil di
   antaranya; latar pudar "GOES ON".
4. **BOOM / CLAP** — latar terbelah krem/hitam; BOOM terbelah warna melintasi
   garis belah (slam @6,90), CLAP krem solid (slam @7,86), frasa di atas
   @8,06; latar pudar biru "FEEL GOOD".
5. **COME ON / TO ME → NOW** — krem; dua kartu miring (mustard "COME ON",
   krem ber-handle "TO ME") @9,30, digantikan tumpukan raksasa
   COME ON / TO ME (biru) @10,50, ditutup NOW koral di dalam lingkaran
   aperture @11,78; watermark baris "COME ON".

## Ekspor & cek
- Halaman: index.html (template model + build_page.py); ekspor frame
  work/export.cjs → 374 frame → output/film.mp4 (720×1280, 30fps,
  H.264 + AAC 192k, 12,47 dtk, 1,31 MB). Decode penuh bersih.
- Still dari MP4 akhir diperiksa untuk kelima adegan: ejaan tepat
  (Boom clap / the sound of my heart / The beat goes on and on and on and
  on and / you make me feel good / Come on to me, come on to me now),
  chip tepat, kata raksasa utuh, label & baris bawah tidak terpotong
  (baris bawah adegan 3 memakai ukuran 17px agar muat), tumpukan ON
  terbaca jelas, akhir video murni lagu yang memudar.
- Perbaikan selama cek: label adegan 2 dipindah agar tidak menutupi kartu
  BOOM; kartu adegan 5 ditata ulang vertikal agar kedua teks kartu terbaca;
  label adegan 4/5 digeser menghindari huruf raksasa.
