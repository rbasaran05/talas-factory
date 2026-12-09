export type Receipt={amountCents:number;date:string};
type Receivable={amountCents:number;paidDate:string|null;receipts?:Receipt[]};
export function balance(invoice:Receivable){
 return invoice.paidDate?0:invoice.amountCents-(invoice.receipts??[]).reduce((sum,p)=>sum+p.amountCents,0);
}
export function appendReceipt(invoice:Receivable,amount:number,date:string){
 const due=balance(invoice);
 if(!Number.isSafeInteger(amount)||amount<=0||amount>due)throw Error('Tahsilat açık bakiyeden büyük olamaz ve pozitif olmalıdır.');
 (invoice.receipts??=[]).push({amountCents:amount,date});
 if(due===amount)invoice.paidDate=date;
}
