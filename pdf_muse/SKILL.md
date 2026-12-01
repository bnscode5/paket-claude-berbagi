
# pdf-muse — PDF rapi, gambar bagus, rumus LaTeX

Alur utama: **tulis Markdown + rumus LaTeX → buat gambar/grafik → build dengan `scripts/build_pdf.py` (pandoc + xelatex) → periksa hasil secara visual → serahkan.**

xelatex menghasilkan tipografi dan rumus kualitas penerbit. Jangan menggambar rumus dengan reportlab atau Unicode kalau xelatex tersedia.

## 1. Cek lingkungan (sekali di awal)

```bash
which pandoc xelatex pdftoppm
```

- Semua ada → jalur utama (di bawah).
- xelatex/pandoc tidak ada → lihat "Jalur fallback" di bagian akhir.

## 2. Tulis konten dalam Markdown

Simpan di `~/workspace/<nama>.md`. Aturan penulisan:

- Judul pakai `#` (bab), `##`, `###`. Jangan pakai angka manual di judul.
- Rumus inline: `$E = mc^2$`. Rumus display: `$$ ... $$` di baris sendiri dengan baris kosong di atas dan bawah.
- Rumus bertahap / sejajar: `\begin{align} a &= b \\ &= c \end{align}` langsung di Markdown (tanpa `$$`).
- Matriks, kasus, pecahan, integral, sigma: LaTeX biasa. Lihat `references/math-cheatsheet.md`.
- Satuan: `\SI{9.8}{m/s^2}` atau `\si{kg.m/s^2}`. Reaksi kimia: `\ce{2H2 + O2 -> 2H2O}`.
- Tabel: pipe table biasa (`| a | b |`) — otomatis bergaya booktabs.
- Gambar: `![Keterangan gambar](file.png){width=80%}`. Keterangan jadi caption bernomor otomatis.
- Karakter `%`, `&`, `#`, `_` di teks biasa aman di Markdown. Di dalam rumus, `%` harus `\%`.
- Teks Indonesia: tulis normal. Font Inter mendukung aksen Latin.

### Kotak callout (fenced div)

```markdown
::: note
Catatan penting.
:::

::: tip
Trik cepat.
:::

::: warning
Hati-hati dengan tanda negatif.
:::

::: {.rumus title="Rumus ABC"}
$$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$$
:::

::: pagebreak
:::
```

Kelas: `note`, `tip`, `warning`, `danger`, `rumus`, `pagebreak`. Judul kustom: `{.note title="Ingat!"}`.

## 3. Buat gambar yang bagus

Pakai `scripts/figures.py` (matplotlib, 300 dpi, palet konsisten, font rumus mirip LaTeX):

```python
import sys; sys.path.insert(0, "/home/hatch/workspace/custom-skills/pdf_muse/scripts")
import numpy as np
from figures import setup_style, save_fig, plot_function, bar_chart, formula_png, PALETTE

plot_function([lambda x: x**2, lambda x: 2*x+1], (-3, 4), "parabola.png",
              labels=[r"$y=x^2$", r"$y=2x+1$"], title="Perpotongan grafik")
```

Pedoman gambar:

1. Selalu simpan sebagai PNG 300 dpi (sudah default) atau SVG→PNG. Jangan gambar buram/screenshot.
2. Satu gambar = satu pesan. Beri label sumbu, judul singkat, legenda hanya jika perlu.
3. Label dan judul dalam grafik boleh pakai `$\LaTeX$` (mathtext).
4. Diagram konsep/alur/geometri: gambar dengan matplotlib (patches, annotate) atau TikZ langsung di Markdown lewat blok ```` ```{=latex} ````. TikZ dan pgfplots sudah terpasang.
5. Jika pengguna mengunggah gambar, pakai apa adanya; jangan di-crop tanpa alasan. Cek ukurannya dengan membaca file gambarnya.
6. Jika butuh foto/ilustrasi dari web, gunakan hanya bila pengguna meminta dan jaringan tersedia. Jangan mengarang gambar.
7. Lebar default `85%` untuk grafik, `100%` untuk diagram lebar, `45%` bila dua gambar berdampingan.

Gambar sudah dibatasi otomatis agar tidak melebihi halaman (tinggi maks 55% halaman).

## 4. Build

```bash
python /home/hatch/workspace/custom-skills/pdf_muse/scripts/build_pdf.py input.md ~/workspace/your_files/nama.pdf \
  --title "Judul Dokumen" --subtitle "Subjudul" --author "Nama" --date "23 November 2026" \
  --accent 1E6FD9 --toc --cover
