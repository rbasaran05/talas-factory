import {buildSync} from 'esbuild';
buildSync({entryPoints:['lib/cam-simulation.worker.ts'],outfile:'public/workers/cam-simulation.js',bundle:true,platform:'browser',format:'iife',target:'es2020'});
