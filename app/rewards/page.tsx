'use client';

import { useEffect, useState } from 'react';

type Ad = { id:string; title:string; description:string; image_url:string; destination_url:string; placement_key:string };
type Plan = { id:string; name:string; dailyLimit:number; rewardPerViewPkr:number; timerSeconds:number; poolAvailablePkr:number; poolEnabled:boolean; claimedToday:number };
type Session = { sessionId:string; ad:Ad; rewardPkr:number; claimAfter:number; expiresAt:number };

export default function RewardsPage() {
  const [plan,setPlan]=useState<Plan|null>(null);
  const [ads,setAds]=useState<Ad[]>([]);
  const [session,setSession]=useState<Session|null>(null);
  const [seconds,setSeconds]=useState(0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');

  async function load() {
    const res=await fetch('/api/rewards/ads',{cache:'no-store'});
    const data=await res.json();
    if(!res.ok) throw new Error(data.error||'Could not load rewards.');
    setPlan(data.activePlan);setAds(data.ads||[]);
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
      const data=await res.json();if(!res.ok)throw new Error(data.error||'Could not start viewing session.');
      setSession(data);setSeconds(data.timerSeconds);
    } catch(e:any){setError(e.message||'Could not start.');}
    finally{setBusy(false);}
  }
  async function claim() {
    if(!session)return;setBusy(true);setError('');setMessage('');
    try {
      const res=await fetch('/api/rewards/claim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId:session.sessionId})});
      const data=await res.json();if(!res.ok)throw new Error(data.error||'Claim failed.');
      setMessage(`Rs. ${data.amountPkr} added to your Daily Ad Rewards balance.`);setSession(null);await load();
    } catch(e:any){setError(e.message||'Claim failed.');}
    finally{setBusy(false);}
  }

  return <main style={{maxWidth:760,margin:'32px auto',padding:20,fontFamily:'Arial,sans-serif'}}>
    <h1>Daily Ad Rewards</h1>
    <p>Explore eligible sponsor promotions and collect available rewards directly in your EarnPlay wallet.</p>
    {error&&<p role="alert" style={{color:'#b42318'}}>{error}</p>}
    {message&&<p role="status" style={{color:'#067647'}}>{message}</p>}
    {!plan&&<section><h2>No active rewards plan</h2><p>Choose an eligible EarnPlay service plan to access available sponsored placements.</p></section>}
    {plan&&<section style={{border:'1px solid #ddd',borderRadius:12,padding:16,marginBottom:20}}>
      <h2>{plan.name}</h2>
      <p>Reward for each eligible completed view: Rs. {plan.rewardPerViewPkr}</p>
      <p>Today's completed rewards: {plan.claimedToday} / {plan.dailyLimit}</p>
      <p>Available sponsor reward balance: Rs. {plan.poolAvailablePkr}</p>
      <p style={{fontSize:13,color:'#666'}}>Rewards vary with eligible sponsor campaigns and the funds available in the sponsor reward pool.</p>
    </section>}
    {session&&<section style={{border:'1px solid #0a7',borderRadius:12,padding:16,marginBottom:20}}>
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
      {ads.map(ad=><article key={ad.id} style={{border:'1px solid #ddd',borderRadius:12,padding:16,marginBottom:12}}>
        <h3>{ad.title}</h3><p>{ad.description}</p>
        {ad.image_url&&<img src={ad.image_url} alt="" style={{maxWidth:'100%',maxHeight:180,objectFit:'contain'}}/>}
        <button disabled={busy||plan.claimedToday>=plan.dailyLimit||plan.poolAvailablePkr<plan.rewardPerViewPkr} onClick={()=>start(ad.id)}>Start viewing</button>
      </article>)}
    </section>}
    <p style={{fontSize:13,color:'#666'}}>Your reward is confirmed by EarnPlay's server after the viewing timer, eligibility checks and sponsor-pool balance check are complete.</p>
  </main>;
}
