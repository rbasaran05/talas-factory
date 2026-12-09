export const SCRAP_REFERENCE_SOURCE='https://dogushurda.com.tr/fiyatlar';
export const CHIP_LABELS={
  iron:'CNC Çapak / Talaş',dry:'Demir Talaşı (Kuru)',oily:'Demir Talaşı (Yağlı)',
  lathe:'Torna Talaşı',copper:'Bakır Talaşı',aluminium:'Alüminyum Talaş',
} as const;
export type ChipFamily=keyof typeof CHIP_LABELS;
export type ScrapReference={date:string;ranges:Record<ChipFamily,[number,number]>};
export const DEFAULT_SCRAP_REFERENCE:ScrapReference={
  date:'2026-04-05', ranges:{iron:[4,8],dry:[5,8],oily:[3,5],lathe:[4,7],copper:[400,520],aluminium:[40,65]},
};

export function parseScrapReference(html:string):ScrapReference{
  const plain=(s:string)=>s.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&ndash;|&#8211;/g,'–').replace(/\s+/g,' ').trim();
  const dateMatch=plain(html).match(/Son güncelleme\s*:\s*(\d{1,2})\s+(\p{L}+)\s+(\d{4})/iu);
  const months='ocak şubat mart nisan mayıs haziran temmuz ağustos eylül ekim kasım aralık'.split(' ');
  if(!dateMatch)throw Error('Kaynak tarihi okunamadı.');
  const month=months.indexOf(dateMatch[2].toLocaleLowerCase('tr-TR'))+1;
  const date=[dateMatch[3],String(month).padStart(2,'0'),dateMatch[1].padStart(2,'0')].join('-');
  if(!month||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||Date.parse(date)>Date.now()+86400000)throw Error('Kaynak tarihi geçersiz.');
  const ranges:Partial<ScrapReference['ranges']>={};
  for(const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
    const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(c=>plain(c[1]));
    const family=(Object.keys(CHIP_LABELS) as ChipFamily[]).find(k=>CHIP_LABELS[k]===cells[0]);
    if(!family)continue;
    const match=cells[1]?.match(/^₺\s*(\d+(?:,\d{1,2})?)\s*[–—-]\s*₺\s*(\d+(?:,\d{1,2})?)$/);
    if(!match)throw Error('Kaynak fiyat aralığı doğrulanamadı.');
    const low=Number(match[1].replace(',','.')),high=Number(match[2].replace(',','.'));
    if(low>high||high>1e7||ranges[family])throw Error('Kaynak fiyat aralığı geçersiz.');
    ranges[family]=[low,high];
  }
  if(Object.keys(ranges).length!==Object.keys(CHIP_LABELS).length)throw Error('Kaynakta beklenen talaş satırları bulunamadı.');
  return {date,ranges:ranges as ScrapReference['ranges']};
}
