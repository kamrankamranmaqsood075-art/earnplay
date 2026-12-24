'use client';
import { FormEvent,useState } from 'react';
import Link from 'next/link';
export default function SignupPage(){
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{const r=await fetch('/api/auth/signup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Signup failed');location.href=d.redirect;}catch(x:any){setError(x.message)}finally{setBusy(false)}}
 return <main style={{maxWidth:420,margin:'48px auto',padding:24,fontFamily:'Arial'}}><h1>Create EarnPlay account</h1><p>Use an email address and a strong password.</p><form onSubmit={submit}><label>Email</label><input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} style={field}/><label>Password (10–128 characters)</label><input required minLength={10} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} style={field}/>{error&&<p role="alert" style={{color:'crimson'}}>{error}</p>}<button disabled={busy} style={btn}>{busy?'Creating…':'Create account'}</button></form><p>Already registered? <Link href="/login">Log in</Link></p></main>
}
const field={display:'block',boxSizing:'border-box' as const,width:'100%',padding:12,margin:'8px 0 18px',border:'1px solid #aaa',borderRadius:8};
const btn={padding:12,width:'100%',border:0,borderRadius:8,background:'#111827',color:'white',fontWeight:700};
