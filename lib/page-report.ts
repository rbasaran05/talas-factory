import {fieldsFromColumns,matchesRecord,recordQueryMatches,type RecordFields,type RecordFilters} from './record-filters.ts';
export type PageRow={group:string;cells:(string|number)[];headings?:string[];fields?:RecordFields};
export function filterReport(rows:PageRow[],query:string,group:string,filters:RecordFilters={}){
 return rows.filter(r=>(!group||r.group===group)&&recordQueryMatches(query,[r.group,...r.cells])&&matchesRecord(r.fields??fieldsFromColumns(r.headings,r.cells),filters));
}
export async function reportWorkbook(title:string,rows:PageRow[]){
 const {default:ExcelJS}=await import('exceljs'),book=new ExcelJS.Workbook(),sheet=book.addWorksheet('Sayfa raporu');
 book.title=title;
 const count=rows.reduce((max,r)=>Math.max(max,r.cells.length),1);
 const headers=rows[0]?.headings;
 const common=headers&&rows.every(r=>JSON.stringify(r.headings)===JSON.stringify(headers));
 sheet.addRow(['Bölüm',...(common?headers:Array.from({length:count},(_,i)=>i===0?'Kayıt':'Bilgi '+i))]);
 for(const row of rows)sheet.addRow([row.group,...row.cells]);
 sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF17556A'}};
 sheet.columns.forEach((c,i)=>{c.width=i===0?28:46;c.alignment={vertical:'top',wrapText:true};});
 sheet.views=[{state:'frozen',ySplit:1}];sheet.autoFilter={from:'A1',to:{row:1,column:count+1}};return book;
}
