# Pelajaran dari Antigravity (agy) — untuk produksi video Muse

Ditulis 29 Nov 2026 atas arahan pengguna: hasil agy dinilai lebih bagus, Muse diminta
belajar dari kode agy lalu menerapkannya. Sumber kajian: index.html agy pada proyek
uji-12345679 (40,6 KB) vs index.html Muse (6,6 KB), dan kaprekar-6174 (19,6 KB).

## Bedanya yang terukur

1. **Koreografi jauh lebih granular.** Halaman agy ±6x lebih besar karena hampir
   setiap elemen dianimasikan sendiri-sendiri, bukan per-blok adegan. Muse cenderung
   menganimasikan blok utuh (fade/slide satu grup); agy memecah ke elemen terkecil.
2. **Angka muncul digit demi digit** dengan GSAP stagger bervariasi (0,08–0,32 dtk
   antar digit/elemen). Ini yang membuat hasil agy terasa "hidup". Muse: angka
   muncul sekaligus.
3. **Palet easing kaya dan berani.** agy memakai belasan variasi: back.out dengan
   kekuatan berbeda-beda (1.4–2.0) untuk pop yang tidak seragam, power2.in/out/inOut,
   sine.inOut untuk gerak halus, "none" untuk gerak linear mekanis. Muse hanya
   memakai ±4 easing. Aturan pakai: variasikan kekuatan back.out antar elemen
   supaya tidak terasa template.
4. **Rotasi dan skala sebagai aksen.** agy menyelipkan rotation acak ringan
   (−20°…+65°) dan scale awal beragam (0,55–0,88) pada elemen masuk, memberi kesan
   organik/tangan. Muse hampir selalu scale 0,8–1,0 tanpa rotasi.
5. **Tempo lebih longgar.** Durasi agy 48,2 dtk vs Muse 44,1 dtk untuk naskah yang
   sama — agy memberi ruang napas antar adegan. Muse cenderung padat; longgarkan
   jeda antar adegan ±10%.

## Yang tetap keunggulan Muse (jangan dibuang)

- Kecepatan: jalur Muse ±6,1 mnt vs agy ±14,6 mnt pada brief identik, karena
  templat Muse sudah jadi. Terapkan pelajaran di atas KE DALAM templat, jangan
  mengorbankan kecepatan dengan merencanakan ulang dari nol tiap video.
- Verifikasi angka/subtitle/frame sebelum kirim tetap wajib.

## Checklist penerapan (untuk semua video kode Muse berikutnya)

- [ ] Pecah angka hasil menjadi span per digit; animasikan dengan stagger 0,08–0,15.
- [ ] Setiap elemen masuk: easing back.out dengan kekuatan bervariasi (1.4–2.0).
- [ ] Tambahkan rotasi awal acak ringan (±5–20°) pada kartu/chip yang masuk.
- [ ] Jeda antar adegan dilonggarkan; jangan menumpuk transisi.
- [ ] Palet & arah seni jangan mengulang template terakhir (pengguna, 29 Nov 2026:
      versi latar hijau dinilai "terlalu template" — ganti model DAN ganti arah
      seni tiap uji/produksi baru bila diminta variasi).
