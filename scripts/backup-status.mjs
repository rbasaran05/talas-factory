import {writeFile,rename} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
export async function backupStatus(ok){
 const file=path.resolve(process.env.TALAS_DB_FILE||'data/talas.sqlite')+'.backup-status.json';
 const tmp=file+'.'+randomUUID()+'.tmp';
 await writeFile(tmp,JSON.stringify({ok,at:new Date().toISOString()}));await rename(tmp,file);
}
