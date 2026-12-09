'use client';
import {useEffect,useRef,useState} from 'react';
import {Pointer, X} from 'lucide-react';
import {MODULE_GUIDES} from '../lib/module-guides';
import {NAV_ITEMS,type AppView} from '../lib/navigation';
import {orientationAPI,orientationViews,type Orientation} from '../lib/orientation';
import type {Access} from '../lib/access';

type Props={access:Access;view:AppView;onNavigate:(view:AppView)=>Promise<boolean>;revisionKey:number};
const anchors:Partial<Record<AppView,readonly string[]>>={
 dashboard:['notice-counts','notice-counts','notice-item','notice-item'],
 calculator:['workshop-files','workshop-files','workshop-guide','workshop-route'],
 batch:['draft-start','draft-upload','draft-steps','draft-save'],
 production:['production-search','production-search','production-start','production-finish'],
 tools:['tool-animation','tool-filter','tool-new','tool-filter'],
 capacity:['capacity-period','capacity-period','capacity-new','capacity-period'],
 'part-search':['part-search','part-search','part-search','part-search'],
 reports:['report-type','report-type','report-filters','report-download'],
 users:['user-grid','user-grid','user-create','user-grid'],
 settings:['settings-workflow','settings-workflow','settings-save','settings-save'],
 quality:['quality-filters','quality-filters','quality-grid','quality-grid'],
 orders:['orders-search','orders-search','orders-actions','orders-actions'],
 quotes:['quotes-search','quotes-search','quotes-actions','quotes-actions'],
 'sales-summary':['sales-number','sales-number','sales-actions','sales-actions'],
 erp:['erp-search','erp-search','erp-controls','erp-controls'],
 materials:['material-search','material-search','material-info','material-info'],
 processes:['process-search','process-search','process-card','process-card'],
 companies:['company-search','company-search','company-actions','company-actions'],
 activity:['activity-search','activity-search','activity-row','activity-row'],
 recycle:['recycle-policy','recycle-policy','recycle-row','recycle-row'],
 knowledge:['knowledge-card','knowledge-card','knowledge-card','knowledge-card'],
 'machine-rates':['machine-inputs','machine-inputs','machine-save','machine-save'],
 scrap:['scrap-table','scrap-table','scrap-save','scrap-table'],
 'cam-preparation':['cam-parts','cam-parts','cam-fields','cam-fields'],
 'erp-roadmap':['roadmap-gate','roadmap-gate','roadmap-gate','roadmap-gate'],
 machines:['machine-profile','machine-profile','machine-profile','machine-profile'],
};
export default function OrientationGuide({access,view,onNavigate,revisionKey}:Props){
 const views=orientationViews(access);
 const [progress,setProgress]=useState<Orientation|null>(null);
 const [active,setActive]=useState<AppView|null>(null);
 const [phase,setPhase]=useState(0);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [rect,setRect]=useState<DOMRect|null>(null);
 const dialog=useRef<HTMLElement>(null);
 const launcher=useRef<HTMLButtonElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const pending=views.find(id=>!progress?.completed.includes(id)&&!progress?.skipped.includes(id));
 const finished=views.filter(id=>progress?.completed.includes(id)).length;
 const skipped=views.filter(id=>progress?.skipped.includes(id)).length;
 const showing=!!active&&active===view;

 async function refresh(){
  try{setProgress(await orientationAPI.own());setError('');}catch(e){setError(e instanceof Error?e.message:String(e));}
 }
 useEffect(()=>{void refresh();},[access.member.id,revisionKey]);
 useEffect(()=>{
  if(!showing)return;
  const anchor=anchors[view]?.[phase];
  const find=()=>Array.from(document.querySelectorAll<HTMLElement>(
   anchor?`[data-tour="${anchor}"], [data-tour="section-${view}"]`:`[data-tour="section-${view}"]`
  )).filter(el=>el.getClientRects().length&&el.getBoundingClientRect().height>0).sort((a,b)=>Number(b.dataset.tour===anchor)-Number(a.dataset.tour===anchor))[0];
  let target:HTMLElement|undefined;
  const position=()=>{
   const candidate=find();
   if(candidate!==target){target=candidate;target?.scrollIntoView({block:target.getBoundingClientRect().height>window.innerHeight*.4?'start':'center'});}
   const bounds=target?.getBoundingClientRect();
   if(!bounds){setRect(null);return;}
   const top=Math.max(6,bounds.top),left=Math.max(6,bounds.left);
   const bottom=Math.min(bounds.bottom,window.innerHeight-6,top+window.innerHeight*.27),right=Math.min(bounds.right,window.innerWidth-6);
   setRect(bottom>top&&right>left?new DOMRect(left,top,right-left,bottom-top):null);
  };
  position();
  const observer=new ResizeObserver(position);
  observer.observe(document.querySelector('.main-content')??document.body);
  window.addEventListener('scroll',position,true);
  window.addEventListener('resize',position);
  return()=>{observer.disconnect();window.removeEventListener('scroll',position,true);window.removeEventListener('resize',position);};
 },[showing,view,phase]);
 useEffect(()=>{
  if(!showing)return;
  (trigger.current??dialog.current)?.focus();
  function onKey(e:KeyboardEvent){
   if(e.key==='Escape'){e.preventDefault();close();return;}
   if(e.key!=='Tab')return;
   const elements=[trigger.current,...Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[])].filter((el):el is HTMLButtonElement=>!!el&&!el.disabled);
   const at=elements.indexOf(document.activeElement as HTMLButtonElement);
   if(at<0||e.shiftKey&&at===0||!e.shiftKey&&at===elements.length-1){e.preventDefault();(e.shiftKey?elements.at(-1):elements[0])?.focus();}
  }
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[showing,view]);

 function close(){setActive(null);setRect(null);requestAnimationFrame(()=>launcher.current?.focus());}

 async function open(id:AppView){
  if(id!==view&&!await onNavigate(id))return false;
  setRect(null);
  setPhase(0);
  setActive(id);
  return true;
 }

 async function advance(status:'completed'|'skipped'){
  if(!active||!progress||busy)return;
  setBusy(true);setError('');
  try{
   const next=await orientationAPI.advance(active,status,progress.revision);
   setProgress(next);
   const target=views.find(id=>!next.completed.includes(id)&&!next.skipped.includes(id));
   if(!target||!await open(target))close();
  }catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{setBusy(false);}
 }

 if(!progress?.assigned)return error?<p className="tour-status" role="alert">{error} <button className="text-button" onClick={refresh}>Yenile</button></p>:null;
 const guide=active?MODULE_GUIDES[active]:null;
 const moduleIndex=active?views.indexOf(active):-1;
 const name=NAV_ITEMS.find(item=>item.id===active)?.label;
 return <div className="tour-status">
  <span><strong>Oryantasyon</strong> · {finished}/{views.length} tamamlandı{skipped>0&&` · ${skipped} atlandı`}</span>
  <button ref={launcher} type="button" className="button secondary" onClick={()=>{void open(pending??views[0]);}}>{pending?'Oryantasyona devam et':'Oryantasyonu gözden geçir'}</button>
  {error&&!showing&&<p role="alert">{error} <button className="text-button" onClick={refresh}>Yenile</button></p>}
  {showing&&guide&&<>
   <div className="tour-shade" aria-hidden="true" style={rect?undefined:{background:'#111a2be0'}}/>
   {rect&&<button ref={trigger} type="button" className="tour-target" aria-label="Buraya bas: sıradaki açıklamayı göster"
    style={{left:rect.left,top:rect.top,width:rect.width,height:rect.height}}
    onClick={()=>{setPhase(n=>Math.min(n+1,guide.steps.length));dialog.current?.focus();}}>
    <span><Pointer size={20}/>Buraya bas</span>
   </button>}
   <section ref={dialog} className="tour-dialog panel" tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="tour-title">
    <div className="tour-header"><small>{moduleIndex+1}/{views.length} · {phase+1}/{guide.steps.length+1}</small><button type="button" className="icon-button" aria-label="Oryantasyona ara ver" onClick={close}><X size={18}/></button></div>
    <h2 id="tour-title">{name}</h2>
    {phase===0?<p>{guide.purpose}</p>:<><h3>{guide.steps[phase-1][0]}</h3><p>{guide.steps[phase-1][1]}</p></>}
    {phase===guide.steps.length&&<p className="guide-tip">{guide.tip}</p>}
    {error&&<p role="alert">{error} <button className="text-button" onClick={refresh}>Yenile</button></p>}
    <div className="tour-actions">
     <button type="button" className="button secondary" disabled={busy||phase===0&&moduleIndex===0} onClick={()=>phase?setPhase(phase-1):void open(views[moduleIndex-1])}>Geri</button>
     <button type="button" className="button secondary" disabled={busy} onClick={()=>void advance('skipped')}>Bölümü atla</button>
     <button type="button" className="button primary" disabled={busy} onClick={()=>phase<guide.steps.length?setPhase(phase+1):void advance('completed')}>{phase===guide.steps.length?'Bölümü tamamla':'İleri'}</button>
    </div>
   </section>
  </>}
 </div>;
}
