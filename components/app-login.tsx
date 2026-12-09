'use client';
import {useRef,useState} from 'react';
import {authAPI,type AuthAPI,type AuthState} from '../lib/app-auth-client';
import {LoginOrbit} from './login-orbit';

export default function AppLogin({onAuthenticated,change=false,onCancel,api=authAPI}:{onAuthenticated:(s:AuthState)=>void;change?:boolean;onCancel?:()=>void;api?:AuthAPI}){
 const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[next,setNext]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const pending=useRef(false);
 return <LoginOrbit><section className="app-login" aria-labelledby="tlogin-title">
  <h1 id="tlogin-title">{change?'Parolanızı değiştirin':'Çalışma alanına giriş'}</h1>
  <p>{change?'Yeni parolanız en az 12 karakter olmalı.':'Kullanıcı adınız ve parolanızla devam edin.'}</p>
  <form onSubmit={async e=>{
   e.preventDefault();if(pending.current)return;
   pending.current=true;setBusy(true);setError('');
   try{
    if(change&&next!==confirm)throw Error('Yeni parolalar eşleşmiyor.');
    const result=change?await api.change(password,next):await api.login(username,password);
    const state=await api.state();
    if(!state.access||state.access.member.id!==result.access?.member.id||state.mustChange!==result.mustChange){
     throw Error(change?'Parola kaydedildi ancak bu pencerede oturum korunamadı. Yeni parolanızla ayrı sekmede giriş yapın.':'Bu pencerede oturum korunamadı. TALAŞ’ı ayrı sekmede açıp yeniden giriş yapın.');
    }
    setPassword('');setNext('');setConfirm('');onAuthenticated(state);
   }catch(e){setError(e instanceof Error?e.message:String(e));}
   finally{pending.current=false;setBusy(false);}
  }}>
   {!change&&<label>Kullanıcı adı<input name="username" autoComplete="username" autoCapitalize="none" required value={username} onChange={e=>setUsername(e.target.value)}/></label>}
   <label>{change?'Mevcut parola':'Parola'}<input name="password" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
   {change&&<>
    <label>Yeni parola<input type="password" autoComplete="new-password" minLength={12} maxLength={64} required value={next} onChange={e=>setNext(e.target.value)}/></label>
    <label>Yeni parola tekrar<input type="password" autoComplete="new-password" minLength={12} maxLength={64} required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
   </>}
   {error&&<p className="login-error" role="alert">{error}</p>}
   <button className="button primary" disabled={busy}>{busy?'Kontrol ediliyor…':change?'Parolayı kaydet':'Giriş yap'}</button>
  </form>
  <a className="text-button" href="/" target="_blank" rel="noopener noreferrer">TALAŞ’ı ayrı sekmede aç</a>
  {onCancel&&<button className="text-button" type="button" disabled={busy} onClick={onCancel}>Geri dön / çıkış</button>}

 </section></LoginOrbit>;
}
