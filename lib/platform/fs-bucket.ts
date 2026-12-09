// R2 uyumlu dosya deposu (put/get/head/delete) — yerel disk. Anahtarlar kök dizinden çıkamaz.
import {mkdirSync,readFileSync,writeFileSync,renameSync,rmSync,statSync} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

export class FsBucket{
  root:string;
  constructor(root:string){this.root=path.resolve(root);mkdirSync(this.root,{recursive:true});}
  private resolve(key:string){
    if(typeof key!=='string'||!key||key.length>500||/[\x00-\x1f\\:]/.test(key)||key.startsWith('/'))throw new Error('Geçersiz dosya anahtarı.');
    const parts=key.split('/');
    if(parts.some(p=>!p||p==='.'||p==='..'))throw new Error('Geçersiz dosya anahtarı.');
    const file=path.join(this.root,...parts);
    if(!file.startsWith(this.root+path.sep))throw new Error('Geçersiz dosya anahtarı.');
    return file;
  }
  async put(key:string,value:ArrayBuffer|Uint8Array|string,_options?:unknown){
    const file=this.resolve(key),bytes=typeof value==='string'?new TextEncoder().encode(value):new Uint8Array(value instanceof ArrayBuffer?value:value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength));
    mkdirSync(path.dirname(file),{recursive:true});
    const tmp=`${file}.${randomUUID()}.tmp`;
    writeFileSync(tmp,bytes);renameSync(tmp,file);   // yarım yazılmış dosya görünmez
    return {key,size:bytes.byteLength};
  }
  async get(key:string){
    const file=this.resolve(key);let bytes:Buffer;
    try{bytes=readFileSync(file);}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return null;throw e;}
    const copy=new Uint8Array(bytes);
    return {key,size:copy.byteLength,body:new Blob([copy]).stream(),async arrayBuffer(){return copy.buffer.slice(0) as ArrayBuffer;},async text(){return new TextDecoder().decode(copy);}};
  }
  async head(key:string){try{return {key,size:statSync(this.resolve(key)).size};}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return null;throw e;}}
  async delete(keys:string|string[]){for(const k of Array.isArray(keys)?keys:[keys])rmSync(this.resolve(k),{force:true});}
}
