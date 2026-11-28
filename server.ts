import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { PushSubscription } from 'web-push';
import { Redis } from '@upstash/redis';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as typeof import('web-push');
import {
  GIRIPURNO_CONFIG,
  evaluateWildfireRisk,
  parseBmkgPayload,
  parseFirmsCsv,
  type FirmsHotspot,
} from './src/lib/wildfire.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

// Initialize VAPID credentials from environment or ephemeral dev keys for preview
const envVapidPublic = process.env.VAPID_PUBLIC_KEY?.trim();
const envVapidPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
const vapidSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:siaga@giripurno.desa.id';

const activeVapid =
  envVapidPublic && envVapidPrivate
    ? { publicKey: envVapidPublic, privateKey: envVapidPrivate, isEphemeral: false }
    : { ...webpush.generateVAPIDKeys(), isEphemeral: true };

webpush.setVapidDetails(vapidSubject, activeVapid.publicKey, activeVapid.privateKey);

// Initialize Upstash Redis (Vercel KV compatible) with in-memory fallback for preview
const redisUrl =
  process.env.KV_REST_API_URL?.trim() || process.env.UPSTASH_REDIS_REST_URL?.trim();
const redisToken =
  process.env.KV_REST_API_TOKEN?.trim() || process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

const redis =
  redisUrl && redisToken
    ? new Redis({ url: redisUrl, token: redisToken })
    : null;

const memorySubscriptions = new Map<string, PushSubscription>();

function isValidPushSubscription(input: unknown): input is PushSubscription {
  if (!input || typeof input !== 'object') return false;
  const sub = input as Partial<PushSubscription>;
  if (typeof sub.endpoint !== 'string' || !sub.endpoint) return false;
  try {
    const parsedUrl = new URL(sub.endpoint);
    if (parsedUrl.protocol !== 'https:') return false;
  } catch {
    return false;
  }
  if (!sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') {
    return false;
  }
  return sub.keys.p256dh.length > 0 && sub.keys.auth.length > 0;
}

async function saveSubscription(sub: PushSubscription): Promise<void> {
  const key = `sub:${sub.endpoint}`;
  if (redis) {
    await redis.set(key, sub);
  } else {
    memorySubscriptions.set(key, sub);
  }
}

async function deleteSubscription(endpoint: string): Promise<void> {
  const key = `sub:${endpoint}`;
  if (redis) {
    await redis.del(key);
  } else {
    memorySubscriptions.delete(key);
  }
}

async function getSubscription(endpoint: string): Promise<PushSubscription | null> {
  const key = `sub:${endpoint}`;
  if (redis) {
    const item = await redis.get<PushSubscription>(key);
    return item ?? null;
  }
  return memorySubscriptions.get(key) ?? null;
}

async function getAllSubscriptions(): Promise<PushSubscription[]> {
  if (redis) {
    const keys = await redis.keys('sub:*');
    if (!keys || keys.length === 0) return [];
    const values = await redis.mget<Array<PushSubscription | null>>(...keys);
    return values.filter((v): v is PushSubscription => Boolean(v && v.endpoint));
  }
  return Array.from(memorySubscriptions.values());
}

