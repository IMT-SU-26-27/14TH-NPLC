# Load test VPS (satu perintah)

`scripts/load-test-all.sh` menjalankan seluruh load test sekali jalan di VPS, lalu menulis satu laporan Markdown di folder ini (`docs/load-test/<tanggal-jam>.md`).

## Yang dijalankan

1. **Idle 30 detik** sebagai pembanding.
2. **Seed akun dummy** di database **test** dengan password acak untuk run ini. Tidak perlu akun atau password asli.
   - `pnpm seed:cp`: lomba CP `e2e-cp` (20 tim, 8 soal, sesi live), ditambah `e2e-cp-21` sampai `30` dari `scripts/seed-load-test.mjs`.
   - `scripts/seed-load-test.mjs`: lomba Rally `load-rally` dengan 50 tim (`nw-p1` … `nw-p50`), `nw-admin`, `nw-lo`, 20 pos, sesi Rally terbuka, dan ronde 1 Nusantara War berjalan.
3. **Rally / Nusantara War, 150 bot** (50 tim × 3 HP): semua HP membuka halaman tim dan mendengarkan Realtime. 25 booth memakai semua fitur: beli/jual item, serang tim, beli/jual wilayah, serang wilayah, shield, heal, investasi, berita, klaim + simpan pos, dan hasil pos Rally klasik. Setiap tim juga membuka leaderboard Rally, dan di tengah tes satu event mengenai semua tim.
4. **Competitive Programming, 30 bot**: submit Python ke Judge0 asli dalam tahap 10, 20, dan 30 tim sekaligus.
5. **Monitoring sepanjang run**, tiap 2 detik: CPU dan memory semua container (`docker stats`) serta CPU, load, dan RAM host (`/proc`).
6. **Laporan**: `scripts/load-test-report.mjs` merangkum puncak dan rata-rata per fase, waktu respons (p50/p95), error, dan kesimpulan apakah 2 vCPU / 8 GB cukup serta container mana yang paling berat.
7. **Bersih-bersih**: data dummy dihapus lagi (kecuali `--keep`).

## Cara menjalankan (di VPS, dari checkout repo ini)

```bash
scripts/load-test-all.sh --env /path/ke/env-test --yes          # + --pr untuk langsung buka PR laporan ke staging
```

- `--env` berisi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` dari Supabase **test**. Script menolak Supabase production dan DEV.
- `--base` (CP) bawaannya alamat internal container `nplc-contest`, jadi access list NPM di `cp.simawa-imtuc.com` tidak menghalangi.
- `--rally-base` (Rally / Nusantara War) harus situs **tanpa** `SITE_MODE=contest`, karena mode contest mengarahkan semua halaman Rally ke `/cp`. Jalankan container kedua dari image yang sama (dari `staging` yang sudah berisi Nusantara War), dengan env test yang sama tanpa `SITE_MODE`, misalnya bernama `nplc-test-full`. Script memakainya otomatis dan berhenti dengan pesan jelas kalau yang ada hanya situs mode contest.
- Pilihan lain: `--rally-teams 50 --phones 3 --cp-stages 10,20,30 --seconds 300 --interval 2 --keep --pr`.
- Butuh docker dan `openssl`. Kalau node 20+ dan pnpm tidak ada di host, semua langkah node otomatis dijalankan di container `node:22` sementara. Database test harus sudah punya semua migration, termasuk `20261226100000` (Nusantara War).

## Bot dari laptop lain (angka paling bersih)

VPS hanya melayani, seperti saat lomba. Langkahnya:

1. Di VPS: `scripts/load-test-all.sh --monitor-only`. Monitor mencatat tiap 2 detik sampai Ctrl+C dan menulis nama folder run-nya.
2. Di laptop: jalankan `pnpm load:cp ... --out cp.json` dan `pnpm load:nw ... --out nw.json` seperti biasa.
3. Tekan Ctrl+C di VPS, salin `cp.json` dan `nw.json` ke folder run itu, lalu: `scripts/load-test-all.sh --report <folder run> --pr`.

Fase CP dan Rally diambil dari jam mulai dan selesai yang ditulis bot sendiri, jadi jam laptop dan VPS harus sinkron (NTP).

## Catatan

- Judge0 dipakai bersama production. Tahap CP mengirim sekitar 60 job sungguhan, jadi jalankan saat sepi dan jangan ada tes submission lain.
- Tim `e2e-cp-20` sengaja didiskualifikasi oleh seed CP, jadi satu submit-nya ditolak. Itu normal.
- Data mentah (CSV/JSON) tetap di `load-test-runs/` di server dan tidak di-commit. Repo ini publik, jadi laporan tidak memuat IP, nama host, path, atau kredensial.
- Bot berjalan di VPS yang sama dengan yang diukur. CPU bot dicatat terpisah di laporan, dan kesimpulan juga menyebut beban tanpa bot. Untuk angka paling bersih, bot bisa dijalankan dari mesin lain, tapi itu tidak lagi satu perintah.
- Aksi booth dikirim langsung ke fungsi database dengan login LO, bukan lewat Server Action. Hampir semua beban ada di database dan di halaman HP, yang memang dimuat lewat situs asli.
