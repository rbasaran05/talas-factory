export type DailyRates={date:string;fetchedAt:string;source:string;usd:{buy:number;sell:number};eur:{buy:number;sell:number}};
export function parseTCMB(xml:string,now=new Date()):DailyRates{
 const root=xml.match(/<Tarih_Date\b[^>]*\bTarih="(\d{2})\.(\d{2})\.(\d{4})"/);if(!root)throw Error('TCMB bülten tarihi okunamadı.');
 const date=`${root[3]}-${root[2]}-${root[1]}`;if(!Number.isFinite(Date.parse(date))||date>now.toISOString().slice(0,10))throw Error('TCMB bülten tarihi geçersiz.');
 function currency(code:string){const block=xml.match(new RegExp('<Currency\\b[^>]*\\bKod="'+code+'"[^>]*>([\\s\\S]*?)</Currency>'))?.[1];if(!block)throw Error('TCMB '+code+' kuru bulunamadı.');function val(tag:string){const n=Number(block!.match(new RegExp('<'+tag+'>([^<]+)</'+tag+'>'))?.[1]);if(!Number.isFinite(n)||n<=0)throw Error('TCMB kur değeri geçersiz.');return n;}return {buy:val('ForexBuying'),sell:val('ForexSelling')};}
 return {date,fetchedAt:now.toISOString(),source:'https://www.tcmb.gov.tr/kurlar/today.xml',usd:currency('USD'),eur:currency('EUR')};
}
