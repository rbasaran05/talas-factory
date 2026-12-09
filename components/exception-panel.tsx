'use client';
import {useEffect,useState} from 'react';
import {shopRequest} from '../lib/workshop-client';
type Data={backup?:{ok:boolean;at:string}|null;reversals:number;quality:{id:string;number:string}[]};
export default function ExceptionPanel({reversals,quality}:{reversals:()=>void;quality:(id:string)=>void}){
 const [d,set]=useState<Data>(),[err,setErr]=useState('');
 async function load(){try{set(await shopRequest<Data>('/api/workspace/exceptions'));setErr('');}catch(e){setErr(String(e));}}
 useEffect(()=>{load();},[]);
 return <details className="panel"><summary>Yönetici uyarıları{d?' · '+(d.reversals+d.quality.length+(d.backup===null||d.backup?.ok===false?1:0)):''}</summary><button className="button secondary" onClick={load}>Yenile</button>{err&&<p role="alert">{err}</p>}{d&&<>{d.backup!==undefined&&<p>{d.backup?('Son yedek '+(d.backup.ok?'başarılı':'başarısız')+' · '+new Date(d.backup.at).toLocaleString('tr-TR')):'Henüz doğrulanmış yedek sonucu yok.'}</p>}<button className="button secondary" onClick={reversals}>{d.reversals} ters işlem talebi</button>{d.quality.map(j=><button key={j.id} className="button secondary" onClick={()=>quality(j.id)}>{j.number} · Geciken kalite kararı</button>)}</>}</details>;
}
