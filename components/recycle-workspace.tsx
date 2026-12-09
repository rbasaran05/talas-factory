'use client';

import {useCallback,useEffect,useState} from 'react';
import {Archive,DatabaseBackup,Search,Trash2} from 'lucide-react';
import {allowed,type Access} from '../lib/access';
import {BACKUP_EXCLUSIONS,canBackupScope,canManageData,DATA_SCOPES,type DataScope} from '../lib/data-center-policy';
import {downloadBlob} from '../lib/crm-client';
import WorkModal from './work-modal';
import './recycle-workspace.css';

const kinds=[['quote','Teklifler','quotes'],['draft','Teklif taslakları','batch'],['company','Firmalar','companies'],['part','Kayıtlı parçalar','workshop'],['job','İş emirleri','erp']] as const;
const protectedKinds={orders:'Sipariş ve sevk hareketleri teklif ile bağlıdır. Düzeltme için İptal ve iade taleplerini kullanın.',ciro:'Fatura, tahsilat ve kasa/banka hareketleri bu merkezden silinmez. Finansal kayıt izi korunur.'};
type Row={id:string;revision:number;label:string};
type Trash=Row&{kind:string;deleted_at:string;expires_at:string;actor:string;expired:boolean};
type RetentionPage={items:Trash[];retentionDays:number};
type Inspection={allowed:boolean;reason:string|null};

