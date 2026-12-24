import { getCloudflareContext } from '@opennextjs/cloudflare';

export interface Env { DB: D1Database; SESSION_SECRET: string; }
export async function getDB(): Promise<D1Database> {
  const { env } = await getCloudflareContext();
  if (!env.DB) throw new Error('Database binding DB is missing');
  return env.DB as D1Database;
}
export async function getSecret(): Promise<string> {
  const { env } = await getCloudflareContext();
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) throw new Error('SESSION_SECRET must be set to 32+ characters');
  return env.SESSION_SECRET;
}
