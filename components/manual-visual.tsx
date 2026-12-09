'use client';
import {useEffect,useRef,useState} from 'react';
import WorkModal from './work-modal';
import {Box,Upload,FilePlus2,X,Maximize2} from 'lucide-react';
import {manualFilesError} from '../lib/manual-quote-import';
import {manualPicture} from '../lib/manual-picture';
export default function ManualVisual({files,name,change}:{files:File[];name:string;change:(files:File[])=>void}){
 const input=useRef<HTMLInputElement>(null),[zoom,setZoom]=useState(false),[src,setSrc]=useState(''),[pending,setPending]=useState(false),[over,setOver]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true,url='';setSrc('');setPending(!!files.length);manualPicture(files).then(file=>{if(!live)return;if(file){url=URL.createObjectURL(file);setSrc(url);}setPending(false);},()=>{if(live)setPending(false);});return()=>{live=false;if(url)URL.revokeObjectURL(url);};},[files]);
 function add(incoming:File[]){if(!incoming.length)return;setError('');const invalid=manualFilesError(incoming);if(invalid){setError(invalid);return;}
 const next=[...files];for(const f of incoming){if(next.some(v=>v.name===f.name&&v.size===f.size&&v.lastModified===f.lastModified))continue;next.push(f);}
 if(next.filter(f=>/\.ste?p$/i.test(f.name)).length>1||next.filter(f=>/\.(jpe?g|png)$/i.test(f.name)).length>1){setError('Her kaleme bir model ve bir fotoğraf ekleyebilirsiniz. Değiştirmek için önce eskisini kaldırın.');return;}change(next);}
 return <div className="mv-files"><button type="button" className={'mv-preview'+(over?' over':'')} onDragOver={e=>{e.preventDefault();setOver(true);}} onDragLeave={()=>setOver(false)} onDrop={e=>{e.preventDefault();setOver(false);add(Array.from(e.dataTransfer.files));}} onClick={()=>input.current?.click()}>
 {src?<img src={src} alt={name+' parça önizlemesi'}/>:<><Box size={36}/><strong>{pending?'Önizleme hazırlanıyor…':files.length?'Önizleme alınamadı':'Parça dosyalarını bırakın'}</strong></>}
 <span><Upload size={14}/>{src?'Dosya ekle':'STEP · PDF · JPG · PNG'}</span></button>
 {src&&<button type="button" className="mv-zoom" onClick={()=>setZoom(true)}><Maximize2 size={14}/>Görseli büyüt</button>}{zoom&&src&&<WorkModal wide title={name||'Parça görseli'} onClose={()=>setZoom(false)}><img className="mv-enlarged" src={src} alt={name+' büyük önizleme'}/></WorkModal>}
 <input hidden ref={input} type="file" multiple accept=".stp,.step,.pdf,.jpg,.jpeg,.png" onChange={e=>{add(Array.from(e.target.files??[]));e.target.value='';}}/>
 {files.map((f,i)=><div className="mv-file" key={i}><FilePlus2 size={14}/><span>{f.name}</span><button type="button" aria-label={f.name+' kaldır'} onClick={()=>{setError('');change(files.filter(v=>v!==f));}}><X size={15}/></button></div>)}{error&&<small role="alert">{error}</small>}</div>;
}
