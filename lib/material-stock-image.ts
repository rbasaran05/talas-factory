import {materialById} from './materials.ts';
export type StockImageFamily='steel'|'aluminium'|'stainless'|'brass'|'copper'|'polymer';
export function stockImageFamily(id:string):StockImageFamily|null {
 const material=materialById(id);
 if(!material)return null;
 if(id.startsWith('brass-'))return 'brass';
 if(id.startsWith('cu-'))return 'copper';
 if(id.startsWith('al-'))return 'aluminium';
 if(id.startsWith('ss-')||id.startsWith('duplex-'))return 'stainless';
 if(material.group==='Mühendislik polimerleri')return 'polymer';
 // Titanium, nickel and bronze have no corresponding image in this sheet.
 if(id.startsWith('ti-')||id.startsWith('inconel')||id.startsWith('nickel')||id.startsWith('bronze-')||material.group==='Titanyum ve nikel alaşımları')return null;
 return 'steel';
}
export const STOCK_IMAGE_CELLS:Record<StockImageFamily,{position:string;label:string}>={
 steel:{position:'0% 0%',label:'Çelik'},aluminium:{position:'50% 0%',label:'Alüminyum'},stainless:{position:'100% 0%',label:'Paslanmaz çelik'},
 brass:{position:'0% 100%',label:'Pirinç'},copper:{position:'50% 100%',label:'Bakır'},polymer:{position:'100% 100%',label:'Mühendislik polimeri'}
};
