'use client';

import {useState,type FormEvent} from 'react';
import {StarRating} from './material-engineering';
import {MATERIAL_GROUPS,MATERIALS} from '../lib/materials';
import {decodeInsert,ISO_MATERIAL_NOTE} from '../lib/tool-iso-insert';
import {selectionMaterial,toolSuggestions,TOOL_MATERIAL_GROUPS,TOOL_RATING_NOTE,type ToolMachine,type ToolMaterialGroup} from '../lib/tool-selection';
import './tool-selection-guide.css';

const isoGroups=Object.entries(TOOL_MATERIAL_GROUPS) as [ToolMaterialGroup,typeof TOOL_MATERIAL_GROUPS[ToolMaterialGroup]][];
const EXAMPLE='CNMG 12 04 08';
type StarLevel=1|2|3|4|5;
export default function ToolSelectionGuide(){
 const [material,setMaterial]=useState('group:P'),[machine,setMachine]=useState<ToolMachine>('mill');
 const [input,setInput]=useState(EXAMPLE),[submitted,setSubmitted]=useState(EXAMPLE);
 const stock=material.startsWith('group:')?undefined:MATERIALS.find(m=>m.id===material);
 const family=stock?selectionMaterial(stock):material.startsWith('group:')?material.slice(6) as ToolMaterialGroup:null;
 const reference=family?TOOL_MATERIAL_GROUPS[family]:null,suggestions=family?toolSuggestions(family,machine):[];
 const code=decodeInsert(submitted);
 function readCode(event:FormEvent){event.preventDefault();setSubmitted(input);}
 return <section className="panel tool-guide" aria-label="Malzemeye göre takım seçimi">
  <div className="tool-guide-head"><div><span className="eyebrow">ATÖLYE ÖN ELEME</span><h2>Malzemeye göre takım seç</h2></div>
   <div className="tool-guide-fields">
    <label>İşlenecek malzeme<select value={material} onChange={e=>setMaterial(e.target.value)}>
     <optgroup label="Genel uygulama grupları">{isoGroups.map(([key,info])=><option key={key} value={'group:'+key}>{info.iso?'ISO '+info.iso+' · ':''}{info.title}</option>)}</optgroup>
     {MATERIAL_GROUPS.map(group=><optgroup key={group} label={group}>{MATERIALS.filter(m=>m.group===group).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</optgroup>)}
    </select></label>
    <label>Tezgâh<select value={machine} onChange={e=>setMachine(e.target.value as ToolMachine)}><option value="turn">Torna</option><option value="mill">Freze</option></select></label>
   </div>
  </div>
  {reference?<><p>{reference.context}</p>{stock&&<p><strong>{stock.name}:</strong> {stock.condition} Öneri alaşımın tüm kondisyonlarına uygulanmaz.{family==='P'?' Sertleştirilmiş çelik için ölçülen sertlik doğrulandıktan sonra ISO H grubunu ayrıca seçin.':''}</p>}
   <div className="tool-guide-cards">{suggestions.map(s=><article className="tool-guide-card" key={s.name}>
    <h3>{s.name}</h3><p><strong>Geometri:</strong> {s.geometry}</p><p><strong>Kaplama / kesici malzemesi:</strong> {s.coating}</p>
    <div className="tool-guide-stars">{([['Uygunluk',s.fit],['Kenar keskinliği',s.edge],['Aşınma direnci',s.wear]] as const).map(([label,score])=><div key={label}><span>{label}</span><StarRating label={label} value={score/2 as StarLevel}/></div>)}</div>
    <small>{s.condition}</small>
   </article>)}</div>
   <small>{TOOL_RATING_NOTE}</small>
  </>:<p>{stock?.name}: Sertlik, teslim durumu ve alt aile teyidi olmadan otomatik ISO grubu, kaplama veya yıldız atanmaz. Değerler doğrulandıktan sonra uygun genel grubu seçin.</p>}
  <details className="tool-iso-details">
   <summary>ISO uç kodunu oku · harf ve rakamların anlamı</summary>
   <form className="tool-iso-form" onSubmit={readCode}><label>ISO uç kodu<input maxLength={70} value={input} onChange={e=>setInput(e.target.value)} placeholder="Örn. CNMG 12 04 08"/></label><button type="submit" className="button secondary">Kodu çöz</button></form>
   {code?<dl className="tool-iso-positions">{code.positions.map(p=><div key={p.name}><dt><code>{p.token}</code> {p.name}</dt><dd>{p.meaning}</dd></div>)}
    {code.suffix&&<div><dt><code>{code.suffix}</code> Ek alanlar</dt><dd>Ek işaretler kenar hazırlığı, talaş kırıcı veya üretici ürün kalitesi gibi bilgileri taşıyabilir. Bu ekin anlamı ürün ailesinden bağımsız çözülemez.</dd></div>}
   </dl>:<p role="status">Bilinen 7 alanlı metrik ISO 1832 uç biçimi tanınmadı. Özel ürün kodu, farklı ölçü sistemi ve takım tutucu kodu ayrı okunur.</p>}
   <p>{ISO_MATERIAL_NOTE}</p>
  </details>
 </section>;
}
