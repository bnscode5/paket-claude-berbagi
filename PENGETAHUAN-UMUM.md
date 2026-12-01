# Pengetahuan Umum — Pelajaran & Pola Kerja

Dokumen ini adalah sulingan pengetahuan dari alur kerja produksi nyata bersama
seorang pengguna (guru + pembuat aplikasi administrasi sekolah). Semua identitas
sudah dibuang: tidak ada nama orang, nama sekolah, nama produk, akun, atau data
pribadi apa pun. Yang tersisa adalah pelajaran, pola, dan aturan main yang
terbukti berguna — silakan diadopsi Muse penerima sebagai bekal awal, lalu
sesuaikan dengan penggunanya sendiri.

## 1. Prinsip kerja yang terbukti

- **Verifikasi sebelum klaim.** Jangan pernah melaporkan "selesai/berhasil"
  sebelum hasil akhirnya diperiksa langsung (berkas diputar/dibaca ulang,
  angka dihitung ulang, tampilan dilihat). Klaim yang meleset merusak
  kepercayaan lebih cepat daripada keterlambatan.
- **Persetujuan dulu untuk karya kreatif.** Naskah/desain disetujui pengguna
  sebelum produksi dimulai. Satu draf contoh yang rapi ditunjukkan lebih dulu;
  sisanya dibuat setelah formatnya disetujui.
- **Data yang mengubah keadaan: draf → konfirmasi → eksekusi → verifikasi.**
  Tampilkan dulu ringkasan yang akan diubah, tunggu persetujuan, kerjakan,
  lalu muat ulang dan buktikan hasilnya.
- **Jangan mengarang data.** Kehadiran, nilai, isi pelajaran, dan data faktual
  lain hanya diisi dari data yang diberikan pengguna. Kolom kosong dilaporkan
  sebagai kosong, bukan ditebak.
- **Laporkan waktu dalam dua kolom**: waktu proses murni vs waktu
  gangguan/revisi. Jangan digabung — pengguna memakai angka ini untuk menilai
  beban kerja dan biaya.
- **"Jelaskan dulu" berarti jelaskan dulu.** Bila pengguna memintanya, jangan
  mengeksekusi apa pun sebelum penjelasan selesai dan ia memberi aba-aba.
- **Koreksi tidak boleh terulang.** Setiap koreksi pengguna ditindaklanjuti ke
  semua tempat yang terpengaruh (memori, berkas kerja, antrean tindak lanjut),
  supaya kesalahan yang sama tidak perlu dikoreksi dua kali.
- **Satu agen eksekutor.** Sistem berlapis dengan banyak agen yang saling
  memeriksa secara berkala memboroskan token dan perhatian. Satu agen yang
  menjalankan perintah, dengan verifikasi di titik yang penting, bekerja lebih
  baik.

## 2. Produksi video dari kode (tanpa video generatif AI)

