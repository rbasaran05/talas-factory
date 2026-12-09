'use client';
import {useEffect,useState} from 'react';
import {shopRequest} from '../lib/workshop-client';
import {todayISO} from '../lib/quote-domain';
type Data={shifts:{machine:string;revision:number}[];risks:{machine:string;planned:number;available:number|null;over:number|null}[];slots:{machine:string;number:string}[]};
export default function ShiftPanel(){
 const [day,setDay]=useState(todayISO()),[machine,setMachine]=useState(''),[data,setData]=useState<Data>(),[minutes,setMinutes]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){try{setData(await shopRequest('/api/workspace/shifts?day='+day));}catch(e){setError(String(e));}}
 useEffect(()=>{let active=true;setData(undefined);shopRequest<Data>('/api/workspace/shifts?day='+day).then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(String(e));});return ()=>{active=false;};},[day]);
 return <details className="panel"><summary>Tezgâh vardiyası ve yük kontrolü</summary><label>Gün<input value={day} type="date" disabled={busy} onChange={e=>setDay(e.target.value)}/></label>
 {data?.risks.map(r=><p key={r.machine}>{r.machine} · {r.planned} dk plan · {r.available===null?'Vardiya tanımsız':r.available+' dk kapasite'} {r.over?'· Aşım '+r.over+' dk · '+data.slots.filter(s=>s.machine.toLocaleLowerCase('tr-TR')===r.machine.toLocaleLowerCase('tr-TR')).map(s=>s.number).join(', '):''}</p>)}
 <form className="report-filters" onSubmit={async e=>{e.preventDefault();if(!data||busy)return;setBusy(true);setError('');try{const key=machine.trim().toLocaleLowerCase('tr-TR');await shopRequest('/api/workspace/shifts',{day,machine:key,minutes:Number(minutes),revision:data.shifts.find(s=>s.machine===key)?.revision??0});await load();}catch(e){setError(String(e));}finally{setBusy(false);}}}>
 <label>Fiziksel tezgâh adı<input required list="shift-machines" value={machine} onChange={e=>setMachine(e.target.value)}/><datalist id="shift-machines">{data?.risks.map(r=><option key={r.machine}>{r.machine}</option>)}</datalist></label><label>Kullanılabilir vardiya (dk)<input value={minutes} required type="number" min={0} max={1440} onChange={e=>setMinutes(e.target.value)}/></label><button disabled={busy||!data} className="button secondary">Vardiyayı kaydet</button></form>{error&&<p role="alert">{error}</p>}</details>;
}
