# Siaga Karhutla Giripurno — Sistem Peringatan Dini Kebakaran Hutan

Sistem peringatan dini kebakaran hutan dan lahan tanpa biaya untuk **Desa Giripurno, Kecamatan Bumiaji, Kota Batu, Jawa Timur**.

## Wilayah & Sumber Data

- **Kode ADM4 BMKG**: `35.79.02.2007` (Desa Giripurno, Kec. Bumiaji, Kota Batu)
- **Endpoint BMKG (Client-Side Realtime)**: `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=35.79.02.2007`
- **Koordinat Pusat Peta**: `-7.8643719, 112.55902414`
- **Bounding Box NASA FIRMS**: `112.45,-7.92,112.60,-7.78`
- **Endpoint NASA FIRMS**: `https://firms.modaps.eosdis.nasa.gov/api/area/csv/{MAP_KEY}/VIIRS_SNPP_NRT/112.45,-7.92,112.60,-7.78/1`

## Fitur Utama

- **Dashboard Peringatan Cuaca**: Kartu besar dengan warna latar dinamis (Hijau/Kuning/Merah) menampilkan suhu, kelembaban, dan kecepatan angin dari BMKG.
- **Peta Satelit Interaktif & Diagram Komposisi Lahan**: Peta Leaflet dengan citra satelit murni (Esri World Imagery & OpenStreetMap, tanpa garis batas wilayah) terpusat di `-7.8643719, 112.55902414` (zoom 14) tersinkronisasi dengan diagram lingkaran Recharts v3 (`Pemukiman 5%`, `Hutan Rimbun 40%`, `Hutan Terbuka 7%`, `Hutan Gundul 3%`, `Lahan Pertanian & Lainnya 45%`).
- **Web Push & Tes Notifikasi (2 Detik)**: Pendaftaran Service Worker `public/sw.js` ke Upstash Redis (`sub:{endpoint}`) serta tombol **"Coba Tes Notifikasi (2 Detik)"** melalui `/api/test-notify`.
- **Evaluasi Cron Otomatis**: Jadwal Vercel Hobby `"0 6 * * *"` mengevaluasi `suhu > 35°C & kelembaban < 40%` (*Waspada Kebakaran Hutan*) dan titik panas NASA FIRMS `confidence nominal/high` (*Titik Panas Terdeteksi*).

## Struktur Folder (Next.js App Router Siap Deploy di `vercel-nextjs/`)

```text
vercel-nextjs/
├── app/
│   ├── api/
│   │   ├── cron/
│   │   │   └── route.ts             # Vercel Cron: BMKG + FIRMS → evaluasi → push ke Redis sub:*
│   │   ├── firms/
│   │   │   └── route.ts             # Proxy aman NASA FIRMS CSV (confidence nominal/high)
│   │   ├── subscribe/
│   │   │   └── route.ts             # Simpan/hapus PushSubscription di Upstash Redis (key: sub:{endpoint})
│   │   └── test-notify/
│   │       └── route.ts             # Simulasi Web Push asli dengan delay 2000ms (setTimeout)
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                     # Dashboard mobile-first + fetch realtime BMKG di client
├── components/
│   ├── LandUseMapSection.tsx        # Sinkronisasi Peta Leaflet (dynamic ssr: false) & Recharts v3
│   └── MapComponent.tsx             # Peta satelit Esri World Imagery + marker pusat (client-only)
├── lib/
│   ├── land-use.ts                  # Data statis tutupan lahan & koordinat pusat (SSR-safe)
│   ├── redis.ts                     # Koneksi @upstash/redis via Redis.fromEnv() (UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN)
│   └── wildfire.ts                  # Parser BMKG, parser CSV FIRMS, & evaluasi risiko
├── public/
│   ├── icon.svg
│   └── sw.js                        # Service Worker: event push & notificationclick → '/'
├── next.config.mjs
├── package.json                     # dependencies: web-push, @upstash/redis, next, tailwindcss, leaflet, react-leaflet, recharts (^3.11.2)
├── postcss.config.mjs
├── tsconfig.json
└── vercel.json                      # Cron schedule: "0 6 * * *"
```

## Langkah Deployment ke Vercel

*(VAPID key `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` serta Upstash Redis `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` diasumsikan sudah tersedia/terinjeksi di project Vercel Anda.)*

1. **Deploy ke Vercel dari GitHub**:
   Push repositori ke GitHub lalu import ke dashboard Vercel. Jika menggunakan struktur monorepo ini, atur **Root Directory** ke `vercel-nextjs` pada pengaturan project Vercel.

2. **Atur Environment Variable Tambahan** (**Settings → Environment Variables**):
   - `NASA_FIRMS_MAP_KEY` — MAP_KEY gratis dari NASA FIRMS
   - `CRON_SECRET` — Token rahasia untuk mengamankan endpoint `/api/cron`
   - Pastikan `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN` aktif dari integrasi Upstash Redis.

3. **Deploy Ulang**:
   Lakukan **Redeploy** pada deployment terbaru di dashboard Vercel agar seluruh environment variable berlaku pada Serverless Function dan Vercel Cron.