async function responseJSON<T>(response:Response):Promise<T>{
 const data=await response.json() as {error?:string};
 if(!response.ok)throw Error(data.error||'İşlem tamamlanamadı.');
 return data as T;
}
export async function recycleRequest<T=unknown>(body:unknown){
 return responseJSON<T>(await fetch('/api/workspace/recycle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
}
export default function RecycleWorkspace({access,onChanged}:{access:Access;onChanged?:()=>void}){
 const isAdmin=canManageData(access);
 const permitted=kinds.filter(k=>allowed(access,k[2])),scopes=(Object.keys(DATA_SCOPES) as DataScope[]).filter(scope=>canBackupScope(access,scope));
 const [tab,setTab]=useState<'backup'|'archive'|'trash'>('backup');
 const [selection,setSelection]=useState<DataScope[]>([]);
 const [kind,setKind]=useState<string>(permitted[0]?.[0]||'quote'),[records,setRecords]=useState<Row[]>([]),[items,setItems]=useState<Trash[]>([]),[days,setDays]=useState(30),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [inspection,setInspection]=useState<{row:Row;check:Inspection}|null>(null),[search,setSearch]=useState(''),[query,setQuery]=useState('');
 const hasProtectedKind=Object.hasOwn(protectedKinds,kind);
 const rows=records;
 const load=useCallback(async(signal?:AbortSignal)=>{
  if(!isAdmin)return;
  if(tab==='trash'){
   const a=await responseJSON<RetentionPage>(await fetch('/api/workspace/recycle',{cache:'no-store',signal}));
   setItems(a.items);setDays(a.retentionDays);
  }else if(tab==='archive'&&!hasProtectedKind){
   const b=await responseJSON<{records:Row[]}>(await fetch('/api/workspace/recycle?kind='+encodeURIComponent(kind)+'&q='+encodeURIComponent(query),{cache:'no-store',signal}));
   setRecords(b.records);
  }
 },[hasProtectedKind,isAdmin,kind,query,tab]);
 useEffect(()=>{const c=new AbortController();if(tab==='archive')setRecords([]);load(c.signal).catch(e=>{if(!c.signal.aborted)setError(e.message);});return()=>c.abort();},[load,tab]);
 function chooseTab(next:typeof tab){setTab(next);setError('');setMessage('');setInspection(null);}
 async function run(body:unknown){
  setBusy(true);setError('');setMessage('');
  try{
   const response=await recycleRequest<RetentionPage>(body),action=(body as {action:string}).action;
   if(action==='archive'||action==='restore')onChanged?.();
   setInspection(null);setDays(response.retentionDays);setItems(response.items);
   setMessage(action==='archive'?'Kayıt geri dönüşüm kutusuna taşındı.':action==='restore'?'Kayıt geri yüklendi.':'Saklama süresi güncellendi.');
   await load();
  }catch(e){setError(e instanceof Error?e.message:'İşlem tamamlanamadı.');}
  finally{setBusy(false);}
 }
 async function preview(row:Row){
  setBusy(true);setError('');setMessage('');
  try{const check=await recycleRequest<Inspection>({action:'preview',kind,id:row.id,revision:row.revision});setInspection({row,check});}
  catch(e){setError(e instanceof Error?e.message:'Kayıt incelenemedi.');}
  finally{setBusy(false);}
 }
 async function backup(){
  setBusy(true);setError('');setMessage('');
  try{
   const response=await fetch('/api/workspace/recycle/backup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scopes:selection})});
   if(!response.ok){await responseJSON(response);return;}
   downloadBlob(await response.blob(),'TALAS-veri-kopyasi-'+new Date().toISOString().slice(0,10)+'.json');
   setMessage('Veri kopyası indirildi. Dosyayı yetkili ve güvenli bir konumda saklayın.');
  }catch(e){setError(e instanceof Error?e.message:'Veri kopyası hazırlanamadı.');}
  finally{setBusy(false);}
 }
 if(!isAdmin)return <p className="crm-error">Veri yönetimi için bir yönetici hesabıyla giriş yapın.</p>;
 return <div className="automation-workspace recycle-workspace">
  <div className="page-heading"><div><span className="eyebrow">YÖNETİCİYE ÖZEL</span><h1>Veri Merkezi</h1><p>Seçili iş kayıtlarının kopyasını alın veya uygun kayıtları geri dönüşüm kutusuna taşıyın.</p></div>{tab!=='backup'&&<button className="button secondary" disabled={busy} onClick={()=>load().catch(e=>setError(e.message))}>Yenile</button>}</div>
  <div className="recycle-tabs" role="group" aria-label="Veri yönetimi işlemi">
   <button className={'button '+(tab==='backup'?'primary':'secondary')} aria-pressed={tab==='backup'} disabled={busy} onClick={()=>chooseTab('backup')}><DatabaseBackup size={17}/>Veri kopyası al</button>
   <button className={'button '+(tab==='archive'?'primary':'secondary')} aria-pressed={tab==='archive'} disabled={busy} onClick={()=>chooseTab('archive')}><Archive size={17}/>Kayıt taşı</button>
   <button className={'button '+(tab==='trash'?'primary':'secondary')} aria-pressed={tab==='trash'} disabled={busy} onClick={()=>chooseTab('trash')}><Trash2 size={17}/>Geri dönüşüm kutusu</button>
  </div>
  {tab==='backup'&&<section className="panel"><h2>Hangi kayıtları kopyalamak istiyorsunuz?</h2><p>Seçtiğiniz kapsamlar ayrı bölümler halinde tek JSON dosyasına yazılır. Teklif ve siparişler aynı satış kaydından beslendiği için kapsamlar örtüşebilir; finans ayrıntıları CİRO kapsamındadır.</p>
   <fieldset className="recycle-scopes" disabled={busy}><legend>Veri kapsamı</legend>{scopes.map(scope=><label key={scope}><input type="checkbox" checked={selection.includes(scope)} onChange={e=>setSelection(s=>e.target.checked?[...s,scope]:s.filter(x=>x!==scope))}/>{DATA_SCOPES[scope].label}</label>)}{!scopes.length&&<p>Dışa aktarmaya açık yetkili kapsamınız yok.</p>}</fieldset>
   <p><strong>Kapsam dışı:</strong> {BACKUP_EXCLUSIONS.join('; ')}.</p><p>Bu dosya, seçili iş verilerinin kopyasıdır. Tam sistem yedeği veya geri yükleme paketi değildir.</p>
   <button className="button primary" disabled={busy||!selection.length} onClick={backup}>{busy?'Hazırlanıyor…':'Seçili kayıtları JSON indir'}</button>
  </section>}
  {tab==='archive'&&<section className="panel"><h2>Kayıt taşı</h2><p>Önce kayıt ve bağlantıları kontrol edilir. Uygun kayıtlar tek tek, onayla geri dönüşüm kutusuna taşınır. Kalıcı silme işlemi yoktur.</p>
   <form className="recycle-tools" onSubmit={e=>{e.preventDefault();setQuery(search);}}>
    <label>Kayıt türü<select value={kind} disabled={busy} onChange={e=>{setKind(e.target.value);setSearch('');setQuery('');setInspection(null);setError('');}}>{permitted.map(k=><option key={k[0]} value={k[0]}>{k[1]}</option>)}<option value="orders">Siparişler ve sevkler (korumalı)</option><option value="ciro">CİRO kayıtları (korumalı)</option></select></label>
    {!hasProtectedKind&&<><label>Kayıt ara<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ad veya numara" maxLength={150}/></label><button className="button secondary" type="submit" disabled={busy}><Search size={16}/>Ara</button>{query&&<button type="button" className="button secondary" onClick={()=>{setQuery('');setSearch('');}}>Temizle</button>}</>}
   </form>
   {hasProtectedKind?<p className="engineering-warning">{protectedKinds[kind as keyof typeof protectedKinds]}</p>:<div className="recycle-list">{rows.map(r=><div data-tour="recycle-row" className="recycle-row" key={r.id}><span>{r.label}</span><button className="button secondary" disabled={busy} onClick={()=>preview(r)}>Taşıma kontrolü</button></div>)}{!rows.length&&<p>{query?'Aramaya uygun kayıt yok.':'Kayıt yok.'}</p>}</div>}
  </section>}
  {tab==='trash'&&<><section data-tour="recycle-policy" className="panel recycle-policy"><div><h2>Saklama süresi</h2><p>Yeni taşınan kayıtlar {days} gün içinde geri yüklenebilir. Bu ekran kalıcı silme yapmaz. Önceki kayıtların son geri yükleme tarihi değişmez.</p></div><label>Yeni taşımalar için<select aria-label="Saklama süresi" value={days} disabled={busy} onChange={e=>run({action:'retention',days:Number(e.target.value)})}>{[30,60,90].map(n=><option key={n} value={n}>{n} gün</option>)}</select></label></section>
   <section className="panel"><h2>Geri dönüşüm kutusundaki kayıtlar</h2><div className="recycle-list">{items.map(r=><div className="recycle-row" key={r.kind+r.id}><div><strong>{r.label}</strong><small>{kinds.find(k=>k[0]===r.kind)?.[1]} · {r.actor} · {new Date(r.deleted_at).toLocaleDateString('tr-TR')}</small><small>{r.expired?'Geri yükleme süresi doldu':'Son geri yükleme: '+new Date(r.expires_at).toLocaleDateString('tr-TR')}</small></div><button className="button secondary" disabled={busy||r.expired} onClick={()=>run({action:'restore',kind:r.kind,id:r.id,revision:r.revision})}>Geri yükle</button></div>)}{!items.length&&<p>Geri dönüşüm kutusu boş.</p>}</div></section></>}
  {message&&<p role="status">{message}</p>}{error&&!inspection&&<p className="crm-error" role="alert">{error}</p>}
  {inspection&&<WorkModal title={inspection.check.allowed?'Kaydı geri dönüşüm kutusuna taşı':'Kayıt korunuyor'} onClose={()=>{if(!busy)setInspection(null);}}>
   <p><strong>{inspection.row.label}</strong> · {inspection.check.allowed?'Bağlantı kontrolü tamamlandı. Onaylarsanız kayıt geri dönüşüm kutusuna taşınır; kutuda gösterilen süre içinde geri yüklenebilir.':inspection.check.reason}</p>
   {error&&<p className="crm-error" role="alert">{error}</p>}
   <div className="crm-modal-actions"><button className="button secondary" disabled={busy} onClick={()=>setInspection(null)}>{inspection.check.allowed?'Vazgeç':'Kapat'}</button>{inspection.check.allowed&&<button className="button primary" disabled={busy} onClick={()=>run({action:'archive',confirmed:true,kind,id:inspection.row.id,revision:inspection.row.revision})}>Onayla ve taşı</button>}</div>
  </WorkModal>}
 </div>;
}
