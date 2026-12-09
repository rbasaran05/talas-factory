export const maxQmsBytes=20*1024*1024;
export const qmsExtensions=['pdf','doc','docx','xls','xlsx','csv','txt','odt','ods','png','jpg','jpeg','webp','ppt','pptx'];
export const isQmsId=(value:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function qmsPrefix(owner:string,folder:string){
 if(!owner||!/^\d{2}(\.\d{2})*$/.test(folder))throw new Error('Geçersiz kayıt alanı.');
 return 'qms/'+encodeURIComponent(owner)+'/'+folder+'/';
}
export function cleanQmsName(raw:string){
 const name=raw.normalize('NFC').replace(/[\u0000-\u001f\u007f/\\\u202a-\u202e\u2066-\u2069]/gu,'_').trim();
 return name.length<=180&&qmsExtensions.includes(name.split('.').at(-1)?.toLowerCase()??'')&&name.includes('.')?name:null;
}
