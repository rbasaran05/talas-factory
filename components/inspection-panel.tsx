'use client';
import {useState,useEffect,useRef,type FormEvent} from 'react';
import {shopRequest} from '../lib/workshop-client';
type Plan={id:string;characteristic:string;unit:string;low:number;high:number;value:number|null;ok:number|null};
type Gauge={id:string;name:string;expiry:string;certificate:string};
export default function InspectionPanel({job}:{job:string}){
 const [data,setData]=useState<{plans:Plan[];gauges:Gauge[];lots:{id:string;material:string;heat:string}[]}>({plans:[],gauges:[],lots:[]}),[action,setAction]=useState('plan'),[err,setErr]=useState(''),[busy,setBusy]=useState(false),lock=useRef(false);
 async function load(){try{setData(await shopRequest('/api/workspace/inspection?job='+job));}catch(e){setErr(String(e));}}
 useEffect(()=>{load();},[job]);
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current)return;
 const fields:Record<string,unknown>=Object.fromEntries(new FormData(e.currentTarget));
 if(!fields.lot)delete fields.lot;for(const k of ['low','high','value'])if(k in fields)fields[k]=Number(String(fields[k]).replace(',','.'));
 lock.current=true;setBusy(true);setErr('');
 try{await shopRequest('/api/workspace/inspection',{...fields,job,action,id:crypto.randomUUID()});await load();}catch(e){setErr(String(e));}finally{lock.current=false;setBusy(false);}
 }
 return <details className="panel"><summary>Kontrol planı ve cihazla ölçüm</summary>{data.plans.map(p=><p key={p.id}><b>{p.characteristic}</b> · {p.low}–{p.high} {p.unit} · {p.value??'Ölçüm bekliyor'} {p.ok===0?' · Karantinada':p.ok===1?' · Uygun':''}</p>)}
 <label>İşlem<select value={action} onChange={e=>setAction(e.target.value)}><option value="plan">Kontrol noktası ekle</option><option value="gauge">Kalibrasyon belgesi tanımla</option><option value="read">Ölçüm kaydet</option></select></label>
 <form key={action} onSubmit={save} className="finish-fields">
 {action==='plan'&&<><label>Karakteristik<input required name="name"/></label><label>Alt sınır<input required name="low" inputMode="decimal"/></label><label>Üst sınır<input required name="high" inputMode="decimal"/></label><label>Birim<input required name="unit" defaultValue="mm"/></label><label>Uygunsuzlukta karantinaya alınacak sarf lotu<select name="lot"><option value="">Yalnız bu iş emri</option>{data.lots.map(l=><option key={l.id} value={l.id}>{l.material} · {l.heat}</option>)}</select></label></>}
 {action==='gauge'&&<><label>Cihaz numarası<input required name="name"/></label><label>Kalibrasyon son günü<input required type="date" name="expiry"/></label><label>Sertifika numarası<input required name="certificate"/></label></>}
 {action==='read'&&<><label>Kontrol noktası<select required name="plan">{data.plans.map(p=><option key={p.id} value={p.id}>{p.characteristic}</option>)}</select></label><label>Cihaz / sertifika<select required name="gauge">{data.gauges.map(g=><option key={g.id} value={g.id}>{g.name} · {g.certificate} · {g.expiry}</option>)}</select></label><label>Ölçülen değer<input required name="value" inputMode="decimal"/></label><label>Numune / açıklama<input required name="note"/></label></>}
 {err&&<p role="alert">{err}</p>}<button className="button secondary" disabled={busy}>Kaydet</button></form></details>;
}
