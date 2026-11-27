import { createClient } from '@vercel/kv';

export function getKvClient() {
  const url = process.env.KV_REST_API_URL?.trim();
  const token = process.env.KV_REST_API_TOKEN?.trim();

  if (!url || !token) {
    throw new Error('Environment variable KV_REST_API_URL dan KV_REST_API_TOKEN belum tersedia.');
  }

  return createClient({ url, token });
}
