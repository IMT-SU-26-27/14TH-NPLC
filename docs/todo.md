# Todo list NPLC XIV

**Baca file ini sebelum mulai coding**, supaya fitur yang sudah ada tidak dibuat ulang.

- `[x]` = kodenya sudah ada di `staging`. Link menunjuk ke file utamanya.
- `[ ]` = belum ada, atau baru sebagian. Bagian yang sudah ada disebut di kalimatnya.
- Setiap PR yang menyelesaikan sebuah item ikut mencentangnya di sini.

Terakhir dicocokkan dengan kode: 25 Desember 2026, `staging` setelah PR #155.
Perbaikan yang sengaja ditunda ke tahun depan ada di [catatan-perbaikan.md](catatan-perbaikan.md), bukan di sini.

## 1. Nusantara War (Rally, Kategori 2)

Target: siap 8 Januari 2027, stress test 12 Januari 2027. Kodenya masuk lewat PR #155.

### 1.1 Mesin game (di database)

Semua ada di `supabase/migrations/20261226100000_nusantara_war.sql` dan lolos `supabase/tests/nusantara-war.sql`. Jangan menghitung ulang aturan ini di layar; cukup panggil fungsinya. Migration ini sudah jalan di DEV, jadi perubahan berikutnya masuk file migration baru.

- [x] Ronde dan jam: mulai, jeda, lanjut, konversi, reset (`nw_start_round`, `nw_pause_round`, `nw_resume_round`, `nw_convert_round`, `nw_reset_game`)
- [x] Tim, kode T01, modal awal (`nw_setup_teams`)
- [x] Pos: 2 slot, main sendiri atau lawan tim lain, hadiah, drop item (`nw_pos_state`, `nw_pos_claim`, `nw_pos_release`, `nw_pos_save`)
- [x] Koreksi hasil pos: diajukan LO, diputuskan admin (`nw_pos_request_correction`, `nw_resolve_correction`)
- [x] Booth: katalog dan data tim (`nw_booth_catalog`, `nw_booth_team`)
- [x] Wilayah: 150 wilayah, beli, jual, passive income (`nw_region_buy`, `nw_region_sell`)
- [x] Item, investasi, dan berita (`nw_item_trade`, `nw_asset_trade`, `nw_news_buy`)
- [x] Serangan, shield, heal, KO (`nw_attack_team`, `nw_attack_region`, `nw_shield`, `nw_heal`)
- [x] Event terjadwal dan langsung (`nw_schedule_event`, `nw_run_event`, `nw_cancel_event`, `nw_stop_event`)
- [x] Data halaman tim: stat, posisi di pos, berita, 30 notifikasi terakhir (`nw_my_team`)
- [x] Data monitor: leaderboard, harga, ticker event, pemilik wilayah (`nw_monitor`)
- [x] Leaderboard ditutup 15 menit sebelum ronde terakhir selesai, dan bisa dibuka atau ditutup admin (`freeze_min`, `nw_set_leaderboard`)
- [x] Daftar item dan pemilik wilayah untuk peserta, tanpa HP dan shield tim lain (`nw_world`)
- [x] Notifikasi ke tim untuk event dan ronde, serta tanda sudah dibaca
- [ ] Item 3 level per jenis dan booth per jenis. Sekarang 7 item dan satu booth item. **Menunggu Event**
- [ ] Pos wajib dan kapasitasnya. **Menunggu Event dan dosen**

### 1.2 Layar

- [x] Admin: ronde, tim, kartu QR, booth, pengaturan angka, reset (`src/features/nusantara-war/components/`)
- [x] Admin: event, berita, item, harga investasi, penyesuaian, persetujuan koreksi
- [x] Admin: hadiah, peluang drop, dan cara main per pos, di form pos `/admin/rally`
- [x] Layar pos LO: 2 slot, main sendiri atau lawan tim lain, Surrender, hadiah uang
- [x] Layar booth: Wilayah, Item, Investasi, Berita, Attack, Defense
- [x] HP peserta: stat, wilayah, item, investasi, berita, notifikasi, QR
- [ ] Desain HP peserta disetujui dosen
- [x] Monitor: leaderboard, grafik harga, dan daftar 150 wilayah per pulau
- [ ] Peta 150 wilayah. **Menunggu gambar peta**
- [x] Update langsung di HP peserta dan monitor lewat Realtime, tanpa polling

### 1.3 Sudah ada di `staging`, pakai ulang

