import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
try{process.loadEnvFile('.env.local');}catch{}
const key=process.env.OPENAI_API_KEY;
if(!key){console.log('Aucun secret local à comparer au build.');process.exit(0);}
async function scan(directory){for(const entry of await readdir(directory,{withFileTypes:true})){const path=join(directory,entry.name);if(entry.isDirectory())await scan(path);else{const bytes=await readFile(path);if(bytes.includes(Buffer.from(key)))throw new Error('Secret détecté dans le build : '+path);}}}
await scan('dist');console.log('Vérification : la clé locale est absente du build.');
