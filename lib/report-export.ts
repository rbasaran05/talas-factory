import type {ReportRow} from './workshop-reports';
import {engineeringPDF,downloadBlob} from './engineering-pdf';
const columns={date:'Tarih',number:'Belge no',part:'Parça',customer:'Müşteri',status:'Durum',quantity:'Adet',accepted:'Kabul',rejected:'Ret',scrap:'Hurda',minutes:'Dakika',amount:'Tutar',currency:'Döviz',reason:'Açıklama',actor:'Kullanıcı'} as const;
export async function exportReport(rows:ReportRow[],title:string,format:'xlsx'|'pdf'){
 const keys=Object.keys(columns) as (keyof typeof columns)[];
 const data=rows.map(row=>keys.map(k=>k==='date'&&row.date?new Date(row.date).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'}):row[k]??''));
 if(format==='pdf'){
  const lines=data.flatMap((row,i)=>['',String(i+1)+'. '+String(row[1]),...row.flatMap((v,j)=>v!==''?[columns[keys[j]]+' · '+v]:[])]);
  const bytes=await engineeringPDF(title,lines);
  downloadBlob(new Blob([bytes as BlobPart],{type:'application/pdf'}),title+'.pdf');
 }else{
  const {Workbook}=await import('exceljs'),book=new Workbook(),sheet=book.addWorksheet('Rapor');
  sheet.addRow(Object.values(columns));for(const row of data)sheet.addRow(row);
  sheet.getRow(1).font={bold:true};sheet.columns.forEach(c=>{c.width=22;});sheet.views=[{state:'frozen',ySplit:1}];
  const bytes=await book.xlsx.writeBuffer();downloadBlob(new Blob([bytes as BlobPart],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),title+'.xlsx');
 }
}
