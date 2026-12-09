export const hourlyCostFields=[
 ['purchase','Makine alış bedeli','TL'],['residual','Ömür sonu değeri','TL'],['years','Ekonomik ömür','yıl'],
 ['fixed','Yıllık sabit gider payı','TL/yıl'],['days','Çalışma günü','gün/yıl'],
 ['hours','Planlı çalışma','saat/gün'],['utilisation','Üretken kullanım','%'],
 ['operator','Yıllık işçilik payı','TL/yıl'],['power','Ortalama güç','kW'],
 ['energy','Elektrik birim fiyatı','TL/kWh'],['consumables','Takım ve sarf','TL/üretken saat'],
] as const;
export type HourlyCostInput=Record<typeof hourlyCostFields[number][0],string>;
export const hourlyCostExample:HourlyCostInput={purchase:'2000000',residual:'200000',years:'10',fixed:'120000',days:'250',hours:'8',utilisation:'75',operator:'450000',power:'15',energy:'4',consumables:'40'};
export function hourlyCost(input:HourlyCostInput){
 const values={} as Record<keyof HourlyCostInput,number>;
 for(const [key,label] of hourlyCostFields){
  const raw=input[key].trim().replace(',','.');
  if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)||!Number.isFinite(Number(raw)))return {error:label+' için geçerli bir sayı girin.'} as const;
  values[key]=Number(raw);
 }
 const v=values;
 if(v.residual>v.purchase)return {error:'Ömür sonu değeri alış bedelini aşamaz.'} as const;
 if(v.years<=0||v.days<=0||v.days>366||v.hours<=0||v.hours>24||v.utilisation<=0||v.utilisation>100)return {error:'Ömür pozitif, gün 0–366, günlük süre 0–24 ve kullanım %0–100 aralığında olmalı. Üretken süre sıfır olamaz.'} as const;
 const productive=v.days*v.hours*v.utilisation/100;
 const depreciation=(v.purchase-v.residual)/v.years/productive;
 const fixed=v.fixed/productive, labour=v.operator/productive, electricity=v.power*v.energy;
 const total=depreciation+fixed+labour+electricity+v.consumables;
 if(!Number.isFinite(total)||productive<=0)return {error:'Girilen değerlerle saat maliyeti hesaplanamadı.'} as const;
 return {productive,depreciation,fixed,labour,electricity,consumables:v.consumables,total} as const;
}
