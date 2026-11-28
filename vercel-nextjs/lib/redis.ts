import { Redis } from '@upstash/redis';

export function getRedisClient(): Redis {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    throw new Error(
      'Environment variable UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN belum tersedia.'
    );
  }

  return Redis.fromEnv();
}
