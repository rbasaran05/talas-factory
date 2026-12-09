'use client';
import {useState} from 'react';
import {FileSpreadsheet} from 'lucide-react';
import {invalidDateRange,type RecordFilters} from '../lib/record-filters';
import {reportWorkbook,type PageRow} from '../lib/page-report';
import {downloadBlob} from '../lib/crm-client';
export function RecordFilterFields({value,onChange,dateLabel='Kayıt tarihi',date=true,part=true,customer=true}:{value:RecordFilters;onChange:(value:RecordFilters)=>void;dateLabel?:string;date?:boolean;part?:boolean;customer?:boolean}){
 const fields=[...(date?[{key:'from',label:dateLabel+' başlangıç',type:'date'},{key:'to',label:dateLabel+' bitiş',type:'date'}]:[]),...(part?[{key:'part',label:'Parça no',type:'search'}]:[]),...(customer?[{key:'customer',label:'Müşteri adı',type:'search'}]:[])] as {key:keyof RecordFilters;label:string;type:string}[];
 return <>{fields.map(({key,label,type})=><label className="record-filter-field" key={key}>{label}<input type={type} value={value[key]??''} maxLength={type==='search'?140:undefined} onChange={e=>onChange({...value,[key]:e.target.value})}/></label>)}{invalidDateRange(value)&&<small role="alert">Geçerli bir tarih aralığı seçin. Başlangıç tarihi bitişten sonra olamaz.</small>}</>;
}
export function ExcelRecords({title,rows,disabled=false,load}:{title:string;rows:PageRow[];disabled?:boolean;load?:()=>Promise<PageRow[]>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(){setBusy(true);setError('');try{const selected=load?await load():rows;if(!selected.length){setError('Excel’e aktarılacak kayıt bulunamadı.');return;}const wb=await reportWorkbook(title,selected);downloadBlob(new Blob([await wb.xlsx.writeBuffer() as BlobPart],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),title+'.xlsx');}catch{setError('Excel dosyası hazırlanamadı. Tekrar deneyin.');}finally{setBusy(false);}}
 return <><button type="button" className="button secondary" disabled={busy||disabled||(!load&&!rows.length)} onClick={save}><FileSpreadsheet size={17}/>{busy?'Excel hazırlanıyor…':'Excel indir'}</button>{error&&<small role="alert">{error}</small>}</>;
}
export function RecordPagination({page,total,size,onChange}:{page:number;total:number;size:number;onChange:(page:number)=>void}){
 const last=Math.max(0,Math.ceil(total/size)-1);
 if(last===0)return null;
 return <div className="record-pager no-print" role="group" aria-label="Kayıt sayfaları"><button type="button" className="button secondary" disabled={page===0} onClick={()=>onChange(page-1)}>Önceki</button><span>{page+1} / {last+1} sayfa</span><button type="button" className="button secondary" disabled={page===last} onClick={()=>onChange(page+1)}>Sonraki</button></div>;
}

/** Draft text is disconnected from the result list until the user applies it. */
export function SearchInput({value,onApply,label,placeholder,tour,id}:{value:string;onApply:(query:string)=>void;label:string;placeholder?:string;tour?:string;id?:string}){
 const [draft,setDraft]=useState(value);
 return <div className="explicit-search">
  <input id={id} type="search" aria-label={label} data-tour={tour} placeholder={placeholder} value={draft}
   onChange={e=>setDraft(e.target.value)}
   onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();onApply(draft.trim());}}}/>
  <button type="button" className="button secondary" onClick={()=>onApply(draft.trim())}>Ara</button>
 </div>;
}
