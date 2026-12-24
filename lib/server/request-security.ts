import { NextResponse } from 'next/server';
import { getDB } from './db';

export function rejectCrossOrigin(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin || origin !== new URL(req.url).origin) {
    return NextResponse.json({ error: 'درخواست کی تصدیق نہیں ہو سکی۔ صفحہ دوبارہ کھولیں۔' }, { status: 403 });
  }
  return null;
}

export async function rateLimit(req: Request, scope: string, identity: string, limit: number, windowSeconds = 900) {
  const db = await getDB();
  const ip = req.headers.get('cf-connecting-ip') || 'unknown';
  const raw = `${scope}:${ip}:${identity.toLowerCase().slice(0, 254)}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const key = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
  const now = Math.floor(Date.now() / 1000);
  const row = await db.prepare(`INSERT INTO auth_rate_limits(rate_key, window_started, attempts)
    VALUES(?,?,1) ON CONFLICT(rate_key) DO UPDATE SET
    attempts=CASE WHEN auth_rate_limits.window_started <= ? THEN 1 ELSE auth_rate_limits.attempts+1 END,
    window_started=CASE WHEN auth_rate_limits.window_started <= ? THEN excluded.window_started ELSE auth_rate_limits.window_started END
    RETURNING attempts`).bind(key, now, now - windowSeconds, now - windowSeconds).first<{ attempts: number }>();
  return (row?.attempts ?? limit + 1) <= limit;
}
