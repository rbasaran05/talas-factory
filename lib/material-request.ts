export function requestedAmount(row:{material:string;unit:string;shortage:number}){
 if(!row.material||row.shortage<=0||!Number.isSafeInteger(row.shortage))throw Error('Talep için pozitif net açık gerekli.');
 return {action:'request',name:row.material,unit:row.unit,quantity:row.shortage/1000};
}
