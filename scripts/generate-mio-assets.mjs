import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
await mkdir('work/mio',{recursive:true});await mkdir('public/mio',{recursive:true});
await build({entryPoints:['components/mio-avatar.tsx'],outfile:'work/mio/avatar.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react/jsx-runtime']});
const {MioAvatar}=await import('../work/mio/avatar.mjs');
for(const state of ['idle','hover','activating','listening','thinking','speaking']){
 const svg=renderToStaticMarkup(createElement(MioAvatar,{state,voiceLevel:state==='listening'?.7:0})).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ');
 await writeFile(`public/mio/${state}.svg`,svg);
}
console.log('Six SVG Mio transparents générés depuis le composant partagé.');
