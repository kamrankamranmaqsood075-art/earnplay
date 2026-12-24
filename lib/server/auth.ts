import { cookies } from 'next/headers';
import { getDB, getSecret } from './db';

const COOKIE = 'earnplay_session';
const enc = new TextEncoder();
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = (bytes: Uint8Array) => [...bytes].map(x => x.toString(16).padStart(2,'0')).join('');
function constantTimeEqual(a: string, b: string) {
  const aa = enc.encode(a), bb = enc.encode(b);
  let diff = aa.length ^ bb.length;
  const n = Math.max(aa.length, bb.length);
  for (let i = 0; i < n; i++) diff |= (aa[i] || 0) ^ (bb[i] || 0);
  return diff === 0;
}

export async function hashPassword(password: string, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},key,256);
  return `pbkdf2$310000$${hex(salt)}$${hex(new Uint8Array(bits))}`;
}
export async function verifyPassword(password: string, stored: string) {
  if (typeof stored !== 'string' || typeof password !== 'string') return false;
  const [kind, rounds, saltHex, expected] = stored.split('$');
  if (kind !== 'pbkdf2' || rounds !== '310000' || !/^[a-f0-9]{32}$/i.test(saltHex || '') || !/^[a-f0-9]{64}$/i.test(expected || '')) return false;
  const salt = new Uint8Array((saltHex.match(/.{2}/g) || []).map(x => parseInt(x,16)));
  const actual = (await hashPassword(password,salt)).split('$')[3];
  return constantTimeEqual(actual, expected);
}
async function sign(payload: string) {
  const key = await crypto.subtle.importKey('raw',enc.encode(await getSecret()),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return b64(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(payload))));
}
export async function setSession(user: {id:string;email:string;role:string}) {
  const payload = b64(enc.encode(JSON.stringify({ ...user, exp: Date.now()+1000*60*60*24*7 })));
  const token = `${payload}.${await sign(payload)}`;
  (await cookies()).set(COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:60*60*24*7});
}
export async function clearSession(){(await cookies()).delete(COOKIE)}
export async function currentUser() {
  const token=(await cookies()).get(COOKIE)?.value;
  if(!token)return null;
  const [payload,signature]=token.split('.'); if(!payload||!signature)return null;
  if(!constantTimeEqual(await sign(payload), signature))return null;
  try { const data=JSON.parse(new TextDecoder().decode(unb64(payload))); if(data.exp<Date.now())return null;
    const db=await getDB(); const row=await db.prepare('SELECT id,email,role,status FROM users WHERE id=?').bind(data.id).first<any>();
    if(!row||row.status!=='active')return null; return {id:row.id,email:row.email,role:row.role};
  } catch { return null; }
}
export async function requireAdmin(){const user=await currentUser();return user?.role==='admin'?user:null}
