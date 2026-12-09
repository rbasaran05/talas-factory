'use client';
import {useEffect,useState} from 'react';
import {crmAPI,type WorkspaceState} from '../lib/crm-client';
import type {Preferences} from '../lib/quote-domain';
import {WORK_MACHINES,machineParameters,type WorkMachine} from '../lib/workshop-domain';
import {WORKSHOP_DEFAULTS} from '../lib/workshop-defaults';
import type {DailyRates} from '../lib/tcmb-rates';
import {shopRequest} from '../lib/workshop-client';
import {Factory,Clock3,Coins} from 'lucide-react';
import WorkPricingEditor from './work-pricing-editor';
import {inferPhysicalMachineClass,physicalMachinesSchema,type PhysicalMachine} from '../lib/physical-machines';
import {setMachineHourly} from '../lib/machine-hourly';
import {recordTerm} from '../lib/record-filters';
import {ExcelRecords} from './record-filters';

export default function MachineHourlyRates({simple=false,canEdit,onSaved}:{simple?:boolean;canEdit:boolean;onSaved:(p:Preferences)=>void}){
 const [pref,setPref]=useState<WorkspaceState['preferences']|null>(null);
 const [machines,setMachines]=useState<PhysicalMachine[]>([]);
 const [pricing,setPricing]=useState(WORKSHOP_DEFAULTS);
 const [machineClass,setMachineClass]=useState<WorkMachine|''>(''),[nameQuery,setNameQuery]=useState('');
 const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  let active=true;
  crmAPI.load().then(s=>{if(active){setPref(s.preferences);setMachines(s.preferences.value.physicalMachines??[]);setPricing(s.preferences.value.machinePricing??WORKSHOP_DEFAULTS);}})
   .catch(e=>{if(active)setError(String(e));});
  return ()=>{active=false;};
 },[]);
 const [rates,setRates]=useState<(DailyRates&{warning?:string})|null>(null),[fxError,setFxError]=useState('');
 useEffect(()=>{let active=true;shopRequest<DailyRates>('/api/workspace/exchange-rates').then(r=>{if(active)setRates(r);}).catch(()=>{if(active)setFxError('Günlük kur alınamadı.');});return()=>{active=false;};},[]);
 const baseline=pref?.value.machinePricing??WORKSHOP_DEFAULTS;
 const dirty=!!pref&&(!!rates&&(Number(baseline.usd.replace(',','.'))!==rates.usd.sell||Number(baseline.eur.replace(',','.'))!==rates.eur.sell)||JSON.stringify(pricing)!==JSON.stringify(baseline)||JSON.stringify(machines)!==JSON.stringify(pref.value.physicalMachines??[]));
 function editMachines(next:PhysicalMachine[]){setMachines(next);setError('');setMessage('');}
 function edit(next:typeof pricing){setPricing(next);setMessage('');setError('');}
 async function save(){
  if(!pref||!canEdit||busy||!dirty)return;
  const registry=physicalMachinesSchema.safeParse(machines);
  if(!registry.success){setError(registry.error.issues[0].message);return;}
  let next=rates?{...pricing,usd:String(rates.usd.sell),eur:String(rates.eur.sell)}:pricing;
  for(const id of Object.keys(WORK_MACHINES) as WorkMachine[]){
   const raw=machineParameters(id,pricing).hourly;
   if(raw===machineParameters(id,baseline).hourly)continue;
   const value=Number(raw.trim().replace(',','.'));
   if(!/^\d*(?:[.,]\d+)?$/.test(raw.trim())||!Number.isFinite(value)||value<=0){
    setError(WORK_MACHINES[id]+' için sıfırdan büyük bir saat maliyeti girin.');return;
   }
   next=setMachineHourly(next,id,String(value));
  }
  setBusy(true);setError('');
  try{
   const response=await crmAPI.action('preferences.save',{data:{...pref.value,physicalMachines:registry.data,machinePricing:next},revision:pref.revision});
   const saved=response.preferences!;
   setPref(saved);setMachines(saved.value.physicalMachines??[]);setPricing(saved.value.machinePricing??WORKSHOP_DEFAULTS);onSaved(saved.value);
   setMessage('Makine parkuru ve saat maliyetleri kaydedildi.');
  }catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{setBusy(false);}
 }
 const visibleMachines=machines.filter(m=>(!machineClass||m.machine===machineClass)&&recordTerm(m.name).includes(recordTerm(nameQuery)));
 const exports=visibleMachines.filter(m=>m.name.trim()).map(m=>{
  const rate=machineParameters(m.machine,pricing).hourly;
  return {group:WORK_MACHINES[m.machine],headings:['Tezgâh','Tür','TL/saat','Maliyet kaynağı'],cells:[m.name,WORK_MACHINES[m.machine],m.hourlyTL??rate,m.hourlyTL!=null?'Fiziksel tezgâh':'Makine sınıfı']};
 });
 return <div className="automation-workspace park-workspace"><div className="page-heading"><div>
  <span className="eyebrow">PLANLAMA</span><h1>Tezgâh parkuru ve maliyeti</h1>
  <p>{simple?'Tezgâhları ve saatlik ücretlerini kaydedin. Tezgâhlar parça planına eklenir.':'Fiziksel tezgâhları ve saat maliyetlerini kaydedin. Makine sınıfı varsayılanlarını ve rota hesaplarını ayrıca yönetebilirsiniz.'}</p>
 </div></div><div className="record-filters no-print">
  <label className="record-filter-field">Tezgâh adı<input type="search" value={nameQuery} onChange={e=>setNameQuery(e.target.value)} maxLength={100}/></label>
  <label className="record-filter-field">Tezgâh türü<select value={machineClass} onChange={e=>setMachineClass(e.target.value as WorkMachine|'')}><option value="">Tüm türler</option>{Object.entries(WORK_MACHINES).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
  <button className="button secondary" type="button" onClick={()=>{setNameQuery('');setMachineClass('');}}>Filtreleri temizle</button>
  <ExcelRecords title="Tezgâh parkuru" rows={exports} disabled={!pref}/>
 </div><div className="park-stats">{[[Factory,'Görünen tezgâh',visibleMachines.length],[Clock3,'Makine sınıfı',new Set(visibleMachines.map(m=>m.machine)).size],[Coins,'Özel saat maliyeti girilen',visibleMachines.filter(m=>m.hourlyTL!=null).length]].map((entry,i)=>{const Icon=entry[0] as typeof Factory;return <div key={i}><Icon size={23}/><span>{String(entry[1])}</span><strong>{pref?String(entry[2]):'…'}</strong></div>;})}</div><section className="panel" data-tour="machine-profile"><h2>TCMB döviz satış kurları</h2>{rates?<p>USD {rates.usd.sell.toLocaleString('tr-TR')} ₺ · EUR {rates.eur.sell.toLocaleString('tr-TR')} ₺ · {rates.date.split('-').reverse().join('.')} {rates.warning}</p>:<p>{fxError||'Bülten alınıyor…'}</p>}<h2>Fiziksel tezgâhlar</h2>
 <p>Tezgâhı kendi adıyla ekleyin; isterseniz saat maliyetini de girin. Planlama türü yeni tezgâhın adından belirlenir.</p>
 {!machines.length&&pref&&<p>Henüz fiziksel tezgâh kaydedilmedi.</p>}
 {machines.length>0&&!visibleMachines.length&&<p>Filtreye uyan tezgâh yok.</p>}
 <div className="park-grid">{visibleMachines.map((m,index)=>{
  const update=(patch:Partial<PhysicalMachine>)=>editMachines(machines.map(row=>row.id===m.id?{...row,...patch}:row));
  const rate=machineParameters(m.machine,pricing).hourly;
  const saved=pref?.value.physicalMachines?.some(row=>row.id===m.id);
  return <fieldset data-report-group={WORK_MACHINES[m.machine]} data-report-fields={JSON.stringify({'Tezgâh':m.name,'Sınıf':WORK_MACHINES[m.machine],'TL/saat':m.hourlyTL??rate})} key={m.id} className="process-rate-fields" disabled={!canEdit||busy}><legend><Factory size={16}/> {m.name||'Tezgâh '+(index+1)}</legend>
   <label>Tezgâh adı<input value={m.name} placeholder="Örn. Mazak Torna 01" maxLength={100} onChange={e=>{const name=e.target.value;update(saved?{name}:{name,machine:inferPhysicalMachineClass(name)});}}/></label>
   <label>Saat maliyeti (TL/saat)<input type="number" min=".01" step=".01" value={m.hourlyTL??''} placeholder={rate} onChange={e=>update({hourlyTL:e.target.value?Number(e.target.value):undefined})}/></label>
   {saved?<details><summary>Planlama türü: {WORK_MACHINES[m.machine]}</summary>
    <label>Planlamada kullanılacak tür<select value={m.machine} onChange={e=>update({machine:e.target.value as WorkMachine})}>{Object.entries(WORK_MACHINES).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   </details>:<>{m.name.trim()&&<small>Planlama türü: {WORK_MACHINES[m.machine]}{m.machine==='custom'?' · Gerekirse kaydettikten sonra değiştirebilirsiniz.':''}</small>}
    <button className="button secondary" onClick={()=>editMachines(machines.filter(row=>row.id!==m.id))}>Satırı kaldır</button>
   </>}
  </fieldset>;
 })}</div>
 {canEdit&&<button type="button" className="button secondary" disabled={!pref||busy} onClick={()=>{setNameQuery('');setMachineClass('');editMachines([...machines,{id:crypto.randomUUID(),name:'',machine:'custom'}]);}}>Tezgâh ekle</button>}
 {!simple&&<><h2>Makine sınıfına göre saat maliyetleri</h2>
 <div data-tour="machine-inputs" className="hourly-rate-grid">{(Object.keys(WORK_MACHINES) as WorkMachine[]).map(id=>
  <label className="field" key={id}>{WORK_MACHINES[id]}<span>TL / saat</span>
  <input aria-label={WORK_MACHINES[id]+' saat maliyeti'} inputMode="decimal" placeholder="Tanımlanmadı"
   disabled={!pref||!canEdit||busy} value={pref?machineParameters(id,pricing).hourly:''}
   onChange={e=>edit(setMachineHourly(pricing,id,e.target.value))}/></label>)}</div>
 <details><summary>Kesme parametreleri ve diğer başlangıç değerleri</summary>
  <WorkPricingEditor hideHourly materialFactors={pref?.value.materialFactors} pricing={pricing} onChange={edit} disabled={!pref||!canEdit||busy}/>
 </details>
 <p className="muted-note">Kayıtlı teklif için rota seçeneklerini yeniden karşılaştırın veya Maliyetleri yenile işlemini kullanın.</p></>}
 {error&&<p className="crm-error" role="alert">{error}</p>}{message&&<p className="crm-message" role="status">{message}</p>}
 {canEdit?<><button className="button primary" data-tour="machine-save" disabled={!dirty||busy} onClick={save}>{busy?'Kaydediliyor…':'Değişiklikleri kaydet'}</button>{dirty&&<button className="button secondary" disabled={busy} onClick={()=>{edit(baseline);editMachines(pref?.value.physicalMachines??[]);}}>Vazgeç</button>}</>:<p>Makine maliyetleri için görüntüleme yetkiniz var.</p>}
 </section></div>;
}