```

Opsi:

| Opsi | Fungsi |
|---|---|
| `--cover` | halaman sampul (judul besar, aksen warna). Tambah `--cover-image foto.png` untuk gambar sampul |
| `--toc` | daftar isi (butuh minimal beberapa `##`) |
| `--accent HEX` | warna aksen, mis. `0F766E` (teal), `B91C1C` (merah), `7C3AED` (ungu) |
| `--paper` | `a4` (default) atau `letter` |
| `--fontsize` | `10`, `11` (default), `12` |
| `--keep-tex` | simpan `.tex` untuk debug |

Tanpa `--cover`, judul/penulis/tanggal tampil sebagai blok judul biasa. Metadata juga boleh di YAML atas file `.md`.

Pilih bentuk dokumen sesuai konteks: untuk bahan ajar/modul pakai `--cover --toc`; untuk ringkasan 1–3 halaman, tanpa sampul dan tanpa daftar isi.

## 5. WAJIB: periksa hasil secara visual

Jangan serahkan PDF yang belum dilihat.

```bash
pdftoppm -r 60 -png ~/workspace/your_files/nama.pdf /tmp/prev
ls /tmp/prev*
```

Lalu baca beberapa halaman hasil render dengan alat baca file (minimal halaman 1, halaman dengan rumus terpanjang, halaman dengan gambar). Periksa:

- Rumus tidak keluar margin, tidak ada tanda `$` mentah atau `\frac` yang tampil sebagai teks.
- Gambar tajam, tidak terpotong, caption ada.
- Tidak ada halaman hampir kosong akibat gambar besar; kecilkan `width` atau pindahkan.
- Heading tidak terpisah sendirian di dasar halaman.

Perbaiki sumbernya lalu build ulang. Satu-dua putaran biasanya cukup.

## 6. Serahkan

Simpan PDF di `~/workspace/your_files/`, lampirkan file-nya ke chat, dan beri ringkasan singkat (jumlah halaman, isi utama). Tanpa postamble panjang.

## Masalah umum

| Gejala | Penyebab | Solusi |
|---|---|---|
| `Missing $ inserted` / error math | `_` atau `^` di luar rumus, atau `$` tidak berpasangan | bungkus dengan `$...$`; tulis `\$` untuk tanda dolar harga |
| `Undefined control sequence` | perintah LaTeX tidak ada | pakai padanan di cheatsheet; cek ejaan |
| Rumus melebar keluar halaman | satu baris terlalu panjang | pecah dengan `align` atau `\begin{multline}` |
| Gambar tidak ketemu | path relatif salah | pakai path absolut atau taruh di folder yang sama dengan `.md` |
| Karakter aneh/kotak | karakter di luar font | ganti dengan perintah LaTeX (mis. `\times`, `\leq`) |
| Tanda `%` di rumus hilang | `%` = komentar LaTeX | tulis `\%` |

Untuk debug: jalankan dengan `--keep-tex`, lalu lihat log pandoc di stderr.

## Jalur fallback (tanpa xelatex)

1. Buat tiap rumus jadi PNG dengan `formula_png()` di `figures.py` (mathtext matplotlib, gaya Computer Modern).
2. Susun dokumen dengan reportlab Platypus (lihat skill `pdf`): `Paragraph`, `Image`, `Table`, `Spacer`.
3. Tanpa Unicode subscript/superscript; pakai `<sub>` dan `<super>` (lihat skill `pdf`).
4. Beritahu pengguna bahwa rumus kompleks (matriks besar, align panjang) lebih baik lewat jalur xelatex.

## Referensi

- `references/math-cheatsheet.md` — rumus LaTeX yang sering dipakai (aljabar, kalkulus, matriks, statistik, fisika, kimia).
- `assets/header.tex` — gaya tipografi (font Inter, warna, heading, kotak, gambar). Ubah di sini bila ingin gaya baru.
- `assets/callouts.lua` — filter pandoc untuk kotak callout.
