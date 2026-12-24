'use client';
import {FormEvent,useState} from 'react';
import Link from 'next/link';
export default function LoginPage(){
 const[email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{const r=await fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});const d=await r.json() as any;if(!r.ok)throw new Error(d.error||'Login failed');location.href=d.redirect;}catch(x:any){setError(x.message)}finally{setBusy(false)}}
 return <main style={{maxWidth:420,margin:'48px auto',padding:24,fontFamily:'Arial'}}><h1>Log in to EarnPlay</h1><form onSubmit={submit}><label>Email</label><input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} style={field}/><label>Password</label><input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} style={field}/>{error&&<p role="alert" style={{color:'crimson'}}>{error}</p>}<button disabled={busy} style={btn}>{busy?'Signing in…':'Log in'}</button></form><p><Link href="/forgot-password">Forgot password?</Link></p><p>New to EarnPlay? <Link href="/signup">Create an account</Link></p></main>
}
const field={display:'block',boxSizing:'border-box' as const,width:'100%',padding:12,margin:'8px 0 18px',border:'1px solid #aaa',borderRadius:8};
const btn={padding:12,width:'100%',border:0,borderRadius:8,background:'#111827',color:'white',fontWeight:700};