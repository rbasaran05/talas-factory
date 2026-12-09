// D1 uyumlu SQLite katmanı (node:sqlite). Mevcut 190 `prepare().bind().first/all/run` çağrısı değişmeden çalışır.
// Önemli: batch() tamamen senkron yürür; await noktası olmadığı için başka istek işlemin ortasına giremez.
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readdirSync,readFileSync,existsSync} from 'node:fs';
import path from 'node:path';

export type Meta={changes:number;last_row_id:number;rows_read:number;rows_written:number;duration:number};
type Param=string|number|bigint|null|Uint8Array;
const plain=(row:unknown)=>row?{...(row as Record<string,unknown>)}:null;

export class SqliteStatement{
  private owner:SqliteD1;private query:string;private params:Param[];
  constructor(owner:SqliteD1,query:string,params:Param[]=[]){this.owner=owner;this.query=query;this.params=params;}
  bind(...args:unknown[]){
    for(const a of args)if(a===undefined)throw new Error('D1: bind() undefined değer kabul etmez.');
    return new SqliteStatement(this.owner,this.query,args as Param[]);
  }
  runSync():{results:never[];success:true;meta:Meta}{
    const r=this.owner.sql.prepare(this.query).run(...this.params);
    const changes=Number(r.changes);
    return {results:[],success:true,meta:{changes,last_row_id:Number(r.lastInsertRowid),rows_read:0,rows_written:changes,duration:0}};
  }
  firstSync<T=Record<string,unknown>>(column?:string):T|null{
    const row=plain(this.owner.sql.prepare(this.query).get(...this.params));
    if(!row)return null;
    return (column?row[column]:row) as T;
  }
  allSync<T=Record<string,unknown>>(){
    const results=this.owner.sql.prepare(this.query).all(...this.params).map(plain) as T[];
    return {results,success:true as const,meta:{changes:0,last_row_id:0,rows_read:results.length,rows_written:0,duration:0}};
  }
  async run(){return this.runSync();}
  async first<T=Record<string,unknown>>(column?:string){return this.firstSync<T>(column);}
  async all<T=Record<string,unknown>>(){return this.allSync<T>();}
}

export class SqliteD1{
  sql:DatabaseSync;file:string;
  constructor(file:string){
    this.file=file;
    if(file!==':memory:')mkdirSync(path.dirname(path.resolve(file)),{recursive:true});
    this.sql=new DatabaseSync(file);
    this.sql.exec('PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=5000;');
  }
  prepare(query:string){return new SqliteStatement(this,query);}
  async batch(statements:SqliteStatement[]){
    this.sql.exec('BEGIN IMMEDIATE');
    try{
      const out=[];
      for(const s of statements)out.push(s.runSync());
      this.sql.exec('COMMIT');
      return out;
    }catch(e){
      try{this.sql.exec('ROLLBACK');}catch{/* işlem zaten kapanmış olabilir */}
      throw e;
    }
  }
  exec(query:string){this.sql.exec(query);}
  close(){this.sql.close();}
  /** drizzle/*.sql dosyalarını ada göre sırayla, her biri tek işlemde uygular; uygulananlar _migrations'ta tutulur. */
  migrate(dir:string){
    this.sql.exec('CREATE TABLE IF NOT EXISTS _migrations(name TEXT PRIMARY KEY,applied_at INTEGER NOT NULL)');
    const done=new Set((this.sql.prepare('SELECT name FROM _migrations').all() as {name:string}[]).map(r=>r.name));
    const applied:string[]=[];
    for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort()){
      if(done.has(f))continue;
      const text=readFileSync(path.join(dir,f),'utf8');
      this.sql.exec('BEGIN IMMEDIATE');
      try{
        this.sql.exec(text);
        this.sql.prepare('INSERT INTO _migrations(name,applied_at) VALUES(?,?)').run(f,Date.now());
        this.sql.exec('COMMIT');
      }catch(e){
        try{this.sql.exec('ROLLBACK');}catch{/* yoksay */}
        throw new Error(`Göç ${f} uygulanamadı: ${(e as Error).message}`);
      }
      applied.push(f);
    }
    return applied;
  }
  tableCounts(){
    const tables=(this.sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as {name:string}[]).map(r=>r.name);
    return Object.fromEntries(tables.map(t=>[t,Number((this.sql.prepare(`SELECT COUNT(*) AS n FROM "${t.replace(/"/g,'""')}"`).get() as {n:number}).n)]));
  }
  /** Tutarlı anlık yedek (çalışan veritabanına yazım sırasında da güvenli). */
  backupTo(dest:string){
    if(existsSync(dest))throw new Error('Yedek dosyası zaten var: '+dest);
    mkdirSync(path.dirname(path.resolve(dest)),{recursive:true});
    this.sql.exec(`VACUUM INTO '${dest.replace(/'/g,"''")}'`);
  }
}

/** Yedeği geri yükleme provası: açar, bütünlüğü ve tablo satır sayılarını döndürür. */
export function verifyBackup(file:string){
  const db=new DatabaseSync(file,{readOnly:true});
  try{
    const integrity=(db.prepare('PRAGMA integrity_check').all() as {integrity_check:string}[]).map(r=>r.integrity_check);
    const fk=db.prepare('PRAGMA foreign_key_check').all().length;
    const tables=(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as {name:string}[]).map(r=>r.name);
    const counts=Object.fromEntries(tables.map(t=>[t,Number((db.prepare(`SELECT COUNT(*) AS n FROM "${t.replace(/"/g,'""')}"`).get() as {n:number}).n)]));
    return {ok:integrity.length===1&&integrity[0]==='ok'&&fk===0,integrity,foreignKeyViolations:fk,counts};
  }finally{db.close();}
}
