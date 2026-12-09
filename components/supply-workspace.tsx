'use client';
import {useEffect,useState,useRef,type FormEvent} from 'react';
import {shopRequest} from '../lib/workshop-client';
import type {SupplyCase} from '../lib/supply-case';
import WorkModal from './work-modal';
type Row={record:string;revision:number;state:SupplyCase};
const actions={request:'Satın alma talebi',send:'Fasona gönder',bid:'Tedarikçi fiyatı ekle',award:'Siparişi onayla',receive:'Kısmi kabul / ret'};
type Action=keyof typeof actions;
export default function SupplyWorkspace(){
 const [rows,setRows]=useState<Row[]>([]),[row,setRow]=useState<Row>(),[action,setAction]=useState<Action>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [choices,setChoices]=useState<{lots:{id:string;material:string;heat:string}[];jobs:{id:string;number:string;part:string}[]}>({lots:[],jobs:[]});
 const receipt=useRef({id:'',record:'',key:''}),lock=useRef(false);
 async function load(){try{setRows(await shopRequest<Row[]>('/api/workspace/supply'));}catch(e){setError(String(e));}}
 useEffect(()=>{load();},[]);
 async function open(a:Action,item?:Row){setError('');setRow(item);setAction(a);receipt.current={id:'',record:item?.record??crypto.randomUUID(),key:''};if(a==='send')try{setChoices(await shopRequest('/api/workspace/stock'));}catch(e){setError(String(e));}}
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current||!action)return;
 const data=Object.fromEntries(new FormData(e.currentTarget)),payload:Record<string,unknown>={...data,action};
 for(const k of ['quantity','accepted','rejected'])if(k in payload)payload[k]=Number(payload[k]);
 if(action==='receive'&&row?.state.type==='purchase'&&Number(payload.accepted)>0){payload.warehouse={heat:payload.heat,rack:payload.rack,certificate:payload.certificate??''};}delete payload.heat;delete payload.rack;delete payload.certificate;
 if('price' in payload){payload.unitCents=Math.round(Number(String(payload.price).replace(',','.'))*100);delete payload.price;}
 const key=JSON.stringify(payload);if(receipt.current.key!==key){receipt.current.id=crypto.randomUUID();receipt.current.key=key;}
 lock.current=true;setBusy(true);setError('');
 try{await shopRequest('/api/workspace/supply',{id:receipt.current.id,record:receipt.current.record,revision:row?.revision??0,event:payload});setAction(undefined);await load();}catch(e){setError(String(e));}finally{lock.current=false;setBusy(false);}
 }
 function input(name:string,label:string,num=false){return <label>{label}<input name={name} required type={num?'number':'text'} min={0} step={num?'any':undefined} maxLength={140}/></label>;}
 return <div className="automation-workspace"><h1>Satın alma ve fason</h1><div className="work-actions"><button className="button primary" onClick={()=>open('request')}>{actions.request}</button><button className="button secondary" onClick={()=>open('send')}>{actions.send}</button><button className="button secondary" onClick={load}>Yenile</button></div>{error&&!action&&<p role="alert">{error}</p>}
 <div className="easy-card-grid">{rows.map(r=><article className="panel" key={r.record}><h2>{r.state.name}</h2><p>{r.state.type==='outside'?'Fason':'Satın alma'} · {r.state.supplier} · {r.state.quantity} {r.state.unit??'adet'}</p><p>{r.state.open} açık · {r.state.accepted} kabul · {r.state.rejected} ret</p>{r.state.bids.map(b=><p key={b.supplier}>{b.supplier} · {(b.unitCents/100).toLocaleString('tr-TR')} ₺/{r.state.unit??'adet'}</p>)}{r.state.references.length>0&&<p>Belgeler · {r.state.references.join(', ')}</p>}{r.state.stage==='requested'?<><button className="button secondary" onClick={()=>open('bid',r)}>{actions.bid}</button><button className="button primary" disabled={!r.state.bids.length} onClick={()=>open('award',r)}>{actions.award}</button></>:r.state.open>0&&<button className="button primary" onClick={()=>open('receive',r)}>{actions.receive}</button>}</article>)}</div>
 {action&&<WorkModal title={actions[action]} onClose={()=>{if(!busy)setAction(undefined);}}><form className="finish-fields" onSubmit={save}>{(action==='request'||action==='send')&&<>{input('name','Malzeme / işlem adı')}{input('quantity','Miktar',true)}</>}
 {action==='request'&&<label>Birim<select name="unit"><option>adet</option><option>kg</option><option>m</option></select></label>}{(action==='send'||action==='bid')&&input('supplier','Tedarikçi')}{action==='send'&&<><label>Üretim kalemi<select required name="job" defaultValue=""><option value="">Seçin</option>{choices.jobs.map(x=><option key={x.id} value={x.id}>{x.number} · {x.part}</option>)}</select></label><label>Kaynak lot<select required name="lot" defaultValue=""><option value="">Seçin</option>{choices.lots.map(x=><option key={x.id} value={x.id}>{x.material} · {x.heat}</option>)}</select></label></>}
 {action==='bid'&&input('price','Birim teklif (₺)')}{action==='award'&&<label>Seçilen teklif<select name="supplier">{row?.state.bids.map(b=><option key={b.supplier}>{b.supplier}</option>)}</select></label>}{action==='receive'&&<>{input('accepted','Kabul miktarı',true)}{input('rejected','Ret miktarı',true)}{input('reference','İrsaliye / kontrol belgesi')}{row?.state.type==='purchase'&&<><label>Lot / ergitme no<input name="heat"/></label><label>Depo / raf<input name="rack"/></label><label>Sertifika no<input name="certificate"/></label></>}</>}
 {error&&<p role="alert">{error}</p>}<button className="button primary" disabled={busy}>Kaydet</button></form></WorkModal>}</div>;
}
