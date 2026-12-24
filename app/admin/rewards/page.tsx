'use client';

import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';

type Pool = { id:string; name:string; total_funded_pkr:number; remaining_pkr:number; enabled:number };
type Plan = { id:string; name:string; price_pkr:number; daily_view_limit:number; reward_per_view_pkr:number; timer_seconds:number; duration_days:number; reward_pool_id:string; enabled:number };
type Ad = { id:string; title:string; description:string; image_url:string; destination_url:string; placement_key:string; enabled:number };
type Placement = { plan_id:string; ad_id:string };

const inputStyle: CSSProperties = { width:'100%',padding:10,border:'1px solid #d0d5dd',borderRadius:8,margin:'5px 0 12px' };
const buttonStyle: CSSProperties = { padding:'9px 13px',border:0,borderRadius:8,background:'#175cd3',color:'#fff',cursor:'pointer',marginRight:8 };
const money=(v:number)=>new Intl.NumberFormat('en-PK',{style:'currency',currency:'PKR',maximumFractionDigits:0}).format(v||0);

export default function AdminRewardsPage(){
  const [pools,setPools]=useState<Pool[]>([]),[plans,setPlans]=useState<Plan[]>([]),[ads,setAds]=useState<Ad[]>([]),[placements,setPlacements]=useState<Placement[]>([]);
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [pool,setPool]=useState({id:'',name:''});
  const [plan,setPlan]=useState({id:'',name:'',pricePkr:'200',dailyViewLimit:'1',rewardPerViewPkr:'1',timerSeconds:'30',durationDays:'20',rewardPoolId:''});
  const [ad,setAd]=useState({id:'',title:'',description:'',imageUrl:'',destinationUrl:'',placementKey:'reward-feed'});
  const [funding,setFunding]=useState({poolId:'',sponsorName:'',receiptReference:'',amountPkr:'',receivedAt:new Date().toISOString().slice(0,10),notes:''});

  async function load(){
    const res=await fetch('/api/admin/rewards/manage',{cache:'no-store'});
    const data=await res.json() as any;
    if(!res.ok)throw new Error(data.error||'Could not load admin settings.');
    setPools(data.pools||[]);setPlans(data.plans||[]);setAds(data.ads||[]);setPlacements(data.placements||[]);
    if(!plan.rewardPoolId && data.pools?.[0])setPlan(p=>({...p,rewardPoolId:data.pools[0].id}));
  }
  useEffect(()=>{load().catch(e=>setError(e.message));},[]);

  async function recordFunding(e:FormEvent){
    e.preventDefault();setBusy(true);setError('');setMessage('');
    try{
      const res=await fetch('/api/admin/rewards/funding',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...funding,amountPkr:Number(funding.amountPkr),receivedAt:new Date(funding.receivedAt+'T12:00:00Z').toISOString()})});
      const data=await res.json() as any;if(!res.ok)throw new Error(data.error||'Could not record sponsor funding.');
      setMessage('Verified sponsor funding recorded.');setFunding(f=>({...f,receiptReference:'',amountPkr:'',notes:''}));await load();
    }catch(e){setError(e instanceof Error?e.message:'Could not record sponsor funding.');}
    finally{setBusy(false);}
  }

  async function act(payload:Record<string,unknown>){
    setBusy(true);setError('');setMessage('');
    try{
      const res=await fetch('/api/admin/rewards/manage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const data=await res.json() as any;if(!res.ok)throw new Error(data.error||'Action failed.');
      setMessage('Saved successfully.');await load();
    }catch(e){setError(e instanceof Error?e.message:'Action failed.');}
    finally{setBusy(false);}
  }

  return <main style={{maxWidth:1050,margin:'24px auto',padding:16,fontFamily:'Arial,sans-serif',color:'#182230'}}>
    <h1>EarnPlay Admin — Sponsored Rewards</h1>
    <p>Configure reward pools, plans, sponsored ads and placements. Reward pools can only be enabled when verified sponsor funds are available.</p>
    {error&&<p role="alert" style={{color:'#b42318'}}>{error}</p>}
    {message&&<p role="status" style={{color:'#067647'}}>{message}</p>}
    <section style={{padding:16,border:'1px solid #d0d5dd',borderRadius:12,marginBottom:18}}>
      <h2>Sponsor reward pools</h2>
      <p>Pool balances are increased only by the separate sponsor-revenue receipt endpoint after funds are independently verified. Never enter user deposits or plan payments as sponsor revenue.</p>
      <form onSubmit={e=>{e.preventDefault();act({action:'save_pool',...pool});}}>
        <label>Pool ID</label><input required value={pool.id} onChange={e=>setPool({...pool,id:e.target.value})} style={inputStyle} placeholder="main-sponsor-pool"/>
        <label>Pool name</label><input required value={pool.name} onChange={e=>setPool({...pool,name:e.target.value})} style={inputStyle} placeholder="Verified sponsor revenue"/>
        <button disabled={busy} style={buttonStyle}>Save pool</button>
      </form>
      {pools.map(p=><div key={p.id} style={{padding:'10px 0',borderTop:'1px solid #eaecf0'}}>
        <strong>{p.name}</strong> ({p.id}) — {money(p.remaining_pkr)} available / {money(p.total_funded_pkr)} funded
        <button disabled={busy||(!p.enabled&&p.remaining_pkr<=0)} style={buttonStyle} onClick={()=>act({action:'toggle_pool',id:p.id,enabled:!p.enabled})}>{p.enabled?'Disable':'Enable'}</button>
      </div>)}
    </section>

    <section style={{padding:16,border:'1px solid #d0d5dd',borderRadius:12,marginBottom:18}}>
      <h2>Record received sponsor advertising revenue</h2>
      <p>Only record cleared sponsor payments after independently checking the receipt. User deposits and plan/subscription payments are not eligible.</p>
      <form onSubmit={recordFunding}>
        <label>Reward pool</label><select required style={inputStyle} value={funding.poolId} onChange={e=>setFunding({...funding,poolId:e.target.value})}><option value="">Select pool</option>{pools.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <label>Sponsor name</label><input required style={inputStyle} value={funding.sponsorName} onChange={e=>setFunding({...funding,sponsorName:e.target.value})}/>
        <label>Unique receipt / bank reference</label><input required style={inputStyle} value={funding.receiptReference} onChange={e=>setFunding({...funding,receiptReference:e.target.value})}/>
        <label>Amount received (PKR)</label><input required type="number" min="1" style={inputStyle} value={funding.amountPkr} onChange={e=>setFunding({...funding,amountPkr:e.target.value})}/>
        <label>Date received</label><input required type="date" style={inputStyle} value={funding.receivedAt} onChange={e=>setFunding({...funding,receivedAt:e.target.value})}/>
        <label>Notes</label><textarea style={inputStyle} value={funding.notes} onChange={e=>setFunding({...funding,notes:e.target.value})}/>
        <button disabled={busy||!pools.length} style={buttonStyle}>Record verified sponsor funds</button>
      </form>
    </section>

    <section style={{padding:16,border:'1px solid #d0d5dd',borderRadius:12,marginBottom:18}}>
      <h2>Plan settings</h2>
      <p>Plan price is a service price. Reward rates are independently configurable and must be supported by verified sponsor funding; do not promise a return based on plan price.</p>
      <form onSubmit={e=>{e.preventDefault();act({action:'save_plan',...plan,pricePkr:Number(plan.pricePkr),dailyViewLimit:Number(plan.dailyViewLimit),rewardPerViewPkr:Number(plan.rewardPerViewPkr),timerSeconds:Number(plan.timerSeconds),durationDays:Number(plan.durationDays)});}}>
        <label>Plan ID</label><input required style={inputStyle} value={plan.id} onChange={e=>setPlan({...plan,id:e.target.value})} placeholder="tier-200"/>
        <label>Plan name</label><input required style={inputStyle} value={plan.name} onChange={e=>setPlan({...plan,name:e.target.value})}/>
        <label>Plan price (PKR)</label><input required type="number" min="0" style={inputStyle} value={plan.pricePkr} onChange={e=>setPlan({...plan,pricePkr:e.target.value})}/>
        <label>Daily sponsored ad views</label><input required type="number" min="1" max="500" style={inputStyle} value={plan.dailyViewLimit} onChange={e=>setPlan({...plan,dailyViewLimit:e.target.value})}/>
        <label>Reward per eligible view (PKR)</label><input required type="number" min="1" style={inputStyle} value={plan.rewardPerViewPkr} onChange={e=>setPlan({...plan,rewardPerViewPkr:e.target.value})}/>
        <label>Viewing timer (seconds)</label><input required type="number" min="5" max="3600" style={inputStyle} value={plan.timerSeconds} onChange={e=>setPlan({...plan,timerSeconds:e.target.value})}/>
        <label>Duration (days)</label><input required type="number" min="1" max="365" style={inputStyle} value={plan.durationDays} onChange={e=>setPlan({...plan,durationDays:e.target.value})}/>
        <label>Sponsor pool</label><select required style={inputStyle} value={plan.rewardPoolId} onChange={e=>setPlan({...plan,rewardPoolId:e.target.value})}><option value="">Select pool</option>{pools.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <button disabled={busy||!pools.length} style={buttonStyle}>Save plan (disabled until enabled)</button>
      </form>
      {plans.map(p=><div key={p.id} style={{padding:'10px 0',borderTop:'1px solid #eaecf0'}}>
        <strong>{p.name}</strong> — {money(p.price_pkr)} · {p.daily_view_limit} views/day · {money(p.reward_per_view_pkr)}/eligible view · {p.duration_days} days
        <button disabled={busy||(!p.enabled&&(!p.reward_pool_id||!pools.some(x=>x.id===p.reward_pool_id&&x.enabled&&x.remaining_pkr>0)||!ads.some(ad=>ad.enabled&&placements.some(x=>x.plan_id===p.id&&x.ad_id===ad.id))))} style={buttonStyle} onClick={()=>act({action:'toggle_plan',id:p.id,enabled:!p.enabled})}>{p.enabled?'Disable':'Enable'}</button>
        <button disabled={busy} style={{...buttonStyle,background:'#475467'}} onClick={()=>setPlan({id:p.id,name:p.name,pricePkr:String(p.price_pkr),dailyViewLimit:String(p.daily_view_limit),rewardPerViewPkr:String(p.reward_per_view_pkr),timerSeconds:String(p.timer_seconds),durationDays:String(p.duration_days),rewardPoolId:p.reward_pool_id})}>Edit</button>
      </div>)}
    </section>

    <section style={{padding:16,border:'1px solid #d0d5dd',borderRadius:12,marginBottom:18}}>
      <h2>Sponsored ads</h2>
      <form onSubmit={e=>{e.preventDefault();act({action:'save_ad',...ad});}}>
        <label>Ad ID</label><input required style={inputStyle} value={ad.id} onChange={e=>setAd({...ad,id:e.target.value})} placeholder="sponsor-campaign-01"/>
        <label>Title</label><input required style={inputStyle} value={ad.title} onChange={e=>setAd({...ad,title:e.target.value})}/>
        <label>Description</label><textarea style={inputStyle} value={ad.description} onChange={e=>setAd({...ad,description:e.target.value})}/>
        <label>Image URL (HTTPS)</label><input style={inputStyle} value={ad.imageUrl} onChange={e=>setAd({...ad,imageUrl:e.target.value})}/>
        <label>Destination URL (HTTPS)</label><input style={inputStyle} value={ad.destinationUrl} onChange={e=>setAd({...ad,destinationUrl:e.target.value})}/>
        <label>Placement key</label><input style={inputStyle} value={ad.placementKey} onChange={e=>setAd({...ad,placementKey:e.target.value})}/>
        <button disabled={busy} style={buttonStyle}>Save ad (disabled until enabled)</button>
      </form>
      {ads.map(a=><div key={a.id} style={{padding:'10px 0',borderTop:'1px solid #eaecf0'}}>
        <strong>{a.title}</strong> ({a.id})
        <button disabled={busy} style={buttonStyle} onClick={()=>act({action:'toggle_ad',id:a.id,enabled:!a.enabled})}>{a.enabled?'Disable':'Enable'}</button>
        <button disabled={busy} style={{...buttonStyle,background:'#475467'}} onClick={()=>setAd({id:a.id,title:a.title,description:a.description,imageUrl:a.image_url,destinationUrl:a.destination_url,placementKey:a.placement_key})}>Edit</button>
        <div style={{marginTop:8}}>
          Assign to plan: <select id={'plan-'+a.id} defaultValue=""><option value="">Select plan</option>{plans.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <button disabled={busy} style={buttonStyle} onClick={()=>{const el=document.getElementById('plan-'+a.id) as HTMLSelectElement|null;if(el?.value)act({action:'assign_ad',planId:el.value,adId:a.id});}}>Assign</button>
        </div>
        <p style={{fontSize:12,color:'#667085'}}>Assigned plans: {placements.filter(x=>x.ad_id===a.id).map(x=>plans.find(p=>p.id===x.plan_id)?.name||x.plan_id).join(', ')||'none'}</p>
      </div>)}
    </section>
    <p style={{fontSize:12,color:'#667085'}}>This page manages sponsored reward configuration only. Keep payment and reward switches disabled until legal/provider approvals, production migration, security review and tests are complete.</p>
  </main>;
}
