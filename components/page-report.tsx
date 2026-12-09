'use client';
import {useEffect,useState,type RefObject} from 'react';
import {Search,ChartNoAxesCombined} from 'lucide-react';
import {filterReport,type PageRow} from '../lib/page-report';
import {fieldsFromColumns,invalidDateRange,type RecordFields,type RecordFilters} from '../lib/record-filters';
import {RecordFilterFields,ExcelRecords} from './record-filters';
const records='[data-report-fields],[data-report-meta],[data-report-record],tbody tr,article,.queue-card,.recent-row,.ci-row,.order-card,.activity-row,.erp-job-card,.erp-package-card,.user-card,.notice-item,.team-task,.simple-card,li';
function collect(root:HTMLElement,title:string){
 const visible=(el:HTMLElement)=>el.getClientRects().length>0&&!el.closest('[hidden],[inert],dialog,[role=dialog],[data-report-tools],nav,header,aside');
 const find=(selector:string)=>Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(visible);
 let blocks=find(records);
 if(!blocks.length)blocks=find('section.panel,.panel,fieldset,section,.ci-stats>*,.atelier-metric');
 const candidates=new Set(blocks);
 blocks=blocks.filter(el=>{for(let parent=el.parentElement;parent&&parent!==root;parent=parent.parentElement)if(candidates.has(parent))return false;return true;});
 const readText=(el:HTMLElement)=>{
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),values:string[]=[];
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   const parent=node.parentElement;if(!parent||parent.closest('input,select,textarea,script,style,[aria-hidden=true]')||!visible(parent)||getComputedStyle(parent).visibility!=='visible')continue;
   const button=parent.closest('button');if(button&&button!==el)continue;
   const value=node.textContent?.trim();if(value)values.push(value);
  }
  return values.join(' ').replace(/\s+/g,' ');
 };
 const rows:PageRow[]=[];
 for(const el of blocks){
  let meta:RecordFields|undefined;
  if(el.dataset.reportMeta){try{meta=JSON.parse(el.dataset.reportMeta) as RecordFields;}catch{/* Optional report metadata. */}}
  if(el.dataset.reportFields){
   try{const fields=JSON.parse(el.dataset.reportFields) as Record<string,string|number>;
    rows.push({group:el.dataset.reportGroup||title,headings:Object.keys(fields),cells:Object.values(fields),fields:meta});continue;
   }catch{/* Fall back to visible cells. */}
  }
  const override=el.dataset.reportRecord;
  const content=override?[override]:Array.from(el.children).flatMap(child=>{
    if(!(child instanceof HTMLElement)||!visible(child)||child.matches('button,select,input,textarea,svg,form')||child.querySelector('input[type=password]'))return [];
    const str=readText(child);return str?[str]:[];
  });
  const group=el.dataset.reportGroup||el.closest('section,table,fieldset')?.querySelector('h2,h3,caption,legend')?.textContent?.trim()||title;
  if(el instanceof HTMLTableRowElement&&!override){
   const columnLabels=Array.from(el.closest('table')?.querySelectorAll('thead tr:last-child th')??[]).map(th=>th.textContent?.trim()??'');
   const cols=Array.from(el.cells).map((cell,i)=>({name:cell.dataset.label||columnLabels[i]||'',text:visible(cell)?readText(cell):''})).filter(c=>c.text);
   if(cols.length){rows.push({group,headings:cols.map(c=>c.name),cells:cols.map(c=>c.text),fields:meta});continue;}
  }
  if(content.length)rows.push({group,cells:content,fields:meta});
 }
 return rows;
}
export default function PageReport({root,title}:{root:RefObject<HTMLDivElement|null>;title:string}){
 const [preview,setPreview]=useState(false),[maxRows,setMaxRows]=useState(80),[rows,setRows]=useState<PageRow[]>([]),[query,setQuery]=useState(''),[group,setGroup]=useState(''),[criteria,setCriteria]=useState<RecordFilters>({});
 const [queryDraft,setQueryDraft]=useState(''),[criteriaDraft,setCriteriaDraft]=useState<RecordFilters>({});
 useEffect(()=>{setPreview(false);setMaxRows(80);setQuery('');setQueryDraft('');setGroup('');setCriteria({});setCriteriaDraft({});},[title]);
 useEffect(()=>{
  const el=root.current;if(!el)return;
  const refresh=()=>setRows(collect(el,title));
  let timer:ReturnType<typeof setTimeout>;
  refresh();
  const observer=new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(refresh,160);});
  observer.observe(el,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','inert','data-report-fields','data-report-meta','data-report-group']});
  return()=>{clearTimeout(timer);observer.disconnect();};
 },[root,title]);
 const filtered=filterReport(rows,query,group,criteria);
 const dimensions=rows.map(r=>r.fields??fieldsFromColumns(r.headings,r.cells));
 const date=dimensions.some(r=>r.date),part=dimensions.some(r=>r.parts?.length),customer=dimensions.some(r=>r.customer);
 const active=Boolean(query.trim()||group||Object.values(criteria).some(Boolean));
 const open=preview||active;
 const pending=!!queryDraft.trim()||Object.values(criteriaDraft).some(Boolean);
 function apply(){if(!invalidDateRange(criteriaDraft)){setQuery(queryDraft.trim());setCriteria({...criteriaDraft});setMaxRows(80);setPreview(true);}}
 function clear(){setCriteria({});setCriteriaDraft({});setQuery('');setQueryDraft('');setGroup('');setMaxRows(80);setPreview(false);}
 return <section aria-label="Sayfa filtreleri" className="page-report-tools no-print" data-report-tools="">
  <form className="page-report-filter-form" onSubmit={e=>{e.preventDefault();apply();}}><div className="page-report-bar"><strong>Sayfa filtreleri</strong><label><Search size={16}/><input aria-label="Sayfa kayıtlarında ara" placeholder="Kayıtlarda ara" value={queryDraft} type="search" onChange={e=>setQueryDraft(e.target.value)}/></label><button type="submit" className="button primary" disabled={invalidDateRange(criteriaDraft)}>Ara</button>
   {new Set(rows.map(r=>r.group)).size>1&&<select aria-label="Rapor bölümü" value={group} onChange={e=>{setGroup(e.target.value);setMaxRows(80);}}><option value="">Tüm bölümler</option>{Array.from(new Set(rows.map(r=>r.group))).map(g=><option key={g}>{g}</option>)}</select>}
   <ExcelRecords title={title} rows={filtered} disabled={!filtered.length} load={async()=>{const current=root.current?collect(root.current,title):[];setRows(current);return filterReport(current,query,group,criteria);}}/>
  </div>
  {(date||part||customer||active||pending)&&<div className="record-filters"><RecordFilterFields value={criteriaDraft} onChange={setCriteriaDraft} date={date||!!criteriaDraft.from||!!criteriaDraft.to} part={part||!!criteriaDraft.part} customer={customer||!!criteriaDraft.customer}/>{(date||part||customer)&&<button type="submit" className="button primary" disabled={invalidDateRange(criteriaDraft)}>Filtrele</button>}{(active||pending)&&<button type="button" className="button secondary" onClick={clear}>Filtreleri temizle</button>}</div>}</form>
  <div className="report-summary"><small role="status">{filtered.length} {active?'eşleşen ':''}kayıt · Bu ekranda yüklenen kayıtlar</small>{!active&&filtered.length>0&&<button type="button" className="button secondary" aria-expanded={open} onClick={()=>setPreview(!preview)}><ChartNoAxesCombined size={16}/>{open?'Kayıtları gizle':'Kayıtları göster'}</button>}</div>
  {open&&(!filtered.length?<p>Bu filtrelerle eşleşen kayıt yok.</p>:<><div className="page-report-results">{filtered.slice(0,maxRows).map((r,i)=><div key={i}><small>{r.group}</small><span>{r.cells.join(' · ')}</span></div>)}</div>{filtered.length>maxRows&&<button type="button" className="button secondary" onClick={()=>setMaxRows(n=>n+80)}>Daha fazla kayıt göster</button>}</>)}
 </section>;
}
