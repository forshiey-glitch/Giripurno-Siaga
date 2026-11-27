import crypto from 'node:crypto';
import { Redis } from '@upstash/redis';
import { NextResponse } from 'next/server';
import webpush, { type PushSubscription } from 'web-push';
import {
  GIRIPURNO_CONFIG,
  evaluateRisk,
  parseBmkgPayload,
  parseFirmsCsv,
  type FirmsHotspot,
} from '@/lib/wildfire';

export const dynamic = 'force-dynamic';

function getRedis() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    throw new Error('Upstash Redis environment variables are missing.');
  }
  return new Redis({ url, token });
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (!token || !safeCompare(token, cronSecret)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const vapidPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const vapidSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:siaga@giripurno.desa.id';

  if (!vapidPublic || !vapidPrivate) {
    return NextResponse.json(
      { error: 'VAPID_PUBLIC_KEY atau VAPID_PRIVATE_KEY belum diatur.' },
      { status: 500 }
    );
  }

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  try {
    // 1. Ambil data BMKG untuk Desa Giripurno (35.79.02.2007)
    const bmkgRes = await fetch(GIRIPURNO_CONFIG.bmkgUrl, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!bmkgRes.ok) {
      throw new Error(`BMKG HTTP ${bmkgRes.status}`);
    }
    const { current } = parseBmkgPayload(await bmkgRes.json());

    // 2. Ambil data titik panas NASA FIRMS
    let hotspots: FirmsHotspot[] = [];
    const firmsKey = process.env.NASA_FIRMS_MAP_KEY?.trim();
    if (firmsKey) {
      const firmsUrl = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(
        firmsKey
      )}/VIIRS_SNPP_NRT/${GIRIPURNO_CONFIG.bbox}/1`;
      const firmsRes = await fetch(firmsUrl, {
        headers: { Accept: 'text/csv' },
        cache: 'no-store',
      });
      if (firmsRes.ok) {
        const csvText = await firmsRes.text();
        if (!csvText.toLowerCase().includes('invalid map_key')) {
          hotspots = parseFirmsCsv(csvText);
        }
      }
    }

    // 3. Evaluasi threshold
    const risk = evaluateRisk(current, hotspots);
    const shouldNotify = risk.weatherTrigger || risk.hotspotTrigger;

    let sentCount = 0;
    let removedCount = 0;

    // 4. Jika berisiko, ambil semua subscription dari Upstash Redis (sub:*) dan kirim push
    if (shouldNotify) {
      const redis = getRedis();
      const keys = await redis.keys('sub:*');

      if (keys.length > 0) {
        const subs = await redis.mget<Array<PushSubscription | null>>(...keys);
        const title = risk.hotspotTrigger
          ? 'Titik Panas Terdeteksi — Giripurno'
          : 'Waspada Kebakaran Hutan — Giripurno';

        const messages: string[] = [];
        if (risk.hotspotTrigger) {
          messages.push(
            `${hotspots.length} titik panas (confidence ≥ nominal) terdeteksi di sekitar Giripurno/Bumiaji.`
          );
        }
        if (risk.weatherTrigger) {
          messages.push(`Suhu ${current.t}°C dan kelembaban ${current.hu}% (rawan kebakaran).`);
        }

        const payload = JSON.stringify({
          title,
          body: messages.join(' '),
          icon: '/icon.svg',
          data: { url: '/' },
        });

        await Promise.all(
          subs
            .filter((s): s is PushSubscription => Boolean(s && s.endpoint))
            .map(async (sub) => {
              try {
                await webpush.sendNotification(sub, payload);
                sentCount += 1;
              } catch (err) {
                const statusCode = (err as { statusCode?: number })?.statusCode;
                if (statusCode === 404 || statusCode === 410) {
                  await redis.del(`sub:${sub.endpoint}`);
                  removedCount += 1;
                }
              }
            })
        );
      }
    }

    return NextResponse.json({
      ok: true,
      evaluatedAt: new Date().toISOString(),
      weather: { t: current.t, hu: current.hu, ws: current.ws },
      hotspotsDetected: hotspots.length,
      triggered: shouldNotify,
      riskLevel: risk.level,
      sentCount,
      removedCount,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menjalankan evaluasi cron.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
