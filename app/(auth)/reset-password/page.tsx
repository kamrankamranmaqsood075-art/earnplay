'use client';
import {FormEvent,useState} from 'react';
import Link from 'next/link';
export default function ResetPasswordPage(){
 const [password,setPassword]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const token=typeof window==='undefined'?'':new URLSearchParams(window.location.search).get('token')||'';
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');setMessage('');try{const r=await fetch('/api/auth/password/reset',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,password})});const d=await r.json() as any;if(!r.ok)throw new Error(d.error||'Reset failed');setMessage(d.message)}catch(x:any){setError(x.message)}finally{setBusy(false)}}
 return <main style={{maxWidth:420,margin:'48px auto',padding:24,fontFamily:'Arial'}}><h1>Choose a new password</h1><form onSubmit={submit}><label>New password (10–128 characters)</label><input required minLength={10} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} style={{display:'block',width:'100%',padding:12,margin:'8px 0 18px'}}/>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}<button disabled={busy||!token}>{busy?'Updating…':'Update password'}</button></form><p><Link href="/login">Back to login</Link></p></main>
}
