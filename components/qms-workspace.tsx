'use client';
import {useEffect,useRef,useState} from 'react';
import {Folder,Download,FileText} from 'lucide-react';
import {allowed,type Access} from '../lib/access';
import {folders,type QFolder} from '../lib/qms-catalog';
import {cleanQmsName,maxQmsBytes,qmsExtensions} from '../lib/qms-storage';
import './qms.css';

const scopes={'Temel':'ISO 9001 · Ortak temel','Havacılık':'AS9100 · Havacılık','Otomotiv':'IATF 16949 · Otomotiv'} as const;
type Entry={id:string;name:string;size:number;uploaded:string};
const endpoint=(folder:string)=>'/api/workspace/qms?folder='+encodeURIComponent(folder);
async function result<T={files:Entry[];cursor:string|null}>(response:Response){
 const body=await response.json() as T & {error?:string};
 if(!response.ok)throw new Error(body.error||'İşlem tamamlanamadı.');
 return body;
}
function size(bytes:number){return bytes<1024?bytes+' B':bytes<1048576?Math.ceil(bytes/1024)+' KB':(bytes/1048576).toLocaleString('tr-TR',{maximumFractionDigits:1})+' MB';}

function Documents({folder,access}:{folder:QFolder;access:Access}){
 const [entries,setEntries]=useState<Entry[]>([]),[cursor,setCursor]=useState<string|null>(null);
 const [pending,setPending]=useState<{file:File;id:string}|null>(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[epoch,reload]=useState(0);
 const input=useRef<HTMLInputElement>(null),canWrite=allowed(access,'editQuality')&&allowed(access,'editFiles'),temporary=access.authMode==='temporary';
 useEffect(()=>{
  if(temporary)return;
  const controller=new AbortController();setLoading(true);
  fetch(endpoint(folder.id),{cache:'no-store',signal:controller.signal}).then(result).then(data=>{
   if(!controller.signal.aborted){setEntries(data.files);setCursor(data.cursor);}
  }).catch(e=>{if(!controller.signal.aborted)setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return ()=>controller.abort();
 },[folder.id,temporary,epoch]);
 async function more(){
  if(!cursor||busy)return;setBusy(true);setError('');
  try{const data=await result(await fetch(endpoint(folder.id)+'&cursor='+encodeURIComponent(cursor),{cache:'no-store'}));setEntries(v=>[...v,...data.files]);setCursor(data.cursor);}
  catch(e){setError(String(e));}finally{setBusy(false);}
 }
 async function save(){
  if(!pending||busy)return;setBusy(true);setError('');setNotice('');
  try{
   await result(await fetch(endpoint(folder.id)+'&id='+pending.id+'&name='+encodeURIComponent(pending.file.name),{method:'PUT',body:pending.file}));
   setNotice(pending.file.name+' kaydedildi.');setPending(null);if(input.current)input.current.value='';reload(v=>v+1);
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 }
 return <section className="qms-docs"><h3>Kuruluş belgeleri</h3>
 {temporary?<p>Bu klasördeki kuruluş belgelerine erişmek için uygulama hesabınızla giriş yapın.</p>:<>
 {canWrite&&<div className="qms-upload"><label>Dosya seç<input ref={input} type="file" disabled={busy} accept={qmsExtensions.map(e=>'.'+e).join(',')} onChange={event=>{
 const file=event.currentTarget.files?.[0];setError('');setPending(null);setNotice('');
 if(!file)return;if(!cleanQmsName(file.name)||!file.size||file.size>maxQmsBytes){setError('Desteklenen türde, boş olmayan ve en fazla 20 MB boyutunda bir dosya seçin.');return;}
 setPending({file,id:crypto.randomUUID()});
 }}/></label><button type="button" className="button primary" disabled={!pending||busy} onClick={save}>Kaydet</button><small>Ofis belgeleri, PDF, metin ve görsel · En fazla 20 MB</small></div>}
 {loading?<p role="status">Belgeler yükleniyor…</p>:entries.length?<ul>{entries.map(entry=><li key={entry.id}><FileText size={18}/><div><strong>{entry.name}</strong><small>{new Date(entry.uploaded).toLocaleDateString('tr-TR')} · {size(entry.size)}</small></div><a className="button" href={endpoint(folder.id)+'&id='+entry.id} download aria-label={entry.name+' dosyasını indir'}><Download size={16}/> İndir</a></li>)}</ul>:!error&&<p>Henüz belge yüklenmedi.</p>}
 {cursor&&<button className="button" disabled={busy} onClick={more}>Daha fazla belge göster</button>}
 {notice&&<p role="status">{notice}</p>}{error&&<p role="alert" className="crm-error">{error} <button className="button" disabled={busy} onClick={()=>{setError('');reload(v=>v+1);}}>Listeyi yenile</button></p>}</>}
 </section>;
}

export default function QmsWorkspace({access}:{access:Access}){
 const [scope,setScope]=useState<QFolder['scope']>('Temel'),[selected,setSelected]=useState(folders[0].id),[search,setSearch]=useState('');
 const subset=folders.filter(f=>f.scope===scope),folder=subset.find(f=>f.id===selected)??subset[0];
 const needle=search.trim().toLocaleLowerCase('tr-TR');
 const visible=subset.filter(f=>(f.id+' '+f.title).toLocaleLowerCase('tr-TR').includes(needle));
 const sample='\uFEFF'+folder.exampleTitle+'\n'+folder.id+' · '+folder.title+'\n\n'+folder.example+'\n';
 return <main className="automation-workspace qms"><header className="page-heading"><div><span className="eyebrow">KALİTE</span><h1>Kalite Yönetim Sistemi</h1><p>ISO 9001 ortak klasörlerini, havacılık ve otomotiv için ilgili sektör sekmesiyle birlikte kullanın.</p></div></header>
 <nav className="qms-tabs" aria-label="Standart seçimi">{(Object.keys(scopes) as QFolder['scope'][]).map(s=><button type="button" key={s} aria-pressed={scope===s} onClick={()=>{setScope(s);setSearch('');setSelected(folders.find(f=>f.scope===s)!.id);}}>{scopes[s]}</button>)}</nav>
 <div className="qms-columns"><aside className="qms-index"><label>Klasör ara<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Klasör adı veya kodu"/></label>
 <nav aria-label="Kalite klasörleri">{visible.map(f=><button type="button" key={f.id} aria-current={folder.id===f.id?'page':undefined} style={{paddingInlineStart:(0.65+0.7*(f.id.split('.').length-1))+'rem'}} onClick={()=>setSelected(f.id)}><Folder size={16}/><span>{f.id} · {f.title}</span></button>)}{!visible.length&&<p>Eşleşen klasör yok.</p>}</nav></aside>
 <article className="qms-detail"><span className="eyebrow">{scopes[scope]} · {folder.id}</span><h2>{folder.title}</h2><p>{folder.description}</p><div className="qms-reference"><strong>{folder.status}</strong> · {folder.reference}</div>
 <section className="qms-example"><h3>Doldurulmuş örnek</h3><p>{folder.exampleTitle}</p><a className="button" download={folder.id+' - '+folder.exampleTitle.replace(/[/\\]/g,'-')+'.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent(sample)}><Download size={16}/> Örneği indir (.txt)</a></section>
 <Documents key={folder.id} folder={folder} access={access}/></article></div></main>;
}
