'use client';
import {ArrowUpRight,Boxes,ChartNoAxesCombined,ClipboardList,FileText,GitBranch,Wallet} from 'lucide-react';
import ChartFill from './chart-fill';
import type {ReactNode} from 'react';
import {atelierOverview,countPendingAtelierQuotes,offerBars} from '../lib/atelier-overview';
import type {Quote} from '../lib/quote-domain';
import type {QuoteListStage} from '../lib/quote-list-filters';
import type {AppView} from '../lib/navigation';

type Props={records:Quote[];distribution:Quote[];machines:string[];part?:string;stage:QuoteListStage;setStage:(stage:QuoteListStage)=>void;navigate:(v:AppView)=>Promise<boolean>;openPending:()=>Promise<void>;visible:AppView[];canQuotes:boolean;canCiro:boolean;filters:ReactNode;recent:ReactNode;count:number;};
export default function AtelierOverview({records,distribution,machines,part,stage,setStage,navigate,openPending,visible,canQuotes,canCiro,filters,recent,count}:Props){
 const m=atelierOverview(records,machines,part),bars=offerBars(distribution);
 const max=Math.max(1,...bars.map(b=>b.count)),fmt=(n:number)=>n.toLocaleString('tr-TR');
 const cards=[
  {view:'quotes',label:'Bekleyen teklifler',value:fmt(countPendingAtelierQuotes(distribution)),description:'Çıkarılan veya gönderilen teklifler',icon:FileText,tone:'blue'},
  {view:'orders',label:'Açık siparişler',value:fmt(m.openOrders),description:'Tam sevk edilmemiş sipariş',icon:ClipboardList,tone:'indigo'},
  {view:'capacity',label:'Tezgâh bekleyen',value:fmt(m.plannedPending),description:`${fmt(m.plannedPendingPieces)} adet · ${fmt(m.activeMachines)} kayıtlı tezgâh`,icon:Boxes,tone:'cyan'},
 ] as const;
 return <div className="atelier-glass" aria-label="Atölye kontrol paneli">
  {canQuotes&&<div className="atelier-glass-filters">{filters}</div>}
  <div className="atelier-glass-kpis">{cards.filter(c=>visible.includes(c.view)).map(({view,label,value,description,icon:Icon,tone})=><button key={view} type="button" data-tone={tone} className="atelier-glass-kpi" onClick={()=>view==='quotes'?openPending():navigate(view)} aria-label={label+' · '+value+' · listeyi aç'}>
   <span className="aog-kpi-top"><span className="aog-icon"><Icon size={20}/></span><ArrowUpRight size={17} aria-hidden="true"/></span>
   <span>{label}</span><strong>{value}</strong><small>{description}</small>
  </button>)}</div>
  {canQuotes&&<div className="atelier-glass-grid">
   <section className="aog-panel" aria-label="Teklif durum dağılımı">
    <div className="aog-heading"><span className="aog-icon"><ChartNoAxesCombined size={20}/></span><div><h2>Teklif durumları</h2><p>Bir çubuğa dokunarak listeyi ve Excel’i filtrele.</p></div></div>
    {distribution.length?<div role="group" aria-label="Duruma göre filtre" className="aog-chart">
     {bars.map(({key,label,count},i)=><button type="button" key={key} aria-label={label+' · '+fmt(count)+' teklif'} aria-pressed={stage===key} data-tone={key} onClick={()=>setStage(stage===key?'all':key)}>
      <span>{label}</span><strong>{fmt(count)}</strong><span className="aog-track" aria-hidden="true"><ChartFill key={count+':'+max} value={count} max={max} delayIndex={i}/></span>
     </button>)}
    </div>:<p className="aog-empty">Bu filtrelere uyan teklif yok.</p>}
    {stage!=='all'&&<button type="button" className="aog-reset" onClick={()=>setStage('all')}>Durum filtresini kaldır</button>}
   </section>
   <section className="aog-panel aog-recent" aria-label="Son teklifler">
    <div className="aog-heading"><span className="aog-icon"><FileText size={20}/></span><div><h2>Son teklifler</h2><p>{fmt(count)} eşleşme · En fazla 5 kayıt</p></div><button type="button" className="aog-reset" onClick={()=>navigate('quotes')}>Tüm teklifler</button></div>
    {recent}
   </section>
  </div>}
  <div className="aog-quick">
   {visible.includes('order-flow')&&<button type="button" onClick={()=>navigate('order-flow')}><GitBranch size={19}/><span><strong>İş akışı</strong><small>Teklif · Sipariş · Üretim · Sevk</small></span><ArrowUpRight size={16}/></button>}
   {canCiro&&<a href="/ciro" target="_blank" rel="noopener"><Wallet size={19}/><span><strong>CİRO</strong><small>Ön muhasebe</small></span><ArrowUpRight size={16}/></a>}
  </div>
 </div>;
}
