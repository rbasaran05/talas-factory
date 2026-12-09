'use client';
import JobCode from './job-code';
import {labelJob} from '../lib/kiosk-label';
import {useEffect,useRef,useState} from 'react';
import {allowed,type Access} from '../lib/access';
import {erpAPI} from '../lib/erp-client';
import {currentOperation,DOWNTIME_REASONS,JOB_STAGES,operationInput,operationMinutes,productionReadiness,type JobEvent,type ProductionJob} from '../lib/erp-domain';
import {shopRequest} from '../lib/workshop-client';
import {WORK_MACHINES,type WorkMachine} from '../lib/workshop-domain';
import type {FloorPage} from '../lib/production-list';
import {Play,Pause,TriangleAlert,MonitorCog,Trash2,Check} from 'lucide-react';

import type {PhysicalMachine as Machine} from '../lib/physical-machines';
type Action='start'|'pause'|'scrap'|'fault'|'cam'|'finish';
const names:Record<Action,string>={start:'Üretime başla',pause:'Duraklat',scrap:'Hurda bildir',fault:'Arıza bildir',cam:'CAM hazırlığı',finish:'Operasyonu bitir'};
const icons={start:Play,pause:Pause,scrap:Trash2,fault:TriangleAlert,cam:MonitorCog,finish:Check};
const asText=(e:unknown)=>e instanceof Error?e.message:String(e);

