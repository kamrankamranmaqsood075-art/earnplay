'use client';

import { useEffect, useState, type FormEvent } from 'react';
type Unit={id:string;provider:string;name:string;placement_key:string;script_url:string;publisher_id:string;ad_slot:string;image_url:string;destination_url:string;enabled:number};
type ApiResponse={units?:Unit[];error?:string;ok?:boolean};
const input={display:'block',width:'100%',padding:10,border:'1px solid #d0d5dd',borderRadius:8,margin:'5px 0 12px'} as const;
const button={padding:'9px 13px',border:0,borderRadius:8,background:'#175cd3',color:'#fff',marginRight:8} as const;
const blank={id:'',provider:'banner',name:'',placementKey:'site-sidebar',scriptUrl:'',publisherId:'',adSlot:'',imageUrl:'',destinationUrl:''};
export default function NetworkAdsPage(){
 const [units,setUnits]=useState<Unit[]>([]),[form,setForm]=useState(blank),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function load(){const r=await fetch('/api/admin/ad-networks',{cache:'no-store'});const d=await r.json() as ApiResponse;if(!r.ok)throw new Error(d.error||'Could not load ad units.');setUnits(d.units||[]);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function act(payload:Record<string,unknown>){setBusy(true);setError('');setMessage('');try{const r=await fetch('/api/admin/ad-networks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const d=await r.json() as ApiResponse;if(!r.ok)throw new Error(d.error||'Action failed.');setMessage('Saved.');await load();}catch(e){setError(e instanceof Error?e.message:'Action failed.');}finally{setBusy(false);}}
 function save(e:FormEvent){e.preventDefault();act({action:'save',...form});}
 return <main style={{maxWidth:900,margin:'24px auto',padding:16,fontFamily:'Arial,sans-serif',color:'#182230'}}>
 <h1>Ad Network Manager</h1>
 <p>Manage ordinary third-party network ad units separately from sponsored reward campaigns. These units do not earn users rewards. Do not encourage clicks or use incentivized traffic with ordinary network ads.</p>
 {error&&<p role="alert" style={{color:'#b42318'}}>{error}</p>}{message&&<p role="status" style={{color:'#067647'}}>{message}</p>}
 <section style={{padding:16,border:'1px solid #d0d5dd',borderRadius:12,marginBottom:20}}>
 <h2>Add or edit an ad unit</h2>
 <form onSubmit={save}>
 <label>Unit ID</label><input required style={input} value={form.id} onChange={e=>setForm({...form,id:e.target.value})} placeholder="sidebar-ad-01"/>
 <label>Provider</label><select style={input} value={form.provider} onChange={e=>setForm({...form,provider:e.target.value})}><option value="banner">Banner</option><option value="adsense">Google AdSense</option><option value="adsterra">Adsterra</option></select>
 <label>Display name</label><input required style={input} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/>
 <label>Placement key</label><input required style={input} value={form.placementKey} onChange={e=>setForm({...form,placementKey:e.target.value})} placeholder="site-sidebar"/>
 {form.provider==='adsense'&&<><label>Publisher ID (ca-pub-…)</label><input required style={input} value={form.publisherId} onChange={e=>setForm({...form,publisherId:e.target.value})}/><label>Ad slot ID</label><input required style={input} value={form.adSlot} onChange={e=>setForm({...form,adSlot:e.target.value})}/><p>Only the official AdSense loader URL is supported. Do not reward impressions or clicks.</p></>}
 {form.provider==='adsterra'&&<><label>Adsterra JavaScript URL</label><input required type="url" style={input} value={form.scriptUrl} onChange={e=>setForm({...form,scriptUrl:e.target.value})} placeholder="HTTPS URL from your Adsterra publisher dashboard"/><p>Only HTTPS scripts from approved Adsterra delivery hosts are accepted. Paste the script URL only, not an arbitrary HTML/JavaScript snippet.</p></>}
 {form.provider==='banner'&&<><label>Banner image URL (HTTPS)</label><input required type="url" style={input} value={form.imageUrl} onChange={e=>setForm({...form,imageUrl:e.target.value})}/><label>Destination URL (HTTPS)</label><input required type="url" style={input} value={form.destinationUrl} onChange={e=>setForm({...form,destinationUrl:e.target.value})}/></>}
 <button disabled={busy} style={button}>Save ad unit (disabled by default)</button><button type="button" disabled={busy} style={{...button,background:'#475467'}} onClick={()=>setForm(blank)}>Clear</button>
 </form></section>
 <section style={{padding:16,border:'1px solid #d0d5dd',borderRadius:12}}>
 <h2>Saved ad units</h2>
 {units.length===0?<p>No network ad units have been added.</p>:units.map(u=><div key={u.id} style={{padding:'12px 0',borderTop:'1px solid #eaecf0'}}>
 <strong>{u.name}</strong> · {u.provider} · {u.placement_key} · {u.enabled?'Enabled':'Disabled'}
 <div style={{marginTop:8}}><button style={button} disabled={busy} onClick={()=>act({action:'toggle',id:u.id,enabled:!u.enabled})}>{u.enabled?'Disable':'Enable'}</button><button style={{...button,background:'#475467'}} disabled={busy} onClick={()=>setForm({id:u.id,provider:u.provider,name:u.name,placementKey:u.placement_key,scriptUrl:u.script_url,publisherId:u.publisher_id,adSlot:u.ad_slot,imageUrl:u.image_url,destinationUrl:u.destination_url})}>Edit</button><button style={{...button,background:'#b42318'}} disabled={busy} onClick={()=>{if(confirm('Delete this ad unit?'))act({action:'delete',id:u.id});}}>Delete</button></div>
 </div>)}
 </section>
 <p style={{fontSize:12,color:'#667085'}}>Saved units remain disabled until explicitly enabled. The current site still needs approved page placements and provider-specific verification before live delivery. Raw inline scripts are never accepted.</p>
 </main>;
}
