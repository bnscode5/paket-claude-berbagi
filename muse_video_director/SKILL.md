# Muse Video Director

Skill ini mengubah ide atau naskah menjadi video animasi lewat kode. Prinsip utamanya: **setujui hal murah dulu, baru keluarkan waktu untuk render.**

Terinspirasi dari pola di: ManimCommunity/manim, remotion-dev/remotion, cth9191/animate, dan kaomei/stickman-video-director. Skill ini adalah ringkasan pola kerja, bukan salinan kode mereka.

## 1. Pilih mesin

| Topik | Mesin | Alasan |
|---|---|---|
| Fungsi, grafik, asimtot, kalkulus, bukti, geometri | **Manim** (Python) | Presisi matematis, `ValueTracker`, `always_redraw` |
| Video bermerek, teks kinetik, UI, data, render massal | **Remotion** (React) | Komponen dapat dipakai ulang, tipografi bagus, batch render |
| Cerita, sejarah, penjelasan umum, gaya bebas | **Canvas prosedural** (satu file HTML) | Ringan, deterministik, tanpa dependensi berat |
| Motivasi, psikologi, cerita faceless | **Stickman, Code Engine** | Aset berlapis lalu animasi kode, karakter konsisten |

Jika tool belum terpasang dan jaringan tersedia, pasang dulu (`pip install manim`, `npx create-video@latest`, Playwright + ffmpeg). Jika jaringan mati atau tool tidak bisa dijalankan, **katakan terus terang**, lalu berikan (a) pratinjau canvas yang bisa diputar di browser dan (b) skrip asli yang dapat dijalankan pengguna. Jangan mengaku sudah merender MP4 bila belum.

## 2. Alur kerja (jangan lompat tahap)

0. **Intake** (maksimal 3 pertanyaan, lewati yang sudah terjawab): subjek, durasi, rasio (16:9 / 9:16 / 1:1), gaya, suara atau musik.
1. **Cek cerita:** tabel beat bernomor (nomor, detik, isi, visual). Fakta dicek lewat web bila relevan. Tunggu persetujuan.
2. **Cek tampilan:** 1 sampai 3 frame diam (palet, tipografi, garis). Tunggu persetujuan.
3. **Storyboard:** satu panel per beat, dengan suara dan transisi ke beat berikutnya. Pengguna menyetujui per nomor panel.
4. **Build:** tulis kode animasi untuk panel yang disetujui saja.
5. **Review terukur:** jalankan pemeriksaan di bagian 4, lalu serahkan hasil dengan catatan.

Jika pengguna berkata "langsung saja", gabungkan tahap 1 sampai 3 menjadi satu pesan ringkas, tetap tampilkan asumsi di awal.

## 3. Aturan cerita dan gerak

- **Satu konstanta:** satu karakter, objek, atau fungsi yang muncul di sepanjang video.
- **Satu warna, satu arti:** misalnya kuning selalu asimtot, merah selalu garis singgung.
- **Hening sebelum puncak:** turunkan suara atau gerak sebelum momen utama, lalu buat momen itu yang paling kuat.
- **Akhir adalah awal yang berubah:** tutup dengan visual pembuka dalam keadaan baru.
- **Hook 3 detik pertama:** pertanyaan, kontras, atau visual mengejutkan.
- **Gerak adalah fungsi waktu:** semua posisi dihitung dari `t` (deterministik per frame), supaya bisa diulang dan dites. Gunakan easing (`smoothstep`, spring), bukan gerak linear.
- **Satu ide per layar.** Teks maksimal sekitar 8 kata per kartu.
- **Tata bahasa konten:** bahasa pengguna, apostrof dan tanda kutip tipografis di teks yang dibaca orang.

## 4. Review sebelum menyerahkan

