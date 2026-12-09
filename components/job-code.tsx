'use client';
import {useEffect,useState} from 'react';
export default function JobCode({id,number}:{id:string;number:string}){
 const [src,setSrc]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let active=true;setSrc('');setError('');
 import('qrcode').then(q=>q.toDataURL(location.origin+'/#kiosk/'+id,{width:360,margin:4})).then(s=>{if(active)setSrc(s);}).catch(()=>{if(active)setError('Etiket oluşturulamadı.');});
 return ()=>{active=false;};},[id]);
 return <details><summary>İş emri QR etiketi</summary>{src&&<><img src={src} alt={number+' iş emri QR kodu'} width={160} height={160}/><a className="button secondary" href={src} download={number.replace(/[^\w-]+/g,'-')+'.png'}>Etiketi indir</a></>}{error}</details>;
}
