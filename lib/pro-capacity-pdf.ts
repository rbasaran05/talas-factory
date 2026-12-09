import fontkit from '@pdf-lib/fontkit';
import {PDFDocument,rgb,type PDFFont} from 'pdf-lib';
import {capacityDisplay,capacityPicture,type CapacityLane} from './pro-capacity-plan';
import {picture} from './plan-picture';

function wrap(text:string,font:PDFFont,limit:number){
 let row='';const lines:string[]=[];
 for(const char of text.replace(/[\r\n\t]/g,' ')){if(row&&font.widthOfTextAtSize(row+char,10)>limit){lines.push(row);row='';}row+=char;}
 if(row)lines.push(row);return lines;
}
export async function professionalCapacityPDF(lanes:CapacityLane[],period:string,onProgress:(label:string)=>void){
 const doc=await PDFDocument.create();doc.registerFontkit(fontkit);
 const font=await doc.embedFont(await (await fetch('/fonts/DejaVuSans.ttf')).arrayBuffer(),{subset:true});
 const color=rgb(.09,.17,.30),accent=rgb(.21,.44,.58);let missing=0;
 for(const lane of lanes){
  let page=doc.addPage([595,842]),y=0;
  const header=()=>{
   page.drawText('TALAŞ / TEZGÂH KAPASİTE PLANI',{x:35,y:790,size:16,font,color:accent});y=761;
   for(const label of [lane.name,period])for(const line of wrap(label,font,514)){page.drawText(line,{x:35,y,size:10,font,color});y-=16;}
   y-=8;
  };header();
  if(!lane.rows.length)page.drawText('Bu dönemde operasyon yok.',{x:38,y,size:10,font,color});
  for(const [i,slot] of lane.rows.entries()){
   const content=[`${i+1}. ${slot.job_number} · ${slot.part_no}`,slot.operation_name,slot.customer_name??'',slot.requested_delivery_date?'Müşteri termini: '+slot.requested_delivery_date.split('-').reverse().join('.'): '',`${capacityDisplay(slot.start_at)} – ${capacityDisplay(slot.end_at)}`,`${(slot.end_at-slot.start_at)/60000} dk${slot.quantity?' · '+slot.quantity+' adet':''}${slot.stale_operation?' · Önceki rota':''}`].filter(Boolean).flatMap(value=>wrap(value,font,379));
   const height=Math.max(95,content.length*14+20);
   if(y-height<43){page=doc.addPage([595,842]);header();}
   onProgress(lane.name+' · '+(i+1)+' / '+lane.rows.length);
   page.drawLine({start:{x:35,y},end:{x:560,y},thickness:.6,color:rgb(.76,.81,.86)});
   let ok=false;
   try{const bytes=await picture(capacityPicture(slot));if(bytes){const img=await doc.embedPng(bytes),size=img.scaleToFit(116,74);page.drawImage(img,{x:40+(116-size.width)/2,y:y-86+(74-size.height)/2,width:size.width,height:size.height});ok=true;}}catch{}
   if(!ok){missing++;page.drawText('Görsel yok',{x:65,y:y-46,size:9,font,color:accent});}
   content.forEach((line,n)=>page.drawText(line,{x:171,y:y-20-14*n,font,size:10,color:n?color:accent}));
   y-=height;
  }
 }
 const pages=doc.getPages();pages.forEach((page,i)=>page.drawText(`${i+1} / ${pages.length}`,{x:520,y:26,size:9,font,color}));
 return {bytes:await doc.save(),missing};
}
