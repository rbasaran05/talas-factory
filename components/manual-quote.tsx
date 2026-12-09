'use client';
import ManualVisual from './manual-visual';
import {manualStoredPicture} from '../lib/manual-picture';
import {groupManualFiles,manualFilesError,manualFileKind,manualOptionalMinutes,manualStem,MANUAL_MAX_LINES} from '../lib/manual-quote-import';
import {Plus,Check,ClipboardList,Download,Upload} from 'lucide-react';
import {useRef,useState,type FormEvent} from 'react';
import {crmAPI,downloadBlob} from '../lib/crm-client';
import {blankLine,moneyCents,formatMoney,type Currency,type Company,type Quote} from '../lib/quote-domain';
const fresh=(part='',files:File[]=[])=>({id:crypto.randomUUID(),part,quantity:'1',price:'',cycle:'',setup:'',revision:'',files});
type Line=ReturnType<typeof fresh>;
const empty=(l:Line)=>!l.part.trim()&&l.quantity==='1'&&!l.price&&!l.cycle&&!l.setup&&!l.revision&&!l.files.length;
export default function ManualQuote({companies,initialCustomer,onSaved}:{companies:Company[];initialCustomer:string;onSaved:(q:Quote)=>void}){
 const [customer,setCustomer]=useState(initialCustomer),[currency,setCurrency]=useState<Currency>('TRY'),[included,setIncluded]=useState(true),[lines,setLines]=useState(()=>[fresh()]),[id]=useState(()=>crypto.randomUUID()),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(''),[saved,setSaved]=useState<Quote|null>(null),[drag,setDrag]=useState(false);
 const locked=useRef(false),batch=useRef<HTMLInputElement>(null);
 function patch(key:string,data:Partial<Line>){setLines(old=>old.map(l=>l.id===key?{...l,...data}:l));}
 function addBatch(files:File[]){
  if(!files.length||locked.current||saved)return;
  setError('');setProgress('');
  const problem=manualFilesError(files);if(problem){setError(problem);return;}
  const groups=groupManualFiles(files),current=lines.length===1&&empty(lines[0])?[]:lines;
  if(current.length+groups.length>MANUAL_MAX_LINES){setError('Bir teklife en fazla 500 kalem eklenebilir.');return;}
  setLines([...current,...groups.map(g=>fresh(g.part,g.files))]);setProgress(groups.length+' parça kalemi eklendi.');
 }
 async function download(quote:Quote,images?:Record<string,Uint8Array>){
  const [{generateQuotePDF},{quoteImageBytes}]=await Promise.all([import('../lib/quote-pdf'),import('../lib/quote-images')]);
  const bytes=await generateQuotePDF(quote,undefined,images??await quoteImageBytes(quote,crmAPI),{logo:quote.issuer.logo??null});
  downloadBlob(new Blob([bytes as BlobPart],{type:'application/pdf'}),quote.number+'.pdf');
 }
 async function retryPDF(quote:Quote){
  if(locked.current)return;locked.current=true;setBusy(true);setError('');
  try{await download(quote);onSaved(quote);}catch{setError('Teklif kaydedildi, ancak PDF hazırlanamadı. Tekliflerim’den tekrar indirebilirsiniz.');}
  finally{locked.current=false;setBusy(false);}
 }
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(locked.current||saved)return;locked.current=true;
  const withPDF=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='pdf';
  setBusy(true);setError('');setProgress('');try{
   const staged=lines.map(l=>{
    const price=moneyCents(l.price),qty=Number(l.quantity),part=l.part.trim();
    if(!part||!Number.isSafeInteger(price)||price<=0||price>1e12||!Number.isInteger(qty)||qty<1||qty>1e6)throw Error((part||'Parça')+': Geçerli parça no, adet ve birim fiyat girin.');
    if(l.files.filter(f=>manualFileKind(f.name)==='step').length>1)throw Error(part+': Her satırda tek bir STEP modeli olabilir.');
    if(l.files.filter(f=>manualFileKind(f.name)==='drawing').length>30)throw Error(part+': En fazla 30 teknik resim eklenebilir.');
    const problem=manualFilesError(l.files);if(problem)throw Error(problem);
    return {l,line:{...blankLine(part),id:l.id,materialId:'',materialName:'',quantity:qty,priceSource:'manual' as const,unitPriceCents:price,manualCycleMinutes:manualOptionalMinutes(l.cycle),manualSetupMinutes:manualOptionalMinutes(l.setup),drawingRevision:l.revision.trim()}};
   });
   const prefs=(await crmAPI.load()).preferences.value,images:Record<string,Uint8Array>={};
   for(let i=0;i<staged.length;i++){
    const {l,line}=staged[i];setProgress('Dosyalar hazırlanıyor: '+(i+1)+' / '+staged.length);
    const image=await manualStoredPicture(l.files);
    if(l.files.some(f=>manualFileKind(f.name)==='photo')&&!image)throw Error(line.partNo+': Parça fotoğrafı okunamadı. JPG veya PNG dosyasını kontrol edin.');
    if(image){line.thumbnailAssetId=(await crmAPI.upload(image,'thumbnail')).id;if(withPDF)images[line.id]=new Uint8Array(await image.arrayBuffer());}
    for(const file of l.files){const type=manualFileKind(file.name);if(type!=='step'&&type!=='drawing')continue;
     const kind=type==='drawing'?'drawing':'cad',asset=await crmAPI.upload(file,kind);
     if(kind==='drawing')line.drawingAssetIds.push(asset.id);else line.modelAssetId=asset.id;
    }
   }
   const result=await crmAPI.action('quote.create',{data:{id,customerId:customer,currency,validityDays:prefs.validityDays,materialIncluded:included,notes:'',lines:staged.map(x=>x.line)}});
   if(!result.quote)throw Error('Teklif kaydı doğrulanamadı.');
   setSaved(result.quote);
   if(withPDF){setProgress('Tüm kalemler tek PDF’e yerleştiriliyor…');try{await download(result.quote,images);}catch{setError('Teklif kaydedildi, ancak PDF hazırlanamadı. Yeniden deneyebilir veya Tekliflerim’den indirebilirsiniz.');return;}}
   onSaved(result.quote);
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{locked.current=false;setBusy(false);setProgress('');}
 }
 const total=lines.reduce((n,l)=>n+(moneyCents(l.price)||0)*Number(l.quantity),0),pieces=lines.reduce((n,l)=>n+Number(l.quantity||0),0);
 if(saved&&!busy)return <div className="panel simple-panel"><strong>{saved.number} kaydedildi.</strong>{error&&<p role="alert">{error}</p>}<div className="simple-fields"><button className="button primary" type="button" onClick={()=>retryPDF(saved)}><Download size={17}/>Tek PDF’i indir</button><button className="button secondary" type="button" onClick={()=>onSaved(saved)}>Tekliflerim’e git</button></div></div>;
 return <form onSubmit={save}>
  <fieldset className="simple-form mq-form" disabled={busy||!!saved}>
   <div className="mq-party">
    <label>Müşteri<select required value={customer} onChange={e=>setCustomer(e.target.value)}><option value="">Firma seçin</option>{companies.filter(c=>!c.archived).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
    <label>Para birimi<select value={currency} onChange={e=>setCurrency(e.target.value as Currency)}>{['TRY','EUR','USD'].map(c=><option key={c}>{c}</option>)}</select></label>
    <label><input type="checkbox" checked={included} onChange={e=>setIncluded(e.target.checked)}/> Malzeme dahil</label>
   </div>
   <div className="mq-layout">
    <div className="mq-lines">
     <button type="button" className={'button secondary mq-batch-drop'+(drag?' over':'')} onClick={()=>batch.current?.click()} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);addBatch(Array.from(e.dataTransfer.files));}}><Upload size={17}/>Dosyaları toplu ekle veya buraya bırak</button>
     <input ref={batch} type="file" multiple hidden accept=".stp,.step,.pdf,.jpg,.jpeg,.png" onChange={e=>{addBatch(Array.from(e.target.files??[]));e.target.value='';}}/>
     <small className="muted-note">Aynı adlı STEP, PDF ve fotoğraf tek kalemde birleşir. Eşleşmeyen dosyalar ayrı kalem açar.</small>
     {lines.map((l,i)=><article key={l.id} className="mq-line">
      <header><span className="mq-index">{String(i+1).padStart(2,'0')}</span><h3>{l.part||'Yeni parça'}</h3><strong>{formatMoney((moneyCents(l.price)||0)*Number(l.quantity),currency)}</strong></header>
      <div className="mq-edit">
       <ManualVisual files={l.files} name={l.part} change={files=>patch(l.id,{files,part:l.part||manualStem(files[0]?.name??'')})}/>
       <div className="mq-params">
        <label>Parça numarası<input value={l.part} required maxLength={200} onChange={e=>patch(l.id,{part:e.target.value})}/></label>
        <label>Adet<input type="number" min="1" max="1000000" required value={l.quantity} onChange={e=>patch(l.id,{quantity:e.target.value})}/></label>
        <label>Birim fiyat ({currency})<input inputMode="decimal" required value={l.price} onChange={e=>patch(l.id,{price:e.target.value})}/></label>
        {l.files.some(f=>/\.pdf$/i.test(f.name))&&<label>Teknik resim revizyonu<input maxLength={100} placeholder="Örn. B veya Yok" value={l.revision} onChange={e=>patch(l.id,{revision:e.target.value})}/></label>}
        <label>İşleme tahmini (dk/adet)<input inputMode="decimal" placeholder="İsteğe bağlı" value={l.cycle} onChange={e=>patch(l.id,{cycle:e.target.value})}/></label>
        <label>Hazırlık tahmini (dk/parti)<input inputMode="decimal" placeholder="İsteğe bağlı" value={l.setup} onChange={e=>patch(l.id,{setup:e.target.value})}/></label>
        <small className="muted-note">Tahminler teklif notudur. Tezgâh ve iş planı siparişten sonra belirlenir.</small>
       </div>
      </div>
      {lines.length>1&&<button type="button" className="text-button" onClick={()=>setLines(old=>old.filter(x=>x.id!==l.id))}>Kalemi kaldır</button>}
     </article>)}
     <button type="button" className="button secondary mq-add" disabled={lines.length>=MANUAL_MAX_LINES} onClick={()=>setLines(old=>[...old,fresh()])}><Plus size={17}/>Parça ekle</button>
    </div>
    <aside className="mq-summary">
     <ClipboardList size={25}/><h2>Teklif özeti</h2><p>{companies.find(c=>c.id===customer)?.name||'Müşteri seçilmedi'}</p>
     <dl><dt>Parça kalemi</dt><dd>{lines.length}</dd><dt>Toplam adet</dt><dd>{pieces}</dd><dt>Malzeme</dt><dd>{included?'Dahil':'Hariç'}</dd></dl>
     <small>KDV hariç toplam</small><strong>{formatMoney(total,currency)}</strong>
     <button className="button primary" type="submit" value="save"><Check size={17}/>{busy?'İşlem sürüyor…':'Teklifi kaydet'}</button>
     <button className="button secondary" type="submit" value="pdf"><Download size={17}/>Kaydet ve tek PDF indir</button>
     {progress&&<p role="status">{progress}</p>}{error&&<p role="alert">{error}</p>}
    </aside>
   </div>
  </fieldset>
 </form>;
}
