'use client';
import {useEffect,useState} from 'react';
import {orientationAPI,orientationViews,type Orientation} from '../lib/orientation';
import type {Member} from '../lib/access';

export default function MemberOrientation({member,ownerId,onChanged}:{member:Member;ownerId:string;onChanged?:()=>void}){
 const [value,setValue]=useState<Orientation|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const views=orientationViews({ownerId,member,isOwner:member.subject===ownerId});
 const count=(items:Orientation['completed'])=>items.filter(id=>views.includes(id)).length;
 async function load(){try{setValue(await orientationAPI.member(member.id));setError('');}catch(e){setError(String(e));}}
 useEffect(()=>{void load();},[member.id]);
 async function assign(assigned:boolean){
  if(!value||busy)return;
  setBusy(true);setError('');setMessage('');
  try{setValue(await orientationAPI.assign(member.id,value.revision,assigned));onChanged?.();setMessage(assigned?'Oryantasyon sıfırdan atandı.':'Oryantasyon kaldırıldı.');}
  catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{setBusy(false);}
 }
 return <section className="work-route-step">
  <h3>Kullanıcı oryantasyonu</h3>
  <p>{value?.assigned?`${count(value.completed)}/${views.length} bölüm tamamlandı · ${count(value.skipped)} bölüm atlandı.`:'Bu kullanıcıya rehber atayın. Kullanıcı yalnız erişebildiği bölümleri görür.'}</p>
  {value&&<div className="tour-actions">
   <button className="button primary" type="button" disabled={busy}
    onClick={()=>{if(!value.assigned||window.confirm('Mevcut ilerleme sıfırlansın mı?'))void assign(true);}}>{value.assigned?'Sıfırla ve yeniden ata':'Oryantasyon ata'}</button>
   {value.assigned&&<button className="button secondary" type="button" disabled={busy}
    onClick={()=>{if(window.confirm('Bu atama ve ilerleme kaldırılsın mı?'))void assign(false);}}>Atamayı kaldır</button>}
  </div>}
  {message&&<p role="status">{message}</p>}
  {error&&<p role="alert">{error} <button className="text-button" onClick={load}>Yenile</button></p>}
 </section>;
}
