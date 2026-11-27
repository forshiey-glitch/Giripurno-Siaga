import { Redis } from '@upstash/redis';
import { NextResponse } from 'next/server';
import type { PushSubscription } from 'web-push';

function getRedis() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    throw new Error('Upstash Redis environment variables are missing.');
  }
  return new Redis({ url, token });
}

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

export async function GET() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || '';
  if (!publicKey) {
    return NextResponse.json(
      { error: 'VAPID_PUBLIC_KEY belum dikonfigurasi.' },
      { status: 500 }
    );
  }
  return NextResponse.json({ publicKey });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const subscription = body?.subscription ?? body;

    if (!isValidSubscription(subscription)) {
      return NextResponse.json(
        { error: 'Payload PushSubscription tidak valid.' },
        { status: 400 }
      );
    }

    const redis = getRedis();
    const key = `sub:${subscription.endpoint}`;
    await redis.set(key, subscription);

    return NextResponse.json({ ok: true, key }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menyimpan subscription.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
    if (!endpoint) {
      return NextResponse.json({ error: 'Endpoint diperlukan.' }, { status: 400 });
    }
    const redis = getRedis();
    await redis.del(`sub:${endpoint}`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menghapus subscription.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
