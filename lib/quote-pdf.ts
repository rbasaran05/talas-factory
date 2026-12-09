import {logoBytes,type BrandLogo} from './branding.ts';
import {rawStockSummary} from './raw-stock.ts';
import {processScope,processUnitCents} from './processes.ts';
import {PDFDocument,rgb,type PDFFont,type PDFPage} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {quoteTotal,lineTotal,materialScopeText,type Quote} from './quote-domain.ts';
const ink=rgb(.13,.19,.3),muted=rgb(.43,.5,.61),blue=rgb(.19,.36,.92),line=rgb(.88,.91,.95),pale=rgb(.96,.97,.99);
function wrap(text:string,font:PDFFont,size:number,width:number){const lines:string[]=[];for(const paragraph of text.replace(/\r/g,'').split('\n')){let current='';for(const word of paragraph.split(/\s+/)){if(!word)continue;if(font.widthOfTextAtSize(word,size)>width){if(current){lines.push(current);current='';}let chunk='';for(const char of word){if(font.widthOfTextAtSize(chunk+char,size)>width){lines.push(chunk);chunk=char;}else chunk+=char;}current=chunk;}else if(current&&font.widthOfTextAtSize(current+' '+word,size)>width){lines.push(current);current=word;}else current=current?current+' '+word:word;}lines.push(current);}return lines.length?lines:[''];}
const dateTR=(s:string)=>s.split('-').reverse().join('.');
const amount=(n:number)=>new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);
export async function generateQuotePDF(quote:Quote,fonts?:{regular:Uint8Array;bold:Uint8Array},images:Record<string,Uint8Array>={},branding?:{logo?:BrandLogo|null}){
  const data=fonts||{regular:new Uint8Array(await (await fetch('/fonts/DejaVuSans.ttf')).arrayBuffer()),bold:new Uint8Array(await (await fetch('/fonts/DejaVuSans-Bold.ttf')).arrayBuffer())};
  const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);const regular=await pdf.embedFont(data.regular,{subset:true}),bold=await pdf.embedFont(data.bold,{subset:true});pdf.setTitle(`${quote.number} - ${quote.customer.name}`);pdf.setAuthor(quote.issuer.name||'TALAŞ');pdf.setSubject('İmalat fiyat teklifi');pdf.setCreationDate(new Date(quote.createdAt));
  const logo=branding===undefined?quote.issuer.logo:branding.logo,brandImage=logo?await pdf.embedPng(logoBytes(logo)):null;
  const W=595.28,H=841.89,M=40,CW=W-2*M;let page!:PDFPage,y=0;
  const draw=(text:string,x:number,at:number,size=9,font=regular,color=ink)=>page.drawText(text,{x,y:at,size,font,color});
  const right=(text:string,x:number,at:number,size=9,font=regular,color=ink)=>draw(text,x-font.widthOfTextAtSize(text,size),at,size,font,color);
  function newPage(continuation=false){page=pdf.addPage([W,H]);page.drawRectangle({x:0,y:H-10,width:W,height:10,color:blue});if(brandImage){const size=brandImage.scaleToFit(100,42);page.drawImage(brandImage,{x:M+(100-size.width)/2,y:H-66+(42-size.height)/2,width:size.width,height:size.height});}draw('TEKLİF',M+(brandImage?118:0),H-55,22,bold);right(quote.number,W-M,H-44,11,bold,blue);right(`Tarih: ${dateTR(quote.date)}`,W-M,H-61,8,regular,muted);page.drawLine({start:{x:M,y:H-79},end:{x:W-M,y:H-79},thickness:1,color:line});y=H-101;if(continuation){draw(wrap(quote.customer.name,bold,9,320)[0],M,y,9,bold);right(`${quote.currency==='TRY'?'TL':quote.currency} / KDV hariç`,W-M,y,8,regular,muted);y-=26;}}
  newPage();const columns=quote.issuer.name?2:1,infoWidth=columns===2?(CW-24)/2:CW;
  const customer=[quote.customer.name,...(quote.customer.address?[quote.customer.address]:[]),...(quote.customer.contact?[`İrtibat: ${quote.customer.contact}`]:[]),...(quote.customer.phone?[`Tel: ${quote.customer.phone}`]:[]),...(quote.customer.email?[quote.customer.email]:[]),...(quote.customer.taxNumber?[`Vergi: ${quote.customer.taxOffice} / ${quote.customer.taxNumber}`]:[])];
  const issuer=[quote.issuer.name,...(quote.issuer.address?[quote.issuer.address]:[]),...(quote.issuer.contact?[`İrtibat: ${quote.issuer.contact}`]:[]),...(quote.issuer.phone?[`Tel: ${quote.issuer.phone}`]:[]),...(quote.issuer.email?[quote.issuer.email]:[]),...(quote.issuer.taxNumber?[`Vergi: ${quote.issuer.taxOffice} / ${quote.issuer.taxNumber}`]:[])];
  function infoRows(title:string,items:string[]){const rows=[{text:title,size:7,font:bold,color:muted}];for(let i=0;i<items.length;i++){rows.push({text:'',size:3,font:regular,color:muted});for(const text of wrap(items[i],i===0?bold:regular,i===0?10:8,infoWidth))rows.push({text,size:i===0?10:8,font:i===0?bold:regular,color:i===0?ink:muted});}return rows;}
  const left=infoRows('MÜŞTERİ BİLGİLERİ',customer),rightRows=quote.issuer.name?infoRows('TEKLİF VEREN',issuer):[];
  for(let i=0;i<Math.max(left.length,rightRows.length);i++){if(y<130)newPage(true);const l=left[i],r=rightRows[i];if(l)draw(l.text,M,y,l.size,l.font,l.color);if(r)draw(r.text,M+infoWidth+24,y,r.size,r.font,r.color);y-=12;}y-=18;
  draw(`Geçerlilik: ${quote.validityDays} gün`,M,y,8,regular,muted);right(`Ödeme vadesi: fatura tarihinden ${quote.customer.termDays} gün`,W-M,y,8,regular,muted);y-=23;
  for(const row of wrap(materialScopeText(quote.materialIncluded),regular,8,CW)){if(y<110)newPage(true);draw(row,M,y,8,regular,quote.materialIncluded===false?blue:muted);y-=12;}y-=8;
  const embedded=new Map<string,Awaited<ReturnType<typeof pdf.embedPng>>>();for(const [id,bytes] of Object.entries(images))embedded.set(id,await pdf.embedPng(bytes));
  const partsX=M+84,qtyRight=M+290,unitRight=M+397,totalRight=W-M-10;
  function tableHeader(){if(y<125){newPage(true);}page.drawRectangle({x:M,y:y-28,width:CW,height:28,color:pale,borderColor:line,borderWidth:.6});draw('3B GÖRSEL',M+9,y-18,6.5,bold,muted);draw('PARÇA NUMARASI / AÇIKLAMA',partsX,y-18,7,bold,muted);right('ADET',qtyRight,y-18,7,bold,muted);right('ADET FİYATI',unitRight,y-18,7,bold,muted);right('TOPLAM FİYAT',totalRight,y-18,7,bold,muted);y-=28;}
  tableHeader();for(let index=0;index<quote.lines.length;index++){
    const item=quote.lines[index],parts=wrap(item.partNo,bold,9,155),description=[item.description,item.materialName,rawStockSummary(item.rawStock),processScope(item)].filter(Boolean).join(' | '),secondary=description?wrap(description,regular,7,155):[];
    const textRows=[...parts.map(text=>({text,size:9,font:bold,height:12})),...secondary.map(text=>({text,size:7,font:regular,height:10}))];let cursor=0,first=true;
    while(cursor<textRows.length){if(y<150){newPage(true);tableHeader();}const available=y-85;let height=15,end=cursor;while(end<textRows.length&&height+textRows[end].height<available){height+=textRows[end++].height;}if(end===cursor)end++;height=Math.max(64,height);
      if(index%2===1)page.drawRectangle({x:M,y:y-height,width:CW,height,color:rgb(.985,.989,.996)});
      if(first){const image=embedded.get(item.id);if(image){const size=image.scaleToFit(66,50);page.drawImage(image,{x:M+8+(66-size.width)/2,y:y-8-size.height,width:size.width,height:size.height});}else{page.drawRectangle({x:M+8,y:y-53,width:66,height:45,color:pale,borderColor:line,borderWidth:.5});draw(item.modelAssetId?'Önizleme yok':'3B data yok',M+13,y-35,6,regular,muted);}right(item.quantity.toLocaleString('tr-TR'),qtyRight,y-17,9);right(amount(item.unitPriceCents+processUnitCents(item)),unitRight,y-17,9);right(amount(lineTotal(item)),totalRight,y-17,9,bold);}else draw('DEVAMI',M+13,y-22,6,regular,muted);
      let ty=y-16;for(let n=cursor;n<end;n++){const row=textRows[n];draw(row.text,partsX,ty,row.size,row.font,row.size===9?ink:muted);ty-=row.height;}y-=height;page.drawLine({start:{x:M,y},end:{x:W-M,y},thickness:.5,color:line});cursor=end;first=false;if(cursor<textRows.length){newPage(true);tableHeader();}
    }
  }
  if(y<170)newPage(true);y-=22;page.drawRectangle({x:M+270,y:y-47,width:CW-270,height:47,color:blue});draw('TEKLİF TOPLAMI',M+282,y-19,8,bold,rgb(1,1,1));right(`${amount(quoteTotal(quote))} ${quote.currency==='TRY'?'TL':quote.currency}`,totalRight,y-35,13,bold,rgb(1,1,1));y-=68;draw('Fiyatlara KDV dahil değildir.',M,y,8,regular,muted);y-=17;
  const notes=[...(quote.notes?['TEKLİF NOTLARI',quote.notes]:[]),...(quote.issuer.iban?['Banka / IBAN',quote.issuer.iban]:[])];for(const text of notes){for(const row of wrap(text,regular,8,CW)){if(y<75)newPage(true);draw(row,M,y,8,regular,muted);y-=12;}y-=6;}
  const all=pdf.getPages();all.forEach((p,i)=>{p.drawLine({start:{x:M,y:47},end:{x:W-M,y:47},thickness:.6,color:line});const label=`${quote.number} | ${i+1} / ${all.length}`;p.drawText(label,{x:W-M-regular.widthOfTextAtSize(label,7),y:31,size:7,font:regular,color:muted});p.drawText(wrap(quote.issuer.name||'Teklif formu',regular,7,300)[0],{x:M,y:31,size:7,font:regular,color:muted});});
  return pdf.save();
}
