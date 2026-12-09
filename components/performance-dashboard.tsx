'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {BarChart3,CalendarDays,ClipboardList,FileText,Layers3,Settings2,Timer,SlidersHorizontal,RefreshCw} from 'lucide-react';
import ChartFill from './chart-fill';
import {ExcelRecords,RecordFilterFields} from './record-filters';
import {invalidDateRange,type RecordFilters} from '../lib/record-filters';
import {PERFORMANCE_UNITS,defaultPerformancePeriod,performancePeriod,performanceUnits,totalProduction,totalSales,type PerformanceUnit,type PerformanceDashboardData} from '../lib/performance-dashboard';
import type {PageRow} from '../lib/page-report';

const nf=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:1});
const fmt=(n:number)=>nf.format(n);
const signed=(n:number)=>(n>0?'+':'')+fmt(n);
const monthLabel=(value:string)=>new Intl.DateTimeFormat('tr-TR',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'-01T12:00:00Z'));
const defaults=defaultPerformancePeriod;
const period=(f:RecordFilters)=>[f.from,f.to].map(s=>s?.split('-').reverse().join('.')).join(' – ');
const filtersLabel=(f:RecordFilters)=>[period(f),f.part&&'Parça: '+f.part,f.customer&&'Müşteri: '+f.customer].filter(Boolean).join(' · ');
type DataLoader=(params:URLSearchParams,signal:AbortSignal)=>Promise<PerformanceDashboardData>;
const fetchPerformance:DataLoader=async(params,signal)=>{
 const response=await fetch('/api/workspace/performance?'+params,{cache:'no-store',signal});
 const body=await response.json() as PerformanceDashboardData&{error?:string};
 if(!response.ok)throw Error(body.error||'Gösterge paneli yüklenemedi.');
 return body;
};
type Props={mode:PerformanceDashboardData['mode'];profile:string;canSales:boolean;canProduction:boolean;load?:DataLoader};
type Point={key:string;a:number;b:number;known?:boolean};
function Chart({heading,detail,points,first,second,suffix,featured=false}:{heading:string;detail:string;points:Point[];first:string;second:string;suffix:string;featured?:boolean}){
 const max=Math.max(1,...points.filter(p=>p.known!==false).flatMap(p=>[p.a,p.b]));
 return <section className="panel perf-chart" data-featured={featured}>
  <header className="perf-chart-head"><div><h2>{heading}</h2><p>{detail}</p></div><span className="perf-metric-unit">{suffix==='dk'?'Dakika':'Parça adedi'}</span></header>
  {points.length?<><div className="perf-legend"><span data-color="plan">{first}</span><span data-color="actual">{second}</span></div>
  <ul aria-label={heading}>{points.map(({key,a,b,known=true},index)=><li key={key}><strong>{monthLabel(key)}</strong>
   {known?<div className="perf-pair" aria-label={monthLabel(key)+' · '+first+': '+fmt(a)+' '+suffix+' · '+second+': '+fmt(b)+' '+suffix}>
    <div className="perf-bar"><div className="perf-track"><ChartFill key={a+':'+max} series="plan" value={a} max={max} delayIndex={index*2}/></div><small>{fmt(a)} <span>{suffix}</span></small></div>
    <div className="perf-bar"><div className="perf-track"><ChartFill key={b+':'+max} series="actual" value={b} max={max} delayIndex={index*2+1}/></div><small>{fmt(b)} <span>{suffix}</span></small></div>
   </div>:<span className="perf-missing">Eşleşen süre yok</span>}
  </li>)}</ul></>:<p className="perf-missing perf-chart-empty">Seçili filtrelerde kayıt yok.</p>}
 </section>;
}
export default function PerformanceDashboard({mode,profile,canSales,canProduction,load=fetchPerformance}:Props){
 const options=performanceUnits(canSales,canProduction);
 const key='talas-performance-unit-v1:'+profile+':'+mode;
 const [unit,setUnit]=useState<PerformanceUnit>(options[0]??'sales'),[draft,setDraft]=useState<RecordFilters>(defaults),[filters,setFilters]=useState<RecordFilters>(defaults),[nonce,setNonce]=useState(0);
 const [data,setData]=useState<{values:PerformanceDashboardData;filters:RecordFilters}|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState('');
 useEffect(()=>{try{const saved=localStorage.getItem(key) as PerformanceUnit;if(options.includes(saved))setUnit(saved);}catch{}},[key,canSales,canProduction]);
 useEffect(()=>{
  const controller=new AbortController();
  setBusy(true);setError('');
  const params=new URLSearchParams();
  for(const [name,value] of Object.entries(filters))if(value?.trim())params.set(name,value.trim());
  (async()=>{
   try{
    const body=await load(params,controller.signal);
    if(body.mode!==mode)throw Error('Çalışma alanı değişti. Sayfayı yenileyin.');
    if(!controller.signal.aborted)setData({values:body,filters});
   }catch(e){if(!controller.signal.aborted){setData(null);setError(e instanceof Error?e.message:'Gösterge paneli yüklenemedi.');}}
   finally{if(!controller.signal.aborted)setBusy(false);}
  })();
  return ()=>controller.abort();
 },[filters,mode,nonce,load]);
 const loading=busy||!!data&&data.filters!==filters;
 const state=data?.values,showSales=(unit==='sales'||unit==='all')&&state?.sales!==null&&canSales,showProduction=unit!=='sales'&&state?.production!==null&&canProduction;
 const sales=showSales?state?.sales??[]:[],production=showProduction?state?.production??[]:[];
 const s=totalSales(sales),p=totalProduction(production),pendingTime=Math.max(0,p.finished-p.compared);
 const months=Array.from(new Set([...sales.map(r=>r.month),...production.map(r=>r.month)])).sort();
 const exportRows:PageRow[]=months.map(month=>{
  const a=sales.find(r=>r.month===month),b=production.find(r=>r.month===month);
  return {group:PERFORMANCE_UNITS[unit],fields:{date:month+'-01'},
   headings:['Teklif ayı',...(showSales?['Teklif kaydı','Teklif parça adedi','Sipariş kaydı','Sipariş parça adedi']:[]),
    ...(showProduction?['Planlanan parça','Üretilen parça','Tamamlanan kayıt','Süre karşılaştırılan kayıt','Planlanan dakika','Gerçekleşen dakika','Sapma dakika']:[]),'Uygulanan filtreler'],
   cells:[month,...(showSales?[a?.quotes??0,a?.offeredPieces??0,a?.orders??0,a?.orderedPieces??0]:[]),
    ...(showProduction?[b?.plannedPieces??0,b?.producedPieces??0,b?.finished??0,b?.compared??0,b?.compared?b.planMinutes:'',b?.compared?b.actualMinutes:'',b?.compared?Math.round((b.actualMinutes-b.planMinutes)*100)/100:'']:[]),filtersLabel(data!.filters)]};
 });
 const cards=[
  ...(showSales?[{label:'Teklif adedi',value:fmt(s.quotes),sub:fmt(s.offeredPieces)+' teklif edilen parça',icon:FileText,tone:'blue'},
      {label:'Sipariş adedi',value:fmt(s.orders),sub:fmt(s.orderedPieces)+' sipariş edilen parça',icon:ClipboardList,tone:'purple'}]:[]),
  ...(showProduction?(unit==='planning'?[{label:'Planlanan üretim',value:fmt(p.plannedPieces),sub:'parça',icon:Layers3,tone:'blue'},
      {label:'Üretim adedi',value:fmt(p.producedPieces),sub:'tamamlanan parça',icon:BarChart3,tone:'green'}]:[
      {label:'Üretim adedi',value:fmt(p.producedPieces),sub:fmt(p.plannedPieces)+' planlanan parça',icon:BarChart3,tone:'green'}]):[]),
  ...(showProduction?[{label:'Planlanan / gerçekleşen',value:p.compared?fmt(p.planMinutes)+' / '+fmt(p.actualMinutes):'—',sub:p.compared?'dk · sapma '+signed(p.actualMinutes-p.planMinutes)+' dk':'Süresi karşılaştırılabilen kayıt yok',icon:Timer,tone:'amber'}]:[])
 ];
 function run(e:FormEvent){e.preventDefault();if(!draft.from||!draft.to||invalidDateRange(draft))return;setFilters({...draft});}
 function setPeriod(days:number){const next={...draft,...performancePeriod(days)};setDraft(next);setFilters({...next});}
 function choose(id:PerformanceUnit){setUnit(id);try{localStorage.setItem(key,id);}catch{}}
 return <div className="automation-workspace perf-page">
  <header className="perf-hero"><div><span className="perf-eyebrow"><BarChart3 size={15}/> TALAŞ / RAPORLAR</span><h1>Gösterge paneli</h1><p>Teklif, sipariş ve üretim verilerini aynı teklif dönemi üzerinden karşılaştır.</p></div>
   <span className="perf-hero-tag"><CalendarDays size={16}/>{data?period(data.filters):period(filters)}</span>
  </header>
  <div className="perf-toolbar no-print">
   <div className="perf-units" role="group" aria-label="Gösterge birimi">{options.map(id=><button type="button" key={id} aria-pressed={unit===id} onClick={()=>choose(id)}>{PERFORMANCE_UNITS[id]}</button>)}</div>
   <div className="perf-range" role="group" aria-label="Hızlı tarih aralığı">{[30,90,180].map(days=>{const r=performancePeriod(days);return <button type="button" key={days} aria-pressed={filters.from===r.from&&filters.to===r.to} onClick={()=>setPeriod(days)}>Son {days} gün</button>;})}</div>
  </div>
  <form className="record-filters perf-filters no-print" onSubmit={run} aria-label="Gösterge filtreleri">
   <span className="perf-filter-label"><SlidersHorizontal size={17}/> Filtreler</span>
   <RecordFilterFields value={draft} onChange={setDraft} dateLabel="Teklif tarihi"/>
   <button className="button primary" disabled={loading||!draft.from||!draft.to||invalidDateRange(draft)}>Uygula</button>
   <button type="button" className="button secondary" onClick={()=>{const next=defaults();setDraft(next);setFilters(next);}}>Temizle</button>
   <ExcelRecords title={'TALAŞ Gösterge Paneli - '+PERFORMANCE_UNITS[unit]} rows={exportRows} disabled={loading||!data}/>
   <button type="button" className="button secondary perf-refresh" aria-label="Göstergeleri yenile" disabled={loading} onClick={()=>setNonce(i=>i+1)}><RefreshCw size={17}/></button>
  </form>
  {error&&<p role="alert" className="crm-error">{error} <button type="button" className="button secondary" onClick={()=>setNonce(i=>i+1)}>Yeniden dene</button></p>}
  {loading?<p role="status" className="perf-scope perf-loading">Göstergeler hesaplanıyor…</p>:data&&<div className="perf-content">
   <p className="perf-scope" role="status"><CalendarDays size={17}/><strong>{PERFORMANCE_UNITS[unit]}</strong> · {filtersLabel(data.filters)}</p>
   <div className="perf-section-title"><h2>Dönem özeti</h2><span>Seçili filtreler</span></div>
   <div className="perf-kpis">{cards.map(({label,value,sub,icon:Icon,tone})=><article className="panel perf-kpi" key={label} data-tone={tone}><Icon size={20}/><h2>{label}</h2><strong>{value}</strong><small>{sub}</small></article>)}</div>
   <div className="perf-section-title"><h2>Aylık karşılaştırmalar</h2><span>Teklif tarihine göre</span></div>
   <div className="perf-charts" key={unit+':'+filtersLabel(data.filters)}>
    {showSales&&<Chart heading="Teklif ve sipariş" detail="Aynı ayın tekliflerine ait parça adetleri" first="Teklif edilen" second="Sipariş edilen" suffix="adet" points={sales.map(r=>({key:r.month,a:r.offeredPieces,b:r.orderedPieces}))}/>}
    {showProduction&&<Chart heading="Planlanan ve üretilen" detail={mode==='simple'?'Tezgâha atanan ve tamamlanan parçalar':'İş emrine alınan ve son operasyonu tamamlanan parçalar'} first="Planlanan" second="Üretilen" suffix="adet" points={production.map(r=>({key:r.month,a:r.plannedPieces,b:r.producedPieces}))}/>}
    {showProduction&&<Chart featured heading="Üretim süresi karşılaştırması" detail={p.compared?fmt(p.compared)+' karşılaştırılan kayıt · '+fmt(pendingTime)+' kıyas dışı kayıt':'Henüz karşılaştırılabilir süre kaydı yok.'} first="Planlanan" second="Gerçekleşen" suffix="dk" points={production.map(r=>({key:r.month,a:r.planMinutes,b:r.actualMinutes,known:r.compared>0}))}/>}
   </div>
   <aside className="panel perf-method"><Settings2 size={20}/><div><h2>Rakamlar nasıl hesaplanıyor?</h2>
    <p>Ay, teklifin tarihidir. Eski tarihli bir teklif bugün siparişe dönüşürse kendi teklif ayına eklenir. Teklif ve sipariş kartları belge sayısını, alt satırları parça adedini gösterir. İptal edilenler hesaba katılmaz.</p>
    {showProduction&&<p>{mode==='simple'?'Üretim adedi “Üretimi bitir” kayıtlarından gelir. Süre, tamamlanan aynı kalemler için planlanan dakika/adet × tamamlanan adet ile kayıtlı toplam sürenin karşılaştırmasıdır.':'Üretim adedi son operasyondaki sağlam parçadır; kalite kabulü değildir. Telafi iş emirleri ana adetlere tekrar yazılmaz. Süre planı fiilen işlenen adetler ve parti hazırlığı üzerinden hesaplanır.'} Planı veya gerçekleşen süresi eksik kayıtlar süre kıyasına girmez.</p>}
   </div></aside>
  </div>}
 </div>;
}
