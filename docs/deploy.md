# Deploy

## Menyiapkan Supabase baru (self-hosted)

Untuk database production yang masih kosong: Supabase self-hosted (Docker) di VPS yang sama dengan aplikasi. Self-hosted tidak punya halaman Auth settings atau Rate Limits di Studio, jadi semua pengaturan Auth lewat env container (langkah 5).

Jangan tulis nilai env, password, key, email, atau link grup WhatsApp di repo ini. Repo ini publik.

### 1. Jalankan semua migration, berurutan

Jalankan semua file di `supabase/migrations/`, urut nama file (tanggal paling lama dulu), lewat psql di container `db`, masing-masing dalam satu transaksi:

```bash
for f in supabase/migrations/*.sql; do
  echo "== $f"
  docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 --single-transaction < "$f" || break
done
docker exec supabase-db psql -U postgres -d postgres -c "notify pgrst, 'reload schema';"
```

Production **tidak punya riwayat migration** (`supabase_migrations.schema_migrations`); semua migration dijalankan manual dengan psql seperti di atas. Karena itu:

- Untuk migration baru berikutnya: backup dulu (`pg_dump`, bagian 6), lalu jalankan **hanya file yang baru**, satu per satu dengan perintah yang sama. Cek dulu apakah sudah pernah jalan lewat objek yang dibuatnya (kolom, fungsi, policy); lihat `docs/database.md`.
- **Jangan pakai `supabase db push` ke production.** Tanpa riwayat, CLI menganggap semua migration belum jalan dan mencoba menjalankan ulang semuanya.

Kalau ada satu file gagal, berhenti dan perbaiki dulu. Jangan lompati file.

### 2. Isi konten publik: `supabase/seed.sql`

Isinya:
- lomba (CP dan Rally: biaya, kuota, rekening, twibbon, jendela pendaftaran 10 Nov 2026 – 10 Jan 2027 23:59 WIB);
- timeline (4 baris);
- sesi CP (`scheduled`, 18 Jan 2027);
- sesi Rally (`not_open`).

File ini aman dijalankan berulang:
- lomba dicocokkan lewat slug, timeline lewat judul Indonesia;
- sesi yang sudah dimulai tidak disentuh;
- link grup WhatsApp tidak pernah ditimpa.

Jalankan dengan salah satu cara:
- Studio → SQL Editor: tempel seluruh isi file, lalu Run;
- `docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/seed.sql`.

Bagian akhir file berisi query verifikasi. Hasil yang diharapkan:
- 2 lomba;
- 4 baris timeline;
- CP `scheduled`;
- Rally `not_open`.

Situs menyimpan cache daftar lomba beberapa menit dan timeline beberapa jam. Setelah mengisi lewat SQL, restart container aplikasi supaya nilai baru langsung tampil.

### 3. Akun admin

1. Daftar akun biasa lewat situs (`/id/signup`).
2. Di Studio → SQL Editor:

   ```sql
   update public.profiles set role = 'admin' where email = '<email>';
   ```

3. Keluar, lalu masuk lagi. Menu Admin muncul.

### 4. Link grup WhatsApp

Admin → Lomba → pilih lomba → "Link grup WhatsApp". Isi lewat Admin, jangan lewat SQL di repo. Link ini hanya terlihat oleh anggota tim yang sudah diterima.

### 5. Env Auth (container `auth` / GoTrue)

Nama variabel saja. Nilainya dipegang pengelola server.

| Variabel | Isi / catatan |
|---|---|
| `ENABLE_EMAIL_AUTOCONFIRM` | `true`. Setelah daftar, akun langsung masuk tanpa email konfirmasi. |
| `SITE_URL` | Domain yang aktif: `https://nplc.ciputra.ac.id`. |
| `ADDITIONAL_REDIRECT_URLS` | Kedua domain selama domain lama masih dibuka, dipisah koma: `https://nplc.ciputra.ac.id/auth/confirm,https://nplc.simawa-imtuc.com/auth/confirm`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ADMIN_EMAIL`, `SMTP_SENDER_NAME` | Wajib, untuk email lupa kata sandi. Email hasil review tim dikirim aplikasi dengan `SMTP_*` miliknya sendiri (bagian 8). |
| `GOTRUE_MAILER_TEMPLATES_RECOVERY` | `https://nplc.ciputra.ac.id/email/recovery.html` (file `public/email/recovery.html`) |
| `GOTRUE_MAILER_SUBJECTS_RECOVERY` | judul email, mis. "Atur ulang kata sandi NPLC / Reset your NPLC password" |
| `GOTRUE_RATE_LIMIT_EMAIL_SENT` | Jumlah email per jam untuk seluruh situs. Sesuaikan dengan kuota penyedia SMTP. |
| `GOTRUE_RATE_LIMIT_VERIFY` | Batas verifikasi link per IP per 5 menit. |
| `GOTRUE_RATE_LIMIT_TOKEN_REFRESH` | Batas per IP per 5 menit untuk login (`/token`) dan refresh sesi. |
| `GOTRUE_RATE_LIMIT_HEADER` | Header yang dipakai GoTrue sebagai "IP" untuk dua batas di atas. **Baca catatan di bawah.** |

