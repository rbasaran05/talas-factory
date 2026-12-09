'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {importCad} from '../lib/cad-import';
import {camCoveredSteps,camCycleCurrent,saveCamCycle} from '../lib/cam-cycle-client';
import type {Axis,CamOptions} from '../lib/cam-engine';
import type {ShopRecord} from '../lib/workshop-domain';
import type {Stock} from '../lib/manufacturing';
import CamMap,{type SimulationView} from './cam-map';

const labels={toolDiameter:'Düz freze çapı (mm)',toolReach:'Takım erişimi (mm)',stepDown:'Eksenel paso (mm)',stepOver:'Yanal paso (mm)',feed:'Kesme ilerlemesi (mm/dk)',plungeFeed:'Dalma ilerlemesi (mm/dk)',rapidFeed:'Hızlı hareket (mm/dk)'};
const defaults={toolDiameter:'6',toolReach:'40',stepDown:'2',stepOver:'3',feed:'600',plungeFeed:'150',rapidFeed:'3000'};
const number=(n:number)=>n.toLocaleString('tr-TR',{maximumFractionDigits:3});
function setupStock(stock:Stock,axis:Axis):CamOptions['stock']{
  const i='XYZ'.indexOf(axis[1]),d=[stock.x,stock.y,stock.z];
  if(stock.shape==='round'){
    if(i!==stock.axis)throw Error('Silindirik stokta takım yönü silindir ekseninde olmalıdır.');
    return {kind:'cylinder',diameter:stock.diameter,height:stock.length};
  }
  return {kind:'box',width:d[(i+1)%3],depth:d[(i+2)%3],height:d[i]};
}
export default function PartCam({part,confirmed,editable,onSaved}:{part:ShopRecord;confirmed:boolean;editable:boolean;onSaved:(part:ShopRecord)=>void}){
  const stock=part.value.line.rawStock?.stock;
  const asset=part.value.assets.find(a=>a.id===part.value.line.modelAssetId);
  const step=asset&&/\.(step|stp)$/i.test(asset.name);
  const prior=part.value.camCycle, saved=prior?.config;
  const fallbackAxis=stock?.shape==='round'?(['+X','+Y','+Z'] as const)[stock.axis]:'+Z';
  const axes=['+X','-X','+Y','-Y','+Z','-Z'];
  const [axis,setAxis]=useState<Axis>(typeof saved?.axis==='string'&&axes.includes(saved.axis)&&(stock?.shape!=='round'||saved.axis[1]==='XYZ'[stock.axis])?saved.axis as Axis:fallbackAxis);
  const [placement,setPlacement]=useState(saved?.placement==='bottom'?'bottom':'center');
  const [form,setForm]=useState(()=>{const restored={...defaults};for(const k of Object.keys(defaults) as (keyof typeof defaults)[])if(typeof saved?.[k]==='number')restored[k]=String(saved[k]);return restored;}),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('');
  const [result,setResult]=useState<SimulationView|null>(null),[heights,setHeights]=useState<Float32Array|null>(null),[progress,setProgress]=useState(1);
  const worker=useRef<Worker|null>(null),controller=useRef<AbortController|null>(null),config=useRef<CamOptions|null>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),mounted=useRef(true);
  function stop(){controller.current?.abort();worker.current?.terminate();worker.current=null;clearTimeout(timer.current);}
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;stop();};},[]);
  function reset(){stop();setResult(null);setHeights(null);setBusy(false);setError('');setStatus('');}
  const seek=useCallback((fraction:number)=>worker.current?.postMessage({type:'frame',progress:fraction}),[]);
  async function run(){
    if(!step||!stock||!confirmed||busy)return;
    reset();setBusy(true);const abort=new AbortController();controller.current=abort;
    try{
      const values=Object.fromEntries(Object.entries(form).map(([k,v])=>[k,Number(v.replace(',','.'))])) as Record<keyof typeof defaults,number>;
      if(Object.values(values).some(v=>!Number.isFinite(v)||v<=0))throw Error('Takım ve ilerleme alanlarına sıfırdan büyük değerler girin.');
      config.current={...values,axis,stock:setupStock(stock,axis)};
      setStatus('Kayıtlı STEP modeli okunuyor…');
      const response=await fetch('/api/workspace/files?id='+encodeURIComponent(asset.id),{signal:abort.signal,cache:'no-store'});
      if(!response.ok)throw Error('Kayıtlı STEP dosyası okunamadı.');
      const model=await importCad(new File([await response.blob()],asset.name));
      if(abort.signal.aborted)return;
      const span=model.dimensions['XYZ'.indexOf(axis[1])];
      config.current={...config.current,bottomAllowance:placement==='center'?Math.max(0,(config.current.stock.height-span)/2):0};
      setStatus('Kaba ve finiş yolları hesaplanıyor…');
      const w=new Worker('/workers/cam-simulation.js');worker.current=w;
      const fail=(message:string)=>{if(!abort.signal.aborted){stop();setError(message);setStatus('');setBusy(false);setResult(null);}};
      timer.current=setTimeout(()=>fail('Hesaplama süre sınırına ulaştı. Paso ve takım ölçülerini kontrol edin.'),150000);
      w.onerror=()=>fail('Simülasyon işçisi çalıştırılamadı.');
      w.onmessage=({data})=>{
        if(abort.signal.aborted)return;
        if(data.type==='error'){fail(data.message);return;}
        if(data.type==='frame'){setHeights(data.heights);setProgress(data.progress);return;}
        clearTimeout(timer.current);setResult(data.result);setHeights(data.result.grid.final);setProgress(1);setStatus('');setBusy(false);
      };
      w.postMessage({meshes:model.meshes,options:config.current},model.meshes.flatMap(m=>m.indices?[m.positions.buffer,m.indices.buffer]:[m.positions.buffer]));
    }catch(e){if(!abort.signal.aborted){setError(e instanceof Error?e.message:String(e));setStatus('');setBusy(false);}}
  }
  async function save(){
    if(!result||!config.current||!confirmed||saving)return;
    setSaving(true);setError('');
    try{const saved=await saveCamCycle(part,{...config.current,placement},result,camCoveredSteps(part.value));if(mounted.current){onSaved(saved);setStatus('CAM süresi parçaya kaydedildi.');}}catch(e){if(mounted.current)setError(e instanceof Error?e.message:String(e));}finally{if(mounted.current)setSaving(false);}
  }
  const edited=prior&&(saved?.axis!==axis||(saved?.placement??'center')!==placement||(Object.keys(form) as (keyof typeof defaults)[]).some(k=>Number(form[k].replace(',','.'))!==saved?.[k]));
  return <section className="cam-simulation"><h2>3 eksen CAM simülasyonu</h2>
    {prior&&<p><strong>Kayıtlı CAM süresi {number(prior.totalMinutes)} dk/parça</strong> · {camCycleCurrent(part.value)?(edited?'Form değişti, kayıtlı süre önceki ayarlara aittir':'Kayıtlı ayarlarla güncel'):'Parça değişti, yeniden hesaplayın'}{!prior.complete?' · Kısmi işleme':''}</p>}
    {!step?<p>Bu parça için STEP veya STP dosyası kaydedin.</p>:!stock?<p>Parçaya ham stok ölçülerini kaydedin.</p>:<>
      <p>Tek bağlamada düz parmak freze ile işlenebilir üst yüzey hesaplanır. Parça yatayda ortalanır. Yükseklik konumunu bağlamanıza göre seçin. Süre, tanımladığınız ilerlemelerle kesme ve hızlı hareketleri kapsar.</p>
      <fieldset disabled={busy||saving||!editable}><div className="process-rate-fields"><label>Takım yaklaşım yönü<select value={axis} onChange={e=>{reset();setAxis(e.target.value as Axis);}}>{(['+Z','-Z','+X','-X','+Y','-Y'] as const).filter(a=>stock.shape!=='round'||a[1]==='XYZ'[stock.axis]).map(a=><option key={a}>{a}</option>)}</select></label>
      <label>Parçanın stoktaki konumu<select value={placement} onChange={e=>{reset();setPlacement(e.target.value);}}><option value="center">Stokta ortalı</option><option value="bottom">Parça alt yüzü stok tabanında</option></select></label>
      {(Object.keys(labels) as (keyof typeof labels)[]).map(k=><label key={k}>{labels[k]}<input inputMode="decimal" value={form[k]} onChange={e=>{reset();setForm({...form,[k]:e.target.value});}}/></label>)}</div>
      <button className="button primary" disabled={!confirmed} onClick={run}>CAM süresini hesapla</button></fieldset>
      {busy&&<button className="button secondary" onClick={reset}>Hesaplamayı iptal et</button>}
      {status&&<p role="status">{status}</p>}{error&&<p role="alert" className="crm-error">{error}</p>}
      {result&&heights&&<><div className="cam-metrics"><div><small>CAM süresi</small><strong>{number(result.totalMinutes)} dk/parça</strong></div><div><small>Kesme</small><strong>{number(result.cuttingMinutes)} dk</strong></div><div><small>Hızlı hareket</small><strong>{number(result.rapidMinutes)} dk</strong></div><div><small>Kaldırılan stok</small><strong>{number(result.removedVolumeMm3/1000)} cm³</strong></div></div>
      <CamMap result={result} heights={heights} progress={progress} onSeek={seek}/>
      <p>En yüksek artık {number(result.residualMaxMm)} mm · {result.complete?'Bu bağlama için hesap tamamlandı.':'Kısmi sonuç. Fiyat analizinde mevcut rota korunur.'}</p>
      {result.warnings.map(w=><p className="engineering-warning" key={w}>{w}</p>)}
      {result.complete&&!camCoveredSteps(part.value).length&&<p>Bu rota için CAM süresi referans olarak kaydedilir. Fiyat analizinde kullanılacak uyumlu bir 3 eksen freze rotası gerekir.</p>}
      <button className="button primary" disabled={!editable||!confirmed||saving} onClick={save}>{saving?'Kaydediliyor…':result.complete&&camCoveredSteps(part.value).length?'CAM süresini fiyat analizine uygula':'CAM süresini parçaya kaydet'}</button></>}
    </>}
  </section>;
}
