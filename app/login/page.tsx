"use client";
import {FormEvent,useState} from "react";
import {useRouter} from "next/navigation";
import {ArrowRight,BrainCircuit,Loader2,LockKeyhole,Mail} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
export default function LoginPage(){
 const router=useRouter();
 const [mode,setMode]=useState<"signin"|"signup">("signin");
 const [email,setEmail]=useState("");const [password,setPassword]=useState("");
 const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [message,setMessage]=useState("");
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy)return;setBusy(true);setError("");setMessage("");
  try{
   const supabase=createClient();
   if(mode==="signup"){
    const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:`${window.location.origin}/auth/callback`}});
    if(error)throw error;
    if(data.session){router.replace("/");router.refresh();}
    else setMessage("Account created. Check your email to confirm your account, then sign in.");
   }else{
    const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
    if(error)throw error;router.replace("/");router.refresh();
   }
  }catch(err){setError(err instanceof Error?err.message:"Authentication failed. Try again.");}
  finally{setBusy(false);}
 }
 return <main className="auth-screen"><section className="auth-panel">
  <div className="auth-brand"><span><BrainCircuit size={22}/></span><strong>NEXORA</strong><small>LEARNING WORKSPACE</small></div>
  <div className="auth-intro"><span className="auth-kicker">YOUR LEARNING, CONNECTED</span><h1>{mode==="signin"?"Welcome back.":"Create your account."}</h1><p>Sign in to keep your learning evidence and progress connected to your account.</p></div>
  <form className="auth-form" onSubmit={submit}>
   <label htmlFor="auth-email">EMAIL ADDRESS</label><div className="auth-input-wrap"><Mail size={17}/><input id="auth-email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" maxLength={254} required/></div>
   <label htmlFor="auth-password">PASSWORD</label><div className="auth-input-wrap"><LockKeyhole size={17}/><input id="auth-password" type="password" autoComplete={mode==="signin"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required/></div>
   {error&&<p className="auth-error" role="alert">{error}</p>}{message&&<p className="auth-message" role="status">{message}</p>}
   <button type="submit" disabled={busy||!email.trim()||password.length<8}>{busy?<><Loader2 className="spin" size={17}/> Please wait</>:<>{mode==="signin"?"Sign in":"Create account"} <ArrowRight size={17}/></>}</button>
  </form>
  <div className="auth-switch">{mode==="signin"?"New to NEXORA?":"Already have an account?"}<button onClick={()=>{setMode(mode==="signin"?"signup":"signin");setError("");setMessage("");}}>{mode==="signin"?"Create an account":"Sign in"}</button></div>
  <p className="auth-privacy">Your learning records are private to your account. Only use an email address you are allowed to use for this project.</p>
 </section><aside className="auth-side"><span>01 / LEARN WITH UNDERSTANDING</span><h2>Don't just get the answer.<br/><em>Understand why.</em></h2><p>Your assessments, feedback and next steps stay together as your understanding grows.</p><div className="auth-side-line"><i/><span>PRIVATE STUDENT RECORD</span></div></aside></main>;
}