| Kebutuhan | Pakai |
|---|---|
| Scan QR dan ketik kode tim | [lo-scan-step.tsx](../src/features/rally/components/lo-scan-step.tsx), [qr-scanner.tsx](../src/features/rally/components/qr-scanner.tsx) |
| Alur LO: scan, konfirmasi tim, simpan, input tidak dobel | [use-rally-station.ts](../src/hooks/use-rally-station.ts), [lo-station.tsx](../src/features/rally/components/lo-station.tsx) |
| Suara dan getar saat scan | [feedback.ts](../src/lib/rally/feedback.ts) |
| QR tim | [rally-team-qr.tsx](../src/features/rally/components/rally-team-qr.tsx), [qr.ts](../src/lib/rally/qr.ts) |
| Akun LO, pos, dan penugasan | [admin-rally.ts](../src/lib/actions/admin-rally.ts), `/admin/rally` |
| Tabel ter-blur saat leaderboard ditutup | [blurred-leaderboard.tsx](../src/components/shared/blurred-leaderboard.tsx) |
| Layar besar 1920 × 1080 dengan halaman bergantian | [contest-display.tsx](../src/features/cp/components/contest-display.tsx), [use-rotating-page.ts](../src/hooks/use-rotating-page.ts) |
| Channel Realtime | [realtime.ts](../src/lib/supabase/realtime.ts) |

Catatan: QR tim di dasbor hanya tampil saat sesi Rally lama dibuka ([session-visibility.ts](../src/lib/rally/session-visibility.ts)). Halaman `/nusantara-war` menampilkan QR-nya sendiri.

### 1.4 Sebelum dipakai

- [x] Gabungkan `staging` ke branch
- [x] Migration ke DEV (25 Desember 2026)
- [x] Uji beban 50 tim × 3 HP, 25 booth, dan 2 layar besar di laptop: tanpa error (`pnpm load:nw`)
- [ ] Uji beban yang sama di server yang dipakai saat lomba
- [x] Coba satu permainan penuh (4 ronde) di nplc14, 25 Desember 2026
- [ ] Screenshot tiap layar di PR #155
- [x] Satu device per tim untuk halaman Nusantara War, sama seperti CP: [nw-device-gate.tsx](../src/features/nusantara-war/components/nw-device-gate.tsx), reset dan saklarnya di `/admin/rally/nusantara-war`
- [ ] Scan QR di iPhone Safari dan di ruangan redup

## 2. Rally lama (poin per pos)

Sudah lengkap untuk konsep awal. Rencana lengkapnya di [rally-games-plan.md](rally-games-plan.md).

- [x] Akun LO, pos, penugasan, poin per pos: `/admin/rally`
- [x] Layar LO: `/lo`, `/lo/posts/[id]`, dengan undo 5 menit
- [x] Koreksi dan hapus hasil oleh admin, dengan log: `/admin/rally/results`, `/admin/rally/log`
- [x] Sesi dan jam selesai: [rally-session-control.tsx](../src/features/rally/components/rally-session-control.tsx)
- [x] Leaderboard live, ditutup dan di-blur 15 menit terakhir: `/rally/leaderboard`
- [ ] Rute wajib, registrasi ulang, babak final, dan main ulang. Tanya Event dulu apakah masih dipakai di Nusantara War

## 3. Competitive Programming (Kategori 1)

Target: stress test 6 Januari 2027, penyisihan 18 Januari 2027, final 29 Januari 2027.

### 3.1 Soal dan penilaian

