'use client';
import {useEffect,useRef,useState} from 'react';
import {allowed,type Access} from '../lib/access';
import {simpleGroups,canRecordSimpleProduction,simpleShippedFor,simpleQuoteStatus,simpleOpenQuantity,SIMPLE_QUOTE_STATUS_LABELS,simpleOrderStatus,SIMPLE_ORDER_STATUS_LABELS,canOpenCiroAfterShipment,type SimpleOrderStatus} from '../lib/simple-mode';
import {crmAPI,downloadBlob,type WorkspaceState} from '../lib/crm-client';
import {formatMoney,orderTotal,quoteTotal,todayISO,type Quote,type QuoteLine,type Preferences} from '../lib/quote-domain';
import type {AppView} from '../lib/navigation';
import AutomationSettings from "./automation-settings";
import {FileText,Wallet,ChevronRight} from 'lucide-react';
import MachineQueue from './machine-queue';
import AtelierOverview from './atelier-overview';
import ManualQuote from './manual-quote';
import CompaniesManager from './companies-manager';

import MaterialLibrary from './material-library';
import WorkModal from './work-modal';
import {RecordFilterFields,ExcelRecords,RecordPagination} from './record-filters';
import {filterQuotes,quoteReportRow,quoteFields,pageSlice,QUOTE_PAGE_SIZE,loadQuotePages,type QuoteListStage} from '../lib/quote-list-filters';
import PartThumbnail from './part-thumbnail';
import {processUnitCents} from '../lib/processes';
import QueuePicture,{type PictureCache} from './queue-picture';
import {matchesRecord,invalidDateRange,type RecordFilters} from '../lib/record-filters';
import {SimpleProductionControl,type SimpleProductionAction} from './simple-production-control';
type Action='order'|'dispatch';
const titles:Partial<Record<AppView,string>>={dashboard:'Ana sayfa',batch:'Manuel teklif',quotes:'Tekliflerim',orders:'Siparişlerim',capacity:'Tezgâh planı',reports:'Atölye raporu','order-flow':'İş akışı','sales-summary':'Finans',companies:'Firmalar',materials:'Malzemeler','part-search':'Parça numarası ara'};
export default function SimpleWorkspace({view,access,navigate,navigateModule=navigate,onPreferences,targetId}:{view:AppView;access:Access;navigate:(v:AppView)=>Promise<boolean>;navigateModule?:(v:AppView)=>Promise<boolean>;onPreferences:(p:Preferences)=>void;targetId?:{id:string;nonce:number}|null}){

 const [criteriaDraft,setCriteriaDraft]=useState<RecordFilters>({}),[queryDraft,setQueryDraft]=useState('');
 const quoteEntry=useRef<{criteria:RecordFilters;query:string}|null>(null);
 const [pictureCache]=useState<PictureCache>(()=>({images:new Map(),tail:Promise.resolve()}));
 const [detailId,setDetailId]=useState<string|null>(null),[shipmentDone,setShipmentDone]=useState<{id:string; number:string}|null>(null),[stage,setStage]=useState<QuoteListStage>('all'),[orderStatus,setOrderStatus]=useState<'all'|SimpleOrderStatus>('all'),[criteria,setCriteria]=useState<RecordFilters>({}),[index,setIndex]=useState(0);
 const [data,setData]=useState<WorkspaceState|null>(null),[quotes,setQuotes]=useState<Quote[]>([]),[customer,setCustomer]=useState(''),[filter,setFilter]=useState('all'),[query,setQuery]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[dialog,setDialog]=useState<{q:Quote;l:QuoteLine;action:Action}|null>(null),[value,setValue]=useState(''),[number,setNumber]=useState(''),[date,setDate]=useState(todayISO());
 async function reload(){const state=await crmAPI.load();const rows=await loadQuotePages(state.quotes,state.cursor,crmAPI.more);setData(state);onPreferences(state.preferences.value);setQuotes(rows);}
 useEffect(()=>{reload().catch(e=>setError(String(e)));},[access.member.id]);
 useEffect(()=>{const entry=view==='quotes'?quoteEntry.current:null;quoteEntry.current=null;setQuery(entry?.query??'');setQueryDraft(entry?.query??'');setCriteria(entry?.criteria??{});setCriteriaDraft(entry?.criteria??{});setIndex(0);setStage(entry?'pending':'all');setOrderStatus('all');setError('');setMessage('');setDialog(null);setDetailId(null);setShipmentDone(null);},[view]);
 useEffect(()=>{if((view==='quotes'||view==='orders')&&targetId)setDetailId(targetId.id);},[view,targetId]);
 async function openPending(){
  if(quoteEntry.current)return;
  quoteEntry.current={criteria,query};
  if(!await navigate('quotes'))quoteEntry.current=null;
 }
 const update=(q:Quote)=>setQuotes(rows=>[q,...rows.filter(x=>x.id!==q.id)]);
 const pending=useRef(false);
 async function run(fn:()=>Promise<unknown>){if(pending.current)return;pending.current=true;setBusy(true);setError('');setMessage('');try{await fn();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{pending.current=false;setBusy(false);}}
 async function change(q:Quote,fields:Record<string,unknown>){const r=await crmAPI.action('quote.update',{id:q.id,data:{expectedRevision:q.revision,...fields}});if(!r.quote)throw Error('İşlemin kaydedildiği doğrulanamadı.');update(r.quote);setMessage('Kaydedildi.');return r.quote;}
 const [deliveryDate,setDeliveryDate]=useState('');
 function open(q:Quote,l:QuoteLine,action:Action){setDeliveryDate(l.requestedDeliveryDate??'');setDialog({q,l,action});setValue(String(action==='order'?l.quantity:Math.max(0,l.orderedQuantity-simpleShippedFor(q,l))));setDate(todayISO());setNumber('');}
 function production(q:Quote,l:QuoteLine,action:SimpleProductionAction){return run(async()=>{await change(q,{action,lineId:l.id});setMessage(action==='production-start'?'Üretim başladı. Süre otomatik tutuluyor.':'Üretim tamamlandı. Geçen süre kaydedildi.');});}
 async function pdf(q:Quote){if(q.pdfReady){const bytes=await crmAPI.pdf(q.id);downloadBlob(new Blob([bytes as BlobPart],{type:"application/pdf"}),q.pdfFilename||q.number+".pdf");return;}const {generateQuotePDF}=await import('../lib/quote-pdf');const {quoteImageBytes}=await import('../lib/quote-images');const bytes=await generateQuotePDF(q,undefined,await quoteImageBytes(q,crmAPI));downloadBlob(new Blob([bytes as BlobPart],{type:'application/pdf'}),q.number+'.pdf');}
 if(!data)return <section className="panel simple-panel">{error||'Kayıtlar yükleniyor…'}{error&&<button className="button" onClick={()=>run(reload)}>Yeniden dene</button>}</section>;
 const machines=data.preferences.value.physicalMachines??[],orders=quotes.filter(q=>q.stage!=='cancelled'&&q.lines.some(l=>l.orderedQuantity>0)),parts=orders.flatMap(q=>q.lines.filter(l=>l.orderedQuantity>0).map(l=>({q,l})));
 const ordersForList=quotes.filter(q=>{const status=simpleOrderStatus(q);return status!==null&&(orderStatus==='all'||orderStatus===status);});
 const statusKey=(q:Quote)=>{const order=view==='orders'||view==='reports'||view==='order-flow'?simpleOrderStatus(q):null;return order??simpleQuoteStatus(q);};
 const statusLabel=(q:Quote)=>{const key=statusKey(q);return ((view==='orders'||view==='reports'||view==='order-flow')&&simpleOrderStatus(q))?SIMPLE_ORDER_STATUS_LABELS[key as SimpleOrderStatus]:SIMPLE_QUOTE_STATUS_LABELS[simpleQuoteStatus(q)];};
 const visible=simpleGroups(access).flatMap(g=>g.items.map(i=>i.id)),can=(r:Parameters<typeof allowed>[1])=>allowed(access,r);
 const canCiro=can('editAccounting')&&access.authMode!=='temporary';
 const matches=(l:QuoteLine)=>matchesRecord({parts:[l.partNo]},{part:criteria.part||query})&&(filter==='all'||filter==='order'&&l.orderedQuantity>0||filter==='quote'&&l.quantity>0);
 const orderedOnly=view==='orders'||view==='sales-summary'||view==='reports';
 const list=filterQuotes(view==='reports'?orders.filter(q=>q.lines.some(l=>simpleOpenQuantity(q,l)>0&&matchesRecord({parts:[l.partNo]},{part:criteria.part}))):view==='orders'?ordersForList:orderedOnly?orders:quotes,view==='quotes'||view==='dashboard'?stage:'all',criteria,view==='part-search'?'':query,orderedOnly,simpleQuoteStatus).filter(q=>view!=='part-search'||q.lines.some(matches));
 const page=Math.min(index,Math.max(0,Math.ceil(list.length/QUOTE_PAGE_SIZE)-1));
 const detail=quotes.find(q=>q.id===detailId);
 const visibleLines=(q:Quote)=>q.lines.filter(l=>(!orderedOnly||l.orderedQuantity>0)&&(view!=='reports'||simpleOpenQuantity(q,l)>0)&&(view!=='part-search'||matches(l))&&matchesRecord({parts:[l.partNo]},{part:criteria.part}));
 const reportLine=(q:Quote,l:QuoteLine)=>({group:statusLabel(q),fields:{...quoteFields(q),parts:[l.partNo]},headings:['Teklif no','Teklif tarihi','Müşteri','Parça no','Teklif adedi','Sipariş adedi','Birim fiyat','Döviz',...(view==='reports'?['Kalan iş adedi']:[])],cells:[q.number,q.date,q.customer.name,l.partNo,l.quantity,l.orderedQuantity,(l.unitPriceCents+processUnitCents(l))/100,q.currency,...(view==='reports'?[simpleOpenQuantity(q,l)]:[])]});
 const reportRows=()=>['quotes','dashboard','order-flow'].includes(view)?list.map(q=>({...quoteReportRow(q),group:statusLabel(q)})):list.flatMap(q=>visibleLines(q).map(l=>reportLine(q,l)));
 const reportParts=list.flatMap(q=>visibleLines(q).map(l=>({q,l})));
 const clear=()=>{setCriteria({});setCriteriaDraft({});setQuery('');setQueryDraft('');setFilter('all');setStage('all');setOrderStatus('all');setIndex(0);};
 const filterBar=<form className="record-filters no-print" onSubmit={e=>{e.preventDefault();if(!invalidDateRange(criteriaDraft)){setCriteria({...criteriaDraft});setQuery(queryDraft.trim());setIndex(0);}}}>
  <label className="record-filter-field">Ara<input type="search" value={queryDraft} onChange={e=>setQueryDraft(e.target.value)} placeholder="Numara, müşteri veya parça"/></label>
  {(view==='quotes'||view==='dashboard')&&<label className="record-filter-field">Teklif durumu<select value={stage} onChange={e=>{setStage(e.target.value as QuoteListStage);setIndex(0);}}><option value="all">Tüm teklifler</option><option value="pending">Bekleyen teklifler</option>{Object.entries(SIMPLE_QUOTE_STATUS_LABELS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
  {view==='orders'&&<label className="record-filter-field">Sipariş durumu<select value={orderStatus} onChange={e=>{setOrderStatus(e.target.value as 'all'|SimpleOrderStatus);setIndex(0);}}><option value="all">Tüm siparişler</option>{Object.entries(SIMPLE_ORDER_STATUS_LABELS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
  {view==='part-search'&&<label className="record-filter-field">Kayıt türü<select value={filter} onChange={e=>{setFilter(e.target.value);setIndex(0);}}><option value="all">Hepsi</option><option value="quote">Teklif</option><option value="order">Sipariş</option></select></label>}
  <RecordFilterFields value={criteriaDraft} onChange={setCriteriaDraft} dateLabel="Teklif tarihi"/><button type="submit" className="button primary" disabled={invalidDateRange(criteriaDraft)}>Filtrele</button><button type="button" className="button secondary" onClick={clear}>Filtreleri temizle</button><ExcelRecords title={titles[view]??'Kayıtlar'} rows={[]} load={async()=>reportRows()} disabled={!list.length}/>
 </form>;
 function offerCard(q:Quote){
  const lines=visibleLines(q),partList=lines.map(l=>l.partNo);
  return <article key={q.id} className="panel simple-panel compact-offer" data-report-group={statusLabel(q)} data-report-fields={JSON.stringify({'Teklif no':q.number,'Teklif tarihi':q.date,Müşteri:q.customer.name,'Parça numaraları':partList.join(', '),Tutar:(orderedOnly?orderTotal(q):quoteTotal(q))/100,Döviz:q.currency})}>
   <button type="button" className="compact-offer-button" aria-label={q.number+' detaylarını aç'} onClick={()=>setDetailId(q.id)}>
    <span className="record-icon"><FileText size={19}/></span><span className="compact-offer-main"><strong>{q.number} · {q.customer.name}</strong><small>{q.date.split('-').reverse().join('.')} · {partList.slice(0,5).join(', ')}{partList.length>5?' +'+(partList.length-5)+' parça':''}</small></span>
    <span className="compact-offer-values"><b>{formatMoney(orderedOnly?orderTotal(q):quoteTotal(q),q.currency)}</b><span className="stage-chip" data-stage={statusKey(q)}>{statusLabel(q)}</span></span><ChevronRight size={17}/>
   </button>
  </article>;
 }



 return <section className="automation-workspace simple-space">{view!=='dashboard'&&<header className="page-heading"><div><h1>{titles[view]}</h1></div>{view==='reports'&&<button className="button secondary no-print" onClick={()=>window.print()}>Raporu yazdır</button>}</header>}
 {error&&<div className="crm-error" role="alert">{error} <button className="button" onClick={()=>run(reload)}>Yenile</button></div>}{message&&<p role="status">{message}</p>}
 {['quotes','orders','reports','order-flow','part-search'].includes(view)&&filterBar}
 {view==='dashboard'&&<AtelierOverview
  records={list} distribution={filterQuotes(quotes,'all',criteria,query,false,simpleQuoteStatus)}
  machines={machines.map(m=>m.id)} part={criteria.part} stage={stage} setStage={setStage} navigate={navigateModule} openPending={openPending}
  visible={visible} canQuotes={can('quotes')} canCiro={canCiro} filters={filterBar}
  recent={list.length?list.slice(0,5).map(offerCard):<p className="aog-empty">Bu filtrelere uyan teklif yok.</p>} count={list.length}/>}


 {view==='batch'&&(can('editSales')?<ManualQuote initialCustomer={customer} companies={data.companies} onSaved={q=>{update(q);navigate('quotes');}}/>:<p>Teklif düzenleme yetkisi gerekli.</p>)}
 {view==='settings'&&<AutomationSettings simple preferences={data.preferences} email={data.email} api={crmAPI} onSaved={preferences=>{setData({...data,preferences});onPreferences(preferences.value);}}/>}
 {view==='companies'&&<CompaniesManager api={crmAPI} companies={data.companies} onChanged={reload} canEdit={can('editCompanies')} canQuote={can('batch')&&can('editSales')} onNewQuote={id=>{setCustomer(id);navigate('batch');}}/>}
 {view==='materials'&&<MaterialLibrary api={crmAPI} preferences={data.preferences} canPrice={can('editCosts')} onSaved={preferences=>{setData({...data,preferences});onPreferences(preferences.value);}}/>}
 {view==='capacity'&&<MachineQueue parts={parts} machines={machines} company={data.preferences.value.issuer.name} edit={can('editPlanning')} busy={busy} production={canRecordSimpleProduction(access)?(p,action)=>production(p.q,p.l,action):undefined} move={(p,id,rank)=>run(()=>change(p.q,{action:'plan',lineId:p.l.id,machineId:id||null,rank}))} saveMinutes={async(p,minutes)=>{await change(p.q,{action:'plan',lineId:p.l.id,plannedMinutes:minutes});}}/>}
 {view==='reports'&&<><div className="simple-grid">
  <div className="panel simple-panel"><h3>Kalan üretim yükü</h3><strong>{reportParts.reduce((n,{q,l})=>n+simpleOpenQuantity(q,l),0)} adet</strong></div>
  <div className="panel simple-panel"><h3>Açık işlerin kalan plan süresi</h3><strong>{reportParts.reduce((n,{q,l})=>n+(l.plannedMinutes??0)*simpleOpenQuantity(q,l),0).toLocaleString('tr')} dk</strong></div>
  <div className="panel simple-panel"><h3>Açık işlerde kaydedilen süre</h3><strong>{reportParts.reduce((n,{l})=>n+(l.actualMinutes??0),0).toLocaleString('tr',{maximumFractionDigits:2})} dk</strong></div>
 </div><p className="muted-note">Tamamlanan, sevk edilen veya faturalanan adet açık yüke girmez. Kısmi işte yalnız kalan adet sayılır.</p></>}
 {view==='sales-summary'&&<section className="panel simple-panel"><h2>CİRO ön muhasebe</h2>{canCiro?<><p>Faturaları, açık alacakları, tahsilatları ve kasa hareketlerini CİRO’da takip edin.</p><a className="button primary" href="/ciro" target="_blank" rel="noopener"><Wallet size={18}/>CİRO’yu aç</a></>:<p>CİRO için finans yetkisi olan bir kullanıcıyla giriş yapın.</p>}</section>}
 {view==='order-flow'&&<p>Manuel teklif → Sipariş → Üretim → Sevk. Durumu ve parçaları görmek için kaydı açın.</p>}
 {['quotes','orders','order-flow','part-search','reports'].includes(view)&&<>
  <p role="status">{list.length} eşleşen {view==='quotes'?'teklif':'kayıt'}</p>
  {!list.length&&<p>Eşleşen kayıt bulunamadı.</p>}
  {pageSlice(list,page).map(offerCard)}
  <RecordPagination page={page} total={list.length} size={QUOTE_PAGE_SIZE} onChange={setIndex}/>
 </>}
 {detail&&!dialog&&<WorkModal title={detail.number+' · '+detail.customer.name} wide onClose={()=>setDetailId(null)}>
  <div className="record-heading"><strong>{formatMoney(view==='orders'||view==='reports'?orderTotal(detail):quoteTotal(detail),detail.currency)}</strong><span className="stage-chip" data-stage={statusKey(detail)}>{statusLabel(detail)}</span></div>
  {view==='orders'&&(error?<p role="alert" className="crm-error">{error} <button className="button secondary" disabled={busy} onClick={()=>run(reload)}>Yenile</button></p>:message&&<p role="status">{message}</p>)}
  {view==='orders'&&shipmentDone?.id===detail.id&&<p role="status">Sevk kaydedildi · İrsaliye {shipmentDone.number}</p>}
  {view==='order-flow'&&<ol className="simple-flow-events">
   <li>Teklif: {detail.date.split('-').reverse().join('.')}</li>
   <li>Sipariş: {detail.lines.reduce((sum,l)=>sum+l.orderedQuantity,0)} adet</li>
   <li>Sevk: {detail.lines.reduce((sum,l)=>sum+simpleShippedFor(detail,l),0)} adet</li>
  </ol>}
  {detail.lines.filter(l=>view!=='orders'||l.orderedQuantity>0).map(l=><article key={l.id} className="simple-card simple-detail-part">
   {l.thumbnailAssetId?<PartThumbnail line={l} api={crmAPI} disabled onSaved={()=>{}}/>:<QueuePicture part={{l}} cache={pictureCache}/>}
   <div><h3>{l.partNo}</h3><p>Teklif: {l.quantity} adet · Sipariş: {l.orderedQuantity} adet · Birim fiyat: {formatMoney(l.unitPriceCents+processUnitCents(l),detail.currency)}</p>
   {(l.manualCycleMinutes!=null||l.manualSetupMinutes!=null)&&<p>Teklif tahmini: İşleme {l.manualCycleMinutes??'—'} dk/adet · Hazırlık {l.manualSetupMinutes??'—'} dk/parti</p>}
   <p>Planlanan {l.plannedMinutes?l.plannedMinutes+' dk/adet':'—'} · Gerçekleşen {l.actualMinutes!=null?l.actualMinutes.toLocaleString('tr-TR')+' dk (toplam)':'—'}</p>
   {!!l.orderedQuantity&&<p>Müşteri termini: {l.requestedDeliveryDate?.split('-').reverse().join('.')||'Kayıtlı değil'}</p>}{!!l.orderedQuantity&&<p>Kalan üretim: {simpleOpenQuantity(detail,l)} adet{view==='orders'&&' · Sevk: '+simpleShippedFor(detail,l)+' / '+l.orderedQuantity+' adet'}</p>}
   {l.simpleDispatches?.map((s,i)=><small key={i}>İrsaliye {s.number} · {s.date.split('-').reverse().join('.')} · {s.quantity} adet</small>)}
   <div className="simple-fields">
    {view==='part-search'&&<>{l.modelAssetId&&<a href={'/api/workspace/files?id='+encodeURIComponent(l.modelAssetId)}>STEP indir</a>}{l.drawingAssetIds.map((id,i)=><a key={id} href={'/api/workspace/files?id='+encodeURIComponent(id)}>Teknik resim {i+1}</a>)}</>}
    {detail.stage!=='cancelled'&&view==='quotes'&&l.orderedQuantity<l.quantity&&can('editSales')&&<button className="button secondary" onClick={()=>open(detail,l,'order')}>Sipariş oluştur</button>}
    {view==='orders'&&detail.stage!=='cancelled'&&simpleOrderStatus(detail)!=='closed'&&<><SimpleProductionControl quote={detail} line={l} busy={busy} onAction={canRecordSimpleProduction(access)?action=>production(detail,l,action):undefined}/>{can('editShipment')&&!l.simpleProduction?.active&&simpleShippedFor(detail,l)<l.orderedQuantity&&<button className="button secondary" disabled={busy} onClick={()=>open(detail,l,'dispatch')}>Sevk et</button>}</>}
   </div></div>
  </article>)}
  <div className="simple-fields"><button className="button secondary" disabled={busy} onClick={()=>run(()=>pdf(detail))}>Teklifi PDF indir</button>
  {view==='orders'&&canOpenCiroAfterShipment(access,detail.lines.some(l=>simpleShippedFor(detail,l)>0))&&<a className="button secondary" href={'/ciro?order='+encodeURIComponent(detail.id)} target="_blank" rel="noopener">CİRO’da aç</a>}</div>
 </WorkModal>}

 {dialog&&<WorkModal title={dialog.l.partNo+' · '+({order:'Sipariş oluştur',dispatch:'Sevk et'}[dialog.action])} onClose={()=>{if(!busy)setDialog(null);}}><form className="simple-form" onSubmit={e=>{e.preventDefault();run(async()=>{const {q,l,action}=dialog;const saved=await change(q,action==='order'?{action,quantities:{[l.id]:Number(value)},deliveryDates:{[l.id]:deliveryDate}}:{action,lineId:l.id,number,date,quantity:Number(value)});setDialog(null);if(action==='dispatch'){setMessage('Sevk kaydedildi.');if(canOpenCiroAfterShipment(access,saved.lines.some(part=>simpleShippedFor(saved,part)>0))){setShipmentDone({id:saved.id,number:number.trim()});}else{setShipmentDone(null);setDetailId(null);}}});}}><label>{dialog.action==='order'?'Toplam sipariş adedi':'Sevk adedi'}<input type="number" required min={dialog.action==='order'?Math.max(1,dialog.l.orderedQuantity):1} step="1" value={value} onChange={e=>setValue(e.target.value)}/></label>{dialog.action==='order'&&<label>Müşterinin istediği teslim tarihi<input required type="date" disabled={!!dialog.l.requestedDeliveryDate} value={deliveryDate} onChange={e=>setDeliveryDate(e.target.value)}/></label>}{dialog.action==='dispatch'&&<><label>İrsaliye no<input required maxLength={100} value={number} onChange={e=>setNumber(e.target.value)}/></label><label>Sevk tarihi<input required type="date" max={todayISO()} value={date} onChange={e=>setDate(e.target.value)}/></label></>}{error&&<p className="crm-error">{error}</p>}<button className="button primary" disabled={busy}>Kaydet</button></form></WorkModal>}</section>;
}
