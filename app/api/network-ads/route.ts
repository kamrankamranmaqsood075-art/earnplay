import { NextResponse } from 'next/server';
import { getDB } from '@/lib/server/db';
export const runtime='edge';

// Public configuration only. Raw scripts are never returned to the browser.
export async function GET(req:Request){
 const placement=new URL(req.url).searchParams.get('placement')||'';
 if(!/^[a-zA-Z0-9_-]{3,80}$/.test(placement))return NextResponse.json({units:[]});
 const db=await getDB();
 const result=await db.prepare(`SELECT id,provider,name,placement_key,script_url,publisher_id,ad_slot,image_url,destination_url
 FROM network_ad_units WHERE placement_key=? AND enabled=1 ORDER BY created_at DESC LIMIT 5`).bind(placement).all();
 return NextResponse.json({units:result.results||[]},{headers:{'Cache-Control':'public, max-age=60'}});
}
