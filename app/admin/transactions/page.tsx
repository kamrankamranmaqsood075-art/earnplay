'use client';
import {useEffect,useState,type CSSProperties,type FormEvent} from 'react';

type Account={id:string;method_type:string;display_name:string;account_title:string;account_identifier:string;instructions?:string;enabled:number};
type RequestRow={id:string;user_id:string;email:string;amount_pkr:number;status:string;transaction_reference?:string;payment_method_name?:string;method_type?:string;beneficiary_title?:string;beneficiary_identifier?:string;created_at:string};
type Settings={manual_payments_enabled:number;deposits_enabled:number;withdrawals_enabled:number;min_deposit_pkr:number;max_deposit_pkr:number;min_withdrawal_pkr:number;max_withdrawal_pkr:number};
const style:CSSProperties={width:'100%',padding:9,border:'1px solid #d0d5dd',borderRadius:8,margin:'5px 0 12px'};
const btn:CSSProperties={padding:'9px 12px',border:0,borderRadius:8,background:'#175cd3',color:'white',margin:'4px',cursor:'pointer'};
const money=(v:number)=>new Intl.NumberFormat('en-PK',{style:'currency',currency:'PKR',maximumFractionDigits:0}).format(v||0);
const methods=[['jazzcash','JazzCash'],['easypaisa','EasyPaisa'],['sadapay','SadaPay'],['upaisa','UPaisa'],['bank_iban','Bank IBAN']];