Catatan:

- Di `docker-compose.yml` Supabase self-hosted, variabel `GOTRUE_MAILER_TEMPLATES_*`, `GOTRUE_MAILER_SUBJECTS_*` dan `GOTRUE_RATE_LIMIT_*` belum diteruskan ke service `auth`. Tambahkan ke blok `environment:` service `auth`; mengisinya di `.env` saja tidak cukup.
- Setelah mengubah env, restart service `auth`.
- **Rate limit per IP.** Daftar, masuk, lupa kata sandi, dan verifikasi link semuanya dijalankan dari **server Next.js**: server action di `src/lib/actions/auth.ts` dan route `/auth/confirm`, bukan dari browser. Akibatnya GoTrue melihat satu IP untuk semua peserta, yaitu IP server aplikasi.
  - Kalau `GOTRUE_RATE_LIMIT_HEADER` diisi (mis. `X-Forwarded-For`), batas per IP berlaku untuk **seluruh situs sekaligus**. Saat ramai, peserta bisa ditolak padahal masing-masing baru mencoba sekali.
  - Kosongkan `GOTRUE_RATE_LIMIT_HEADER`, atau isi `GOTRUE_RATE_LIMIT_VERIFY` dan `GOTRUE_RATE_LIMIT_TOKEN_REFRESH` jauh di atas jumlah login yang diperkirakan per 5 menit.
  - Pembatasan per peserta lebih tepat dilakukan di reverse proxy (Nginx Proxy Manager) berdasarkan IP asli.

### 6. Backup harian

Backup disimpan **di luar VPS**. Kalau VPS rusak, backup di dalamnya ikut hilang. Production menjalankan `pg_dump` lewat cron tiap 03.00 WIB (`.sql.gz`, disimpan 14 hari). Contoh cron yang juga menyalin ke luar VPS:

```bash
# /etc/cron.d/nplc-backup
0 2 * * * root docker exec supabase-db pg_dump -U postgres -d postgres -Fc > /var/backups/nplc/nplc-$(date +\%F).dump && rclone copy /var/backups/nplc <remote>:nplc-backup && find /var/backups/nplc -name '*.dump' -mtime +14 -delete
```

- `-Fc` mencakup seluruh database, termasuk akun (`auth`) dan data pendaftaran.
- File bukti pembayaran ada di Cloudinary, bukan di database.
- Pulihkan dump `-Fc` dengan `pg_restore`:

  ```bash
  docker exec -i supabase-db pg_restore -U postgres -d postgres --clean --if-exists < nplc-YYYY-MM-DD.dump
  ```

  Dump `.sql.gz` dipulihkan dengan `psql`: `gunzip -c <file>.sql.gz | docker exec -i supabase-db psql -U postgres -d postgres`.

  Coba dulu di database kosong, jangan langsung di production.

### 7. Domain dan reverse proxy

Domain aktif: `https://nplc.ciputra.ac.id`. Domain lama `https://nplc.simawa-imtuc.com` masih membuka situs yang sama; setelah tidak dipakai, ubah menjadi redirect 301 ke domain baru.

Setiap proxy host NPLC di Nginx Proxy Manager mengarah ke `nplc-web:3000` dan butuh pengaturan ini:

