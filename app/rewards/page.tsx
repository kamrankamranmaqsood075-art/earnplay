'use client';

import { useEffect, useState } from 'react';

type Ad = { id:string; title:string; description:string; image_url:string; destination_url:string; placement_key:string };
type Plan = { id:string; name:string; pricePkr:number; dailyAdCount:number; rewardPerViewPkr:number; potentialDailyRewardPkr:number; durationDays:number; timerSeconds:number; poolAvailablePkr:number; poolEnabled:boolean; active:boolean };
type ActivePlan = { id:string; name:string; pricePkr:number; dailyLimit:number; rewardPerViewPkr:number; potentialDailyRewardPkr:number; durationDays:number; timerSeconds:number; poolAvailablePkr:number; poolEnabled:boolean; claimedToday:number };
type Session = { sessionId:string; ad:Ad; rewardPkr:number; claimAfter:number; expiresAt:number };

function money(amount:number) {
  return new Intl.NumberFormat('en-PK',{style:'currency',currency:'PKR',maximumFractionDigits:0}).format(amount||0);
}

export default function RewardsPage() {
  const [plans,setPlans]=useState<Plan[]>([]);
  const [plan,setPlan]=useState<ActivePlan|null>(null);
  const [ads,setAds]=useState<Ad[]>([]);
  const [session,setSession]=useState<Session|null>(null);
  const [seconds,setSeconds]=useState(0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');

  async function load() {
    const [plansRes,adsRes]=await Promise.all([
      fetch('/api/rewards/plans',{cache:'no-store'}),
      fetch('/api/rewards/ads',{cache:'no-store'})
    ]);
    const plansData=await plansRes.json() as any,adsData=await adsRes.json() as any;
    if(!plansRes.ok)throw new Error(plansData.error||'Could not load plans.');
    if(!adsRes.ok)throw new Error(adsData.error||'Could not load rewards.');
    setPlans(plansData.plans||[]);setPlan(adsData.activePlan);setAds(adsData.ads||[]);
  }
  useEffect(()=>{load().catch(e=>setError(e.message));},[]);
  useEffect(()=>{
    if(!session)return;
    const tick=()=>setSeconds(Math.max(0,session.claimAfter-Math.floor(Date.now()/1000)));
    tick();const timer=setInterval(tick,1000);return()=>clearInterval(timer);
  },[session]);

  async function start(adId:string) {
    setBusy(true);setError('');setMessage('');
    try {
      const res=await fetch('/api/rewards/start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({adId})});
      const data=await res.json() as any;if(!res.ok)throw new Error(data.error||'Could not start viewing session.');
      setSession(data);setSeconds(data.timerSeconds);
    } catch(e:any){setError(e.message||'Could not start.');}
    finally{setBusy(false);}
  }
  async function claim() {
    if(!session)return;setBusy(true);setError('');setMessage('');
    try {
      const res=await fetch('/api/rewards/claim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId:session.sessionId})});
      const data=await res.json() as any;if(!res.ok)throw new Error(data.error||'Claim failed.');
      setMessage(`${money(data.amountPkr)} added to your Daily Ad Rewards balance.`);setSession(null);await load();
    } catch(e:any){setError(e.message||'Claim failed.');}
    finally{setBusy(false);}
  }

  return <main style={{maxWidth:900,margin:'28px auto',padding:20,fontFamily:'Arial,sans-serif',color:'#182230'}}>
    <h1>Daily Ad Rewards</h1>
    <p>Compare plans and view potential rewards from eligible sponsored ads.</p>
    {error&&<p role="alert" style={{color:'#b42318'}}>{error}</p>}
    {message&&<p role="status" style={{color:'#067647'}}>{message}</p>}

    <section style={{margin:'24px 0'}}>
      <h2>Choose your plan</h2>
      <p style={{color:'#667085'}}>Potential daily rewards are estimates if all listed ad views are completed and sufficient sponsor funds are available. Actual campaigns and rewards may vary.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(230px,1fr))',gap:14}}>
        {plans.map(item=><article key={item.id} style={{border:item.active?'2px solid #1570ef':'1px solid #d0d5dd',borderRadius:14,padding:16,background:'#fff'}}>
          {item.active&&<p style={{fontSize:12,fontWeight:700,color:'#175cd3'}}>YOUR ACTIVE PLAN</p>}
          <h3>{item.name}</h3>
          <p style={{fontSize:24,fontWeight:700,margin:'8px 0'}}>{money(item.pricePkr)}</p>
          <p style={{color:'#667085',fontSize:13}}>Plan price</p>
          <hr style={{border:0,borderTop:'1px solid #eaecf0',margin:'12px 0'}}/>
          <p><strong>{item.dailyAdCount}</strong> sponsored ad views per day</p>
          <p><strong>{money(item.rewardPerViewPkr)}</strong> potential reward per eligible view</p>
          <p><strong>{money(item.potentialDailyRewardPkr)}</strong> potential daily rewards*</p>
          <p><strong>{item.durationDays}</strong> day plan</p>
          <p><strong>{money(item.potentialDailyRewardPkr * item.durationDays)}</strong> potential total rewards over {item.durationDays} days*</p>
          <p style={{fontSize:12,color:'#667085'}}>Sponsor pool: {item.poolEnabled?money(item.poolAvailablePkr)+' available':'currently unavailable'}</p>
          <p style={{fontSize:12,color:'#667085'}}>*Maximum estimate at the listed per-view rate when all daily views qualify; not guaranteed.</p>
        </article>)}
      </div>
      {plans.length===0&&<p>No plans are currently available.</p>}
    </section>

    {plan&&<section style={{border:'1px solid #d0d5dd',borderRadius:14,padding:18,marginBottom:22}}>
      <h2>Your active plan: {plan.name}</h2>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:12}}>
        <div><strong>{money(plan.pricePkr)}</strong><p>Plan price</p></div>
        <div><strong>{plan.dailyLimit}</strong><p>Daily ad views</p></div>
        <div><strong>{money(plan.potentialDailyRewardPkr)}</strong><p>Potential daily rewards</p></div>
        <div><strong>{plan.durationDays} days</strong><p>Plan duration</p></div>
        <div><strong>{money(plan.potentialDailyRewardPkr * plan.durationDays)}</strong><p>Potential total rewards*</p></div>
        <div><strong>{money(plan.poolAvailablePkr)}</strong><p>Available sponsor pool</p></div>
      </div>
      <p style={{fontSize:13,color:'#667085'}}>Daily rewards depend on eligible sponsored ads, completed view requirements and available sponsor funding. The total is a maximum estimate, not a guaranteed amount.</p>
      <p>Today&apos;s completed rewards: {plan.claimedToday} / {plan.dailyLimit}</p>
    </section>}

    {session&&<section style={{border:'1px solid #12b76a',borderRadius:12,padding:16,marginBottom:20}}>
      <h2>{session.ad.title}</h2>
      {session.ad.image_url&&<img src={session.ad.image_url} alt="" style={{maxWidth:'100%',maxHeight:240,objectFit:'contain'}}/>}
      <p>{session.ad.description}</p>
      {session.ad.destination_url&&<a href={session.ad.destination_url} target="_blank" rel="noopener noreferrer">View sponsor information (optional)</a>}
      <p>{seconds>0?`Keep this sponsored promotion open. Claim available in ${seconds}s.`:'Viewing timer complete. You may claim your reward.'}</p>
      <button disabled={busy||seconds>0} onClick={claim}>Claim Now</button>
    </section>}
    {plan&&plan.poolEnabled&&!session&&<section>
      <h2>Available sponsored placements</h2>
      {ads.length===0&&<p>No sponsored placements are available for this plan right now.</p>}
      {ads.map(ad=><article key={ad.id} style={{border:'1px solid #d0d5dd',borderRadius:12,padding:16,marginBottom:12}}>
        <h3>{ad.title}</h3><p>{ad.description}</p>
        {ad.image_url&&<img src={ad.image_url} alt="" style={{maxWidth:'100%',maxHeight:180,objectFit:'contain'}}/>}
        <button disabled={busy||plan.claimedToday>=plan.dailyLimit||plan.poolAvailablePkr<plan.rewardPerViewPkr} onClick={()=>start(ad.id)}>Start viewing</button>
      </article>)}
    </section>}
    <p style={{fontSize:12,color:'#667085',marginTop:24}}>EarnPlay confirms each reward on the server after eligibility, timer and sponsor-pool checks. Displayed potential amounts are estimates, not guaranteed earnings.</p>
  </main>;
}
