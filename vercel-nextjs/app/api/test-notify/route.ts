import { NextResponse } from 'next/server';
import webpush, { type PushSubscription } from 'web-push';
import { getRedisClient } from '@/lib/redis';

function isValidSubscription(input: unknown): input is PushSubscription {
  if (!input || typeof input !== 'object') return false;
  const sub = input as Partial<PushSubscription>;
  if (typeof sub.endpoint !== 'string' || !sub.endpoint) return false;
  try {
    const parsed = new URL(sub.endpoint);
    if (parsed.protocol !== 'https:') return false;
  } catch {
    return false;
  }
  return Boolean(sub.keys?.p256dh && sub.keys?.auth);
}

export async function POST(request: Request) {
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
    const body = await request.json();
    const bodySubscription = body?.subscription;
    const endpoint =
      typeof body?.endpoint === 'string'
        ? body.endpoint
        : typeof bodySubscription?.endpoint === 'string'
          ? bodySubscription.endpoint
          : '';

    if (!endpoint) {
      return NextResponse.json(
        { error: 'Endpoint subscription diperlukan.' },
        { status: 400 }
      );
    }

    const redis = getRedisClient();
    let targetSub = await redis.get<PushSubscription>(`sub:${endpoint}`);

    if (!targetSub && isValidSubscription(bodySubscription)) {
      await redis.set(`sub:${endpoint}`, bodySubscription);
      targetSub = bodySubscription;
    }

    if (!targetSub) {
      return NextResponse.json(
        { error: 'Subscription tidak ditemukan di Upstash Redis.' },
        { status: 404 }
      );
    }

    // Jeda 2000 ms agar warga dapat meminimalkan browser / beralih ke layar utama HP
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

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal mengirim notifikasi tes.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