- **Websockets Support** dan SSL Let's Encrypt (Force SSL, HTTP/2).
- **Cache Assets: mati.** Next.js sudah mengirim header cache sendiri. Kalau menyala, error sesaat waktu deploy ikut tersimpan di cache dan situs tetap rusak setelah deploy selesai.
- **Advanced → Custom Nginx Configuration:**

  ```nginx
  proxy_buffer_size 16k;
  proxy_buffers 8 16k;
  proxy_busy_buffers_size 32k;
  proxy_read_timeout 270s;
  ```

  Buffer yang lebih besar dibutuhkan karena cookie login melebihi bawaan nginx; tanpa itu daftar dan masuk menjawab 502. `proxy_read_timeout` harus menutup antrean penilai CP: `JUDGE_QUEUE_MAX_WAIT_SECONDS` (150) ditambah 120 detik penilaian.

Kalau domain berpindah lagi:

1. Arahkan DNS ke IP VPS dan buat proxy host dengan pengaturan di atas.
2. Di env Supabase (`/var/www/supabase/.env`, backup dulu), ubah `SITE_URL`, `ADDITIONAL_REDIRECT_URLS` dan `GOTRUE_MAILER_TEMPLATES_RECOVERY`, lalu restart service `auth` saja. `API_EXTERNAL_URL` dan `SUPABASE_PUBLIC_URL` hanya kalau domain API ikut pindah (restart juga `studio` dan `envoy`).
3. Di GitHub Actions, ubah `VAPID_SUBJECT` kalau isinya domain lama. `NEXT_PUBLIC_SUPABASE_URL` hanya kalau domain API pindah; nilainya ditanam saat build, jadi jalankan ulang workflow deploy.
4. Kode tidak berubah: redirect auth dibangun dari header `Host` (`src/lib/request-origin.ts`). Cek daftar, masuk, keluar, dan link di email "Lupa kata sandi".
5. Pengguna perlu masuk lagi dan menyalakan notifikasi lagi, karena cookie dan langganan push terikat domain.

## Situs khusus lomba CP (`SITE_MODE=contest`)

Image yang sama bisa dijalankan sebagai situs khusus lomba CP untuk peserta: tanpa halaman Home, pendaftaran, dashboard, Rally, profil, maupun admin. Cukup set `SITE_MODE=contest` di env container itu.

- `src/proxy.ts` hanya melayani `/cp/*`, `/login`, `/forgot-password`, `/reset-password`, dan `/auth/*`. URL lain diarahkan ke `/cp`. Tim yang belum terdaftar diarahkan ke ruang tunggu (`/cp/waiting`), bukan ke dashboard. Selama lomba belum dimulai, kedua situs hanya membuka ruang tunggu.
- Header hanya menampilkan logo, bahasa, dan menu akun (keluar saja). Footer (disembunyikan lewat CSS dari header, jadi layout dan footer situs utama tidak berubah) dan tautan daftar akun di halaman login disembunyikan.
- Mode dibaca saat request, bukan saat build, jadi satu image melayani kedua situs. Database dan Judge0 sama, sehingga tidak ada yang perlu disinkronkan.
- Admin tetap memakai situs utama, termasuk Admin → CP.
- Tanpa `SITE_MODE`, atau dengan nilai lain, situs berjalan penuh seperti biasa.

## Deploy aplikasi

### 8. Workflow

`.github/workflows/deploy.yml` berjalan saat ada push ke `main`: typecheck, lint dan test, lalu build image ke GHCR, lalu deploy ke VPS lewat SSH. PR ke `main` atau `staging` hanya menjalankan pemeriksaan. `deploy/docker-compose.yml` adalah salinan compose yang dipakai di VPS.

Workflow menulis `.env` aplikasi dari GitHub, jadi ubah nilainya di GitHub, bukan di VPS:

| Jenis | Nama |
|---|---|
| Secrets | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `JUDGE0_URL`, `JUDGE0_AUTH_TOKEN`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` |
| Variables (boleh kosong) | `JUDGE0_MAX_CONCURRENT` (bawaan 2), `JUDGE_QUEUE_MAX_WAIT_SECONDS` (bawaan 150) |

Kalau container baru tidak sehat dalam sekitar satu menit, workflow mengembalikan seluruh `.env` sebelumnya, termasuk versi image. Migration database tidak ikut dikembalikan.

### 9. Urutan migration dan deploy

Backup dulu, dan jangan lakukan saat kontes berjalan. Jalankan migration baru sebelum deploy kodenya, kecuali yang mencabut akses yang masih dipakai kode lama: `20261222149400_cp_validator_admin_only.sql` dijalankan setelah kode baru aktif.
