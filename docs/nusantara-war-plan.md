# Rencana Nusantara War

Status: **dikerjakan bertahap, belum di-merge.** Aturan v3 (17 Desember 2026) belum di-ACC dosen. Yang dikerjakan duluan hanya bagian yang tetap terpakai apa pun keputusannya. Semua angka bertanda [belum final] disimpan di Admin → Pengaturan, bukan di kode.
Sumber: dokumen "Nusantara War: Economic Conquest (v3)" dari Divisi Event Kat 2 dan mockup Laravel-nya (aturan di `app/Game`, 235 test).

Kalau dokumen v3 dan dokumen ini berbeda, yang berlaku dokumen v3. Detail tabel dan fungsi ada di [database.md](database.md#nusantara-war).

## 1. Yang dikerjakan sekarang

| Bagian | Status |
|---|---|
| Pengaturan semua angka [belum final], ronde dan jam (mulai, jeda, lanjut, waktu habis, konversi manual) | Selesai |
| Ledger uang, item, dan unit investasi; aksi diproses satu per satu; klik dobel tidak diproses dua kali | Selesai |
| Tim: kode T01, QR Rally, modal awal, HP tim (hanya lihat) | Selesai |
| Pos: 2 slot, main sendiri, Menang/Kalah/Surrender, 1 tim 1 pos, lepas otomatis 15 menit, penjelasan pos di HP, drop item, koreksi lewat admin | Selesai |
| Booth Wilayah, Item, Investasi, Berita, Attack, Defense; buka/tutup per booth per ronde | Selesai |
| Wilayah: 150 wilayah, beli, jual 80%, passive income, syarat 2 wilayah, "Oops…", proteksi (opsi, default mati) | Selesai |
| Item dan inventory, serangan, shield, heal, KO | Selesai |
| Investasi: harga live per 5 detik, harga transaksi per 5 menit | Selesai |
| Event: investasi, nilai wilayah, serangan sistem, penyesuaian uang; terjadwal atau custom | Selesai |
| Monitor: leaderboard (uang atau total kekayaan), ticker, grafik harga, pemilik wilayah | Selesai |
| Leaderboard ditutup 15 menit terakhir di ronde terakhir, sampai admin menekan Buka (pengaturan `freeze_min`) | Selesai |
| Layar admin: kontrol ronde, event, berita, item, harga investasi, koreksi hasil pos, tambah atau kurangi item tim, hadiah per pos | Selesai |
| Layar LO: pos (2 slot) dan 6 booth | Selesai |
| Layar peserta di HP: uang, HP, shield, aset, notifikasi, berita, QR, daftar item dan 150 wilayah | Selesai |
| Layar besar: leaderboard dan grafik harga, dan 150 wilayah | Selesai, wilayah masih berupa daftar karena gambar petanya belum ada |

## 2. Yang menunggu keputusan

| Poin [perlu diputuskan] | Di sistem |
|---|---|
| Nama penyerang di notifikasi | Pengaturan `show_attacker_name` (default tampil, seperti mockup) |
| Investasi dikonversi tiap ronde atau di akhir game | Pengaturan `convert_investments_each_round` (default tiap ronde). Ronde terakhir selalu dikonversi |
| Proteksi wilayah baru | Pengaturan `region_protection_min` (0 = mati) |
| Berita boleh menyesatkan, daftar event final, cara keluar auditorium | Tidak mengubah kode: isi berita, isi event, dan operasional |
| **Item 3 level** | **Belum dibuat.** Yang dipakai 7 item dari mockup. Nama, kekuatan, dan harganya bisa diubah admin |
| **Kapasitas pos wajib** | **Belum dibuat.** Kalau solusinya beberapa meja untuk pos yang sama, model pos berubah. Dikerjakan setelah diputuskan |

## 3. Cara kerja singkat

- Semua aturan ada di fungsi database (`nw_*`), jadi layar hanya mengirim aksi dan menampilkan hasil. Hal yang bergantung waktu (harga, event, income, waktu habis) diproses setiap ada aksi, saat halaman dibuka, dan setiap 5 detik oleh pg_cron selama ronde berjalan.
- Layar diperbarui lewat Realtime tanpa polling. Yang dikirim hanya tanda bahwa ada perubahan, lalu layar memuat datanya sendiri.
- HP dan shield tim lain tidak pernah keluar dari database. Booth Attack dan monitor tidak menerimanya sama sekali.
- Panitia pos memakai akun LO yang ditugaskan ke pos itu. Booth bisa dipegang LO mana pun atau admin.
- Peserta melihat halaman tim dengan login akun pendaftarannya.

## 4. Uji

`supabase/tests/nusantara-war.sql` memainkan satu ronde di database lokal dan mengecek aturannya (pos, wilayah, item, serangan, KO, defense, investasi, income, waktu habis, konversi, reset). Jangan dijalankan di DEV atau production.

Semua layar juga sudah dicoba di browser dengan database lokal berisi 50 tim: satu ronde penuh dari mulai sampai tutup ronde, lalu ulang permainan.

Belum diuji:

- Beban 50 tim yang membuka layar bersamaan.
- Scan QR dengan iPhone.
- DEV, karena migration-nya belum dijalankan di sana. Jalankan migration dulu, baru merge kodenya.
