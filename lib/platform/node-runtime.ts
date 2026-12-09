import {readFile} from 'node:fs/promises';
import {SqliteD1} from './sqlite-d1.ts';
import {FsBucket} from './fs-bucket.ts';
function initialize(){
 const owner=process.env.TALAS_OWNER_ID?.trim();
 if(!owner)throw Error('TALAS_OWNER_ID gerekli.');
 const DB=new SqliteD1(process.env.TALAS_DB_FILE||'data/talas.sqlite');
 try{DB.migrate('drizzle');return {DB,backupStatus:async()=>{try{const s=JSON.parse(await readFile(DB.file+'.backup-status.json','utf8'));return {ok:s.ok===true,at:String(s.at)};}catch{return null;}},BUCKET:new FsBucket(process.env.TALAS_FILES_DIR||'data/files'),TALAS_OWNER_ID:owner,TALAS_INITIAL_USERS:process.env.TALAS_INITIAL_USERS};}catch(e){DB.close();throw e;}
}
let cached:ReturnType<typeof initialize>;
export function bindings(){return cached??=initialize();}
