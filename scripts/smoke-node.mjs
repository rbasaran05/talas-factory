import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import bcrypt from 'bcryptjs';
const root=mkdtempSync(path.join(tmpdir(),'talas-smoke-')),password=randomBytes(24).toString('hex'),hash=await bcrypt.hash(password,12);
const initial=['admin','operator-01','planner-01','viewer-01'].map(seed=>({seed,username:seed,hash}));
const port=Number(process.env.TALAS_TEST_PORT||19385),base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['node_modules/vinext/dist/cli.js','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,TALAS_RUNTIME:'node',TALAS_OWNER_ID:'isolated-smoke',TALAS_DB_FILE:path.join(root,'smoke.sqlite'),TALAS_FILES_DIR:path.join(root,'files'),TALAS_INITIAL_USERS:JSON.stringify(initial),VINEXT_TRUST_PROXY:'1'},stdio:'ignore'});
const exit=new Promise(r=>child.once('exit',r));
try{
 let state;for(let i=0;i<80;i++){if(child.exitCode!==null)throw Error('Sunucu başlatılamadı');try{state=await (await fetch(base+'/api/workspace/auth')).json();break;}catch{await new Promise(r=>setTimeout(r,150));}}
 assert.equal(state?.access,null);assert.equal((await fetch(base+'/api/workspace/session')).status,401);
 const headers={'content-type':'application/json','x-forwarded-proto':'https',origin:base.replace('http:','https:')};
 const res=await fetch(base+'/api/workspace/auth',{method:'POST',headers,body:JSON.stringify({action:'login',username:'admin',password})});assert.equal(res.status,200,await res.clone().text().then(x=>res.ok?'':x));
 const cookies=res.headers.getSetCookie();
 const direct=cookies.find(cookie=>cookie.startsWith('__Host-talas-login='));
 const embedded=cookies.find(cookie=>cookie.startsWith('__Host-talas-embedded-login='));
 assert.match(direct,/; SameSite=Strict/);assert.match(embedded,/; SameSite=None; Partitioned/);
 for(const cookie of [direct,embedded]){
  headers.cookie=cookie.split(';')[0];
  const nextState=await (await fetch(base+'/api/workspace/auth',{headers})).json();
  assert.equal(nextState.mustChange,true);assert.ok(nextState.access);
 }
 headers.cookie=embedded.split(';')[0];
 const change=await fetch(base+'/api/workspace/auth',{method:'POST',headers,body:JSON.stringify({action:'change',currentPassword:password,newPassword:randomBytes(24).toString('hex')})});assert.equal(change.status,200);
 for(const cookie of change.headers.getSetCookie()){
  headers.cookie=cookie.split(';')[0];assert.equal((await fetch(base+'/api/workspace/session',{headers})).status,200);
 }
 console.log('Vinext Node: login, first-party and embedded session round trips, password rotation OK');
}finally{child.kill();await exit;rmSync(root,{recursive:true,force:true});}
