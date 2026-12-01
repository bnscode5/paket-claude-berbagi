# Tipografi Lirik Poster — Model Video Lirik Gaya Poster Editorial (disetujui pengguna 28 Nov 2026)

Model video tipografi lirik meniru video Threads @muhaadiaz (lirik lagu Jepang):
poster editorial / Bauhaus-Swiss, blok warna datar, tipografi raksasa.
Ditetapkan pengguna sebagai model resmi video lirik (konten hiburan TikTok)
pada 28 Nov 2026, MENGGANTIKAN desain marun bebas versi pertama Negoro Angin
(yang cadangannya ia perintahkan dihapus di hari yang sama).

## Sistem desain (wajib)
- Kanvas vertikal 720×1280 (asli referensi 16:9; adaptasi kita 9:16 untuk TikTok).
- Dasar bergantian HITAM pekat (#111) ↔ KREM (#F2EAD8). Aksen bergilir satu per
  adegan: merah koral (#E8490F), kuning mustard (#E3A008), biru primer (#2456C8).
  Maksimal 2–3 warna per adegan, kontras sangat tinggi. Warna FLAT saja.
- Setiap baris lirik = SATU poster:
  1. Kata kunci baris itu RAKSASA tebal di tengah (Anton/Archivo Black).
  2. Di belakangnya kata makna/ kata yang sama RAKSASA PUDAR (opasitas rendah),
     bergeser pelan — lapisan kedalaman khas referensi.
  3. Label kecil kiri-kanan berisi potongan lirik dengan panah >> dan <<
     menunjuk kata tengah (posisi boleh diselang ketinggiannya agar tidak
     menutupi kata raksasa di bingkai vertikal).
  4. Baris kecil di bawah tengah: LIRIK ASLI LENGKAP baris itu (kapital kecil).
     Keputusan pengguna: TANPA terjemahan — setia lirik asli.
  5. Chip label lagu di kiri atas setiap adegan: "■ <JUDUL> · <PENCIPTA>"
     (contoh: NEGORO ANGIN · DENNY CAKNAN) — keputusan pengguna.
- Perlakuan huruf berganti per adegan: solid, outline + lapisan offset koral
  (glitch ringan), terbelah warna mengikuti latar terbelah, di atas kartu
  miring bertumpuk dengan kotak handle merah kecil di sudut (motif seleksi
  aplikasi desain), di dalam lingkaran aperture garis tipis, di atas kertas
  bergaris, watermark teks berderet.
- Gerak: potongan adegan TEPAT di awal frasa; kata tengah menghantam/skala
  masuk; teks latar drift pelan. Tanpa kamera mengambang.

## Alur produksi (proyek acuan: ~/workspace/video/negoro-angin/)
1. Audio lagu dari pengguna (rekaman layar/MP3). Potong segmen persis sesuai
   perintahnya (mis. sampai akhir baris tertentu, fade ≤0,5 dtk).
2. Penyelarasan baris: faster-whisper (id/jw) jendela tumpang-tindih +
   envelope pita vokal 10 ms + jeda napas; cocokkan ke urutan lirik terbit.
   Ketepatan frasa terbukti; kata di dalam baris ±0,3 dtk. Baris pengulangan
   dan gema suara latar rawan salah — dengarkan ulang khusus bagian itu
   (pelajaran koreksi Negoro Angin 28 Nov 2026: "Kenangan" sempat 1 dtk
   terlalu awal; gema ditampilkan sebagai baris hantu outline pudar).
3. Salin `template/` (page_template.html, build_page.py, export.cjs, snap.cjs,
   fonts-inline.css, gsap.min.js) ke proyek baru; isi timings + adegan.
4. Ekspor: output/film.mp4 720×1280 30fps H.264 + AAC (lagu terpasang).
5. Cek ringan: still tiap adegan dari MP4 akhir — ejaan lirik & label tepat,
   kata raksasa utuh di layar, label/baris bawah terbaca, potongan adegan
   sesuai timing. Verifikasi audio tidak berubah (profil loudness per detik
   cocok dengan sumber potongan).

## Pengembangan dari Boom Clap (28 Nov 2026 — dinilai pengguna LEBIH BAIK dari
## contoh Negoro Angin; perangkatnya wajib masuk model, model terbuka untuk
## dikembangkan lagi pada produksi berikutnya)
1. **Tumpukan pengulangan**: kata yang diulang dalam nyanyian (mis. "on and
   on and on") ditampilkan sebagai salinan yang MENUMPUK dan MEMBESAR satu
   per pengulangan yang terdengar, diselingi kata sambung kecil beraksen
   ("and" mustard di antara ON krem yang membesar 96→238 px). Perangkat
   khas model ini untuk lirik repetitif.
2. **Dua kata pahlawan sepasang dalam satu adegan**: kata pertama solid di
   kartu krem ber-handle, kata kedua outline + offset aksen (BOOM/CLAP) —
   tidak harus satu kata raksasa per adegan.
3. **Kepala adegan**: frasa pembuka baris sebagai judul kecil di atas
   ("THE BEAT GOES") lalu kata kuncinya raksasa di bawah — komposisi
   alternatif selain label samping saja.
4. **Tumpukan dua kata pada pengulangan frasa**: "COME ON / TO ME" ditumpuk
   vertikal pada pengulangan kedua frasa yang sama.
5. **Adegan pembuka non-reff boleh**: potongan boleh mulai dari penutup
   verse ("This must be love") sebagai poster pembuka (kertas bergaris +
   pita warna + watermark berderet), baru masuk reff.
6. Pelajaran produksi: (a) outro TikTok di ekor video sumber terdeteksi
   lewat envelope — semburan keras SETELAH vokal terakhir berakhir; potong
   di akhir vokal + fade ≤0,3 dtk; (b) label samping TIDAK boleh menutupi
   huruf kartu pahlawan — geser ke bawah kartu; (c) baris bawah yang panjang
   pakai huruf lebih kecil (±17 px) agar tidak terpotong tepi; (d) dua kartu
   bertumpuk harus disusun vertikal berjarak agar teks keduanya terbaca;
   (e) ASR Inggris (faster-whisper small, en) akurat untuk timing frasa;
   kata yang tertutup bunyi instrumen ("clap") diluruskan ke lirik terbit.

## Berkas
- `template/` — kerangka produksi siap salin (kode sendiri, dari proyek acuan).
- `template-boomclap/` — halaman acuan + perakit + contoh naskah dari proyek
  Boom Clap (perangkat pengembangan di atas).
- Proyek acuan lengkap: ~/workspace/video/negoro-angin/ (output/film.mp4 =
  versi poster; desain marun lama sudah dihapus atas perintah pengguna) dan
  ~/workspace/video/boom-clap/ (contoh yang dinilai lebih baik).
