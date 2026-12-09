'use client';
import {useEffect,useRef,useState} from 'react';
import {Box} from 'lucide-react';
import type {PlanPicturePart} from '../lib/plan-picture';
export type PictureCache={images:Map<string,Promise<Blob|null>>;tail:Promise<unknown>};
export default function QueuePicture({part,cache}:{part:PlanPicturePart;cache:PictureCache}){
 const el=useRef<HTMLDivElement>(null),[url,setUrl]=useState(''),[status,setStatus]=useState('Görsel bekleniyor');
 const key=[part.l.modelAssetId,part.l.thumbnailAssetId,...part.l.drawingAssetIds].join('|');
 useEffect(()=>{let live=true,local='';setUrl('');if(!part.l.thumbnailAssetId&&!part.l.modelAssetId&&!part.l.drawingAssetIds.length){setStatus('Görsel yok');return;}
 async function load(){setStatus('Hazırlanıyor…');let promise=cache.images.get(key);if(!promise){promise=cache.tail.then(async()=>{const {picture}=await import('../lib/plan-picture');const bytes=await picture(part);return bytes?new Blob([bytes as BlobPart],{type:'image/png'}):null;}).catch(()=>null);cache.images.set(key,promise);cache.tail=promise;}
 const blob=await promise;if(!live)return;if(blob){local=URL.createObjectURL(blob);setUrl(local);}else setStatus('Görsel alınamadı');}
 const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void load();}},{rootMargin:'100px'});if(el.current)observer.observe(el.current);
 return()=>{live=false;observer.disconnect();if(local)URL.revokeObjectURL(local);};},[key,cache]);
 return <div ref={el} className="queue-image">{url?<img src={url} alt={part.l.partNo+' parça görseli'} draggable={false}/>:<><Box size={19}/><small>{status}</small></>}</div>;
}
