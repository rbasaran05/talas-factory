'use client';
import SavedPartImage from './saved-part-image';
import {useState} from 'react';
import {shopAPI,type PartSummary} from '../lib/workshop-client';
import type {ShopRecord} from '../lib/workshop-domain';
import {usableCamCycle} from '../lib/cam-cycle';
export default function CamQuoteImport({disabled,onImport}:{disabled:boolean;onImport:(record:ShopRecord)=>void}){
 const [parts,setParts]=useState<PartSummary[]|null>(null),[id,setId]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function run(load:boolean){
  setBusy(true);setError('');
  try{
   if(load){const rows=await shopAPI.list();setParts(rows.filter(p=>p.hasCam));return;}
   const p=await shopAPI.open(id);
   if(!usableCamCycle(p.value))throw Error('Bu parçanın güncel ve tam kapsamlı 3 eksen CAM çevrimi yok. Atölyede rotayı ve simülasyonu kontrol edin.');
   onImport(p);setParts(null);setId('');
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 }
 return <fieldset disabled={disabled||busy}>{!parts?<button type="button" className="button secondary" onClick={()=>run(true)}>CAM kayıtlı atölye parçası ekle</button>:<><label>Atölye parçası<select value={id} onChange={e=>setId(e.target.value)}><option value="">Parça seçin</option>{parts.map(p=><option key={p.id} value={p.id}>{p.partNo} · {p.title}</option>)}</select></label>{parts.filter(p=>p.id===id).map(p=><SavedPartImage key={p.id} part={p}/>)}{!parts.length&&<p>CAM sonucu kaydedilmiş atölye parçası bulunamadı.</p>}<button type="button" className="button secondary" disabled={!id} onClick={()=>run(false)}>CAM süreli kalemi ekle ve hesapla</button><button type="button" className="text-button" onClick={()=>setParts(null)}>Vazgeç</button></>}{error&&<p role="alert">{error}</p>}</fieldset>;
}
