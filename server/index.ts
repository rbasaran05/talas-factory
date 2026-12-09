import {spawnSync} from 'node:child_process';
import {bindings} from '../lib/platform/node-runtime.ts';
if(process.env.TALAS_RUNTIME!=='node')throw Error('TALAS_RUNTIME=node gerekli.');
const port=Number(process.env.PORT||3000);if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT geçersiz.');
bindings().DB.close();
const run=spawnSync(process.execPath,['node_modules/vinext/dist/cli.js','start','--hostname',process.env.HOST||'127.0.0.1','--port',String(port)],{stdio:'inherit'});
if(run.error)throw run.error;process.exit(run.status??1);
