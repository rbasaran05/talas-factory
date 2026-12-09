'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import WorkModal from './work-modal';
import {shopRequest} from '../lib/workshop-client';
const kinds={receipt:'Mal kabul',reserve:'İşe ayır',consume:'Üretime sarf',release:'Rezervi bırak',gain:'Sayım fazlası',loss:'Sayım eksiği'};
type Kind=keyof typeof kinds;
type Lot={id:string;material:string;heat:string;rack:string;certificate:string;unit:string;physical:number;held:number;reserved:number};
type Movement=Lot&{kind:Kind;created_at:string;job:string|null;shipments:string[];qty:number;note:string};
type Page={lots:Lot[];moves:Movement[];jobs:{id:string;part:string;number:string}[]};
const quantity=(n:number)=>(n/1000).toLocaleString('tr-TR',{maximumFractionDigits:3});
export default function StockWorkspace({editable}:{editable:boolean}){
 const [data,setData]=useState<Page>(),[q,setQ]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [open,setOpen]=useState(false),[lot,setLot]=useState(''),[kind,setKind]=useState<Kind>('receipt'),[busy,setBusy]=useState(false);
 const retry=useRef({key:'',id:'',lot:''}),seq=useRef(0),locked=useRef(false);
 async function load(){
  const request=++seq.current;
  try{const page=await shopRequest<Page>('/api/workspace/stock?q='+encodeURIComponent(q));if(request===seq.current)setData(page);}
  catch(e){if(request===seq.current)setError(String(e));}
 }
 useEffect(()=>{load();return ()=>{seq.current++;};},[]);
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(locked.current)return;
  const form=new FormData(event.currentTarget),read=(k:string)=>String(form.get(k)??'').trim(),text=read('quantity').replace(',','.');
  if(!/^\d+(\.\d{1,3})?$/.test(text)||Number(text)<=0){setError('Pozitif miktar girin. En fazla üç ondalık basamak kullanın.');return;}
  const body={kind,qty:Math.round(Number(text)*1000),job:read('job'),note:read('note'),card:lot?undefined:{material:read('material'),heat:read('heat'),rack:read('rack'),certificate:read('certificate'),unit:read('unit')}};
  const key=JSON.stringify([lot,body]);if(key!==retry.current.key)retry.current={key,id:crypto.randomUUID(),lot:lot||crypto.randomUUID()};
  locked.current=true;setBusy(true);setError('');
  try{await shopRequest('/api/workspace/stock',{...body,id:retry.current.id,lot:retry.current.lot});retry.current.key='';setOpen(false);setMessage('Stok hareketi kaydedildi.');await load();}
  catch(e){setError(String(e));}finally{locked.current=false;setBusy(false);}
 }
 function begin(id:string){setError('');setMessage('');setLot(id);setKind('receipt');setOpen(true);}
 return <div className="automation-workspace"><header className="page-heading"><h1>Stok ve izlenebilirlik</h1>{editable&&<button className="button primary" onClick={()=>begin('')}>Yeni lot kabul et</button>}</header>
 <form className="report-filters" onSubmit={e=>{e.preventDefault();load();}}><label>Malzeme, ergitme, raf, sertifika, iş emri veya sevk no<input value={q} onChange={e=>setQ(e.target.value)}/></label><button className="button secondary">Ara</button></form>
 {message&&<p role="status">{message}</p>}{error&&!open&&<p role="alert">{error}</p>}
 <h2>Lot bakiyeleri</h2><div className="easy-card-grid">{data?.lots.map(l=><article className="panel" key={l.id}><h3>{l.material} · {l.heat}</h3>{l.held===1&&<strong>Karantinada</strong>}<p>Raf {l.rack} · Sertifika {l.certificate||'—'}</p><p>Mevcut {quantity(l.physical)} · Ayrılmış {quantity(l.reserved)} · Kullanılabilir {quantity(l.physical-l.reserved)} {l.unit}</p>{editable&&<button className="button secondary" onClick={()=>begin(l.id)}>Hareket gir</button>}</article>)}</div>
 <h2>Hareketler ve bağlantılı sevkler</h2>{data?.moves.map(m=><p key={m.id} data-report-group="Hareketler" data-report-fields={JSON.stringify({Tarih:m.created_at,Lot:m.heat,Hareket:kinds[m.kind],Miktar:m.qty/1000,Birim:m.unit,'İş emri':m.job??'','Aktif sevkler':m.shipments.join(', '),Açıklama:m.note})}>{m.heat} · {kinds[m.kind]} · {quantity(m.qty)} {m.unit}{m.job&&<> · {m.job}</>} · {m.note}{m.shipments.length>0&&<><br/><small>İş emrinin aktif sevkleri: {m.shipments.join(", ")}</small></>}</p>)}{data&&<small>Arama başına en fazla 200 sonuç. Her stok hareketi bir kez görünür. Sevkler iş emri düzeyinde bağlantıdır; lotun sevklere miktar dağılımını göstermez.</small>}
 {open&&<WorkModal title={lot?'Stok hareketi':'Yeni lot kabulü'} onClose={()=>{if(!busy)setOpen(false);}}><form className="finish-fields" onSubmit={save}>
 {lot?<label>Hareket<select value={kind} onChange={e=>setKind(e.target.value as Kind)}>{Object.entries(kinds).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>:<>{[['material','Malzeme'],['heat','Lot / ergitme no'],['rack','Depo / raf'],['certificate','Sertifika no']].map(([key,label])=><label key={key}>{label}<input name={key} required={key!=='certificate'} maxLength={140}/></label>)}<label>Birim<select name="unit"><option>kg</option><option>adet</option><option>m</option></select></label></>}
 {['reserve','release','consume'].includes(kind)&&<label>İş emri<select required name="job" defaultValue=""><option value="">İş emri seçin</option>{data?.jobs.map(j=><option key={j.id} value={j.id}>{j.number} · {j.part}</option>)}</select></label>}
 <label>Hareket miktarı<input required name="quantity" inputMode="decimal"/></label><label>Belge no / açıklama<input required maxLength={500} name="note"/></label>
 {error&&<p role="alert">{error}</p>}<button disabled={busy} className="button primary">Kaydet</button></form></WorkModal>}</div>;
}
