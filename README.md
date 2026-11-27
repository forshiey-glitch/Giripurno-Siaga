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
- **Titik Panas Satelit**: NASA FIRMS mendeteksi titik panas (`confidence nominal/high`) → Push notification `"Titik Panas Terdeteksi"`.
- **Jadwal Cron Vercel Hobby**: `"0 6 * * *"` (sekali sehari pada `06:00 UTC` / `13:00 WIB` melalui `vercel.json`).

## Struktur Folder (Next.js App Router Siap Deploy di `vercel-nextjs/`)

```text
vercel-nextjs/
├── app/
│   ├── api/
│   │   ├── cron/
│   │   │   └── route.ts        # Vercel Cron: BMKG + FIRMS → evaluasi → push ke KV sub:*
│   │   ├── firms/
│   │   │   └── route.ts        # Proxy aman NASA FIRMS CSV (confidence nominal/high)
│   │   └── subscribe/
│   │       └── route.ts        # Simpan/hapus PushSubscription di KV (key: sub:{endpoint})
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                # Dashboard mobile-first + fetch realtime BMKG di client
├── lib/
│   ├── kv.ts                   # Koneksi @vercel/kv via KV_REST_API_URL & KV_REST_API_TOKEN
│   └── wildfire.ts             # Parser BMKG, parser CSV FIRMS, & evaluasi risiko
├── public/
│   ├── icon.svg
│   └── sw.js                   # Service Worker: event push & notificationclick → '/'
├── next.config.mjs
├── package.json                # dependencies: web-push, @vercel/kv, next, tailwindcss
├── postcss.config.mjs
├── tsconfig.json
└── vercel.json                 # Cron schedule: "0 6 * * *"
```

## Langkah Deployment ke Vercel

*(VAPID key `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` serta Vercel KV `KV_REST_API_URL`, `KV_REST_API_TOKEN` diasumsikan sudah tersedia/terinjeksi di project Vercel Anda.)*

1. **Deploy ke Vercel dari GitHub**:
   Push repositori ke GitHub lalu import ke dashboard Vercel. Jika menggunakan struktur monorepo ini, atur **Root Directory** ke `vercel-nextjs` pada pengaturan project Vercel.

2. **Atur Environment Variable Tambahan** (**Settings → Environment Variables**):
   - `NASA_FIRMS_MAP_KEY` — MAP_KEY gratis dari NASA FIRMS
   - `CRON_SECRET` — Token rahasia untuk mengamankan endpoint `/api/cron`

3. **Deploy Ulang**:
   Lakukan **Redeploy** pada deployment terbaru di dashboard Vercel agar seluruh environment variable berlaku pada Serverless Function dan Vercel Cron.
