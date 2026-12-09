'use client';
import {useEffect,useRef,useState} from 'react';
import {shopAPI,type PartSummary} from '../lib/workshop-client';
import {assetFile} from '../lib/crm-client';
import {decodeModel} from '../lib/model-cache';
import {modelThumbnailFile} from '../lib/model-thumbnail';
import {importCad} from '../lib/cad-import';
export default function SavedPartImage({part}:{part:Pick<PartSummary,'id'|'partNo'|'modelAssetId'|'thumbnailAssetId'|'geometryAssetId'>}){
 const host=useRef<HTMLSpanElement>(null),[url,setUrl]=useState(''),[failed,setFailed]=useState(false);
 useEffect(()=>{let live=true,objectUrl='';setUrl('');setFailed(false);
 async function load(){
 try{if(part.thumbnailAssetId){setUrl('/api/workspace/files?id='+encodeURIComponent(part.thumbnailAssetId));return;}
 if(!part.geometryAssetId&&!part.modelAssetId)return;
 const {value}=await shopAPI.open(part.id),asset=value.assets.find(a=>a.id===(part.geometryAssetId||part.modelAssetId));if(!asset)throw Error();
 const file=await assetFile(asset);if(!live)return;const model=part.geometryAssetId?decodeModel(await file.arrayBuffer()):await importCad(file);
 if(live){const image=await modelThumbnailFile(model);if(live){objectUrl=URL.createObjectURL(image);setUrl(objectUrl);}}
 }catch{if(live)setFailed(true);}}
 const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void load();}});if(host.current)observer.observe(host.current);
 return()=>{live=false;observer.disconnect();if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[part.id,part.thumbnailAssetId,part.geometryAssetId,part.modelAssetId]);
 return <span ref={host} style={{display:'inline-grid',width:72,minHeight:50,placeItems:'center'}}>{url&&!failed?<img src={url} width="72" height="54" style={{objectFit:'contain'}} alt={part.partNo+' 3B görünümü'} onError={()=>setFailed(true)}/>:<small>{failed?'Görsel açılamadı':part.modelAssetId?'Yükleniyor…':'3B data yok'}</small>}</span>;
}
