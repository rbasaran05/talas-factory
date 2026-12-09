import {backupStatus} from './backup-status.mjs';
import {DatabaseSync} from 'node:sqlite';
import {createReadStream} from 'node:fs';
import {cp,mkdir,mkdtemp,readFile,readdir,rename,rm,stat,writeFile} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import path from 'node:path';
import {SqliteD1,verifyBackup} from '../lib/platform/sqlite-d1.ts';

async function digest(file){
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
async function inventory(root,relative=''){
  const result={};
  for(const entry of (await readdir(path.join(root,relative),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
    const key=path.posix.join(relative,entry.name);
    if(entry.isDirectory()) Object.assign(result,await inventory(root,key));
    else if(entry.isFile()) Object.defineProperty(result,key,{value:await digest(path.join(root,key)),enumerable:true});
    else throw Error('Desteklenmeyen dosya türü: '+key);
  }
  return result;
}
async function verify(folder){
  const manifest=JSON.parse(await readFile(path.join(folder,'manifest.json'),'utf8'));
  const database=path.join(folder,'talas.sqlite');
  if(await digest(database)!==manifest.database || !verifyBackup(database).ok) throw Error('SQLite yedeği doğrulanamadı.');
  const files=await inventory(path.join(folder,'files'));
  if(JSON.stringify(files)!==JSON.stringify(manifest.files)) throw Error('Ek dosya listesi veya içeriği değişti.');
  const db=new DatabaseSync(database,{readOnly:true});
  try{
    const tables=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name));
    const references=tables.has('crm_assets')?db.prepare('SELECT key,size FROM crm_assets').all():[];
    if(tables.has('crm_quotes'))references.push(...db.prepare("SELECT pdf_key AS key FROM crm_quotes WHERE pdf_key IS NOT NULL AND pdf_key<>''").all());
    for(const ref of references){
      if(!Object.hasOwn(files,ref.key))throw Error('Kayıtta bağlı olan dosya yedekte eksik: '+ref.key);
      if(ref.size!=null&&(await stat(path.join(folder,'files',ref.key))).size!==ref.size)throw Error('Kayıtlı ek boyutu uyuşmuyor: '+ref.key);
    }
  }finally{db.close();}
  return Object.keys(files).length;
}
async function backup(){
  const database=path.resolve(process.env.TALAS_DB_FILE||'data/talas.sqlite');
  const files=path.resolve(process.env.TALAS_FILES_DIR||'data/files');
  const target=path.resolve(process.env.TALAS_BACKUP_DIR||'data/backups');
  const keep=Number(process.env.TALAS_BACKUP_KEEP||30);
  if(!Number.isSafeInteger(keep)||keep<1) throw Error('Saklanacak yedek sayısı pozitif tam sayı olmalı.');
  if(target===files||target.startsWith(files+path.sep)) throw Error('Yedek hedefi dosya deposunun dışında olmalı.');
  if(!(await stat(database)).isFile()||!(await stat(files)).isDirectory()) throw Error('Kaynak bulunamadı.');
  await mkdir(target,{recursive:true});
  const staging=await mkdtemp(path.join(target,'.partial-'));
  try{
    const before=await inventory(files);
    const saved=path.join(staging,'talas.sqlite'),db=new SqliteD1(database);
    try{db.backupTo(saved);}finally{db.close();}
    await cp(files,path.join(staging,'files'),{recursive:true});
    if(JSON.stringify(before)!==JSON.stringify(await inventory(files))) throw Error('Dosya deposu yedekleme sırasında değişti. Yeniden deneyin.');
    await writeFile(path.join(staging,'manifest.json'),JSON.stringify({version:1,files:before,database:await digest(saved)}));
    const count=await verify(staging);
    const name='talas-'+new Date().toISOString().replace(/:/g,'-')+'-'+randomUUID();
    await rename(staging,path.join(target,name));
    const prior=(await readdir(target,{withFileTypes:true})).filter(e=>e.isDirectory()&&/^talas-\d{4}-\d\d-\d\dT[\d.-]+Z-[a-f0-9-]{36}$/.test(e.name)).map(e=>e.name).sort();
    for(const old of prior.slice(0,Math.max(0,prior.length-keep))) await rm(path.join(target,old),{recursive:true});
    console.log('Tam yedek doğrulandı:',path.join(target,name),'·',count,'ek dosya');
  }finally{await rm(staging,{recursive:true,force:true});}
}
try{
  if(process.argv[2]==='--verify'&&process.argv[3])console.log('Doğrulanan dosya sayısı:',await verify(process.argv[3]));
  else if(process.argv.length===2){await backup();await backupStatus(true);}
  else throw Error('Kullanım: npm run backup -- [--verify YEDEK_KLASÖRÜ]');
}catch(error){if(process.argv.length===2)await backupStatus(false).catch(()=>{});console.error(error.message);process.exitCode=1;}
