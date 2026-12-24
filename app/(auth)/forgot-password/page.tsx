'use client';
import {FormEvent,useState} from 'react';
import Link from 'next/link';
export default function ForgotPasswordPage(){
 const [email,setEmail]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');setMessage('');try{const r=await fetch('/api/auth/password/forgot',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email})});const d=await r.json() as any;if(!r.ok)throw new Error(d.error||'Request failed');setMessage(d.message)}catch(x:any){setError(x.message)}finally{setBusy(false)}}
 return <main style={{maxWidth:420,margin:'48px auto',padding:24,fontFamily:'Arial'}}><h1>Forgot password</h1><form onSubmit={submit}><label>Email address</label><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} style={{display:'block',width:'100%',padding:12,margin:'8px 0 18px'}}/>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}<button disabled={busy}>{busy?'Sending…':'Send reset link'}</button></form><p><Link href="/login">Back to login</Link></p></main>
}
