export function labelJob(hash:string){
 return /^#kiosk\/([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i.exec(hash)?.[1]??null;
}
