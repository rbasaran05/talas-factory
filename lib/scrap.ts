import {MATERIALS} from './materials.ts';
import {rawStockCost} from './raw-stock.ts';
import {parseDecimal} from './cost-model.ts';
import type {QuoteLine} from './quote-domain.ts';
import type {WorkStep} from './workshop-domain.ts';
export type ScrapRate={pricePerKg:number;source:string;date:string};
export type ScrapRates=Record<string,ScrapRate>;
import {CHIP_LABELS,DEFAULT_SCRAP_REFERENCE,SCRAP_REFERENCE_SOURCE,type ChipFamily,type ScrapReference} from './scrap-reference.ts';
export function materialScrapRate(materialId:string,overrides:ScrapRates={},reference:ScrapReference=DEFAULT_SCRAP_REFERENCE){
 const m=MATERIALS.find(m=>m.id===materialId);
 let family:ChipFamily|undefined;
 if(m?.id.startsWith('al-'))family='aluminium';
 else if(m?.id.startsWith('cu-'))family='copper';
 else if(m&&['Yapı ve karbon çelikleri','Otomat çelikleri','Alaşımlı ve rulman çelikleri','Takım ve kalıp çelikleri'].includes(m.group))family='iron';
 const manual=overrides[materialId],referenceGroup=family?CHIP_LABELS[family]:null;
 if(m&&manual&&validScrapRate(manual))return {...manual,kind:'manual' as const,referenceGroup,note:'Alıcı fiyatı. Teslim şartlarını alıcıyla teyit edin.'};
 const range=family?reference.ranges[family]:null;
 return {pricePerKg:range?(range[0]+range[1])/2:null,source:range?SCRAP_REFERENCE_SOURCE:'',date:range?reference.date:'',kind:range?'family' as const:'missing' as const,referenceGroup,note:range?`Doğuş Hurda aile aralığı ${range[0]}–${range[1]} TL/kg. Tahminde aralığın orta noktası kullanılır.`:'Bu kalite için talaş fiyatı bekleniyor.'};
}
export type ResolvedScrapRate=ReturnType<typeof materialScrapRate>;
export function validScrapRate(rate:ScrapRate){return Number.isFinite(rate.pricePerKg)&&rate.pricePerKg>=0&&rate.pricePerKg<=1e7&&!!rate.source.trim()&&rate.source.length<=1000&&/^\d{4}-\d{2}-\d{2}$/.test(rate.date)&&Number.isFinite(Date.parse(rate.date))&&new Date(rate.date).toISOString().slice(0,10)===rate.date;}
/** cm³ × g/cm³ / 1000. No measured mass or purchase price is used. Missing route allocation stays unknown. */
export function calculateScrap(line:QuoteLine,finishedCm3:number|null,steps?:WorkStep[],rate?:number|null){const raw=line.rawStock,rawCm3=rawStockCost(raw,{eur:1,usd:1}).volume,density=raw&&raw.density!==null&&Number.isFinite(raw.density)&&raw.density>0&&raw.densitySource?.trim()?raw.density:null;
 const rawKg=rawCm3!==null&&density!==null?rawCm3*density/1000:null,finishedKg=finishedCm3!==null&&Number.isFinite(finishedCm3)&&finishedCm3>0&&density!==null?finishedCm3*density/1000:null;
 const removedCm3=rawCm3!==null&&finishedCm3!==null&&Number.isFinite(finishedCm3)&&finishedCm3>0&&finishedCm3<=rawCm3?rawCm3-finishedCm3:null;
 const allocated=(steps??[]).map(s=>({kind:s.lossKind??(s.mode==='volume'?'chip':s.machine==='wire'?'solid':'none'),share:parseDecimal(s.share)})).filter(s=>s.kind!=='none');
 const valid=allocated.length>0&&allocated.every(s=>Number.isFinite(s.share)&&s.share>=0&&s.share<=100)&&Math.abs(allocated.reduce((n,s)=>n+s.share,0)-100)<.001;
 const chipCm3=removedCm3!==null&&valid?removedCm3*allocated.filter(s=>s.kind==='chip').reduce((n,s)=>n+s.share,0)/100:null,solidCm3=removedCm3!==null&&valid?removedCm3*allocated.filter(s=>s.kind==='solid').reduce((n,s)=>n+s.share,0)/100:null;
 const chipKg=chipCm3!==null&&density!==null?chipCm3*density/1000:null,solidKg=solidCm3!==null&&density!==null?solidCm3*density/1000:null,unitIncomeTL=chipKg!==null&&rate!==null&&rate!==undefined&&Number.isFinite(rate)&&rate>=0?chipKg*rate:null,batchIncomeTL=unitIncomeTL!==null&&Number.isInteger(line.quantity)&&line.quantity>0?unitIncomeTL*line.quantity:null;
 return {rawCm3,finishedCm3,removedCm3,chipCm3,solidCm3,rawKg,finishedKg,chipKg,solidKg,unitIncomeTL,batchIncomeTL,allocationKnown:valid};}