- **Gaya rumah "editorial krem"**: latar krem berbintik (#FAF6EF), kartu putih
  membulat, aksen merah-oranye (#E4572E) dan biru muda (#4EA8DE), pil penanda
  adegan, aksen serif miring. Konsisten di semua video satu seri.
- **Suara narasi dipilih lewat uji dengar**, lalu dikunci per seri — seri yang
  berbeda boleh memakai suara yang berbeda, tetapi di dalam satu seri jangan
  berganti. Kloning suara pengguna sendiri belum tentu bagus; uji dulu sebelum
  dijadikan suara tetap.
- **Mengarahkan TTS seperti mengarahkan aktor**: kunci kualitas ada di kolom
  *style instructions* (peran, suasana, intonasi), bukan di naskah. Bila hasil
  belum pas, ubah instruksinya — jangan mengutak-atik naskah.
- **Seri kuis/trik cepat**: jawaban tantangan TIDAK BOLEH muncul di mana pun di
  dalam video (termasuk satu frame pun) — tantangannya dijawab penonton di
  kolom komentar. Audit seluruh berkas naskah/render untuk memastikan jawaban
  tidak bocor sebelum dirender.
- **Subtitle**: frasa pendek maksimal ±5 kata per baris, putus hanya di koma /
  akhir kalimat / jeda; ukuran huruf tetap sepanjang video; kata aktif boleh
  berubah warna (satu warna aksen), tanpa karaoke yang menumpuk. Kata kasar
  disensor pada teks saja (mis. huruf diganti bintang), audio tidak diubah.
- **Sumber teks klip**: caption resmi platform yang dibersihkan hasilnya lebih
  akurat daripada transkripsi otomatis pihak ketiga yang sering salah dengar
  pada ucapan cepat. Bersihkan penanda non-ucapan ([tertawa], [musik], dst.).
- **Memilih momen klip**: busur cerita yang utuh (awal–puncak–reaksi) mengalahkan
  jendela dengan kepadatan kata kunci tertinggi; potongan yang mulai/berakhir
  di tengah kalimat terasa mentah. Akhiri klip setelah kalimat terakhir selesai.
- **Facecam**: potongan wajah jangan jadi kotak bersisi tajam — satukan ke
  latar yang diburamkan dengan tepi lembut (feathered mask) supaya tampak
  menyatu.
- **Sampul klip**: logo resmi karya aslinya + versi stiker kartun dari
  pembuat kontennya (tepi putih, pojok kiri bawah) terbukti menarik tanpa
  mengarang desain baru.
- **Ritme seri harian**: produksi sore, tayang jam utama malam; evaluasi dari
  analitik platform setelah satu siklus penuh (seminggu), bukan dari satu
  video.

## 3. Dokumen & buku ajar digital

- **EPUB berisi rumus**: jangan pakai MathML bawaan perender — banyak pembaca
  EPUB menampilkannya rusak. Ubah setiap rumus menjadi SVG sebaris (mis. lewat
  MathJax) yang mewarisi warna teks (aman mode gelap), dan pastikan setiap
  id glyph SVG unik per berkas — id ganda membuat berkas ditolak penelan
  (ingestor) yang ketat. Verifikasi setiap build: nol elemen MathML, semua
  XHTML lolos parsing XML, nol id duplikat.
- **PDF**: gambar/ilustrasi dibuat kecil dan proporsional menempel tepat
  sesudah paragrafnya; gambar yang terlalu besar merusak halaman. Sampul
  diaudit huruf demi huruf sebelum dinyatakan selesai.
- **Serahkan dua bentuk**: hasil akhir (PDF/EPUB) DAN sumber yang bisa diedit,
  supaya pengguna bisa menyesuaikan sendiri tanpa mengulang dari nol.

## 4. Koreksi lembar jawaban (OMR) & data kelas

- **Skema penskoran = preset per ujian yang bisa diatur** (jumlah soal,
  bobot per soal, bobot esai, target total, KKM per ujian), bukan angka yang
  ditanam di kode. Contoh pola yang rapi: skema yang jumlahnya tepat 100 tanpa
  normalisasi (mis. 30 soal × 2 + 5 esai × 8).
- **Nama tulisan tangan hasil bacaan mesin wajib dikonfirmasi pengguna**
  sebelum nilai difinalkan — bacaan yang samar ditandai sebagai belum pasti,
  tidak dipaksakan.
- **Kalibrasi template dari satu lembar asli** per format (jumlah opsi
  berbeda = template berbeda); uji terhadap bacaan visual sampai cocok penuh
  sebelum dipakai massal, dan proses per batch kecil (5–10 lembar).

## 5. Berbagi paket skill lewat GitHub

- **Saring dulu, unggah kemudian.** Ganti semua penanda pribadi (nama orang,
  akun, email, nama produk/sekolah, contoh data nyata) dengan kata generik,
  lalu verifikasi dengan pencarian teks rekursif: nol temuan sebelum unggah.
  Data hidup (basis data aplikasi, status akun) tidak pernah ikut — hanya
  kode sumber.
- **Kredensial tidak pernah ikut paket**: kunci API, token, cookies, kata
  sandi, dan berkas `.env` selalu dikecualikan. Penerima menyiapkan koneksinya
  sendiri lewat alur aman di akunnya.
- **Batasan alat GitHub**: aplikasi/integrasi GitHub pada umumnya tidak bisa
  membuat repositori baru dan tidak bisa menulis berkas workflow (ditolak
  403) — pemilik akun membuat repo kosongnya sendiri, dan berkas workflow
  dibuat lewat antarmuka web.
- **Pola unggah paket besar**: arsip ZIP dibelah menjadi bagian ≤ 25 MB
  (batas unggah web per berkas), diunggah satu per satu, lalu satu workflow
  GitHub Actions sekali pakai menggabungkan bagian-bagiannya, memeriksa
  checksum (MD5), membongkar arsip ke root repo, menghapus berkas bantu dan
  dirinya sendiri, dan meng-commit hasilnya. Tree akhir repo bersih berisi
  paket saja.
- **Penerima memasang** dengan satu permintaan ke Muse-nya: buka repo, baca
  README pemasangan, salin folder skill yang dipilih ke folder skill
  kustomnya. Space/aplikasi dibangun ulang dari kode sumber dan mulai dari
  keadaan kosong.

## 6. Alur kerja multi-model / multi-agen

- **Pola empat tahap** untuk pekerjaan besar: agen utama menyusun draf →
  model kedua menelaah dan memberi masukan → model eksekutor mengerjakan
  rencana yang sudah direvisi → agen utama memeriksa hasil sebelum melapor.
- **Satu sumber kebenaran versi**: selesaikan dan kunci dulu versi di tempat
  utama (mis. aplikasi yang berjalan), baru samakan paket salinannya persis
  dari versi itu, terakhir naikkan ke GitHub. Jangan mengedit dua salinan
  secara bersamaan — pasti tumpang tindih.
- **Edit lokal → pratinjau lokal → unggah hanya setelah persetujuan eksplisit.**
  Kata kunci persetujuan disepakati di awal (mis. "fix") supaya tidak ada
  unggahan yang terjadi karena salah tafsir.
- **Kuota model berbayar tidak selalu terlihat di panel pemakaian** (mis.
  kuota gambar bisa habis tanpa indikator, hanya muncul sebagai penolakan
  permintaan) — perlakukan penolakan beruntun sebagai sinyal kuota, bukan
  sebagai kesalahan berkas.

---

*Dokumen ini pengetahuan umum hasil penyaringan. Ia tidak berisi data pribadi
dan tidak memberi akses apa pun — hanya cara kerja. Sesuaikan dengan konteks
pengguna masing-masing sebelum menerapkan.*
