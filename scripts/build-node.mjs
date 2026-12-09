import {spawnSync} from 'node:child_process';
await import('./bundle-cam.mjs');
const run=spawnSync(process.execPath,['node_modules/vinext/dist/cli.js','build'],{stdio:'inherit',env:{...process.env,TALAS_RUNTIME:'node'}});if(run.error)throw run.error;process.exit(run.status??1);
