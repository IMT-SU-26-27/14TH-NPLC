# Catatan perbaikan untuk NPLC berikutnya

Terakhir diperbarui: 25 Desember 2026.

Isi file ini adalah perbaikan yang sudah ketahuan berguna, tapi **tidak dikerjakan di NPLC XIV**. Paling sering karena aturannya sudah telanjur dipublish di guidebook. Tujuannya supaya panitia tahun depan tidak menemukan masalah yang sama dari nol.

**Cara mengisi**

- Tambahkan catatan begitu ada penemuan yang tidak bisa dijalankan sekarang. Jangan menunggu acara selesai.
- Tiap catatan berisi: cerita, kenapa perlu, kenapa tidak sekarang, dan saran untuk tahun depan.
- Kalau akhirnya dikerjakan tahun ini, jangan dihapus. Tulis tanggal dan PR-nya.
- Repo ini public. Jangan tulis nama orang, nama tim, password, alamat server, atau celah keamanan yang belum ditutup.

"Guidebook" di sini adalah salinan yang dipegang Tech. Cek lagi versi terbaru di Event sebelum mengutipnya.

## Ringkasan

| No | Perbaikan | Kenapa tidak sekarang |
|---|---|---|
| A1 | Compiler C++, Java, dan Python yang lebih baru | Versi sudah ditulis di guidebook |
| A2 | PyPy untuk Python | Guidebook menulis Python 3.8.1 |
| A3 | Tie-break yang tidak bergantung pada runtime | Urutan peringkat sudah ditulis di guidebook |
| B1 | Aturan nilai parsial ditetapkan sebelum guidebook terbit | Sudah telanjur berubah setelah publish |
| B2 | Batas waktu dan memori ditulis per soal dan per bahasa | Sama |
| B3 | Aturan mencocokkan output dan daftar verdict yang lengkap | Sama |
| B4 | Aturan jumlah device yang tidak ambigu | Sama |
| B5 | Konsep Rally dikunci sebelum guidebook dan coding | Konsep berubah saat sistem lama sudah jadi |
| C1 | Nilai ulang (rejudge) | Belum dibuat, sementara dicegah lewat aturan kerja |
| C2 | Checker untuk soal dengan banyak jawaban benar | Tipe soalnya dihindari |
| C3 | Mode pencocokan output per soal | Belum ada soal yang butuh |
| C4 | Server penilai terpisah sejak uji coba pertama | VPS lomba baru direncanakan 8 Januari 2027 |
| C5 | Nama sekolah dipilih dari daftar | Data pendaftaran sudah telanjur masuk |
| C6 | Form admin menolak simpan dari halaman yang sudah usang | Sudah dikerjakan 23 Desember 2026 (PR #185) |
| C7 | Editor kode disajikan dari server sendiri | Butuh perubahan proses build, sementara ada editor cadangan |
| C8 | Submit di detik terakhir saat server ramai | Jarang, dan cukup dicegah lewat imbauan ke tim |
| C9 | Status compile error saat server penilai penuh | Belum pernah terjadi, dipantau di uji coba 6 Januari 2027 |
| C10 | Memperpanjang kontes setelah leaderboard ditutup otomatis | Admin bisa membuka leaderboard sendiri |
| C11 | Mengubah soal dan daftar tim saat kontes berjalan | Dicegah lewat aturan kerja |
| C12 | Lebih dari satu lomba Rally | Tahun ini hanya ada satu |
| C13 | Kerapian kecil di halaman admin | Tidak memengaruhi data |
| C15 | Login dicek dua kali per halaman | Hasil uji beban masih cepat, dan perubahannya menyentuh seluruh situs |
| C16 | Ketikan admin hilang kalau database gagal | Butuh dua kejadian bersamaan |
| C17 | Layar besar berhenti di halaman 502 | Perbaikannya di proxy VPS |
| C18 | Aturan pakai Nusantara War untuk admin dan LO | Kasus jarang, cukup dijelaskan saat briefing |

## A. Terbentur guidebook

### A1. Compiler yang lebih baru

- **Cerita:** Desember 2026, tim Event minta C++ dinaikkan minimal ke C++17, karena versi sekarang dianggap lama dan terasa lambat. Setelah itu muncul usulan menaikkan ketiga bahasa. Guidebook sudah menulis C++ (GCC 9.2.0), Java (OpenJDK 13.0.1), dan Python (3.8.1).
- **Kenapa perlu:** C++17 sudah umum di lomba lain. Codeforces menyediakan C++17 sampai C++23. Peserta yang latihan dengan compiler baru bisa kena compile error di server kita.
- **Kenapa tidak sekarang:** Guidebook sudah dibaca peserta. Event memutuskan pada 22 Desember 2026 untuk tidak upgrade dan menjadikannya rencana tahun depan. Secara teknis GCC 9.2.0 sudah mendukung C++17, tapi sebagian kode C++14 bisa gagal compile di sana, misalnya variabel global bernama `size` atau `data`.
- **Tahun depan:**
  - Tentukan versi compiler **dan standar C++** sebelum guidebook terbit, lalu tulis keduanya. Tahun ini hanya versi compiler yang ditulis.
  - Tulis juga perintah compile-nya, termasuk `-O2`.
  - Update Judge0 saja tidak cukup. Versi terbarunya (1.13.1, April 2024) masih membawa GCC 9.2.0. Untuk versi lebih baru perlu image compiler sendiri atau judge lain.
- **Terpisah dari ini:** C++ yang lambat ternyata karena di-compile tanpa `-O2`, bukan karena versinya. Sudah dikerjakan 23 Desember 2026 (PR #187), dengan compiler dan standar C++14 yang sama. Di Judge0 lokal, tiga program uji menjadi 3 sampai 9 kali lebih cepat dan semua verdict tetap sama. Di server penilai yang asli, satu program uji menjadi 3,2 kali lebih cepat.

### A2. PyPy untuk Python

- **Cerita:** Muncul saat membahas `-O2` untuk C++. Python tidak punya opsi yang setara. `python -O` hanya membuang `assert`.
- **Kenapa perlu:** Python biasa jauh lebih lambat dari C++ untuk kode yang banyak loop. PyPy biasanya jauh lebih cepat untuk kode seperti itu, jadi pilihan bahasa lebih adil.
- **Kenapa tidak sekarang:** PyPy adalah interpreter lain, sedangkan guidebook menulis Python 3.8.1. Judge0 yang kita pakai juga tidak menyediakannya. Sementara ini diimbangi dengan time limit yang lebih longgar untuk Python.
- **Tahun depan:** Sediakan PyPy sebagai pilihan **tambahan** di samping Python biasa. Coba dulu dengan solusi resmi soal, karena belum pernah kita ukur.

### A3. Tie-break tanpa runtime

- **Cerita:** Guidebook mengurutkan tim dengan skor sama berdasarkan total runtime, lalu total memori. Dari uji coba sejak 9 Desember 2026, waktu tengah submission Accepted adalah 10 ms untuk C++, 28 ms untuk Python, dan 143 ms untuk Java. Sebagian besar waktu Java habis untuk menyalakan Java itu sendiri, sekitar 0,13 detik.
- **Kenapa perlu:**
  - Tim Java hampir pasti kalah tie-break walaupun algoritmanya sama baiknya.
  - Runtime juga bisa berubah saat server ramai, jadi hasilnya tidak sepenuhnya dari kode peserta.
- **Kenapa tidak sekarang:** Urutan peringkat sudah ditulis di guidebook. Yang sudah dikerjakan (25 Desember 2026, PR #181, disetujui Koor Event CP): jumlah soal Accepted lalu jumlah test case lolos dihitung sebelum runtime. Guidebook masih menulis runtime langsung setelah skor, jadi sampaikan ke peserta saat TM.
- **Tahun depan:** Pertimbangkan urutan skor, jumlah soal Accepted, lalu waktu submit. Kalau runtime tetap dipakai, bandingkan relatif terhadap batas waktu bahasanya.

## B. Aturan berubah setelah guidebook terbit

Bagian ini kebalikannya: sistem **sudah** mengikuti keputusan baru, tapi guidebook masih menulis aturan lama. Pastikan perbedaannya disampaikan ke peserta saat TM.

### B1. Nilai parsial dan pengurangan skor

- **Cerita:** Guidebook bab 11 menulis "Tidak ada nilai parsial" dan salah dikurangi 10 poin. Pada 13 November 2026 sistem dibuat persis seperti itu. Seminggu kemudian, setelah rapat 20 November, aturannya diganti: skor = poin soal × test lolos ÷ total test, dan salah tidak mengurangi skor.
- **Dampaknya:** Penilaian dikerjakan dua kali. Saat uji coba, peserta bingung kenapa TLE dapat +8,75 lalu Accepted cuma +1,25. Penyebabnya, yang dihitung adalah submission terbaik, jadi Accepted hanya menambah selisihnya.
- **Tahun depan:** Kunci rumus skor bersama dosen sebelum guidebook terbit. Sertakan satu contoh hitungan. Tampilkan juga "Skor soal: 10/10 (+1,25)" di hasil submission.

### B2. Batas waktu dan memori

- **Cerita:** Guidebook menulis batasnya berbeda-beda **per kasus uji**. Sistem menyimpannya **per soal dan per bahasa**.
- **Dampaknya:** Peserta bisa mencari batas per kasus uji yang sebenarnya tidak ada.
- **Tahun depan:** Tulis "batas ditentukan per soal dan per bahasa, dan tercantum di halaman soal". Tentukan angkanya dari solusi resmi yang dijalankan di server lomba, setelah pengaturan compiler final.

### B3. Pencocokan output dan verdict

- **Cerita:** Pada 27 November 2026 diputuskan huruf besar dan kecil dianggap sama, dan jawaban desimal boleh meleset sampai 10⁻⁶. Kelebihan memori juga diberi verdict sendiri, Memory Limit Exceeded. Ketiganya tidak ada di guidebook. Saat uji coba, ada kode yang logikanya benar tapi Wrong Answer karena jawabannya dicetak per baris, padahal soal meminta satu baris.
- **Dampaknya:** Peserta tidak tahu mana yang ditoleransi dan mana yang tidak.
- **Tahun depan:** Masukkan aturan pencocokan output dan semua verdict ke guidebook. Wajibkan tiap soal menulis format output dengan jelas: satu baris atau per baris, dan dipisah apa.

### B4. Jumlah device

- **Cerita:** Guidebook bab 03 menulis peserta hanya boleh memakai 1 device, tapi bab 04 mewajibkan 2 kamera dan membolehkan HP sebagai kamera kedua. Di rapat 18 Desember 2026 ditegaskan penyisihan memakai dua device: satu untuk mengerjakan, satu untuk merekam situasi.
- **Dampaknya:** Kalimat "1 device" bisa dibaca bertentangan. Tim Tech sendiri sempat salah mencatatnya.
- **Tahun depan:** Tulis "satu device untuk membuka website lomba, dan satu device terpisah hanya untuk kamera".

### B5. Konsep Rally

- **Cerita:** Guidebook Kategori 2 menulis sistem poin per pos dengan 4 tim ke final. Website Rally dibuat mengikuti itu: scan QR, poin, dan leaderboard. Setelahnya, konsepnya berkembang menjadi Nusantara War, permainan ekonomi dengan uang, wilayah, item, dan investasi. Per 22 Desember 2026 aturannya belum final.
- **Dampaknya:** Banyak yang dibangun ulang dalam waktu mepet. Beberapa angka juga berbeda antar sumber. Passive income misalnya disebut 10% di rapat, tapi 5% di mockup.
- **Tahun depan:** Kunci konsep dan angkanya sebelum guidebook ditulis dan sebelum coding. Uji dulu dengan simulasi kertas atau spreadsheet, dan simpan semua angka di satu dokumen.

## C. Belum dikerjakan karena waktu atau prioritas

### C1. Nilai ulang (rejudge)

- **Cerita:** Saat uji coba 9 Desember 2026, test case beberapa soal diubah ketika lomba berjalan. Submission lama tidak dinilai ulang, jadi kode yang sama bisa mendapat hasil berbeda.
- **Kenapa perlu:** Kalau ada test case yang salah saat lomba asli, sekarang tidak ada cara memperbaiki nilai semua tim sekaligus.
- **Kenapa tidak sekarang:** Fiturnya cukup besar dan menambah beban server penilai. Sementara dicegah dengan aturan: jangan ubah test case saat lomba berjalan, dan cek semuanya dengan solusi resmi sebelum dipublish.
- **Tahun depan:** Buat tombol nilai ulang per soal, dan simpan versi test case yang dipakai tiap submission.

### C2. Checker khusus

- **Cerita:** Ada tipe soal dengan banyak jawaban benar, misalnya "cetak salah satu". Sistem hanya bisa membandingkan dengan satu jawaban.
- **Kenapa tidak sekarang:** Koor Event CP memilih menghindari tipe soal itu (27 November 2026).
- **Tahun depan:** Tambahkan program pemeriksa per soal, supaya variasi soal lebih luas.

### C3. Mode output per soal

- **Cerita:** Aturan huruf besar/kecil dan toleransi desimal berlaku untuk semua soal.
- **Kenapa perlu:** Soal yang memang menguji huruf besar dan kecil tidak bisa dibuat, karena `YES` dan `yes` dianggap sama.
- **Kenapa tidak sekarang:** Belum ada soal yang membutuhkannya, dan satu aturan lebih mudah dijelaskan.
- **Tahun depan:** Tambahkan pilihan mode per soal kalau dibutuhkan.

### C4. Server penilai terpisah lebih awal

- **Cerita:** Uji coba memakai server yang juga menjalankan website production, dengan 2 CPU dan 2 worker. Jadi hanya 2 test case yang berjalan bersamaan. Pada 9 Desember antrean sempat penuh sekitar 10 menit, dan waktu berjalan kode ikut memanjang.
- **Yang sudah dikerjakan:** jeda submit per tim (PR #147) dan antrean di website (PR #166).
- **Kenapa tidak sekarang:** VPS khusus lomba baru direncanakan 8 Januari 2027, jadi uji beban sebelum itu tidak memakai server yang sebenarnya.
- **Tahun depan:** Siapkan server penilai sendiri sebelum uji coba pertama. Judge0 1.13.1 butuh cgroup v1, jadi pilih OS yang mendukungnya, misalnya Ubuntu 22.04 dengan pengaturan GRUB dari panduan resmi Judge0.

### C5. Nama sekolah dari daftar

- **Cerita:** Nama sekolah diketik bebas, sehingga satu sekolah muncul dengan beberapa penulisan. Pada November 2026 ada satu sekolah yang tercatat dengan 6 penulisan.
- **Kenapa perlu:** Grafik sebaran sekolah jadi salah, dan panitia harus merapikan manual.
- **Kenapa tidak sekarang:** Pendaftaran sudah berjalan. Admin diberi fitur edit nama sekolah untuk merapikannya.
- **Tahun depan:** Pakai pilihan dengan pencarian sejak hari pertama pendaftaran, dengan opsi "Sekolah lain".

### C6. Dua admin mengedit form yang sama

- **Cerita:** Saat review 22 Desember 2026, ketahuan bahwa form admin menulis semua isian sekaligus. Kalau dua admin membuka form yang sama, simpanan terakhir menimpa perubahan admin sebelumnya tanpa pemberitahuan.
- **Kenapa perlu:** Kuota tim, tanggal pendaftaran, atau poin pos Rally bisa kembali ke nilai lama tanpa ada yang sadar.
- **Yang sudah dikerjakan (23 Desember 2026):** semua form edit admin (soal CP, pengaturan kontes, lomba, pembayaran, pos Rally, teks Tentang, timeline) mengirim `updated_at` dan hanya menyimpan kalau nilainya masih sama. Kalau sudah diubah orang lain, simpanan ditolak dan admin diberi tahu.
- **Tahun depan:** form admin baru memakai cara yang sama. Contohnya `saveCompetition` di `src/lib/actions/admin-competitions.ts`.

### C7. Editor kode dari server sendiri

- **Cerita:** Editor kode (Monaco) diunduh dari server pihak ketiga (CDN). Saat review 23 Desember 2026, CDN-nya sengaja diputus dan peserta tidak bisa mengetik sama sekali.
- **Kenapa perlu:** Kalau CDN itu diblokir atau mati saat lomba, semua tim terdampak di waktu yang sama.
- **Kenapa tidak sekarang:** Menyajikan Monaco sendiri mengubah proses build dan ukuran aplikasi, terlalu berisiko menjelang uji coba 6 Januari 2027. Sementara ini, kalau Monaco gagal dimuat, halaman menampilkan kotak teks biasa. Kalau koneksinya menggantung tanpa error, kotak itu baru muncul setelah sekitar 23 detik.
- **Tahun depan:** Simpan file Monaco di server sendiri sejak awal.

### C8. Submit di detik terakhir

- **Cerita:** Deadline dihitung dari saat kode tiba di server. Tapi begitu waktu habis, kontes langsung ditutup, dan kode yang tiba sedikit sebelumnya bisa ditolak kalau pengecekan awalnya belum selesai. Dari 200 submission simulasi, yang dikirim minimal 1 detik sebelum akhir semuanya diterima. Saat 30 tim submit bersamaan, pengecekannya bisa lebih lama dari itu.
- **Kenapa perlu:** Tim yang submit tepat di detik terakhir merasa sudah tepat waktu.
- **Kenapa tidak sekarang:** Kode yang sudah masuk antrean penilaian tetap disimpan. Sisanya jarang terjadi dan dicegah dengan imbauan: jangan menunggu detik terakhir.
- **Tahun depan:** Beri jeda beberapa detik antara waktu habis dan penutupan kontes di database, dengan batas submit tetap di waktu habis.

### C9. Compile error saat server penilai penuh

- **Cerita:** Judge0 memberi batas waktu untuk compile. Kalau server penuh, compile kode yang benar bisa melewati batas itu dan dilaporkan sebagai Compile Error.
- **Kenapa perlu:** Tim mengira kodenya salah, dan submission itu ikut tercatat.
- **Kenapa tidak sekarang:** Belum pernah terlihat. Antrean penilaian sudah membatasi jumlah kode yang dinilai bersamaan.
- **Yang dipantau 6 Januari 2027:** Compile Error dengan pesan waktu habis, bukan pesan dari compiler.
- **Tahun depan:** Nilai ulang otomatis kalau pesan compile-nya soal waktu habis.

### C10. Memperpanjang kontes setelah leaderboard ditutup otomatis

- **Cerita:** Leaderboard peserta ditutup otomatis di 15 menit terakhir. Kalau admin memperpanjang kontes setelah itu, leaderboard tetap tertutup.
- **Kenapa perlu:** Peserta bisa melihat leaderboard tertutup lebih lama dari 15 menit.
- **Kenapa tidak sekarang:** Admin bisa membukanya lagi lewat tombol, dan perpanjangan waktu jarang dilakukan.
- **Tahun depan:** Tanyakan ke Event apakah perpanjangan harus membuka leaderboard lagi.

### C11. Mengubah soal dan daftar tim saat kontes berjalan

- **Cerita:** Simulasi 23 Desember 2026 menemukan dua hal. Menghapus soal tepat saat ada submission yang disimpan bisa membuat salah satunya gagal dan harus diulang. Tim yang didiskualifikasi juga masih terlihat di leaderboard yang sedang terbuka sampai halamannya dimuat ulang.
- **Kenapa perlu:** Panitia bisa bingung melihat error atau tim yang seharusnya sudah hilang.
- **Kenapa tidak sekarang:** Aturan kerjanya sederhana: jangan menghapus soal selama kontes berjalan, dan muat ulang layar leaderboard setelah diskualifikasi.
- **Tahun depan:** Tolak penghapusan soal selama kontes berjalan.

### C12. Lebih dari satu lomba Rally

- **Cerita:** Halaman admin Rally selalu mengelola satu lomba Rally saja.
- **Kenapa perlu:** Kalau tahun depan ada dua kategori Rally, yang kedua tidak bisa dikelola.
- **Kenapa tidak sekarang:** NPLC XIV hanya punya satu lomba Rally.
- **Tahun depan:** Tambahkan pilihan lomba di halaman admin Rally kalau memang ada dua.

### C13. Kerapian kecil di halaman admin

- **Cerita:** Review 23 Desember 2026 menemukan beberapa hal kecil yang tidak mengubah data:
  - Pesan error lama masih terlihat saat dialog pembayaran, timeline, atau diskualifikasi dibuka lagi.
  - Dua admin yang membuat akun LO yang sama secara bersamaan mendapat pesan error umum.
  - Poin seri yang dikosongkan tersimpan sebagai 0.
  - Beberapa halaman form admin belum punya judul utama (h1).
- **Kenapa tidak sekarang:** Waktu lebih dibutuhkan untuk alur lomba.
- **Tahun depan:** Bereskan bersamaan dengan perubahan lain di halaman admin.

### C14. Bagian Nusantara War yang ditunda

- **Cerita:** Per 25 Desember 2026 semua layar Nusantara War sudah dibuat mengikuti aturan v3. Tiga hal ditunda karena menunggu Divisi Event: item 3 level, pos wajib, dan gambar peta Indonesia. Layar wilayah memakai daftar 150 wilayah per pulau.
- **Kenapa tidak sekarang:** Kapasitas pos wajib bisa mengubah cara kerja pos, jadi lebih aman menunggu keputusan daripada membuatnya dua kali.
- **Tahun depan:** Putuskan ketiganya bersamaan dengan aturan, dan siapkan gambar peta dengan kode wilayah yang sama dengan database.

### C15. Login dicek dua kali per halaman

- **Cerita:** Uji beban Nusantara War 25 Desember 2026 (50 tim, 150 HP) menunjukkan setiap halaman memanggil server Auth dua kali: sekali di `src/proxy.ts`, sekali di halamannya. Saat semua HP memuat ulang bersamaan, Auth memakai sekitar 1,2 core. Semua halaman lain yang butuh login memakai pola yang sama.
- **Kenapa tidak sekarang:** Hasilnya masih cepat dan tanpa error. Mengganti cara cek login menyentuh seluruh situs dan butuh kunci JWT asimetris di Supabase production.
- **Tahun depan:** Pakai kunci JWT asimetris lalu `getClaims()`, supaya login dicek di server web tanpa memanggil Auth.

### C16. Ketikan admin hilang kalau database gagal

- **Cerita:** Simulasi 25 Desember 2026: database gagal selama 20 detik saat seorang admin sedang mengisi form Nusantara War, lalu admin lain menyimpan sesuatu. Halaman error menggantikan form, dan setelah pulih isinya kosong.
- **Kenapa tidak sekarang:** Butuh dua kejadian bersamaan, dan data yang sudah disimpan aman. Memperbaikinya berarti menyimpan draft di setiap form admin.
- **Tahun depan:** Pakai penyimpanan draft yang sudah ada di form daftar akun untuk form admin yang panjang.

### C17. Layar besar berhenti di halaman 502 setelah situs mati sebentar

- **Cerita:** Simulasi 26 Desember 2026: situs mati 20 detik di saat acak, dan 2 dari 48 layar besar tetap di halaman 502 setelah situs hidup lagi. Itu terjadi kalau situs mati di antara pengecekan dan pemuatan ulang. Halaman 502 berasal dari Nginx Proxy Manager, jadi tidak ada script situs yang bisa mencoba lagi.
- **Kenapa tidak sekarang:** Perbaikannya di pengaturan proxy pada VPS, bukan di kode. Sampai itu dipasang, muat ulang layar secara manual setelah situs mati atau setelah deploy.
- **Usulan:** Halaman 502/504 yang memuat ulang dirinya sendiri. Halamannya sudah diuji lewat proxy tiruan (0 dari 48 layar berhenti), tetapi baris nginx ini belum pernah dijalankan:

  ```nginx
  error_page 502 504 @down;
  location @down { internal; default_type text/html; return 502 '<meta http-equiv="refresh" content="5"><p>Situs sedang dimulai ulang</p>'; }
  ```

### C18. Aturan pakai Nusantara War untuk admin dan LO

- **Cerita:** Simulasi 26 Desember 2026 menemukan beberapa keadaan jarang yang hasilnya bisa salah. Memperbaikinya di kode butuh kolom atau layar baru, sedangkan aturan singkat sudah cukup.
- **Untuk admin:**
  - Jangan ubah kekuatan item atau hadiah pos saat ronde berjalan.
  - Selesaikan semua koreksi pos sebelum mengubah hadiah. Koreksi memakai hadiah yang berlaku sekarang, bukan hadiah saat permainan itu dimainkan. Kalau hadiah sudah terlanjur berubah, betulkan selisihnya lewat event "Tambah atau kurangi uang".
  - Satu admin saja yang membuka dan menutup booth. Kalau dua admin menekan booth yang sama hampir bersamaan, penutupan yang pertama bisa terbuka lagi.
- **Untuk LO:** Satu orang saja yang menekan Simpan di satu pos. Setelah memuat ulang halaman, cek hasil terakhir dulu sebelum menyimpan lagi, supaya hadiah tidak dibayar dua kali. Sebelum menekan "Keluarkan", lihat dulu nama timnya kalau ada LO lain di pos yang sama.
- **Tahun depan:** Simpan hadiah menang dan kalah di setiap hasil pos, lalu pakai angka itu saat koreksi.

### C19. Setiap halaman membawa seluruh kamus teks

- **Cerita:** Audit Rally 26 Desember 2026: halaman HP peserta berukuran 255 KB (82 KB setelah dikompres), dan sebagian besar isinya kamus teks seluruh situs yang ikut dua kali, termasuk teks CP dan admin. Kalau 150 HP memuat ulang bersamaan, itu sekitar 12 MB.
- **Kenapa tidak sekarang:** Uji beban 150 HP dengan ukuran ini lancar tanpa error. Memecah kamus menyentuh semua halaman, bukan hanya Rally.
- **Tahun depan:** Kirim hanya bagian kamus yang dipakai halaman itu.

### C20. Tabel `rally_leaderboard_snapshots` tidak pernah dibaca

- **Cerita:** Tabel ini masih diisi setiap leaderboard Rally ditutup, tetapi tidak ada halaman yang membacanya sejak leaderboard yang ditutup disembunyikan total.
- **Kenapa tidak sekarang:** Isinya kecil dan tidak mengganggu. Menghapusnya butuh migration yang mengubah fungsi penutupan leaderboard menjelang lomba.
- **Tahun depan:** Hapus tabel dan baris yang mengisinya.

## Checklist sebelum guidebook tahun depan dipublish

- [ ] Versi compiler, standar C++, dan perintah compile sudah dites di server lomba
- [ ] Rumus skor, pengurangan skor, dan tie-break sudah disetujui dosen
- [ ] Batas waktu dan memori ditulis per soal dan per bahasa
- [ ] Aturan pencocokan output dan semua verdict sudah ditulis
- [ ] Aturan device dan kamera tidak bertentangan
- [ ] Konsep dan angka Rally sudah final
- [ ] Tech sudah membaca draft guidebook dan mencocokkannya dengan sistem