export default function AdminTransactionsPage(){
 const [settings,setSettings]=useState<Settings|null>(null),[receiving,setReceiving]=useState<Account[]>([]),[payouts,setPayouts]=useState<Account[]>([]);
 const [deposits,setDeposits]=useState<RequestRow[]>([]),[withdrawals,setWithdrawals]=useState<RequestRow[]>([]);
 const [method,setMethod]=useState({id:'',methodType:'jazzcash',displayName:'',accountTitle:'',accountIdentifier:'',instructions:''});
 const [payout,setPayout]=useState({id:'',methodType:'jazzcash',displayName:'',accountTitle:'',accountIdentifier:''});
 const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function load(){const r=await fetch('/api/admin/payments/manage',{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Admin access required.');setSettings(d.settings);setReceiving(d.methods||[]);setPayouts(d.payoutAccounts||[]);setDeposits(d.deposits||[]);setWithdrawals(d.withdrawals||[]);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function post(url:string,payload:Record<string,unknown>){setBusy(true);setError('');setMessage('');try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Action failed.');setMessage('Saved successfully.');await load();}catch(e){setError(e instanceof Error?e.message:'Action failed.');}finally{setBusy(false);}}
 async function saveSettings(e:FormEvent){e.preventDefault();if(!settings)return;await post('/api/admin/payments/manage',{action:'save_settings',manualPaymentsEnabled:!!settings.manual_payments_enabled,depositsEnabled:!!settings.deposits_enabled,withdrawalsEnabled:!!settings.withdrawals_enabled,minDepositPkr:settings.min_deposit_pkr,maxDepositPkr:settings.max_deposit_pkr,minWithdrawalPkr:settings.min_withdrawal_pkr,maxWithdrawalPkr:settings.max_withdrawal_pkr});}
 return <main style={{maxWidth:1000,margin:'24px auto',padding:16,fontFamily:'Arial,sans-serif',color:'#182230'}}>
  <h1>EarnPlay Admin — Payments & Transactions</h1>
  <p>Real-money payment switches are OFF by default. Enable them only after provider permission, legal review and production checks.</p>
  {error&&<p role="alert" style={{color:'#b42318'}}>{error}</p>}{message&&<p role="status" style={{color:'#067647'}}>{message}</p>}
  {settings&&<section style={{border:'1px solid #d0d5dd',borderRadius:12,padding:16,marginBottom:18}}>
   <h2>Payment controls and limits</h2><form onSubmit={saveSettings}>
    <label><input type="checkbox" checked={!!settings.manual_payments_enabled} onChange={e=>setSettings({...settings,manual_payments_enabled:e.target.checked?1:0})}/> Manual payments enabled</label><br/>
    <label><input type="checkbox" checked={!!settings.deposits_enabled} onChange={e=>setSettings({...settings,deposits_enabled:e.target.checked?1:0})}/> Deposits enabled</label><br/>
    <label><input type="checkbox" checked={!!settings.withdrawals_enabled} onChange={e=>setSettings({...settings,withdrawals_enabled:e.target.checked?1:0})}/> Withdrawals enabled</label>
    {([['min_deposit_pkr','Minimum deposit'],['max_deposit_pkr','Maximum deposit'],['min_withdrawal_pkr','Minimum withdrawal'],['max_withdrawal_pkr','Maximum withdrawal']] as const).map(([key,label])=><div key={key}><label>{label} (PKR)</label><input type="number" min="0" style={style} value={settings[key]} onChange={e=>setSettings({...settings,[key]:Number(e.target.value)})}/></div>)}
    <button disabled={busy} style={btn}>Save payment settings</button>
   </form>
  </section>}
  <section style={{border:'1px solid #d0d5dd',borderRadius:12,padding:16,marginBottom:18}}>
   <h2>Incoming deposit accounts</h2><form onSubmit={e=>{e.preventDefault();post('/api/admin/payments/manage',{action:'save_method',...method});}}>
    <label>Account ID</label><input required style={style} value={method.id} onChange={e=>setMethod({...method,id:e.target.value})}/>
    <label>Method</label><select style={style} value={method.methodType} onChange={e=>setMethod({...method,methodType:e.target.value})}>{methods.map(x=><option key={x[0]} value={x[0]}>{x[1]}</option>)}</select>
    <label>Display name</label><input required style={style} value={method.displayName} onChange={e=>setMethod({...method,displayName:e.target.value})}/>
    <label>Account title</label><input required style={style} value={method.accountTitle} onChange={e=>setMethod({...method,accountTitle:e.target.value})}/>
    <label>Account number / IBAN</label><input required style={style} value={method.accountIdentifier} onChange={e=>setMethod({...method,accountIdentifier:e.target.value})}/>
    <label>Payment instructions</label><textarea style={style} value={method.instructions} onChange={e=>setMethod({...method,instructions:e.target.value})}/>
    <button disabled={busy} style={btn}>Save incoming account</button>
   </form>
   {receiving.map(x=><p key={x.id}>{x.display_name} — {x.account_title} — {x.account_identifier} — {x.enabled?'Enabled':'Disabled'} <button style={btn} onClick={()=>post('/api/admin/payments/manage',{action:'toggle_method',id:x.id,enabled:!x.enabled})}>{x.enabled?'Disable':'Enable'}</button></p>)}
  </section>
  <section style={{border:'1px solid #d0d5dd',borderRadius:12,padding:16,marginBottom:18}}>
   <h2>Outgoing payout accounts</h2><form onSubmit={e=>{e.preventDefault();post('/api/admin/payments/manage',{action:'save_payout',...payout});}}>
    <label>Account ID</label><input required style={style} value={payout.id} onChange={e=>setPayout({...payout,id:e.target.value})}/>
    <label>Method</label><select style={style} value={payout.methodType} onChange={e=>setPayout({...payout,methodType:e.target.value})}>{methods.map(x=><option key={x[0]} value={x[0]}>{x[1]}</option>)}</select>
    <label>Display name</label><input required style={style} value={payout.displayName} onChange={e=>setPayout({...payout,displayName:e.target.value})}/>
    <label>Account title</label><input required style={style} value={payout.accountTitle} onChange={e=>setPayout({...payout,accountTitle:e.target.value})}/>
    <label>Account number / IBAN</label><input required style={style} value={payout.accountIdentifier} onChange={e=>setPayout({...payout,accountIdentifier:e.target.value})}/>
    <button disabled={busy} style={btn}>Save payout account</button>
   </form>
   {payouts.map(x=><p key={x.id}>{x.display_name} — {x.account_title} — {x.account_identifier} — {x.enabled?'Enabled':'Disabled'} <button style={btn} onClick={()=>post('/api/admin/payments/manage',{action:'toggle_payout',id:x.id,enabled:!x.enabled})}>{x.enabled?'Disable':'Enable'}</button></p>)}
  </section>
  <section style={{border:'1px solid #d0d5dd',borderRadius:12,padding:16,marginBottom:18}}>
   <h2>Pending deposits</h2>{deposits.length===0&&<p>No pending deposits.</p>}
   {deposits.map(x=><article key={x.id} style={{borderTop:'1px solid #eaecf0',padding:12}}><strong>{x.email}</strong> · {money(x.amount_pkr)} · {x.payment_method_name} · Ref: {x.transaction_reference}<br/><small>{x.created_at}</small><br/><button disabled={busy} style={btn} onClick={()=>post('/api/admin/deposits/review',{id:x.id,action:'approve',note:'Payment independently verified'})}>Approve & credit</button><button disabled={busy} style={{...btn,background:'#b42318'}} onClick={()=>post('/api/admin/deposits/review',{id:x.id,action:'reject',note:'Payment not verified'})}>Reject</button></article>)}
  </section>
  <section style={{border:'1px solid #d0d5dd',borderRadius:12,padding:16,marginBottom:18}}>
   <h2>Pending sponsor-funded withdrawals</h2>{withdrawals.length===0&&<p>No pending withdrawals.</p>}
   {withdrawals.map(x=><article key={x.id} style={{borderTop:'1px solid #eaecf0',padding:12}}><strong>{x.email}</strong> · {money(x.amount_pkr)} · {x.method_type} · {x.beneficiary_title} · {x.beneficiary_identifier}<br/><small>{x.status} · {x.created_at}</small><br/>
    {x.status==='pending'&&<><button disabled={busy} style={btn} onClick={()=>post('/api/admin/withdrawals/review',{id:x.id,action:'approve',note:'Approved for manual payout'})}>Approve</button><button disabled={busy} style={{...btn,background:'#b42318'}} onClick={()=>post('/api/admin/withdrawals/review',{id:x.id,action:'reject',note:'Rejected by admin'})}>Reject</button></>}
    {x.status==='approved'&&<PayoutComplete id={x.id} payouts={payouts} busy={busy} onPay={(payoutAccountId,payoutReference)=>post('/api/admin/withdrawals/paid',{id:x.id,payoutAccountId,payoutReference})}/>}
   </article>)}
  </section>
 </main>;
}

function PayoutComplete({id,payouts,busy,onPay}:{id:string;payouts:Account[];busy:boolean;onPay:(accountId:string,reference:string)=>void}){
 const [account,setAccount]=useState(''),[reference,setReference]=useState('');
 return <div style={{marginTop:8}}><select style={style} value={account} onChange={e=>setAccount(e.target.value)}><option value="">Select payout account</option>{payouts.filter(x=>x.enabled).map(x=><option key={x.id} value={x.id}>{x.display_name}</option>)}</select><input style={style} value={reference} onChange={e=>setReference(e.target.value)} placeholder="Actual transfer reference"/><button disabled={busy||!account||!reference.trim()} style={btn} onClick={()=>onPay(account,reference)}>Record payout as sent</button></div>;
}
