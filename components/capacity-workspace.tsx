'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowDown,ArrowUp,CalendarClock,FileDown,GripVertical} from 'lucide-react';
import {allowed,type Access} from '../lib/access';
import {capacityOverlap,type CapacityOperation,type CapacitySlot} from '../lib/capacity-domain';
import {shopRequest} from '../lib/workshop-client';
import WorkModal from './work-modal';
import {invalidDateRange,type RecordFilters} from '../lib/record-filters';
import {ExcelRecords,RecordFilterFields} from './record-filters';
import QueuePicture,{type PictureCache} from './queue-picture';
import {capacityLanes,capacityDisplay as display,capacityLocalStamp as localStamp,capacityPicture,capacityPlacement,capacityReportRows,filterCapacityLanes,type CapacityFilters,type CapacityLane,type CapacityMachine} from '../lib/pro-capacity-plan';
import {physicalMachineNameKey} from '../lib/physical-machines';
import {WORK_MACHINES} from '../lib/workshop-domain';
import './pro-capacity.css';

type CapacityData={slots:CapacitySlot[];options:CapacityOperation[];slotsTruncated:boolean;optionsTruncated:boolean;start:number;end:number;machines?:CapacityMachine[]};
type Edit={id:string;jobId:string;operationId:string;machine:string;start:string;end:string;revision:number};
const api='/api/workspace/capacity';
const opKey=(row:CapacityOperation)=>JSON.stringify([row.job_id,row.operation_id]);
const minutes=(value:number)=>(value/60000).toLocaleString('tr-TR',{maximumFractionDigits:0});