- [x] Buat dan edit soal, dua bahasa, LaTeX, gambar, preview: [problem-form.tsx](../src/features/cp/components/problem-form.tsx), [markdown.tsx](../src/components/shared/markdown.tsx)
- [x] Batasan soal ditulis biasa lalu otomatis jadi LaTeX: [format-constraints.ts](../src/lib/cp/format-constraints.ts)
- [x] Test case besar lewat file `.txt`: [test-case-value-field.tsx](../src/features/cp/components/test-case-value-field.tsx)
- [x] Validator untuk mengecek test case (`validateTestCases`): [admin-cp.ts](../src/lib/actions/admin-cp.ts)
- [x] Batas waktu dan memori per soal dan per bahasa, diisi manual: [time-limit.ts](../src/lib/cp/time-limit.ts)
- [x] Huruf besar/kecil diabaikan, toleransi desimal 10⁻⁶: [output.ts](../src/lib/judge0/output.ts)
- [x] Verdict lengkap termasuk MLE, dan panduannya untuk peserta: [verdict.ts](../src/lib/judge0/verdict.ts), [verdict-guide.tsx](../src/features/cp/components/verdict-guide.tsx)
- [x] Antrean penilaian dan jeda submit per tim: [judge-queue.ts](../src/lib/cp/judge-queue.ts)
- [x] Nilai parsial, submission terbaik yang dihitung, boleh submit ulang
- [x] Peringkat: skor, soal Accepted, test case lolos, runtime, memori (PR #181)
- [x] C++ dikompilasi dengan `-O2` (PR #187)
- [ ] Submit C++ sungguhan lewat nplc14 setelah `-O2`

### 3.2 Jalannya lomba

- [x] Mulai, jeda, lanjut, akhiri, durasi, jam server: [contest-control.tsx](../src/features/cp/components/contest-control.tsx)
- [x] Leaderboard ditutup dan di-blur 15 menit terakhir, skor asli tidak dikirim ke peserta
- [x] Ruang tunggu bisa dibuka peserta sebelum lomba mulai, lewat tombol di dasbor. Satu device per tim dan catatan keluar halaman baru berlaku setelah Mulai: [contest-access-gate.tsx](../src/features/cp/components/contest-access-gate.tsx)
- [x] Babak final: pilih finalis, umumkan, mulai final: [final-round-card.tsx](../src/features/cp/components/final-round-card.tsx)
- [x] Satu device per tim, dengan izin pindah dan reset oleh admin: [use-team-device.ts](../src/hooks/use-team-device.ts)
- [x] Satu tab per browser: [use-single-tab.ts](../src/hooks/use-single-tab.ts)
- [x] Catatan keluar halaman dan peringatan, dipisah per babak: [use-focus-monitor.ts](../src/hooks/use-focus-monitor.ts), `/admin/cp/activity`
- [x] Diskualifikasi oleh admin
- [x] Daftar submission untuk admin: `/admin/cp/submissions`

### 3.3 Layar peserta (desain v89)

Spesifikasinya di [serah-terima-lomba-cp.md](design/serah-terima-lomba-cp.md).

- [x] Bar lomba: [contest-bar.tsx](../src/features/cp/components/contest-bar.tsx), [contest-shell.tsx](../src/features/cp/components/contest-shell.tsx)
- [x] Layar 3 daftar soal: `/cp`
- [x] Layar 5 leaderboard: `/cp/leaderboard`
- [x] Layar besar untuk penyisihan dan final: `/admin/cp/display`
- [x] Layar 1 ruang kerja soal: `/cp/problems/[id]`
- [x] Layar 2 panel hasil: [latest-result.tsx](../src/features/cp/components/latest-result.tsx)
- [ ] Layar 4 ruang tunggu. Sudah berfungsi, desain v89 belum: bar lomba, info sesi, checklist
- [ ] Layar 6 hasil penyisihan. Sudah berfungsi, desain v89 belum: undangan final dan ringkasan tim
- [x] Hasil akhir penyisihan untuk peserta, terbuka setelah finalis diumumkan: `/cp/result/leaderboard`
- [x] Riwayat submission tim, terbuka setelah babak selesai: `/cp/result/submissions`. Desain v89 belum
- [ ] Tombol ke dua halaman itu di layar 6 dan di ruang tunggu yang sudah selesai
- [ ] Sebelum masuk production: tanya Event apakah peserta boleh melihat hasil akhir penyisihan setelah pengumuman
- [x] Bug banner fullscreen tampil di ruang tunggu dan saat lomba tidak berlangsung: [contest-focus-monitor.tsx](../src/features/cp/components/contest-focus-monitor.tsx)
- [ ] Layar besar dicoba dengan submission sungguhan di DEV

### 3.4 Sebelum lomba

- [ ] Uji beban 6 Januari
- [ ] Server Judge0 khusus lomba: Judge0 1.13.1, opsi compiler diizinkan, lalu tes semua bahasa dan verdict
- [ ] Ukur batas waktu tiap soal dengan solusi resmi di server itu
- [ ] Beri tahu peserta urutan peringkat baru saat technical meeting; guidebook masih menulis aturan lama
- [ ] Putuskan apakah ada sesi latihan sebelum penyisihan. Reset nilai latihan belum ada

## 4. Pendaftaran, dasbor, dan admin

- [x] Daftar, login, reset password lewat email
- [x] Daftarkan tim, gabung lewat kode, bukti bayar, twibbon: [registration.ts](../src/lib/actions/registration.ts)
- [x] Dasbor tim, link grup WA, notifikasi push
- [x] Admin: terima atau tolak tim, edit nama tim dan sekolah, tambah tim manual, kuota: [admin-registrations.ts](../src/lib/actions/admin-registrations.ts)
- [x] Email dan push hanya saat tim diterima atau ditolak: [notify.ts](../src/lib/push/notify.ts)
- [x] Export Excel dan ZIP bukti transfer: [registrations-export.tsx](../src/features/admin/components/registrations-export.tsx)
- [x] Grafik asal sekolah: [school-chart.tsx](../src/features/admin/components/school-chart.tsx). Versi untuk `main` ada di PR #132 dan menunggu persetujuan
- [x] Form admin menolak menimpa perubahan admin lain
- [x] Konten Tentang dan timeline: `/admin/content`
- [x] Dua bahasa, dan bisa dipasang sebagai aplikasi
- [ ] Update langsung di halaman detail pendaftaran. Sekarang perlu refresh (prioritas rendah)
- [ ] Submission CP sebagai tab sendiri di admin (prioritas rendah)

## 5. Rilis dan server

- [ ] Rilis `staging` ke production: persetujuan Koor SU Tech, backup baru, migration dulu, tidak ada lomba yang berjalan
- [x] Situs khusus lomba untuk CP (PR #168)
- [ ] Build ulang situs lomba dari `staging` terbaru, lalu coba login sebagai peserta di sana
- [ ] Tes 3 container (web, CP, Rally) dengan Supabase terpisah
- [ ] Salinan backup database di luar server