export default function ProductionKiosk({access,targetId}:{access:Access;targetId?:string}){
  const [page,setPage]=useState<FloorPage|null>(null),[search,setSearch]=useState(''),[query,setQuery]=useState('');
  const [job,setJob]=useState<ProductionJob|null>(null),[history,setHistory]=useState<JobEvent[]>([]);
  const [machines,setMachines]=useState<Machine[]>([]),[machine,setMachine]=useState('');
  const [action,setAction]=useState<Action|null>(null),[quantity,setQuantity]=useState(''),[note,setNote]=useState('');
  const [busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[clock,setClock]=useState(Date.now());
  const lock=useRef(false),listSeq=useRef(0),jobSeq=useRef(0),retry=useRef({key:'',id:''}),serverOffset=useRef(0);
  const op=job&&currentOperation(job),input=job&&op?operationInput(job,job.operations.indexOf(op)):0;
  const selected=machines.find(m=>m.id===machine);
  const actual=selected?.name??(op?.physicalMachineId===machine?op.physicalMachine:'')??'';
  const available=machines.filter(m=>m.machine===op?.machine||m.id===op?.physicalMachineId);
  const openStop=job?.downtimes?.findLast(d=>!d.endedAt&&d.operationId===op?.id);
  const editable=allowed(access,'editProduction');
  async function list(q:string,more?:string){
    const seq=++listSeq.current;setLoading(true);
    try{const r=await erpAPI.floor(q,'active',more);if(seq!==listSeq.current)return;serverOffset.current=Date.parse(r.serverTime)-Date.now();
      setPage(prev=>more&&prev?{...r,jobs:[...prev.jobs,...r.jobs.filter(j=>!prev.jobs.some(i=>i.id===j.id))]}:r);
    }catch(e){if(seq===listSeq.current)setError(asText(e));}finally{if(seq===listSeq.current)setLoading(false);}
  }
  useEffect(()=>{list(query);return ()=>{listSeq.current++;};},[query]);
  useEffect(()=>{let alive=true;shopRequest<{machines:Machine[]}>('/api/workspace/erp?kioskMachines=1').then(r=>{if(alive)setMachines(r.machines);}).catch(e=>{if(alive)setError(asText(e));});return ()=>{alive=false;jobSeq.current++;};},[]);
  useEffect(()=>{if(!op?.startedAt&&!openStop)return;const t=setInterval(()=>setClock(Date.now()),1000);return ()=>clearInterval(t);},[op?.startedAt,openStop?.startedAt]);
  async function select(id:string){
    const seq=++jobSeq.current;setAction(null);setJob(null);setHistory([]);setError('');setMessage('');setMachine('');
    if(!id)return;
    try{const r=await erpAPI.open(id);if(seq!==jobSeq.current)return;setJob(r.job);setHistory(r.history);
      setMachine(currentOperation(r.job)?.physicalMachineId??'');
    }catch(e){if(seq===jobSeq.current)setError(asText(e));}
  }
  useEffect(()=>{if(targetId)select(targetId);},[targetId]);
  function choose(a:Action){setAction(a);setError('');setMessage('');setQuantity(a==='finish'?String(input-(op?.scrap??0)):a==='scrap'?'1':'');setNote('');}
  async function commit(){
    if(lock.current||!job||!op||!action||!actual)return;
    const data={id:job.id,revision:job.revision,action:'kiosk',kind:action,operationId:op.id,machineId:machine,machine:actual,note,...(action==='scrap'?{quantity:Number(quantity)}:action==='finish'?{good:Number(quantity)}:{})};
    const key=JSON.stringify(data);if(retry.current.key!==key)retry.current={key,id:crypto.randomUUID()};
    lock.current=true;setBusy(true);setError('');setMessage('');
    try{
      const r=await erpAPI.update({...data,eventId:retry.current.id});setJob(r.job);setAction(null);
      if(currentOperation(r.job)?.id!==op.id)setMachine('');
      setMessage(names[action]+' kaydedildi · '+actual);retry.current={key:'',id:''};
      const current=await erpAPI.open(job.id);setJob(current.job);setHistory(current.history);
      await list(query);
    }catch(e){setError(asText(e));}finally{lock.current=false;setBusy(false);}
  }
  const validQty=quantity.trim()!==''&&Number.isInteger(Number(quantity));
  const valid=action==='scrap'?validQty&&Number(quantity)>0&&Number(quantity)<=input-(op?.good??0)-(op?.scrap??0)&&!!note.trim():action==='finish'?validQty&&Number(quantity)===input-(op?.scrap??0):action==='fault'?!!note.trim():true;
  const ready=job&&(job.stage==='planned'?productionReadiness(job).ready:['released','in_progress'].includes(job.stage));
  const options=page?.jobs??[];
  return <div className="automation-workspace kiosk"><div className="page-heading"><div><span className="eyebrow">ÜRETİM</span><h1>Üretim terminali</h1></div><strong>{new Date(clock).toLocaleTimeString('tr-TR')}</strong><button className="button secondary" onClick={()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{});}}>Tam ekran</button></div><div className="terminal-strip">{[['Hazırlık',job?.number||'İş emri seçin'],['Üretim',op?.name||'Operasyon bekleniyor'],['Arıza / duruş',openStop?DOWNTIME_REASONS[openStop.reason]:'Aktif duruş yok']].map(([a,b])=><section key={a}><small>{a}</small><strong>{b}</strong></section>)}</div>
  <section className="panel kiosk-job-selection"><form className="kiosk-search" onSubmit={e=>{e.preventDefault();const scan=labelJob(search.trim().replace(location.origin+'/',''));if(scan){select(scan);return;}if(query===search.trim())list(query);else setQuery(search.trim());}}><label>İş emri ara veya etiket okut<input value={search} onChange={e=>setSearch(e.target.value)} maxLength={200}/></label><button className="button secondary" disabled={busy||loading}>Ara</button></form>
  <label>İş emri ve parça<select value={job?.id??''} disabled={busy} onChange={e=>select(e.target.value)}><option value="">İş emrini seçin</option>{job&&!options.some(j=>j.id===job.id)&&<option value={job.id}>{job.number} · {job.partNo}</option>}{options.map(j=><option key={j.id} value={j.id}>{j.number} · {j.partNo} · {j.quantity} adet</option>)}</select></label>{!loading&&!options.length&&<p>Açık iş emri bulunamadı.</p>}
  {page?.cursor&&<button className="button secondary" disabled={loading||busy} onClick={()=>list(query,page.cursor!)}>Daha fazla iş emri</button>}
  {job&&<button className="text-button" disabled={busy} onClick={()=>select(job.id)}>İş emrini yenile</button>}</section>
  {job&&<section className="panel"><small>{job.number} · {job.partNo}</small><h2>{op?.name??JOB_STAGES[job.stage]}</h2><JobCode id={job.id} number={job.number}/>
  {op&&<><p>{WORK_MACHINES[op.machine as WorkMachine]??op.machine} · {op.startedAt?'Üretim çalışıyor':openStop?DOWNTIME_REASONS[openStop.reason]:JOB_STAGES[job.stage]}</p>
  <div className="kiosk-counts">{[['Operasyona giriş',input],['Sağlam kayıt',op.good],['Hurda kayıt',op.scrap],['Açıklanacak',input-op.good-op.scrap]].map(([n,v])=><div key={n}><small>{n}</small><strong>{v}</strong></div>)}</div>
  <p>Üretim süresi <strong>{operationMinutes(op,clock+serverOffset.current).toLocaleString('tr-TR',{maximumFractionDigits:1})} dk</strong>{openStop&&' · Duruş '+Math.floor(Math.max(0,clock+serverOffset.current-Date.parse(openStop.startedAt))/60000)+' dk'}</p>
  <label>Fiili tezgâh<select value={machine} disabled={busy||!!(op.startedAt&&op.physicalMachine)} onChange={e=>{setMachine(e.target.value);setAction(null);}}><option value="">Tezgâh seçin</option>{op.physicalMachineId&&!machines.some(m=>m.id===op.physicalMachineId)&&<option value={op.physicalMachineId}>{op.physicalMachine} (eski kayıt)</option>}{available.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
  {!available.length&&!op.physicalMachineId&&<p>Bu operasyon türü için Makine parkı ve saat maliyetleri sayfasında fiziksel tezgâh tanımlayın.</p>}
  {!editable&&<p>Olay kaydetmek için üretim kaydı yetkisi gerekir.</p>}
  {!ready&&<p>Bu iş emrinin durumu veya rota hazırlığı üretim işlemine uygun değil.</p>}
  <div className="kiosk-actions">{(Object.keys(names) as Action[]).map(a=>{const Icon=icons[a];return <button type="button" className={'button '+(a==='start'?'primary':'secondary')} key={a} disabled={busy||!editable||!ready||!actual||(a==='start'?!!op.startedAt:!op.startedAt)} aria-pressed={action===a} onClick={()=>choose(a)}><Icon size={23}/>{a==='start'&&(op.actualMinutes>0||openStop)?'Devam et':names[a]}</button>;})}</div>
  {action&&<section className="kiosk-confirm"><h3>{names[action]} · {actual}</h3>
  {(action==='cam'||action==='fault')&&<p>Üretim sayacı durur. {action==='cam'?'CAM hazırlık':'Arıza'} süresi üretime devam ettiğinizde kapanır.</p>}
  {(action==='scrap'||action==='finish')&&<label>{action==='scrap'?'Bu olayda hurdaya ayrılan adet':'Toplam sağlam çıkış'}<input type="number" inputMode="numeric" min={action==='scrap'?1:op.good} max={input-op.scrap} value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>}
  {action==='finish'&&<p>{op.scrap} adet hurda önceden kaydedildi. Sağlam ve hurda toplamı {input} olmalıdır.</p>}
  <label>{action==='scrap'||action==='fault'?'Neden (zorunlu)':'Not (isteğe bağlı)'}<input maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label>
  <button className="button primary" disabled={!valid||busy} onClick={commit}>{busy?'Kaydediliyor…':'İşlemi kaydet'}</button> <button className="button secondary" disabled={busy} onClick={()=>setAction(null)}>Vazgeç</button></section>}</>}
  </section>}
  {message&&<p role="status" className="crm-message">{message}</p>}{error&&<p role="alert" className="crm-error">{error}</p>}
  {job&&history.length>0&&<section className="panel"><h2>Son iş emri olayları</h2>{history.slice(0,8).map(h=><p key={h.id}><strong>{h.summary}</strong><br/><small>{h.actor_name} · {new Date(h.created_at).toLocaleString('tr-TR')}</small></p>)}</section>}
  </div>;
}
