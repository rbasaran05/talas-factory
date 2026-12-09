// Kullanım: node --experimental-strip-types scripts/backup.mjs [--verify <yedek.sqlite>]
// Ortam: TALAS_DB_FILE (varsayılan data/talas.sqlite), TALAS_BACKUP_DIR (data/backups),
//        TALAS_FILES_DIR (varsa yüklenen dosyalar yedek klasörüne aynalanır), TALAS_BACKUP_KEEP (30)
import {readdirSync,rmSync,cpSync,existsSync} from 'node:fs';import path from 'node:path';
import {SqliteD1,verifyBackup} from '../lib/platform/sqlite-d1.ts';
const arg=process.argv.slice(2);
if(arg[0]==='--verify'){
  if(!arg[1]){console.error('Yedek dosyası belirtin.');process.exit(2);}
  const v=verifyBackup(arg[1]);console.log(JSON.stringify(v,null,2));process.exit(v.ok?0:1);
}
const dbFile=process.env.TALAS_DB_FILE||'data/talas.sqlite',dir=process.env.TALAS_BACKUP_DIR||'data/backups',keep=Number(process.env.TALAS_BACKUP_KEEP||30);
if(!existsSync(dbFile)){console.error('Veritabanı bulunamadı: '+dbFile);process.exit(2);}
const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\..+/,'').replace('T','-'),dest=path.join(dir,`talas-${stamp}.sqlite`);
const db=new SqliteD1(dbFile);db.backupTo(dest);db.close();
const v=verifyBackup(dest);
if(!v.ok){console.error('YEDEK DOĞRULANAMADI',JSON.stringify(v));rmSync(dest,{force:true});process.exit(1);}
// Yüklenen dosyalar kimlikle adlandırıldığı için değişmez: yalnız yenileri kopyalamak yeterli.
if(process.env.TALAS_FILES_DIR&&existsSync(process.env.TALAS_FILES_DIR))cpSync(process.env.TALAS_FILES_DIR,path.join(dir,'files'),{recursive:true,force:false,errorOnExist:false});
const old=readdirSync(dir).filter(f=>/^talas-\d{8}-\d{6}\.sqlite$/.test(f)).sort().slice(0,-keep);for(const f of old)rmSync(path.join(dir,f),{force:true});
console.log(`Yedek tamam: ${dest} (${Object.keys(v.counts).length} tablo, ${Object.values(v.counts).reduce((a,b)=>a+b,0)} satır); silinen eski yedek: ${old.length}`);
