'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Bell,ClipboardList} from 'lucide-react';
import {allowed,type Access} from '../lib/access';
import type {Task,Directory} from '../lib/team-tasks';
import {shopRequest} from '../lib/workshop-client';
import WorkModal from './work-modal';
const url='/api/workspace/tasks';
type Page={inbox:Task[];sent:Task[];done:Task[]};
const labels={open:'Bekliyor',working:'Üstlenildi',done:'Tamamlandı'};
export default function TeamInbox({access}:{access:Access}){
 const [page,setPage]=useState<Page>(),[tab,setTab]=useState<keyof Page>('inbox'),[open,setOpen]=useState(false),[create,setCreate]=useState(false);
 const [dir,setDir]=useState<Directory>(),[target,setTarget]=useState('person'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const seq=useRef(0),lock=useRef(false),request=useRef({key:'',id:''});
 async function refresh(){
  const n=++seq.current;
  try{const data=await shopRequest<Page>(url);if(n===seq.current)setPage(data);}
  catch(e){if(n===seq.current){setError(String(e));setPage(undefined);}}
 }
 useEffect(()=>{refresh();function attention(){if(!document.hidden)refresh();}const timer=setInterval(attention,30000);window.addEventListener('focus',attention);document.addEventListener('visibilitychange',attention);
 return ()=>{seq.current++;clearInterval(timer);window.removeEventListener('focus',attention);document.removeEventListener('visibilitychange',attention);};},[access.member.id]);
 async function editor(){setError('');setMessage('');try{const choices=await shopRequest<Directory>(url+'?mode=directory');setDir(choices);setTarget('person');request.current={key:'',id:''};setCreate(true);}catch(e){setError(String(e));}}
 async function mutate(body:object,success:string){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{await shopRequest(url,body);setCreate(false);setMessage(success);await refresh();}
  catch(e){setError(String(e));await refresh();}finally{lock.current=false;setBusy(false);}
 }
 function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget)),key=JSON.stringify([target,fields]);if(request.current.key!==key)request.current={key,id:crypto.randomUUID()};mutate({action:'create',id:request.current.id,target,...fields},'Görev atandı.');}
 const count=page?.inbox.length??0,pending=page?.inbox.filter(t=>t.state==='open').length??0;
 return <section className={'panel team-inbox'+(pending?' team-pending':'')} aria-label="Personel görevleri"><div className="page-heading"><div><h2>{pending?<Bell aria-hidden size={20}/>:<ClipboardList aria-hidden size={20}/>} Görevlerim</h2><p role="status">{page?(pending?pending+' görev ilgini bekliyor.':count?count+' görev üzerinde çalışıyorsun.':'Bekleyen görevin yok.'):'Görev durumu yükleniyor…'}</p></div><div className="work-actions"><button className="button secondary" onClick={()=>{setOpen(true);setTab('inbox');refresh();}}>Görevleri aç{count?' ('+count+')':''}</button>{allowed(access,'assignTasks')&&<button className="button primary" onClick={editor}>Görev ata</button>}</div></div>
 {message&&<p role="status">{message}</p>}{error&&!open&&!create&&<p role="alert">{error} <button onClick={refresh}>Yenile</button></p>}
 {open&&<WorkModal title="Personel görevleri" onClose={()=>{if(!busy)setOpen(false);}}><div className="work-actions">{(['inbox','sent','done'] as const).map((k,i)=><button key={k} className={'button '+(tab===k?'primary':'secondary')} onClick={()=>setTab(k)}>{['Gelen','Atadıklarım','Tamamladıklarım'][i]}</button>)}</div>
 {error&&<p role="alert">{error}</p>}{page&&!page[tab].length&&<p>Bu listede görev bulunmuyor.</p>}{page?.[tab].map(t=><article key={t.id} className="team-task"><strong>{t.title}</strong><p>{labels[t.state]} · {t.target==='unit'?'Birim':'Personel'}: {t.recipient_name}</p><p>Atayan: {t.sender_name}{t.unit_name?' · '+t.unit_name:''}{t.due?' · Termin '+t.due.split('-').reverse().join('.'):''}</p>{t.assignee_name&&<small>Sorumlu: {t.assignee_name}</small>}{t.note&&<p className="team-note">{t.note}</p>}{tab==='inbox'&&<div className="work-actions">{t.state==='open'&&<button className="button secondary" disabled={busy} onClick={()=>mutate({action:'claim',id:t.id,revision:t.revision},'Görev üstlenildi.')}>Üstlen</button>}{t.assignee===access.member.id&&<button className="button primary" disabled={busy} onClick={()=>mutate({action:'finish',id:t.id,revision:t.revision},'Görev tamamlandı.')}>Tamamla</button>}</div>}</article>)}</WorkModal>}
 {create&&dir&&<WorkModal title="Görev ata" onClose={()=>{if(!busy)setCreate(false);}}><form className="finish-fields" onSubmit={submit}><label>Görev başlığı<input required name="title" maxLength={160} autoFocus/></label><label>Görev kime gidecek?<select value={target} onChange={e=>setTarget(e.target.value)}><option value="person">Personele</option><option value="unit">Birime</option></select></label><label>{target==='unit'?'Alıcı birim':'Alıcı personel'}<select key={target} required name="recipient" defaultValue=""><option value="">Seçin</option>{(target==='person'?dir.people:dir.units).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Termin (isteğe bağlı)<input type="date" name="due"/></label><label>Açıklama<textarea maxLength={3000} name="note"/></label>{error&&<p role="alert">{error}</p>}<button className="button primary" disabled={busy}>Görevi kaydet</button></form></WorkModal>}</section>;
}