export default function CapacityWorkspace({access,registerGuard}:{access:Access;registerGuard:(guard:(()=>Promise<void>)|null)=>void}){
 const canEdit=allowed(access,'editPlanning')&&access.authMode!=='temporary';
 const [day,setDay]=useState(()=>localStamp(Date.now()).slice(0,10));
 const [days,setDays]=useState(7);
 const [query,setQuery]=useState('');
 const [search,setSearch]=useState('');
 const [data,setData]=useState<CapacityData|null>(null);
 const [edit,setEdit]=useState<Edit|null>(null);
 const [initial,setInitial]=useState<Edit|null>(null);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [editError,setEditError]=useState('');
 const [message,setMessage]=useState('');
 const [filters,setFilters]=useState<CapacityFilters>({});
 const [criteriaDraft,setCriteriaDraft]=useState<RecordFilters>({});
 const [pictureCache]=useState<PictureCache>(()=>({images:new Map(),tail:Promise.resolve()}));
 const [drag,setDrag]=useState(''),[target,setTarget]=useState(''),[printing,setPrinting]=useState(false),[table,setTable]=useState(false);
 const changing=useRef(false);
 const requestId=useRef(0);
 const dirty=!!edit&&JSON.stringify(edit)!==JSON.stringify(initial);
 const load=useCallback(async()=>{
  if(!day)return;
  const id=++requestId.current;
  setLoading(true);setError('');
  try{
   const result=await shopRequest<CapacityData>(api+'?'+new URLSearchParams({day,days:String(days),q:search}));
   if(id===requestId.current)setData(result);
  }catch(e){if(id===requestId.current){setData(null);setError(e instanceof Error?e.message:String(e));}}
  finally{if(id===requestId.current)setLoading(false);}
 },[day,days,search]);
 useEffect(()=>{void load();return()=>{requestId.current+=1;};},[load]);
 useEffect(()=>{
  registerGuard(async()=>{
   if(changing.current)throw Error('Kapasite kaydı işleniyor. Tamamlanmasını bekleyin.');
   if(dirty)throw Error('Kaydedilmemiş kapasite planı var. Kaydet veya İptal düğmesini kullanın.');
  });
  return()=>registerGuard(null);
 },[dirty,registerGuard]);
 useEffect(()=>{
  if(!dirty)return;
  const prevent=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
  window.addEventListener('beforeunload',prevent);return()=>window.removeEventListener('beforeunload',prevent);
 },[dirty]);

 function open(row?:CapacitySlot){
  const value:Edit=row?{id:row.id,jobId:row.job_id,operationId:row.operation_id,machine:row.machine,start:localStamp(row.start_at),end:localStamp(row.end_at),revision:row.revision}:
   {id:crypto.randomUUID(),jobId:'',operationId:'',machine:'',start:day+'T08:00',end:day+'T09:00',revision:0};
  setEdit(value);setInitial(value);setEditError('');setMessage('');
 }
 async function save(remove=false){
  if(!edit||changing.current)return;
  changing.current=true;setBusy(true);setEditError('');
  try{
   await shopRequest(api,remove?{action:'remove',id:edit.id,revision:edit.revision}:{action:'save',data:edit});
   setEdit(null);setMessage(remove?'Plan kaydı kaldırıldı.':'Kapasite planı kaydedildi.');
   await load();
  }catch(e){setEditError(e instanceof Error?e.message:String(e));}
  finally{changing.current=false;setBusy(false);}
 }

 const lanes=capacityLanes(data?.slots??[],data?.machines??[]),visible=filterCapacityLanes(lanes,filters);
 const report=capacityReportRows(visible),filtered=Object.values(filters).some(v=>v?.trim());
 const canMove=canEdit&&!busy&&!loading&&!data?.slotsTruncated&&!filtered;
 const overlap=edit&&data&&data.slots.find(row=>row.id!==edit.id&&!row.stale_operation&&physicalMachineNameKey(row.machine)===physicalMachineNameKey(edit.machine)&&capacityOverlap(row,{start_at:Date.parse(edit.start+'+03:00'),end_at:Date.parse(edit.end+'+03:00')}));
 const stale=!!data?.slots.find(row=>row.id===edit?.id)?.stale_operation;
 const periodMinutes=(row:CapacitySlot)=>row.stale_operation||!data?0:Math.min(data.end,row.end_at)-Math.max(data.start,row.start_at);
 const total=visible.flatMap(l=>l.rows).reduce((sum,row)=>sum+periodMinutes(row),0);
 async function move(source:CapacitySlot,neighbor:CapacitySlot,position:'before'|'after'){
  setDrag('');setTarget('');
  if(!canMove||!data||changing.current)return;
  const result=capacityPlacement(source,neighbor,position,data.slots,data);
  if(!result){setError('Bu konumda uyumlu, boş bir zaman aralığı yok. Önce plan kaydından saati veya tezgâhı değiştirin.');return;}
  changing.current=true;setBusy(true);setMessage('');setError('');
  try{await shopRequest(api,{action:'save',data:{id:source.id,jobId:source.job_id,operationId:source.operation_id,revision:source.revision,machine:result.machine,start:localStamp(result.start_at),end:localStamp(result.end_at)}});
   await load();setMessage('Operasyonun yeni zamanı kaydedildi. Diğer operasyonlar değişmedi.');
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{changing.current=false;setBusy(false);}
 }
 async function print(selected:CapacityLane[]){
  if(!data||data.slotsTruncated||printing||!selected.length)return;
  setPrinting(true);setError('');setMessage('PDF hazırlanıyor…');
  try{
   const [{professionalCapacityPDF},{downloadBlob}]=await Promise.all([import('../lib/pro-capacity-pdf'),import('../lib/engineering-pdf')]);
   const {bytes,missing}=await professionalCapacityPDF(selected,display(data.start)+' – '+display(data.end),s=>setMessage('PDF hazırlanıyor · '+s));
   downloadBlob(new Blob([bytes as BlobPart],{type:'application/pdf'}),'Talas-Tezgah-Plani-'+day+'.pdf');setMessage(missing?'PDF hazır · '+missing+' operasyona ait görsel bulunamadı.':'PDF hazır.');
  }catch(e){setMessage('');setError(e instanceof Error?e.message:String(e));}finally{setPrinting(false);}
 }
 return <div className="automation-workspace">
  <div className="page-heading"><div><h1>Tezgâh kapasite planı</h1><p>Açık iş emirlerinin operasyonlarını belirli tezgâhlara ve saatlere yerleştirin. Saatler Türkiye saatidir.</p></div>
   {canEdit&&<button data-tour="capacity-new" className="button primary" disabled={!day||!data||loading} onClick={()=>open()}>Operasyon planla</button>}</div>
  <form className="record-filters no-print" data-tour="capacity-period" onSubmit={e=>{e.preventDefault();if(!invalidDateRange(criteriaDraft))setFilters({...criteriaDraft,type:filters.type});}}>
   <label className="record-filter-field">Başlangıç günü<input type="date" value={day} onChange={e=>setDay(e.target.value)}/></label>
   <label className="record-filter-field">Dönem<select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={1}>1 gün</option><option value={7}>7 gün</option><option value={31}>31 gün</option></select></label>
   <label className="record-filter-field">Tezgâh türü<select value={filters.type??''} onChange={e=>setFilters({...filters,type:(e.target.value||undefined) as CapacityFilters['type']})}><option value="">Tüm türler</option>{Object.entries(WORK_MACHINES).map(([key,label])=><option value={key} key={key}>{label}</option>)}<option value="unknown">Sınıflandırılmamış</option></select></label>
   <RecordFilterFields value={criteriaDraft} onChange={setCriteriaDraft} dateLabel="Operasyon tarihi"/>
   <button className="button primary" type="submit" disabled={invalidDateRange(criteriaDraft)}>Filtrele</button>
   <button className="button secondary" type="button" onClick={()=>{setFilters({});setCriteriaDraft({});}}>Filtreleri temizle</button>
   <button className="button secondary" type="button" disabled={loading||!day} onClick={load}>Yenile</button>
   <ExcelRecords title="Tezgâh kapasite planı" rows={report} disabled={loading||!!data?.slotsTruncated||!day}/>
  </form>
  {error&&<p className="crm-error" role="alert">{error}</p>}
  {message&&<p className="crm-message" role="status">{message}</p>}
  {loading&&<p role="status">Plan yükleniyor…</p>}
  {data&&!loading&&!!day&&<section className="panel pro-capacity">
   <div className="section-head"><div><h2>Planlanan operasyonlar</h2><p>{report.length} operasyon · dönem içinde {minutes(total)} planlanan dakika</p></div></div>
   <div className="queue-tools no-print">
    <button className="button secondary" aria-pressed={table} onClick={()=>setTable(v=>!v)}>{table?'Tezgâh kartlarını göster':'Zaman tablosunu göster'}</button>
    <button className="button primary" disabled={printing||!lanes.length||data.slotsTruncated} onClick={()=>void print(lanes)}><FileDown size={17}/>Tüm tezgâhların PDF’ini indir</button>
    {filtered&&<button className="button secondary" disabled={printing||!visible.length||data.slotsTruncated} onClick={()=>void print(visible)}>Filtreli plan PDF’i</button>}
   </div>
   {canEdit&&<p className="muted-note">{canMove?'Bir kartı başka bir operasyonun önüne veya arkasına bırakın ya da sıra oklarını kullanın. Yalnızca boş saate alınır; diğer işler kaydırılmaz.':filtered?'Kartları taşımak için filtreleri temizleyin.':'Kartları taşımak için tam listeyi yükleyin.'}</p>}
   {data.slotsTruncated&&<p role="status">İlk 500 plan gösteriliyor. PDF, Excel ve sıralama için tarih aralığını daraltın.</p>}
   {!visible.length&&<p className="engineering-warning">Bu dönemde filtrelere uyan tezgâh veya operasyon yok.</p>}
   {table?<div className="table-scroll"><table><thead><tr><th>Tezgâh</th><th>İş emri / parça</th><th>Müşteri</th><th>Operasyon</th><th>Başlangıç</th><th>Bitiş</th><th>Bu dönemde dk.</th>{canEdit&&<th>İşlem</th>}</tr></thead>
    <tbody>{visible.flatMap(l=>l.rows).map(row=><tr key={row.id}><td>{row.machine}</td><td>{row.job_number} · {row.part_no}</td><td>{row.customer_name||'—'}</td><td>{row.operation_name}{row.stale_operation===1&&<small> · Rota değişti, kapasiteye eklenmez.</small>}</td><td>{display(row.start_at)}</td><td>{display(row.end_at)}</td><td>{minutes(periodMinutes(row))}</td>{canEdit&&<td><button className="button secondary" onClick={()=>open(row)}>Plan kaydı</button></td>}</tr>)}</tbody>
    </table></div>:<div className="capacity-lanes">
    {visible.map(lane=><article key={lane.key} className="capacity-lane">
     <header><div><strong>{lane.name}</strong><small>{lane.type?WORK_MACHINES[lane.type]:'Sınıflandırılmamış'} · {minutes(lane.rows.reduce((v,r)=>v+periodMinutes(r),0))} dk</small></div><button className="button secondary" disabled={printing||data.slotsTruncated} onClick={()=>void print([lane])} aria-label={lane.name+' PDF indir'}><FileDown size={16}/>PDF</button></header>
     {!lane.rows.length&&<p className="muted-note">Bu dönemde operasyon yok.</p>}
     {lane.rows.map((row,i)=>{
      const movable=canMove&&!row.stale_operation,prev=lane.rows[i-1],next=lane.rows[i+1];
      const position=(e:React.DragEvent)=>{const r=e.currentTarget.getBoundingClientRect();return e.clientY<(r.top+r.bottom)/2?'before':'after';};
      return <div key={row.id} className="capacity-card" data-drop={target.startsWith(row.id)?target.slice(row.id.length):undefined}
       draggable={movable}
       onDragStart={e=>{if(!movable){e.preventDefault();return;}e.dataTransfer.setData('text/plain',row.id);setDrag(row.id);}}
       onDragEnd={()=>{setDrag('');setTarget('');}}
       onDragOver={e=>{if(!movable||!drag||drag===row.id)return;e.preventDefault();setTarget(row.id+position(e));}}
       onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setTarget('');}}
       onDrop={e=>{e.preventDefault();const origin=data.slots.find(s=>s.id===e.dataTransfer.getData('text/plain'));if(origin&&movable)void move(origin,row,position(e));}}>
       <QueuePicture part={capacityPicture(row)} cache={pictureCache}/>
       <div><strong>{i+1}. {row.part_no}{movable&&<GripVertical size={15} aria-hidden="true"/>}</strong><span>{row.job_number} · {row.operation_name}</span><small>{row.customer_name||'—'}{row.quantity?' · '+row.quantity+' adet':''}</small><small>Müşteri termini: {row.requested_delivery_date?.split('-').reverse().join('.')||'Kayıtlı değil'}</small><small><CalendarClock size={14} aria-hidden="true"/>{display(row.start_at)} — {display(row.end_at)}</small>{!!row.stale_operation&&<small role="status">Önceki rota · kapasiteden düşüldü</small>}</div>
       {canEdit&&<footer>
        <button className="button secondary" aria-label={row.part_no+' yukarı taşı'} disabled={!movable||!prev||!capacityPlacement(row,prev,'before',data.slots,data)} onClick={()=>prev&&void move(row,prev,'before')}><ArrowUp size={15}/></button>
        <button className="button secondary" aria-label={row.part_no+' aşağı taşı'} disabled={!movable||!next||!capacityPlacement(row,next,'after',data.slots,data)} onClick={()=>next&&void move(row,next,'after')}><ArrowDown size={15}/></button>
        <button className="button secondary" disabled={busy} onClick={()=>open(row)}>Planı düzenle</button>
       </footer>}
      </div>;
     })}
    </article>)}
   </div>}
  </section>}
  {edit&&<WorkModal title={edit.revision?'Operasyon planı':'Operasyon planla'} onClose={()=>{if(!busy&&(!dirty||window.confirm('Kaydedilmemiş plan değişiklikleri iptal edilsin mi?')))setEdit(null);}}>
   <fieldset disabled={busy||stale} className="process-rate-fields">
    {!edit.revision&&<>
     <label>İş emri veya parça ara<input value={query} onChange={e=>setQuery(e.target.value)} maxLength={120}/></label>
     <button type="button" className="button secondary" onClick={()=>setSearch(query)}>Ara</button>
     <label>Operasyon<select value={edit.jobId?JSON.stringify([edit.jobId,edit.operationId]):''} onChange={e=>{
      const option=data?.options.find(row=>opKey(row)===e.target.value);
      const candidates=data?.machines?.filter(m=>m.machine===option?.machine)??[];
      const start=Date.parse(edit.start+'+03:00'),plan=(option?.planned_minutes??0)*(option?.quantity??1)+(option?.setup_minutes??0);
      setEdit({...edit,jobId:option?.job_id??'',operationId:option?.operation_id??'',machine:candidates.length===1?candidates[0].name:candidates.length?'':option?.machine??'',end:plan>0&&Number.isFinite(start)?localStamp(start+Math.max(1,Math.ceil(plan))*60000):edit.end});
     }}><option value="">Operasyon seçin</option>{data?.options.map(row=><option key={opKey(row)} value={opKey(row)}>{row.job_number} · {row.part_no} · {row.operation_name}</option>)}</select></label>
     {data?.optionsTruncated&&<p>İlk 150 operasyon gösteriliyor. İş emri veya parça numarasıyla aramayı daraltın.</p>}
    </>}
    {edit.revision>0&&<p>{data?.slots.find(row=>row.id===edit.id)?.job_number} · {data?.slots.find(row=>row.id===edit.id)?.operation_name}</p>}
    <label>Tezgâh adı / kimliği<input list="capacity-machines" maxLength={100} value={edit.machine} onChange={e=>setEdit({...edit,machine:e.target.value})}/></label>
    <datalist id="capacity-machines">{(data?.machines??[]).map(machine=><option key={machine.id} value={machine.name}>{WORK_MACHINES[machine.machine]}</option>)}</datalist>
    <label>Başlangıç (TR)<input type="datetime-local" value={edit.start} onChange={e=>setEdit({...edit,start:e.target.value})}/></label>
    <label>Bitiş (TR)<input type="datetime-local" value={edit.end} onChange={e=>setEdit({...edit,end:e.target.value})}/></label>
   </fieldset>
   {stale&&<p className="engineering-warning">Bu operasyon güncel rotada yok. Eski planı kaldırabilir ve güncel bir operasyon planlayabilirsiniz.</p>}
   <p>Aynı fiziksel tezgâh için her planda aynı kimliği kullanın. Rota üzerindeki makine sınıfını gerekirse tezgâh kimliğiyle değiştirin.</p>
   {overlap&&<p role="alert" className="crm-error">Çakışma: {overlap.job_number} · {overlap.operation_name} · {display(overlap.start_at)}–{display(overlap.end_at)}</p>}
   {editError&&<p role="alert" className="crm-error">{editError}</p>}
   <div className="tour-actions">
    {edit.revision>0&&<button className="button secondary" disabled={busy} onClick={()=>{if(window.confirm('Bu tezgâh planı kaldırılsın mı?'))void save(true);}}>Planı kaldır</button>}
    <button className="button secondary" disabled={busy} onClick={()=>setEdit(null)}>İptal</button>
    <button className="button primary" disabled={busy||stale||!dirty||!edit.jobId||!edit.machine.trim()||!edit.start||!edit.end||edit.end<=edit.start||!!overlap} onClick={()=>void save()}>Kaydet</button>
   </div>
  </WorkModal>}
 </div>;
}
