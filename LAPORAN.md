# Laporan Penyiapan Paket Berbagi Skill

Tanggal: 1 Desember 2026
Sifat: staging saja — belum diunggah ke mana pun.
Sumber: folder skill kustom pemilik di mesin asal (tidak diubah sama sekali).

## Metode

1. Setiap skill disalin utuh (termasuk skrip dan aset), kecuali folder `.git`,
   `__pycache__`, `node_modules`, dan `.venv`.
2. Semua berkas teks dipindai untuk penanda pribadi: nama pemilik dan nama lengkapnya,
   nama-nama akun miliknya (email, akun cadangan, akun GitHub), nama produk aplikasi
   administrasi guru miliknya beserta domainnya, nama sekolah tempatnya mengajar,
   alamat email pribadi, nomor telepon, dan nama asisten pribadi pada setup asalnya.
3. Penanda diganti padanan generik netral ("pengguna", "akun pengguna",
   "ProdukAnda" sebagai nama produk contoh, "sekolah pengguna", "Muse" untuk
   nama asisten) dengan urutan aturan dari yang paling spesifik ke umum,
   total **167 substitusi** di seluruh paket.
4. Verifikasi akhir: grep rekursif case-insensitive untuk seluruh penanda di atas
   ditambah pola domain email pribadi dan pola awalan nomor telepon seluler —
   hasilnya **nol temuan** (lihat bagian Verifikasi).

## Kelompok A — disalin (12 skill)

Sebutan pribadi pada `SKILL.md` kelompok ini nihil; empat di antaranya tetap
memerlukan penggenerikan ringan pada berkas teks lain setelah pemindaian menyeluruh:

| Skill | Substitusi | Catatan |
|---|---|---|
| docx | 1 | nama studio dokumen pribadi pemilik digenerikkan |
| pdf | 0 | bersih apa adanya |
| pptx | 0 | bersih apa adanya |
| xlsx | 0 | bersih apa adanya |
| skill-creator | 1 | satu sebutan nama pemilik pada deskripsi |
| pdf_muse | 0 | bersih apa adanya |
| muse_video_director | 15 | nama asisten pribadi pada catatan pelajaran produksi |
| particle-system | 0 | bersih apa adanya |
| shader-glsl | 0 | bersih apa adanya |
| threejs-animation | 0 | bersih apa adanya |
| epub_math_books | 1 | satu rujukan nama skill pribadi pada rationale |
| kaggle_gpu_jobs | 0 | bersih apa adanya |

## Kelompok B — disalin + disaring (11 skill)

| Skill | Substitusi |
|---|---|
| anything2explainer | 9 |
| cara_cepat_interaktif | 7 |
| directing-stickman-videos | 9 |
| flat2d_explainer | 4 |
| google_flow_director | 2 |
| karakter_bicara_motlab | 10 |
| papercraft | 15 |
| promo_cadence | 28 |
| tipografi_lirik_poster | 7 |
| video-shotcraft | 6 |
| youtube_clipper | 52 |

Catatan khusus:
- Skill pemotong klip YouTube paling banyak disaring (52): judul dan seluruh catatan
  "atas perintah pemilik" digenerikkan, dan aturan cookies di dalamnya memang sudah
  tidak menyebut nama akun cadangan — teksnya hanya menyebut berkas cookies sebagai
  cadangan terkunci, jadi cukup nama pemiliknya saja yang diganti.
- Template promo: nama produk contoh di seluruh template (HTML, skrip build, naskah
  contoh) diganti placeholder "ProdukAnda"/"produkanda", domain resminya diganti
  domain contoh netral, dan satu nama berkas foto sumber yang kebetulan mengandung
  pola mirip awalan nomor telepon diganti nama generik.

## Dikecualikan — tidak disalin (3 skill)

- Skill operasi sistem administrasi guru milik pemilik — alur kerja pribadi, terikat
  data sekolah dan siswanya.
- Skill studio materi ajar pribadi pemilik — alur kerja produksi pribadinya.
- Skill studio dokumen pribadi pemilik — terikat setup dan jalur berkas pribadinya.
- Berkas memori tentang pemilik: tidak ada yang disalin dalam bentuk apa pun.

## Berkas yang dilewati

- `node_modules` pada skill stickman (±60 MB dependensi) — tidak disalin; penerima
  dapat memasang ulang dari manifes paket bila perlu.
- Pencarian eksplisit berkas kredensial (`.env`, cookies, token, secret, kunci privat)
  di seluruh folder sumber: **tidak ditemukan satu pun**, jadi tidak ada berkas
  kredensial yang perlu dibuang.
- Folder `.git`/`__pycache__`/`.venv`: tidak ada di sumber selain yang disebut di atas;
  tetap dikecualikan oleh pola penyalinan.

## Ukuran & kesiapan GitHub

- Total folder skill: **±121 MB**, 2.129 berkas di seluruh paket.
- Berkas terbesar: 17 MB (satu berkas font pada template explainer).
- Berkas >25 MB: **tidak ada** — paket aman untuk GitHub biasa tanpa Git LFS
  (batas keras GitHub 100 MB per berkas).

## Verifikasi

- Grep rekursif case-insensitive di seluruh paket untuk: nama pemilik, semua nama
  akunnya, nama produk + domainnya, nama sekolahnya, pola email pribadi, dan pola
  awalan nomor telepon → **0 temuan**.
- Pemindaian tambahan nama lengkap/gelar pemilik, nama madrasah/sekolah, dan pola
  nomor telepon panjang → hanya temuan positif-palsu berupa hash/run-id pada
  berkas aset dan skema pustaka pihak ketiga; tidak ada data pribadi.
- Tiga skill yang dikecualikan terkonfirmasi tidak ada di paket.
- Folder sumber tidak diubah; belum ada unggahan ke GitHub.

## Catatan paket

Root paket ini juga berisi subfolder `spaces/` dan satu berkas laporan pendamping
dari tugas paralel (penyalinan 5 Space, kode sumber saja, tersaring). Dua hal pada
berkas laporan pendamping itu digenerikkan agar verifikasi nol temuan berlaku untuk
seluruh paket: satu sebutan nama pemilik (menjadi "keputusan pengguna") dan satu baris
yang mengutip pola grep berisi penanda itu sendiri (ditulis ulang sebagai keterangan
umum). Isi dan makna laporan pendamping tidak diubah.
