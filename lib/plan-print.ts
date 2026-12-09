import {PDFDocument,rgb,type PDFFont} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {picture} from './plan-picture.ts';
import type {PlanLane,PlanPart} from './plan-sequence';
import {simpleShipped} from './simple-mode.ts';
function wrap(text:string,font:PDFFont,size:number,width:number){
 const lines:string[]=[];let row='';
 for(const c of text.replace(/[\r\n\t]/g,' ')){if(row&&font.widthOfTextAtSize(row+c,size)>width){lines.push(row);row='';}row+=c;}if(row)lines.push(row);return lines;
}
export async function machinePlanPDF(lanes:PlanLane[],company:string,progress:(s:string)=>void){
 const doc=await PDFDocument.create();doc.registerFontkit(fontkit);
 const [regular,bold]=await Promise.all(['DejaVuSans','DejaVuSans-Bold'].map(async name=>doc.embedFont(await (await fetch('/fonts/'+name+'.ttf')).arrayBuffer(),{subset:true})));
 const ink=rgb(.08,.17,.22),accent=rgb(.08,.34,.38),date=new Date().toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'});let missing=0;
 for(const lane of lanes){let page=doc.addPage([595.28,841.89]),y=0;
 function header(){page.drawText('TEZGÂH PLANI',{x:32,y:792,font:bold,size:14,color:accent});page.drawText(date,{x:377,y:793,font:regular,size:10});let h=757;for(const row of wrap(lane.name,bold,22,525)){page.drawText(row,{x:32,y:h,font:bold,size:22,color:ink});h-=27;}for(const row of wrap(company,regular,10,527)){page.drawText(row,{x:32,y:h,font:regular,size:10});h-=13;}y=h-15;}header();
 for(const [i,part] of lane.parts.entries()){const {l,q}=part,code=wrap(l.partNo,bold,15,302),customer=wrap(q.customer.name,regular,10,302),height=Math.max(l.requestedDeliveryDate?110:102,(l.requestedDeliveryDate?62:50)+code.length*18+customer.length*13);
 if(y-height<44){page=doc.addPage([595.28,841.89]);header();}
 progress(lane.name+' · '+(i+1)+' / '+lane.parts.length);page.drawLine({start:{x:32,y},end:{x:563,y},color:rgb(.75,.8,.82),thickness:.7});
 page.drawText(String(i+1),{x:33,y:y-36,size:20,font:bold,color:accent});let ok=false;
 try{const bytes=await picture(part);if(bytes){const img=await doc.embedPng(bytes),s=img.scaleToFit(128,85);page.drawImage(img,{x:77+(128-s.width)/2,y:y-91+(85-s.height)/2,width:s.width,height:s.height});ok=true;}}catch{}
 if(!ok){missing++;page.drawText('Görsel yok',{x:106,y:y-50,font:regular,size:10,color:ink});}
 let t=y-22;for(const row of code){page.drawText(row,{x:219,y:t,font:bold,size:15,color:ink});t-=18;}
 for(const row of customer){page.drawText(row,{x:219,y:t,font:regular,size:10});t-=13;}page.drawText(q.number,{x:219,y:t,font:regular,size:10});t-=17;
 const qty=l.orderedQuantity-Math.max(simpleShipped(l),q.shippedQuantities?.[l.id]??0);
 page.drawText(qty+' adet kalan'+(l.plannedMinutes?'  ·  '+(l.plannedMinutes*qty).toLocaleString('tr-TR')+' dk plan':'  ·  Süre girilmedi'),{x:219,y:t,font:bold,size:11,color:accent});
 if(l.requestedDeliveryDate)page.drawText('Müşteri termini: '+l.requestedDeliveryDate.split('-').reverse().join('.'),{x:219,y:t-14,font:regular,size:10,color:ink});
 y-=height;}
 }
 const pages=doc.getPages();pages.forEach((p,i)=>p.drawText((i+1)+' / '+pages.length,{x:519,y:23,font:regular,size:9}));return {bytes:await doc.save(),missing};
}
