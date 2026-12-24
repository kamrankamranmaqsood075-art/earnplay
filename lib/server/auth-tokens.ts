import { getDB } from './db';
export async function createAuthToken(userId: string, purpose: 'verify_email'|'password_reset', ttlSeconds: number) {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
  const db = await getDB();
  await db.prepare("UPDATE auth_email_tokens SET used_at=CURRENT_TIMESTAMP WHERE user_id=? AND purpose=? AND used_at IS NULL").bind(userId,purpose).run();
  await db.prepare('INSERT INTO auth_email_tokens(id,user_id,token_hash,purpose,expires_at) VALUES(?,?,?,?,?)')
    .bind(crypto.randomUUID(),userId,tokenHash,purpose,Math.floor(Date.now()/1000)+ttlSeconds).run();
  return token;
}
export async function findValidAuthToken(token: string, purpose: 'verify_email'|'password_reset') {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
  const db = await getDB();
  return db.prepare("SELECT t.id AS token_id,t.user_id,u.email FROM auth_email_tokens t JOIN users u ON u.id=t.user_id WHERE t.token_hash=? AND t.purpose=? AND t.used_at IS NULL AND t.expires_at>? AND u.status='active'")
    .bind(tokenHash,purpose,Math.floor(Date.now()/1000)).first<{token_id:string;user_id:string;email:string}>();
}
