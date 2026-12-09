type InsertPosition={token:string;name:string;meaning:string};
const shape:Record<string,string>={H:'Altıgen · 120°',O:'Sekizgen · 135°',P:'Beşgen · 108°',R:'Yuvarlak uç',S:'Kare · 90°',T:'Üçgen · 60°',C:'Rombik · 80°',D:'Rombik · 55°',E:'Rombik · 75°',M:'Rombik · 86°',V:'Rombik · 35°',W:'Üç köşeli (trigon) · 80°',L:'Dikdörtgen · 90°',A:'Paralelkenar · 85°',B:'Paralelkenar · 82°',N:'Paralelkenar · 55°',K:'Paralelkenar · 55°'};
const clearance:Record<string,number>={A:3,B:5,C:7,D:15,E:20,F:25,G:30,N:0,P:11};
const sizeC:Record<string,string>={'04':'4,76','06':'6,35','08':'7,94','09':'9,525','12':'12,70','16':'15,875','19':'19,05','25':'25,40'};
const thickness:Record<string,string>={T0:'1,00',T1:'1,98',T3:'3,97','01':'1,59','02':'2,38','03':'3,18','04':'4,76','05':'5,56','06':'6,35','07':'7,94','09':'9,52','11':'11,11','12':'12,70'};
const radius:Record<string,string>={X0:'0,04','01':'0,10','02':'0,20','04':'0,40','08':'0,80','12':'1,20','16':'1,60','20':'2,00','24':'2,40','28':'2,80','32':'3,20'};
const fallback='Sayısal karşılığı ürünün ölçü çiziminden doğrulayın.';
export const ISO_MATERIAL_NOTE='ISO 1832 temel uç kodu şekil, boşluk, tolerans, uç tipi ve ölçüleri tanımlar; iş parçası alaşımını, kesici altlığı veya kaplamayı söylemez. ISO 513 bağlamında P/M/K/N/S/H uygulama grubudur. Örneğin P25 bir uygulama aralığıdır, çeliğin kalitesi değildir. Altlık (karbür, CBN, PCD), kaplama ve üretici kalite kodu ürünün teknik kartında ayrı doğrulanır.';
export function decodeInsert(input:string):{positions:InsertPosition[];suffix:string}|null{
 const value=input.trim().toUpperCase().replaceAll(/\s+/g,'');
 if(value.length>70)return null;
 const hit=value.match(/^([A-Z])([A-Z])([A-Z])([A-Z])([0-9][0-9]|[A-Z][0-9])([0-9][0-9]|T[0-9])([0-9][0-9]|[A-Z][0-9])([A-Z0-9/-]*)$/);
 if(!hit)return null;
 const [,a,b,c,d,e,f,g]=hit;
 const suffix=input.trim().replace(/^([a-z]\s*){4}(?:[a-z0-9]\s*\d\s*){3}/i,'').trim();
 if(!(a in shape)||(!(b in clearance)&&b!=='O')||!['A','C','E','F','G','H','J','K','L','M','N','U'].includes(c))return null;
 return {suffix,positions:[
  {token:a,name:'1. Uç şekli',meaning:shape[a]},
  {token:b,name:'2. Boşluk açısı',meaning:b in clearance?clearance[b]+'° nominal boşluk açısı':'Özel boşluk açısı; çizime bakın.'},
  {token:c,name:'3. Ölçü toleransı',meaning:'ISO '+c+' tolerans sınıfı. Sınır ölçü ve şekle göre değişir.'},
  {token:d,name:'4. Uç tipi',meaning:d==='G'?'Bağlama delikli, iki yüzünde talaş biçimlendirme detayı olan tip. Talaş kırıcı profili bu harften tek başına belirlenmez.':'Bağlama deliği ve talaş biçimlendirme düzeni. '+fallback},
  {token:e,name:'5. Boyut',meaning:a==='C'&&sizeC[e]?'Bu C şekli için içteğet daire '+sizeC[e]+' mm.':'Şekle bağlı boyut kodu; doğrudan mm olarak okunmaz. '+fallback},
  {token:f,name:'6. Kalınlık',meaning:thickness[f]?'Nominal '+thickness[f]+' mm.':fallback},
  {token:g,name:'7. Burun radyüsü / köşe',meaning:a==='R'||g==='00'?'Yuvarlak veya özel köşeyi ürün çiziminden doğrulayın.':radius[g]?'Nominal '+radius[g]+' mm.':fallback}
 ]};
}
