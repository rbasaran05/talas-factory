'use client';
import {useState} from 'react';
import {Calculator} from 'lucide-react';
import WorkModal from './work-modal';
import {hourlyCost,hourlyCostExample,hourlyCostFields,type HourlyCostInput} from '../lib/hourly-cost-calculation';
const initial=Object.fromEntries(hourlyCostFields.map(([key])=>[key,''])) as HourlyCostInput;
const fmt=(n:number)=>n.toLocaleString('tr-TR',{maximumFractionDigits:2});
export default function HourlyCostCalculator(){
 const [open,setOpen]=useState(false),[inputs,setInputs]=useState(initial),[submitted,setSubmitted]=useState(false),[copy,setCopy]=useState('');
 const result=submitted?hourlyCost(inputs):null;
 function edit(next:HourlyCostInput){setInputs(next);setSubmitted(false);setCopy('');}
 return <article className="panel knowledge-card"><span className="card-symbol"><Calculator size={29}/></span>
 <h2>Makine saat maliyeti</h2><p>Amortisman, işçilik, enerji ve sarf giderlerinden üretken saat başına maliyeti hesaplayın.</p>
 <button className="button primary" onClick={()=>setOpen(true)}>Saat maliyetini hesapla</button>
 {open&&<WorkModal wide title="Makine saat maliyeti hesaplayıcı" onClose={()=>setOpen(false)}>
 <form onSubmit={e=>{e.preventDefault();setSubmitted(true);setCopy('');}}>
 <p>Yıllık sabit giderlere bu makineye düşen bakım, kira ve sigorta payını girin. İşçiliği ayrı girin. Gideri olmayan kalemlere 0 yazın.</p>
 <button type="button" className="button secondary" onClick={()=>edit({...hourlyCostExample})}>Örnek değerleri doldur</button>
 <div className="hourly-rate-grid">{hourlyCostFields.map(([key,label,unit])=><label key={key} className="field">{label}<span>{unit}</span>
 <input required inputMode="decimal" value={inputs[key]} onChange={e=>edit({...inputs,[key]:e.target.value})}/></label>)}</div>
 <p>Yıllık üretken saat = çalışma günü × planlı çalışma × üretken kullanım / 100. Kullanım oranında duruş ve beklemeleri düşürün.</p>
 <button className="button primary" type="submit">Hesapla</button></form>
 {result&&('error' in result?<p role="alert" className="crm-error">{result.error}</p>:<section className="panel" aria-live="polite">
 <h3>Hesaplanan maliyet</h3><p>Yıllık üretken süre <strong>{fmt(result.productive)} saat</strong></p>
 <dl>{([['Amortisman',result.depreciation],['Sabit gider payı',result.fixed],['İşçilik payı',result.labour],['Enerji',result.electricity],['Takım ve sarf',result.consumables]] as const).map(([label,amount])=><div key={label}><dt>{label}</dt><dd>{fmt(amount)} TL/saat</dd></div>)}</dl>
 <p>Amortisman = (alış bedeli − ömür sonu değeri) / ekonomik ömür / yıllık üretken saat. Enerji = ortalama güç × elektrik fiyatı.</p>
 <label className="field">Toplam (TL/saat)<input readOnly value={result.total.toFixed(2).replace('.',',')} onFocus={e=>e.target.select()}/></label>
 <button className="button secondary" onClick={async()=>{try{await navigator.clipboard.writeText(result.total.toFixed(2).replace('.',','));setCopy('Tutar kopyalandı.');}catch{setCopy('Toplam alanını seçip kopyalayabilirsiniz.');}}}>Tutarı kopyala</button>
 {copy&&<p role="status">{copy}</p>}<p>Makine parkuru ve saat maliyetleri sayfasında ilgili tezgâha bu tutarı yazıp kaydedin.</p>
 </section>)}</WorkModal>}</article>;
}
