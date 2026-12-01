# Negoro Angin — Tipografi Lirik Kinetik (video TikTok)

**Output:** `output/film.mp4` — 720×1280, 30fps, H.264 + AAC, **30.90 dtk**.
**Halaman sumber:** `index.html` (GSAP + font ter-inline; memainkan `song_trim.wav`).
**Audio:** `song_trim.wav` — potongan dari rekaman layar sound TikTok
"Negoro Angin — Nayla Fardila Plat KT Edit" (Andy A).

## Aturan cakupan (dari pengguna)
Video hanya memuat lirik yang dinyanyikan dari awal rekaman **sampai akhir baris
"Ingin melepas rindu, Sayang"** — tidak ada apa pun sesudahnya.
Audio dipotong di 30.90 dtk (akhir baris final menurut ASR ≈ 30.38 + fade-out 0.45 dtk).

## Baris yang dimuat (9)
| # | Mulai | Baris |
|---|-------|-------|
| 1 | 0.00 | Isih tak kangeni |
| 2 | 3.90 | Isih tak tunggoni |
| 3 | 7.44 | Isih terus tak tangisi |
| 4 | 11.62 | Isih tak kangeni (pengulangan) |
| 5 | 12.98 | Isih tak tangisi (+ gema "( isih tak tangisi )" ≈14.96) |
| 6 | 16.25 | Kenangan sing wingi |
| 7 | 18.22 | Mabur dhuwur melayang-layang |
| 8 | 21.95 | Terbang di atas awan |
| 9 | 25.30 | Ingin melepas rindu, Sayang |

Tidak dimuat: "Isih kebayang-bayang…" & "Bekas ambu rangkulanmu…" (sound mulai
langsung di "Isih tak kangeni") dan seluruh chorus "Kepisah benua…" sesudah potongan.

## Koreksi 28 Nov 2026 (laporan pengguna: lirik dobel + "kenangan" meleset)
Analisis ulang bagian pengulangan 11.6–18.2 dtk (ASR jendela faster-whisper,
envelope pita vokal 10 ms, mid/side, spektogram — detail di `work/fix/ANALYSIS.md`):
- Versi lama menggabungkan pengulangan "kangeni" dan baris "tangisi" menjadi
  satu adegan bertumpuk (11.62–15.30) dengan waktu kata hasil interpolasi, dan
  menaruh "Kenangan sing wingi" di 15.30 — sekitar 1 detik terlalu awal.
- Audio sebenarnya: "Isih tak kangeni" diulang sebagai frasa sendiri
  (11.62–12.98), lalu "Isih tak tangisi" dengan gema (frasa gema mulai ≈14.96,
  sesuai lirik terbitan "(Isih tak tangisi) kenangan sing wingi" — inilah
  "dobel" yang terdengar), dan "Kenangan" baru masuk di **16.25**, tepat
  sesudah satu-satunya jeda napas sejati di wilayah itu (16.05–16.20).
- Sekarang: 9 baris; baris 4 & 5 adegan kata-kunci sendiri-sendiri, gema
  ditampilkan sebagai pengulangan redup, "Kenangan" di 16.25.

## Desain ulang v3 — poster editorial (28 Nov 2026)
Visual diganti total mengikuti referensi Threads @muhaadiaz (tipografi lirik
poster Bauhaus/Swiss); **audio & timing tidak berubah** (film lama disimpan
di `work/film_v2.mp4`; profil loudness per detik film baru vs lama identik
≤0,1 dB). Sistem: dasar bergantian hitam #111 / krem #F2EAD8, aksen koral
#E8490F, mustard #E3A008, biru #2456C8 (satu per adegan). Tiap adegan =
satu poster: kata kunci raksasa di tengah, kata latar raksasa pudar
(RINDU / MENUNGGU / TANGIS / KANGENI / TERBANG TINGGI / AWAN), label sisi
`>>`/`<<` berisi potongan lirik asli, baris bawah kecil berisi **lirik asli
lengkap tanpa terjemahan**, dan chip lagu "NEGORO ANGIN · DENNY CAKNAN"
di kiri atas setiap adegan. Perlakuan huruf per adegan: kartu krem
ber-handle merah (1), huruf terbelah warna di latar terbelah (2), outline
+ offset koral (3), dua kartu miring bertumpuk (4), outline redup + gema
outline pudar (5), kertas bergaris + pita hitam, KENANGAN mustard (6),
tumpukan MABUR/DHUWUR + bintang (7), lingkaran aperture (8), latar terbelah
koral-hitam + RINDU terbelah warna + SAYANG berlapis di lingkaran (9).
Tidak ada lagi marun/lingkaran lembut desain lama.

## Metode penyelarasan
Batas frasa dari analisis energi pita vokal + jeda napas (silencedetect/envelope),
dicocokkan silang dengan faster-whisper `small` (bahasa Jawa & Indonesia, timestamp kata).
Detail bukti per baris ada di `work/timings.json`; transkrip mentah di `work/asr*.txt`,
bukti koreksi di `work/fix/`.
