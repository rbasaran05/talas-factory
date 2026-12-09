'use client';
import {useEffect,useRef,useState} from 'react';
import {FLOW_STAGES,type FlowLink,type FlowRecord} from '../lib/order-flow';
import {shopRequest} from '../lib/workshop-client';
import type {Access} from '../lib/access';
import ShipmentPanel from './shipment-panel';
import WorkModal from './work-modal';
type Page={records:FlowRecord[];cursor:string|null};
const stateText={done:'Tamam',partial:'Kısmi',open:'İşlemde',waiting:'Bekliyor',closed:'Kapalı',restricted:'Yetki sınırlı'};
export default function OrderFlow({access,onOpen}:{access:Access;onOpen:(target:FlowLink)=>void}){
 const [text,setText]=useState(''),[q,setQ]=useState(''),[page,setPage]=useState<Page|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[shipping,setShipping]=useState<FlowRecord|null>(null),[selected,setSelected]=useState('');
 const seq=useRef(0);
 async function load(cursor?:string){
  const version=++seq.current;setBusy(true);setError('');
  try{const p=await shopRequest<Page>('/api/workspace/order-flow?'+new URLSearchParams({q,...(cursor?{cursor}:{})}));if(version!==seq.current)return;
    setPage(prev=>cursor&&prev?{...p,records:[...prev.records,...p.records.filter(r=>!prev.records.some(o=>o.id===r.id))]}:p);
    if(!cursor)setSelected(id=>p.records.some(r=>r.id===id)?id:p.records[0]?.id??'');
  }catch(e){if(version===seq.current)setError(e instanceof Error?e.message:String(e));}
  finally{if(version===seq.current)setBusy(false);}
 }
 useEffect(()=>{setPage(null);load();return ()=>{seq.current++;};},[q]);
 const record=page?.records.find(r=>r.id===selected);
 return <div className="automation-workspace"><div className="page-heading"><div><h1>İş akışı</h1><p>Teklifin, üretimin ve ödemenin durumunu aynı kayıtta izleyin.</p></div></div>
 <section className="panel"><form className="kiosk-search" onSubmit={e=>{e.preventDefault();text.trim()===q?load():setQ(text.trim());}}><label>Teklif, iş emri, parça veya müşteri<input value={text} onChange={e=>setText(e.target.value)} maxLength={200}/></label><button className="button secondary" disabled={busy}>Ara</button></form>
 <label>Kayıt<select value={selected} onChange={e=>setSelected(e.target.value)}>{page?.records.map(r=><option value={r.id} key={r.id}>{r.number} · {r.customer}</option>)}</select></label>{page?.cursor&&<button className="text-button" disabled={busy} onClick={()=>load(page.cursor!)}>Daha fazla kayıt yükle</button>}
 {busy&&<p role="status">Kayıtlar getiriliyor…</p>}{error&&<p role="alert" className="crm-error">{error}</p>}{page&&!page.records.length&&<p>Aramanıza uygun kayıt bulunamadı.</p>}</section>
 {record&&<section className="panel"><div className="page-heading"><div><small>{record.customer}</small><h2>{record.number}{record.cancelled?' · İptal edildi':''}</h2></div>{record.next&&<button className="button primary" onClick={()=>{if(record.next?.view==='shipment')setShipping(record);else if(record.next)onOpen(record.next);}}>{record.next.label}</button>}</div>
 <ol className="order-flow-stages">{record.steps.map((step,i)=><li key={i} data-state={step.state}><h3>{FLOW_STAGES[i]}</h3>{(!record.cancelled||step.text)&&<><small>{stateText[step.state]}</small><p>{step.text}</p></>}</li>)}</ol>
 {!record.next&&<p>Bu kayıtta rolünüz için bekleyen işlem bulunmuyor.</p>}</section>}
 {shipping&&<WorkModal title={shipping.number+' · Sevkiyat'} onClose={()=>{setShipping(null);load();}}><ShipmentPanel access={access} quoteId={shipping.id}/></WorkModal>}</div>;
}
