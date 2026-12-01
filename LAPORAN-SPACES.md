# Laporan Penyalinan Space ke Paket Berbagi

Tanggal: 1 Desember 2026
Isi: 5 Space (kode sumber saja, tersaring) di `spaces/` — untuk dibagikan ke orang lain via GitHub.
Kantor Mini Nova **tidak** dimasukkan, sesuai keputusan pengguna.

## Ringkasan per Space

| Space | Ukuran akhir | Sebutan pribadi diganti | Berkas dilewati (kategori + jumlah) |
|---|---|---|---|
| cek-antigravity | 176 KB | 2 substitusi | app.db + shm/wal (3 berkas), node_modules (1), audits (2 sesi), folder dist (3), .harness (1), .space-build (2), .tsbuildinfo (2) |
| ruang-koreksi | 272 KB | 36 substitusi + 3 pembersihan data nyata (lihat catatan) | app.db + shm/wal (3 berkas), node_modules (1), audits (3 sesi), folder dist (3), .harness (1), .space-build (2), .tsbuildinfo (2) |
| ruang-clipper | 284 KB | 20 substitusi | app.db + shm/wal (3 berkas), node_modules (1), audits (4 sesi), folder dist (3), .harness (1), .space-build (2), .tsbuildinfo (2) |
| ruang-video-antigravity | 324 KB | 43 substitusi | app.db (1 berkas), node_modules (1), audits (3 sesi), folder dist (3), .harness (1), .space-build (2), .tsbuildinfo (2) |
| ruang-antigravity | 348 KB | 103 substitusi | app.db + shm/wal (3 berkas), node_modules (1), audits (10 sesi), folder dist (3), .harness (1), .space-build (2), .tsbuildinfo (2) |

**Total paket spaces: ±1,4 MB** (dari ±140 MB per Space saat masih berisi node_modules dan basis data).

## Yang disalin

Kode sumber saja: `client/src`, `server/src`, `drizzle/` (skema + migrasi), `package.json`, `bun.lock`, `bunfig.toml`, `tsconfig`, `space.json`, `client/build.mjs`, `client/index.html`, `icon.webp`, serta `AGENTS.md` dan `DATA-PLAN.md` setelah disaring.

## Yang tidak ikut (dan alasannya)

- **Basis data hidup** (`app.db`, `app.db-shm`, `app.db-wal`) — berisi data nyata: Ruang Koreksi menyimpan data siswa/nilai, Cek Antigravity status akun. Tidak disalin dalam bentuk apa pun.
- **node_modules, dist, dist-cvm, .space-build** — artefak dependensi/hasil build, bukan kode sumber; bisa dibuat ulang dari `package.json`/`bun.lock`.
- **audits/** — log audit berisi tangkapan layar dan laporan berisi data pribadi.
- **.harness/** — metadata sesi build/probe, bukan bagian aplikasi.
- **Kredensial/.env** — tidak ditemukan berkas .env atau kredensial di kelima folder sumber; pola penyalinan tetap mengecualikannya untuk berjaga-jaga.

## Penyaringan yang diterapkan

Penanda pribadi diganti dengan padanan generik di semua berkas teks yang disalin:

- Nama pemilik → "pengguna"; nama asisten pribadinya → "asisten"/"Muse".
- Semua alamat email pribadinya (termasuk yang tertanam sebagai seed akun aktif dan teks fallback di UI) → `akun-anda@contoh.com`; nama akun/token (mis. nama berkas token per akun) → "akun-anda".
- Login GitHub pribadinya → "akun-anda" / "akun-kedua"; nama proyek pribadinya (aplikasi administrasi guru dan repo-nya) → "ProyekAnda"/"proyekanda"; jalur absolut mesinnya (`/home/hatch/...`) → `/home/pengguna/...`.
- Nama sekolahnya → "Contoh"/"sekolah".

Catatan khusus ruang-koreksi: selain substitusi di atas, tiga potong **data nyata** digenerikkan — (1) catatan hasil pada migrasi `drizzle/0004` dan (2) string seed yang sama di `server/src/actions.ts` (semula berisi rincian satu lembar jawaban siswa asli: tanggal, kunci jawaban, dan nilai) diganti catatan generik tentang penskalaan esai; (3) satu bullet di `DATA-PLAN.md` yang memuat kunci jawaban lengkap satu ujian asli diringkas menjadi keterangan contoh tanpa kunci. Struktur migrasi dan skema penskoran (yang memang generik) dipertahankan.

## Hasil verifikasi

- `grep` rekursif untuk seluruh penanda pribadi (nama pemilik, nama akun, nama produk, nama sekolah, pola email pribadi) di seluruh `spaces/` → **nol temuan**.
- Pemindaian pola email umum → tidak ada alamat email nyata tersisa (hanya placeholder `*@contoh.com`).
- `find` untuk `*.db`, `*.sqlite*`, `node_modules`, `dist`, `audits`, `.env*` → **tidak ada yang terbawa**.
- Folder sumber di `~/workspace/ts-spaces/` tidak diubah sama sekali; belum ada unggahan ke GitHub.
