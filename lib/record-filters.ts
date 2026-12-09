export type RecordFilters={from?:string;to?:string;part?:string;customer?:string};
export type RecordFields={date?:string;parts?:readonly string[];customer?:string};
export const EMPTY_RECORD_FILTERS:RecordFilters={};
export const recordTerm=(value='')=>value.trim().normalize('NFC').toLocaleLowerCase('tr-TR').replaceAll('ı','i');
export const recordSearchTerm=(value='')=>recordTerm(value).normalize('NFD').replace(/\p{M}/gu,'');
export function recordQueryMatches(search:string,values:(string|number)[]){
 const text=recordSearchTerm(values.join(' '));
 return recordSearchTerm(search).split(/\s+/).filter(Boolean).every(term=>text.includes(term));
}
export function recordDate(value:string){
 const iso=/^(\d{4}-\d{2}-\d{2})(?:$|T|\s)/.exec(value.trim());
 const local=/^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:$|\s)/.exec(value.trim());
 const key=iso?.[1]??(local?`${local[3]}-${local[2].padStart(2,'0')}-${local[1].padStart(2,'0')}`:'');
 const date=new Date(key+'T00:00:00Z');
 return key&&Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===key?key:'';
}
export const invalidDateRange=({from,to}:RecordFilters)=>!!((from&&!recordDate(from))||(to&&!recordDate(to))||(from&&to&&from>to));
export function matchesRecord(fields:RecordFields,{from,to,part,customer}:RecordFilters){
 if(invalidDateRange({from,to}))return false;
 const date=recordDate(fields.date??''),code=recordTerm(part),name=recordTerm(customer);
 return (!(from||to)||(!!date&&(!from||date>=from)&&(!to||date<=to)))
  &&(!code||!!fields.parts?.some(p=>recordTerm(p).includes(code)))
  &&(!name||recordTerm(fields.customer).includes(name));
}
export function fieldsFromColumns(headings:string[]=[],cells:(string|number)[]=[]):RecordFields{
 const get=(re:RegExp)=>headings.findIndex(h=>re.test(recordTerm(h)));
 const value=(index:number)=>index<0?'':String(cells[index]??'');
 const part=value(get(/^(parça (?:no(?:su)?|numarası|kod[u]?|numaraları)|parça)$/));
 return {
  date:recordDate(value(get(/^(?:(?:teklif|sipariş|iş|sevk|oluşturma|kayıt|işlem|fatura|üretim|son kontrol) )?tarih(?:i)?$|^termin$|^vade$/))),
  parts:part?part.split(/[,;\n]/).map(p=>p.trim()).filter(Boolean):[],
  customer:value(get(/^(müşteri(?: adı)?|cari(?: adı)?|firma(?: adı)?)$/))
 };
}