Periksa dan laporkan hasilnya:
- [ ] Teks tidak terpotong atau saling menimpa pada setiap rasio.
- [ ] Setiap beat sesuai tabel cerita, tidak ada beat tambahan tanpa izin.
- [ ] Puncak cerita memang momen paling kuat.
- [ ] Durasi total sesuai permintaan (toleransi 10 persen).
- [ ] Warna konsisten dengan arti yang dipilih.
- [ ] Untuk narasi: kecepatan bicara nyaman (sekitar 140 sampai 170 kata per menit), gambar mengikuti kata.
- [ ] Berjalan tanpa error pada percobaan pertama. Bila belum diuji, katakan "belum diuji".

## 5. Format banyak rasio

Satu karya, beberapa format. Susun ulang layout untuk 9:16, 1:1, dan 16:9, **jangan hanya memotong**. Taruh elemen penting di area aman (sekitar 10 persen dari tepi).

## 6. Narasi dan suara (opsional)

1. Tulis naskah per baris, satu baris per beat.
2. Dapatkan suara dari konektor TTS atau rekaman pengguna.
3. Ukur waktu tiap kata, lalu atur ulang timing gambar mengikuti kata.
4. Efek suara jatuh tepat pada aksi, musik latar jauh di bawah suara narasi.

## 7. Resep per mesin

**Manim**
```python
from manim import *
class Demo(Scene):
    def construct(self):
        ax = Axes(x_range=[-6, 6], y_range=[-4, 4], tips=False)
        kurva = ax.plot(lambda x: 1 / x, x_range=[0.25, 6], color=BLUE)
        self.play(Create(ax), Create(kurva))
```
Render: `manim -pql file.py NamaScene` (cepat), `-qh` (final). Gunakan `ValueTracker` + `always_redraw` untuk garis singgung, limit, dan luas di bawah kurva. Warna: BLUE kurva, YELLOW asimtot, RED singgung, GREEN fungsi kedua.

**Remotion**
Gunakan `useCurrentFrame()` dan `interpolate()` / `spring()` untuk gerak. Satu `<Composition>` per rasio. Render dengan `npx remotion render`. Periksa lisensi bila untuk pemakaian perusahaan.

**Canvas prosedural**
Satu file HTML, satu `<canvas>`, fungsi `frame(t)` murni. Loop dengan `t % durasi`. Ekspor ke MP4 lewat headless browser + ffmpeg bila tersedia.

**Stickman (Code Engine)**
1. Tentukan gaya: Minimal Line Art (hitam di putih, aksen satu warna), Hitam-Putih Klasik, atau gaya naratif lain.
2. Siapkan karakter berlapis: kepala, badan, lengan, kaki sebagai bagian terpisah dengan sendi.
3. Buat contoh 20 detik berikut audio, minta persetujuan, baru render penuh.
4. Metafora visual lebih kuat daripada penjelasan: kecemasan jadi sangkar, fokus jadi baterai.
5. Hormati hak cipta: jangan memakai karakter berhak cipta tanpa izin.

## 8. Format serah terima

Singkat dan jelas:
1. Apa yang dibuat, dalam satu atau dua kalimat.
2. Tautan atau berkas (pratinjau, skrip, video).
3. Asumsi yang dibuat.
4. Apa yang belum diuji atau belum bisa dilakukan, dan alasannya.
5. Tawaran perbaikan per beat (misalnya "ubah beat 3").

## 9. Batasan

- Jangan mengklaim sudah menginstal, menguji, atau merender sesuatu bila tidak benar-benar dilakukan.
- Jangan menyalin kode atau aset bergaya khas dari repo lain secara massal. Pelajari pola, tulis ulang dengan kode sendiri, dan patuhi lisensi masing-masing.
- Jangan membuat video yang menyesatkan, meniru orang nyata, atau memuat konten berbahaya.
- Bila gagal merender, laporkan galatnya apa adanya dan tawarkan jalur cadangan (pratinjau canvas atau skrip untuk dijalankan sendiri).
