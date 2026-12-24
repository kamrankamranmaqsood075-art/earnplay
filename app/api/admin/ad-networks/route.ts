import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';

export const runtime = 'edge';
const idPattern = /^[a-zA-Z0-9_-]{3,80}$/;
const safeText = (v: unknown, max = 160) => typeof v === 'string' ? v.trim().slice(0,max) : '';
const adsterraHosts = new Set(['www.highperformanceformat.com','www.profitablecpmrate.com','www.topcreativeformat.com']);

function validHttps(value: string) {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}
function validAdsterraScript(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && adsterraHosts.has(u.hostname) && u.pathname.endsWith('.js');
  } catch { return false; }
}
async function audit(db: any, adminId: string, action: string, id: string, details: unknown) {
  await db.prepare(`INSERT INTO admin_audit_logs(id,admin_user_id,action,entity_type,entity_id,details)
    VALUES(?,?,?,?,?,?)`).bind(crypto.randomUUID(),adminId,action,'network_ad_unit',id,JSON.stringify(details)).run();
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({error:'Admin access required.'},{status:403});
  const db = await getDB();
  const result = await db.prepare('SELECT id,provider,name,placement_key,script_url,publisher_id,ad_slot,image_url,destination_url,enabled,created_at,updated_at FROM network_ad_units ORDER BY created_at DESC').all();
  return NextResponse.json({units:result.results||[]});
}

export async function POST(req: Request) {
  const originError=rejectCrossOrigin(req); if(originError)return originError;
  const admin=await requireAdmin(); if(!admin)return NextResponse.json({error:'Admin access required.'},{status:403});
  if(!await rateLimit(req,'admin-network-ads',admin.id,40,3600))return NextResponse.json({error:'Too many requests.'},{status:429});
  let body:any; try{body=await req.json();}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
  const action=safeText(body.action,30), id=safeText(body.id,80);
  const db=await getDB();
  try {
    if(action==='save') {
      const provider=safeText(body.provider,20), name=safeText(body.name,160), placement=safeText(body.placementKey,80);
      const scriptUrl=safeText(body.scriptUrl,1000), publisherId=safeText(body.publisherId,160), adSlot=safeText(body.adSlot,160);
      const imageUrl=safeText(body.imageUrl,1000), destinationUrl=safeText(body.destinationUrl,1000);
      if(!idPattern.test(id)||!name||!idPattern.test(placement))return NextResponse.json({error:'Enter a valid unit ID, name and placement key.'},{status:400});
      if(provider==='adsense') {
        if(scriptUrl!=='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'||!/^ca-pub-[0-9]{16}$/.test(publisherId)||!adSlot)return NextResponse.json({error:'Use the official AdSense script URL, a valid ca-pub publisher ID and an ad slot ID.'},{status:400});
      } else if(provider==='adsterra') {
        if(!validAdsterraScript(scriptUrl))return NextResponse.json({error:'Adsterra script must be HTTPS JavaScript hosted on an approved Adsterra delivery domain.'},{status:400});
      } else if(provider==='banner') {
        if(!validHttps(imageUrl)||!validHttps(destinationUrl))return NextResponse.json({error:'Banner image and destination must be HTTPS URLs.'},{status:400});
      } else return NextResponse.json({error:'Choose AdSense, Adsterra or banner.'},{status:400});
      await db.prepare(`INSERT INTO network_ad_units(id,provider,name,placement_key,script_url,publisher_id,ad_slot,image_url,destination_url,enabled)
        VALUES(?,?,?,?,?,?,?,?,?,0)
        ON CONFLICT(id) DO UPDATE SET provider=excluded.provider,name=excluded.name,placement_key=excluded.placement_key,
        script_url=excluded.script_url,publisher_id=excluded.publisher_id,ad_slot=excluded.ad_slot,
        image_url=excluded.image_url,destination_url=excluded.destination_url,updated_at=CURRENT_TIMESTAMP`)
        .bind(id,provider,name,placement,scriptUrl,publisherId,adSlot,imageUrl,destinationUrl).run();
      await audit(db,admin.id,'save',id,{provider,name,placement});
      return NextResponse.json({ok:true});
    }
    if(action==='toggle') {
      if(!idPattern.test(id))return NextResponse.json({error:'Valid unit ID required.'},{status:400});
      const enabled=body.enabled===true?1:0;
      const result=await db.prepare('UPDATE network_ad_units SET enabled=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(enabled,id).run();
      if(!result.meta?.changes)return NextResponse.json({error:'Ad unit not found.'},{status:404});
      await audit(db,admin.id,'toggle',id,{enabled:!!enabled});
      return NextResponse.json({ok:true});
    }
    if(action==='delete') {
      if(!idPattern.test(id))return NextResponse.json({error:'Valid unit ID required.'},{status:400});
      const result=await db.prepare('DELETE FROM network_ad_units WHERE id=?').bind(id).run();
      if(!result.meta?.changes)return NextResponse.json({error:'Ad unit not found.'},{status:404});
      await audit(db,admin.id,'delete',id,{});
      return NextResponse.json({ok:true});
    }
    return NextResponse.json({error:'Unsupported action.'},{status:400});
  } catch { return NextResponse.json({error:'Could not save the ad unit. Confirm migration 0011 is applied and the values are valid.'},{status:409}); }
}
