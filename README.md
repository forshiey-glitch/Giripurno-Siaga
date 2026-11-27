# Siaga Karhutla Giripurno — Sistem Peringatan Dini Kebakaran Hutan

Sistem peringatan dini kebakaran hutan dan lahan tanpa biaya untuk **Desa Giripurno, Kecamatan Bumiaji, Kota Batu, Jawa Timur**.

## Wilayah & Sumber Data

- **Kode ADM4 BMKG**: `35.79.02.2007` (Desa Giripurno, Kec. Bumiaji, Kota Batu)
- **Endpoint BMKG (Client-Side Realtime)**: `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=35.79.02.2007`
- **Koordinat Perkiraan**: `-7.85, 112.52`
- **Bounding Box NASA FIRMS**: `112.45,-7.92,112.60,-7.78`
- **Endpoint NASA FIRMS**: `https://firms.modaps.eosdis.nasa.gov/api/area/csv/{MAP_KEY}/VIIRS_SNPP_NRT/112.45,-7.92,112.60,-7.78/1`

## Ambang Batas Peringatan (Cron)

- **Cuaca Ekstrem**: Suhu `> 35°C` dan Kelembaban `< 40%` → Push notification `"Waspada Kebakaran Hutan"`.
- **Titik Panas Satelit**: NASA FIRMS mendeteksi titik panas dengan `confidence >= nominal` → Push notification `"Titik Panas Terdeteksi"`.
- **Jadwal Cron Vercel Hobby**: `"0 6 * * *"` (sekali sehari pada `06:00 UTC` / `13:00 WIB` via `vercel.json`).

## Struktur Direktori

- `/` — Aplikasi live preview (Vite + React + Express + Web Push + Service Worker `public/sw.js`).
- `/vercel-nextjs/` — Paket siap deploy untuk **Next.js App Router + Vercel Serverless + Vercel Cron + Upstash Redis**:
  - `vercel-nextjs/app/page.tsx`
  - `vercel-nextjs/app/api/subscribe/route.ts`
  - `vercel-nextjs/app/api/firms/route.ts`
  - `vercel-nextjs/app/api/cron/route.ts`
  - `vercel-nextjs/public/sw.js`
  - `vercel-nextjs/vercel.json`
  - `vercel-nextjs/package.json`

## Langkah Deployment ke Vercel (Gratis)

1. **Generate VAPID key**:
   ```bash
   npx web-push generate-vapid-keys
   ```
   Simpan `Public Key` dan `Private Key` yang dihasilkan.

2. **Deploy ke Vercel dari GitHub**:
   Push direktori `vercel-nextjs/` (atau jadikan root repository) ke GitHub, lalu import project di dashboard Vercel (jika menggunakan struktur monorepo ini, atur **Root Directory** ke `vercel-nextjs` di pengaturan Project Vercel).

3. **Buat Upstash Redis di Dashboard Vercel**:
   Buka project di dashboard Vercel → **Storage** → **Create Database** → pilih **Upstash for Redis**. Environment variable koneksi Redis (`KV_REST_API_URL` / `UPSTASH_REDIS_REST_URL` dan tokennya) akan otomatis diinjeksi ke project.

4. **Atur Environment Variables di Vercel** (**Settings → Environment Variables**):
   - `VAPID_PUBLIC_KEY` — Public key dari langkah 1
   - `VAPID_PRIVATE_KEY` — Private key dari langkah 1
   - `NASA_FIRMS_MAP_KEY` — MAP_KEY gratis dari [NASA FIRMS API](https://firms.modaps.eosdis.nasa.gov/api/area/)
   - `CRON_SECRET` — String acak rahasia untuk mengamankan endpoint `/api/cron`

5. **Deploy ulang**:
   Lakukan **Redeploy** pada deployment terbaru di Vercel agar seluruh environment variable berlaku pada Serverless Function dan Vercel Cron.
