'use client';
import {ArrowUpRight,BarChart3,CalendarDays,FilePlus2,Gauge} from 'lucide-react';
import type {AppView} from '../lib/navigation';

export default function WorkspaceBanner({simple,canQuote,canPlan,canPerformance=false,navigate}:{simple:boolean;canQuote:boolean;canPlan:boolean;canPerformance?:boolean;navigate:(v:AppView)=>Promise<boolean>}){
 const date=new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',weekday:'long',timeZone:'Europe/Istanbul'}).format(new Date());
 return <section className={simple?"atelier-banner atelier-banner-simple":"atelier-banner"}>
  <div className="atelier-intro"><div className="atelier-date"><CalendarDays size={15}/>{date}</div>
   <h1>{simple?'Atölye özeti':'Atölye merkezi'}</h1>
   <p>{simple?'Teklifler, siparişler ve tezgâh planı.':'Üretim, planlama ve teslimat takibi.'}</p>
   <div className="atelier-actions">{canQuote&&<button className="button" onClick={()=>navigate('batch')}><FilePlus2 size={17}/>{simple?'Manuel teklif oluştur':'Teklif oluştur'}</button>}
   {canPlan&&<button className="button" onClick={()=>navigate('capacity')}><Gauge size={17}/>Tezgâh planı<ArrowUpRight size={14}/></button>}{canPerformance&&<button className="button" onClick={()=>navigate('performance')}><BarChart3 size={17}/>Gösterge paneli</button>}</div>
  </div>
  <div className="atelier-drawing" aria-hidden="true"><div className="technical-ring"/><div className="machined-part"><div className="flange-shadow"/><div className="flange-body"/><div className="flange-face">{Array.from({length:8},(_,i)=><i key={i} style={{transform:'rotate('+i*45+'deg) translateY(-78px)'}}/>)}</div><div className="flange-hub"/><div className="flange-bore"/></div></div>
 </section>;
}
