'use client';
import {useRef,useState} from 'react';
import {ArrowUp,ArrowDown,GripVertical,FileDown} from 'lucide-react';
import {betweenRanks,partKey,planRank,type PlanPart,type PlanLane} from '../lib/plan-sequence';
import {downloadBlob} from '../lib/crm-client';
import {simpleOpenQuantity} from '../lib/simple-mode';
import {ExcelRecords,RecordFilterFields} from './record-filters';
import {invalidDateRange,type RecordFilters} from '../lib/record-filters';
import WorkModal from './work-modal';
import {filterPlanLanes,parsePlanMinutes,planCardFilterActive,type MachineClass,type MachineLane} from '../lib/machine-queue-filter';
import {WORK_MACHINES,type WorkMachine} from '../lib/workshop-domain';
import QueuePicture,{type PictureCache} from './queue-picture';
import {SimpleProductionControl,type SimpleProductionAction} from './simple-production-control';
type Props={parts:PlanPart[];machines:{id:string;name:string;machine?:WorkMachine}[];company:string;edit:boolean;busy:boolean;production?:(p:PlanPart,action:SimpleProductionAction)=>void;move:(p:PlanPart,id:string,rank:string)=>Promise<void>;saveMinutes:(p:PlanPart,minutes:number|null)=>Promise<void>};
export default function MachineQueue({parts,machines,company,edit,busy,production,move,saveMinutes}:Props){
 const [pictureCache]=useState<PictureCache>(()=>({images:new Map(),tail:Promise.resolve()}));
 const [cue,setCue]=useState(''),[printing,setPrinting]=useState(false),[note,setNote]=useState(''),[drag,setDrag]=useState(''),lock=useRef(false);
 const [machineClass,setMachineClass]=useState<MachineClass>('all'),[criteria,setCriteria]=useState<RecordFilters>({}),[criteriaDraft,setCriteriaDraft]=useState<RecordFilters>({});
 const [minutesKey,setMinutesKey]=useState(''),[minutesText,setMinutesText]=useState(''),[minutesError,setMinutesError]=useState(''),[savingMinutes,setSavingMinutes]=useState(false);
 const minutesPart=parts.find(p=>partKey(p)===minutesKey&&simpleOpenQuantity(p.q,p.l)>0);
 async function savePlanMinutes(){
  if(!edit||busy||lock.current||!minutesPart)return;
  lock.current=true;setSavingMinutes(true);setMinutesError('');
  try{await saveMinutes(minutesPart,parsePlanMinutes(minutesText));setMinutesKey('');setNote('Planlanan süre kaydedildi.');}
  catch(e){setMinutesError(e instanceof Error?e.message:String(e));}
  finally{lock.current=false;setSavingMinutes(false);}
 }
 const filteredCards=planCardFilterActive(criteria),canReorder=edit&&!filteredCards;
 const lanes:MachineLane[]=[{id:'',name:'Tezgâh bekleyenler'},...machines].map(m=>({...m,parts:[]}));
 for(const p of parts){if(!simpleOpenQuantity(p.q,p.l))continue;(lanes.find(m=>m.id===p.l.plannedMachineId)??lanes[0]).parts.push(p);}
 for(const m of lanes)m.parts.sort((a,b)=>planRank(a)<planRank(b)?-1:planRank(a)>planRank(b)?1:partKey(a).localeCompare(partKey(b)));
 async function place(p:PlanPart,lane:PlanLane,index:number){
 if(!canReorder||busy||lock.current)return;const key=partKey(p),slot=lane.parts.slice(0,index).filter(x=>partKey(x)!==key).length,rest=lane.parts.filter(x=>partKey(x)!==key);
 if(lane.parts.findIndex(x=>partKey(x)===key)===slot)return;
 lock.current=true;try{const rank=betweenRanks(slot?planRank(rest[slot-1]):'',slot<rest.length?planRank(rest[slot]):'')+crypto.randomUUID().replaceAll('-','')+'h';await move(p,lane.id,rank);}
 catch(e){setNote(String(e));}finally{lock.current=false;}
 }
 async function pdf(selected:PlanLane[]){if(lock.current||!selected.length)return;lock.current=true;setPrinting(true);setNote('PDF hazırlanıyor…');
 try{const {machinePlanPDF}=await import('../lib/plan-print');const {bytes,missing}=await machinePlanPDF(selected,company,s=>setNote('PDF hazırlanıyor · '+s));
 downloadBlob(new Blob([bytes as BlobPart],{type:'application/pdf'}),'Tezgah-Plani-'+(selected.length===1?selected[0].name.replace(/[^\p{L}\d -]/gu,'')+'-':'')+new Date().toLocaleDateString('tr-TR')+'.pdf');setNote('PDF hazır.'+(missing?' '+missing+' kalemde kullanılabilir görsel bulunamadı.':''));}catch(e){setNote(String(e));}finally{setPrinting(false);lock.current=false;}}
 const visible=filterPlanLanes(lanes,machineClass,criteria);
 const planned=lanes.filter(m=>m.id&&m.parts.length),disabled=busy||printing;
 const filteredPlan=visible.filter(lane=>lane.id&&lane.parts.length);
 const positions=new Map(lanes.flatMap(lane=>lane.parts.map((p,i)=>[partKey(p),i+1] as const)));
 function row(lane:PlanLane,p:PlanPart){
  const {q,l}=p,position=positions.get(partKey(p))??0;
  return {'Sıra':position,'Tezgâh':lane.name,'Teklif tarihi':q.date,'Parça no':l.partNo,'Müşteri':q.customer.name,'Teklif no':q.number,'Sipariş adedi':l.orderedQuantity,'Açık adet':simpleOpenQuantity(q,l),'Plan dk/adet':l.plannedMinutes??'','Müşteri termini':l.requestedDeliveryDate??''};
 }
 function reset(){setCue('');setDrag('');}
 return <><form className="record-filters no-print" onSubmit={e=>{e.preventDefault();if(!invalidDateRange(criteriaDraft)){reset();setCriteria({...criteriaDraft});}}}><label className="record-filter-field">Tezgâh türü<select value={machineClass} onChange={e=>{reset();setMachineClass(e.target.value as MachineClass);}}><option value="all">Tüm tezgâhlar</option><option value="unassigned">Tezgâh bekleyenler</option>{Object.entries(WORK_MACHINES).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><RecordFilterFields value={criteriaDraft} onChange={setCriteriaDraft} dateLabel="Teklif tarihi"/><button type="submit" className="button primary" disabled={invalidDateRange(criteriaDraft)}>Filtrele</button><button type="button" className="button secondary" onClick={()=>{reset();setMachineClass('all');setCriteria({});setCriteriaDraft({});}}>Filtreleri temizle</button><ExcelRecords title="Tezgâh planı" rows={visible.flatMap(lane=>lane.parts.map(p=>{const fields=row(lane,p);return {group:lane.name,headings:Object.keys(fields),cells:Object.values(fields)};}))}/></form>{filteredCards&&edit&&<p role="status">Sırayı değiştirmek için tarih, parça ve müşteri filtrelerini temizleyin. Tezgâh türü filtresi açık kalabilir.</p>}<div className="queue-tools"><p>Parçayı iki iş arasındaki çizgiye bırakın. Dokunmatik ekranda sıra oklarını kullanabilirsiniz.</p><button className="button primary" disabled={disabled||!planned.length} onClick={()=>pdf(planned)}><FileDown size={17}/>Tüm tezgâhların PDF’ini indir</button>{(machineClass!=='all'||filteredCards)&&<button className="button secondary" disabled={disabled||!filteredPlan.length} onClick={()=>pdf(filteredPlan)}><FileDown size={17}/>Filtreli tezgâh PDF’i</button>}</div><p role="status">{note}</p><div className="simple-grid">{!visible.length&&<p>Bu türde kayıtlı tezgâh yok.</p>}{visible.map(lane=><section className="panel simple-lane" key={lane.id} onDragOver={e=>{if(canReorder&&drag){e.preventDefault();setCue(lane.id+':'+lane.parts.length);}}} onDrop={e=>{e.preventDefault();const p=parts.find(x=>partKey(x)===e.dataTransfer.getData('text/plain'));reset();if(p)place(p,lane,lane.parts.length);}}>
 <div className="queue-header"><h3>{lane.name}</h3>{lane.id&&<button className="button secondary" disabled={disabled||!lane.parts.length} aria-label={lane.name+' planını PDF indir'} onClick={()=>pdf([lane])}><FileDown size={16}/>PDF indir</button>}</div>
 {lane.parts.map((p,i)=>{const key=partKey(p),{q,l}=p;function slot(e:React.DragEvent<HTMLElement>){const box=e.currentTarget.getBoundingClientRect();return i+(e.clientY>=box.top+box.height/2?1:0);}
 return <div key={key} data-report-group={lane.name} data-report-fields={JSON.stringify(row(lane,p))} className={'simple-card queue-card'+(cue===lane.id+':'+i?' insert-before':'')+(drag===key?' moving':'')} draggable={canReorder&&!disabled}
 onDragStart={e=>{e.dataTransfer.setData('text/plain',key);e.dataTransfer.effectAllowed='move';setDrag(key);}} onDragEnd={reset}
 onDragOver={e=>{if(canReorder&&drag){e.preventDefault();e.stopPropagation();setCue(lane.id+':'+slot(e));}}}
 onDrop={e=>{e.preventDefault();e.stopPropagation();const source=parts.find(x=>partKey(x)===e.dataTransfer.getData('text/plain'));reset();if(source)place(source,lane,slot(e));}}>
 <QueuePicture part={p} cache={pictureCache}/><strong><span className="queue-number">{row(lane,p).Sıra}</span>{l.partNo}{canReorder&&<GripVertical size={14}/>}</strong><span>{q.number} · {q.customer.name}</span><small>{l.orderedQuantity} adet sipariş · {l.plannedMinutes?l.plannedMinutes+' dk/adet':'Süre girilmedi'}</small><small>Müşteri termini: {l.requestedDeliveryDate?.split('-').reverse().join('.')||'Kayıtlı değil'}</small>
 <SimpleProductionControl quote={q} line={l} busy={disabled} onAction={production?action=>production(p,action):undefined}/>
 {edit&&<button type="button" className="button secondary" disabled={disabled||savingMinutes} onClick={()=>{setMinutesKey(key);setMinutesText(l.plannedMinutes?.toString().replace('.',',')??'');setMinutesError('');}}>{l.plannedMinutes?'Plan süresini düzenle':'Plan süresi gir'}</button>}
 {canReorder&&<><div className="queue-controls"><button className="button secondary" disabled={disabled||!i} aria-label={l.partNo+' yukarı taşı'} onClick={()=>place(p,lane,i-1)}><ArrowUp size={16}/></button><button className="button secondary" disabled={disabled||i===lane.parts.length-1} aria-label={l.partNo+' aşağı taşı'} onClick={()=>place(p,lane,i+2)}><ArrowDown size={16}/></button></div><select aria-label={l.partNo+' tezgâhı'} disabled={disabled} value={lane.id} onChange={e=>{const dest=lanes.find(m=>m.id===e.target.value)!;place(p,dest,dest.parts.length);}}>{lanes.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></>}</div>})}
 <div className={'queue-end'+(cue===lane.id+':'+lane.parts.length?' insert-before':'')}>{!lane.parts.length?(filteredCards?'Filtreye uyan parça yok.':'Planlanan parça yok.'):''}</div></section>)}</div>
 {minutesPart&&<WorkModal title={minutesPart.l.partNo+' · Planlanan süre'} onClose={()=>{if(!savingMinutes)setMinutesKey('');}}><form className="simple-form" onSubmit={e=>{e.preventDefault();void savePlanMinutes();}}><label>Planlanan işleme süresi (dk/adet)<input inputMode="decimal" value={minutesText} onChange={e=>setMinutesText(e.target.value)} placeholder="Örn. 12,5" maxLength={16} autoFocus/></label><small>Bu süre kalan sipariş yükünü planlamak içindir. Boş bırakıp kaydedersen süre kaldırılır.</small>{(minutesPart.l.manualCycleMinutes!==undefined||minutesPart.l.manualSetupMinutes!==undefined)&&<small>Teklifteki tahmin: {[
 minutesPart.l.manualCycleMinutes!==undefined?minutesPart.l.manualCycleMinutes.toLocaleString('tr-TR')+' dk/adet':null,
 minutesPart.l.manualSetupMinutes!==undefined?'parti başına '+minutesPart.l.manualSetupMinutes.toLocaleString('tr-TR')+' dk hazırlık':null
 ].filter(Boolean).join(' + ')}. Bu değerler otomatik atanmaz.</small>}{minutesError&&<p className="crm-error" role="alert">{minutesError}</p>}<button type="submit" className="button primary" disabled={savingMinutes||busy}>{savingMinutes?'Kaydediliyor…':'Süreyi kaydet'}</button></form></WorkModal>}
 </>;
}