async function fetchFirmsHotspots(): Promise<{
  configured: boolean;
  hotspots: FirmsHotspot[];
  error?: string;
}> {
  const mapKey = process.env.NASA_FIRMS_MAP_KEY?.trim();
  if (!mapKey) {
    return { configured: false, hotspots: [] };
  }

  const firmsUrl = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(
    mapKey
  )}/VIIRS_SNPP_NRT/${GIRIPURNO_CONFIG.bbox}/1`;

  const response = await fetch(firmsUrl, {
    headers: { Accept: 'text/csv' },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`NASA FIRMS HTTP ${response.status}`);
  }

  const csvText = await response.text();
  if (csvText.toLowerCase().includes('invalid map_key')) {
    throw new Error('NASA FIRMS MAP_KEY tidak valid.');
  }

  return {
    configured: true,
    hotspots: parseFirmsCsv(csvText),
  };
}

function safeCompareSecret(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: redis ? 'upstash-redis' : 'memory',
      firmsConfigured: Boolean(process.env.NASA_FIRMS_MAP_KEY?.trim()),
      vapidConfigured: !activeVapid.isEphemeral,
    });
  });

  app.get('/api/vapid-public-key', (_req, res) => {
    res.json({
      publicKey: activeVapid.publicKey,
      isEphemeral: activeVapid.isEphemeral,
    });
  });

  app.get('/api/bmkg', async (_req, res) => {
    try {
      const response = await fetch(GIRIPURNO_CONFIG.bmkgUrl, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        return res.status(response.status).json({
          error: `Gagal mengambil data BMKG (HTTP ${response.status}).`,
        });
      }
      const data = await response.json();
      return res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghubungi BMKG.';
      return res.status(502).json({ error: message });
    }
  });

  app.get('/api/firms', async (_req, res) => {
    try {
      const result = await fetchFirmsHotspots();
      return res.json({
        configured: result.configured,
        hotspots: result.hotspots,
        checkedAt: new Date().toISOString(),
        bbox: GIRIPURNO_CONFIG.bbox,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mengambil data NASA FIRMS.';
      return res.status(502).json({
        configured: true,
        hotspots: [],
        checkedAt: new Date().toISOString(),
        bbox: GIRIPURNO_CONFIG.bbox,
        error: message,
      });
    }
  });

  app.post('/api/subscribe', async (req, res) => {
    const subscription = req.body?.subscription ?? req.body;
    if (!isValidPushSubscription(subscription)) {
      return res.status(400).json({ error: 'Payload PushSubscription tidak valid.' });
    }

    try {
      await saveSubscription(subscription);
      return res.status(201).json({
        ok: true,
        key: `sub:${subscription.endpoint}`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan subscription.';
      return res.status(500).json({ error: message });
    }
  });

  app.delete('/api/subscribe', async (req, res) => {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    if (!endpoint) {
      return res.status(400).json({ error: 'Endpoint diperlukan.' });
    }
    try {
      await deleteSubscription(endpoint);
      return res.json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus subscription.';
      return res.status(500).json({ error: message });
    }
  });

  const handleTestNotify = async (req: express.Request, res: express.Response) => {
    const bodySubscription = req.body?.subscription;
    const endpoint =
      typeof req.body?.endpoint === 'string'
        ? req.body.endpoint
        : typeof bodySubscription?.endpoint === 'string'
          ? bodySubscription.endpoint
          : '';

    if (!endpoint) {
      return res.status(400).json({ error: 'Endpoint subscription diperlukan.' });
    }

    try {
      let targetSub = await getSubscription(endpoint);
      if (!targetSub && isValidPushSubscription(bodySubscription)) {
        await saveSubscription(bodySubscription);
        targetSub = bodySubscription;
      }

      if (!targetSub) {
        return res.status(404).json({ error: 'Subscription tidak ditemukan di server.' });
      }

      await new Promise((resolve) => setTimeout(resolve, 2000));

      await webpush.sendNotification(
        targetSub,
        JSON.stringify({
          title: '✅ Tes Berhasil!',
          body: 'Sistem peringatan Giripurno Siaga aktif. Notifikasi akan muncul seperti ini jika ada bahaya kebakaran.',
          icon: '/icon.svg',
          data: { url: '/' },
        })
      );

      return res.json({ ok: true });
    } catch (err) {
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await deleteSubscription(endpoint);
      }
      const message = err instanceof Error ? err.message : 'Gagal mengirim notifikasi uji coba.';
      return res.status(500).json({ error: message });
    }
  };

  app.post('/api/test-notify', handleTestNotify);
  app.post('/api/test-push', handleTestNotify);

  const handleCron = async (req: express.Request, res: express.Response) => {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (cronSecret) {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      if (!token || !safeCompareSecret(token, cronSecret)) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
    }

    try {
      const bmkgRes = await fetch(GIRIPURNO_CONFIG.bmkgUrl, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      });
      if (!bmkgRes.ok) {
        throw new Error(`BMKG HTTP ${bmkgRes.status}`);
      }
      const bmkgParsed = parseBmkgPayload(await bmkgRes.json());
      const firmsResult = await fetchFirmsHotspots();

      const risk = evaluateWildfireRisk(bmkgParsed.current, firmsResult.hotspots);
      const shouldNotify = risk.weatherTrigger || risk.hotspotTrigger;

      let sentCount = 0;
      let removedCount = 0;

      if (shouldNotify) {
        const title = risk.hotspotTrigger
          ? 'Titik Panas Terdeteksi — Giripurno'
          : 'Waspada Kebakaran Hutan — Giripurno';

        const bodyParts: string[] = [];
        if (risk.hotspotTrigger) {
          bodyParts.push(
            `${firmsResult.hotspots.length} titik panas (confidence ≥ nominal) terdeteksi di sekitar Giripurno/Bumiaji.`
          );
        }
        if (risk.weatherTrigger) {
          bodyParts.push(
            `Suhu ${bmkgParsed.current.t}°C dan kelembaban ${bmkgParsed.current.hu}% (ambang rawan kebakaran).`
          );
        }

        const payload = JSON.stringify({
          title,
          body: bodyParts.join(' '),
          icon: '/icon.svg',
          data: { url: '/' },
        });

        const subscriptions = await getAllSubscriptions();
        await Promise.all(
          subscriptions.map(async (sub) => {
            try {
              await webpush.sendNotification(sub, payload);
              sentCount += 1;
            } catch (err) {
              const statusCode = (err as { statusCode?: number })?.statusCode;
              if (statusCode === 404 || statusCode === 410) {
                await deleteSubscription(sub.endpoint);
                removedCount += 1;
              }
            }
          })
        );
      }

      return res.json({
        ok: true,
        evaluatedAt: new Date().toISOString(),
        weather: {
          t: bmkgParsed.current.t,
          hu: bmkgParsed.current.hu,
          ws: bmkgParsed.current.ws,
        },
        hotspotsDetected: firmsResult.hotspots.length,
        triggered: shouldNotify,
        riskLevel: risk.level,
        sentCount,
        removedCount,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Cron evaluation failed.';
      return res.status(500).json({ error: message });
    }
  };

  app.get('/api/cron', handleCron);
  app.post('/api/cron', handleCron);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return res.status(404).send('Build not found');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Siaga Karhutla Giripurno server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
