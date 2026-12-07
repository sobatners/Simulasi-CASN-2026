# Simulasi Ujian CASN 2026

Simulasi SKD (TWK, TIU, TKP) berbasis web. Bank soal, paket, dan akun disimpan di `data/bank-soal.xlsx`.

## Pasang di GitHub Pages
1. Upload seluruh isi folder ini ke repository GitHub.
2. Settings > Pages > Branch `main`, folder `/ (root)` > Save.
3. Buka alamat yang diberikan GitHub Pages.

## Ubah isi
- Soal dan pembahasan: sheet `Soal`. Paket baru (SKD 4, dst): tambah baris di sheet `Paket`, lalu soal dengan nama paket yang sama.
- Akun: sheet `Akun` (Username, Password, Nama).
- Simpan Excel dengan nama yang sama, lalu commit ulang.

## Catatan
- TWK/TIU: isi `Kunci` (benar = 5). TKP: isi `Skor_A` sampai `Skor_E` (1-5).
- Paket resmi: 30 TWK + 35 TIU + 45 TKP, 100 menit. Passing grade: TWK 65, TIU 80, TKP 166.
- Login berjalan di browser, sehingga bukan pengaman yang kuat; jangan gunakan password sungguhan.
- Tombol "Bahas dengan Claude" membuka claude.ai dengan soal terisi, memakai akun Claude yang sedang login di browser peserta.
