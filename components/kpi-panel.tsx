'use client';
import {useState} from 'react';
import {shopRequest} from '../lib/workshop-client';
import {todayISO} from '../lib/quote-domain';
import {kpiTotals} from '../lib/management-kpi';
type Data={shiftMinutes:number|null;delivery:{part:string;due:string;quantity:number;timely:number;onTime:number}[];slots:{number:string;machine:string;minutes:number}[];orders:{number:string;part:string;remaining:number}[]};
export default function KpiPanel(){
 const today=todayISO(),[from,setFrom]=useState(today.slice(0,8)+'01'),[to,setTo]=useState(today),[hours,setHours]=useState(''),[data,setData]=useState<Data>(),[err,setErr]=useState('');
 async function exportKpi(format:'xlsx'|'pdf'){
  if(!data)return;try{const rows=[
   ...data.delivery.map(r=>['Termin',r.part,r.due,r.quantity,r.timely,r.onTime?'Zamanında':'Eksik/geç']),
   ...data.slots.map(r=>['Plan',r.machine,r.number,r.minutes,'dk']),
   ...data.orders.map(r=>['Bugün açık',r.number,r.part,r.remaining,'adet'])];
   const summary=[['Dönem',from,to],['Zamanında teslim (%)',totals.delivery??'—'],['Planlanan dakika',sum],['Kapasite saati',hours||(data.shiftMinutes??0)/60],['Doluluk (%)',totals.utilization??'—']];
   const {downloadBlob,engineeringPDF}=await import('../lib/engineering-pdf');
   if(format==='pdf'){const bytes=await engineeringPDF('Atölye göstergeleri',[...summary,...rows].map(r=>r.join(' · ')));downloadBlob(new Blob([bytes as BlobPart],{type:'application/pdf'}),'atolye-gostergeleri.pdf');}
   else{const {Workbook}=await import('exceljs'),book=new Workbook(),s=book.addWorksheet('Göstergeler');s.addRows([...summary,[],...rows]);s.columns.forEach(c=>{c.width=24;});downloadBlob(new Blob([await book.xlsx.writeBuffer() as BlobPart]),'atolye-gostergeleri.xlsx');}
  }catch(e){setErr(String(e));}
 }
 const sum=data?.slots.reduce((s,r)=>s+r.minutes,0)??0,totals=kpiTotals(data?.delivery??[],sum,hours.trim()?Number(hours.replace(',','.'))*60:data?.shiftMinutes??0);
 return <details className="panel"><summary>Teslimat, kapasite ve açık siparişler</summary><form className="report-filters" onSubmit={async e=>{e.preventDefault();setErr('');try{setData(await shopRequest('/api/workspace/kpi?'+new URLSearchParams({from,to})));}catch(e){setData(undefined);setErr(String(e));}}}>
 <label>Başlangıç<input required type="date" value={from} onChange={e=>{setFrom(e.target.value);setData(undefined);}}/></label><label>Bitiş<input required type="date" value={to} onChange={e=>{setTo(e.target.value);setData(undefined);}}/></label><label>Kapasite saati (boşsa kayıtlı vardiyalar)<input inputMode="decimal" value={hours} onChange={e=>setHours(e.target.value)}/></label><button className="button secondary">Hesapla</button></form>
 {err&&<p role="alert">{err}</p>}{data&&<><button className="button secondary" onClick={()=>exportKpi('xlsx')}>Göstergeleri Excel indir</button><button className="button secondary" onClick={()=>exportKpi('pdf')}>Göstergeleri PDF indir</button><h3>Zamanında teslim · {totals.delivery===null?'Vadesi gelen kalem yok':'%'+totals.delivery.toFixed(1).replace('.',',')}</h3><p>Dönemde termini gelen işlerde, sipariş kaleminin tüm üretim miktarı kendi termininde sevk edilmiş olmalıdır.</p>{data.delivery.map((r,i)=><p key={i}>{r.part} · {r.timely}/{r.quantity} adet zamanında</p>)}
 <h3>Planlanan doluluk · {totals.utilization===null?'Kapasite saati girin':'%'+totals.utilization.toLocaleString('tr-TR',{maximumFractionDigits:1})}</h3>{data.slots.map((r,i)=><p key={i}>{r.machine} · {r.number} · {r.minutes} dk</p>)}
 <h3>Bugün açık sipariş kalemleri · {data.orders.length}</h3>{data.orders.map((r,i)=><p key={i}>{r.number} · {r.part} · {r.remaining} adet</p>)}</>}</details>;
}
