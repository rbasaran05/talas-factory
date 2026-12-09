'use client';
import {useEffect,useState} from 'react';
import {reversalLabels,type ReversalKind,type Candidate} from '../lib/reversal-domain';
type History={id:string;kind:ReversalKind;label:string;revision:number;status:'pending'|'approved'|'rejected';reason:string;requester:string;requester_name:string;requested_at:string;reviewer_name:string|null;reviewed_at:string|null;review_note:string|null};
type Page={history:History[];manager:boolean;memberId:string;kinds:ReversalKind[]};
const states={pending:'Onay bekliyor',approved:'Onaylandı ve uygulandı',rejected:'Reddedildi'};
async function call<T>(query='',body?:unknown):Promise<T>{
 const response=await fetch('/api/workspace/reversals'+query,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const data=await response.json();if(!response.ok)throw Error((data as {error?:string}).error??'İşlem tamamlanamadı.');return data as T;
}
export function ReversalPanel(){
 const [page,setPage]=useState<Page|null>(null),[kind,setKind]=useState<ReversalKind|null>(null),[search,setSearch]=useState(''),[choices,setChoices]=useState<Candidate[]>([]),[selected,setSelected]=useState(''),[reason,setReason]=useState(''),[notes,setNotes]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[epoch,setEpoch]=useState(0);
 useEffect(()=>{let live=true;call<Page>().then(p=>{if(live){setPage(p);setKind(k=>k??p.kinds[0]??null);}}).catch(e=>live&&setError(e.message));return()=>{live=false;};},[epoch]);
 useEffect(()=>{let live=true;setChoices([]);setSelected('');if(!kind)return;const timer=setTimeout(()=>{call<{candidates:Candidate[]}>('?'+new URLSearchParams({kind,q:search})).then(v=>{if(live)setChoices(v.candidates);}).catch(e=>live&&setError(e.message));},180);return()=>{live=false;clearTimeout(timer);};},[kind,search,epoch]);
 const key=(c:Candidate)=>c.id+'/'+c.item;
 async function submit(action:'request'|'review',data:unknown){
  setBusy(true);setError('');setMessage('');try{await call('',{action,data});setMessage(action==='request'?'Talep yönetici onayına gönderildi.':'Karar kaydedildi.');setReason('');setEpoch(e=>e+1);}catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <section className="work-route-step reversal-workspace"><h2>İptal ve iade talepleri</h2>
 {error&&<p className="crm-error" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 {kind&&<form onSubmit={e=>{e.preventDefault();const c=choices.find(c=>key(c)===selected);if(c)void submit('request',{kind,id:c.id,item:c.item,revision:c.revision,reason});}}>
 <h3>Geri alma talebi</h3><label>İşlem<select value={kind} onChange={e=>{setSelected('');setKind(e.target.value as ReversalKind);}}>{page?.kinds.map(k=><option key={k} value={k}>{reversalLabels[k]}</option>)}</select></label>
 <label>Kayıt numarasıyla ara<input value={search} onChange={e=>{setSelected('');setSearch(e.target.value);}}/></label><label>Kayıt<select required value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Kayıt seçin</option>{choices.map(c=><option key={key(c)} value={key(c)}>{c.label}</option>)}</select></label>
 <label>Geri alma gerekçesi<textarea required maxLength={1200} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 <button className="button primary" disabled={busy||!selected||!reason.trim()}>Onaya gönder</button></form>}
 <div className="reversal-history-head"><h3>{page?.manager?'Talep ve karar geçmişi':'Taleplerim'}</h3><button className="button secondary" disabled={busy} onClick={()=>setEpoch(e=>e+1)}>Yenile</button></div>
 {page&&!page.history.length&&<p>Henüz talep yok.</p>}{page?.history.map(h=><article className="work-route-step" key={h.id}><strong>{h.label} · {reversalLabels[h.kind]}</strong><p>{states[h.status]} · {h.requester_name} · {new Date(h.requested_at).toLocaleString('tr-TR')} · Sürüm {h.revision}</p><p>{h.reason}</p>
 {h.reviewed_at&&<p>{h.reviewer_name} · {new Date(h.reviewed_at).toLocaleString('tr-TR')} {h.review_note}</p>}
 {page.manager&&h.status==='pending'&&h.requester!==page.memberId&&<><label>Karar açıklaması (ret için gerekli)<textarea value={notes[h.id]??''} maxLength={1200} onChange={e=>setNotes({...notes,[h.id]:e.target.value})}/></label>
 <button className="button primary" disabled={busy} onClick={()=>submit('review',{id:h.id,decision:'approved',note:notes[h.id]??''})}>Onayla ve uygula</button> <button className="button secondary" disabled={busy||!notes[h.id]?.trim()} onClick={()=>submit('review',{id:h.id,decision:'rejected',note:notes[h.id]})}>Reddet</button></>}
 </article>)}</section>;
}
