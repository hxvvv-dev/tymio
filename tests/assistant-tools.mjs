import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
mkdirSync('work/tests',{recursive:true});
await build({entryPoints:['lib/assistant-tools.ts','lib/tempo-types.ts'],outdir:'work/tests/tools',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'},plugins:[{name:'read-tools-fixtures',setup(b){b.onResolve({filter:/^\.\/(tempo-server|mail-assistant|mail-server|mail-sync)$/},args=>({path:args.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path.endsWith('tempo-server')?`export class ApiError extends Error{constructor(status,message){super(message);this.status=status}}export const db=()=>{throw new Error('Unexpected database call')}`:path.endsWith('mail-assistant')?`export const documentLinks=()=>[]` :path.endsWith('mail-server')?`export const documentsFor=async()=>[];export const requireMail=async()=>{}`:`export const syncMailboxPage=async()=>{throw new Error('Unexpected sync call')}`,loader:'js'}));}}]});
const {runAssistantReadTool,assistantTools}=await import('../work/tests/tools/assistant-tools.mjs');
const {defaultSettings,zonedInput,zonedISO}=await import('../work/tests/tools/tempo-types.mjs');
const today=zonedInput(new Date().toISOString(),'Europe/Paris').slice(0,10),tomorrow=new Date(today+'T12:00Z');tomorrow.setUTCDate(tomorrow.getUTCDate()+1);const next=tomorrow.toISOString().slice(0,10);
const task=(id,extra={})=>({id,kind:'task',status:'todo',start:null,end:null,due:null,...extra});
const context={userId:'fixture',message:'Mon programme',settings:defaultSettings,items:[task('today',{due:today}),task('overdue',{due:'2020-01-01'}),task('future',{due:'2099-01-01'}),task('undated'),task('done',{due:today,status:'done'}),task('scheduled-tomorrow',{start:zonedISO(next+'T10:00','Europe/Paris'),end:zonedISO(next+'T11:00','Europe/Paris')})]};
test('résumé du jour : retards distincts des tâches futures et non planifiées',async()=>{const result=await runAssistantReadTool('get_daily_summary',{},context);assert.deepEqual(result.tasks.map(t=>t.id),['today','overdue']);assert.deepEqual(result.unscheduledTasks.map(t=>t.id),['undated']);assert.deepEqual(result.events,[]);});
test('disponibilités : date explicite appliquée et paramètres invalides refusés',async()=>{const date=new Date('2090-01-02T12:00Z');while([0,6].includes(date.getUTCDay()))date.setUTCDate(date.getUTCDate()+1);const startDate=date.toISOString().slice(0,10);const result=await runAssistantReadTool('find_available_slots',{duration:60,days:1,startDate},{...context,items:[]});assert.ok(result.slots.length);assert.ok(result.slots.every(s=>zonedInput(s,'Europe/Paris').startsWith(startDate)));for(const startDate of ['2026-02-31','nonsense',12])await assert.rejects(()=>runAssistantReadTool('find_available_slots',{duration:60,days:1,startDate},context),e=>e.status===400);});
test('les outils ne synchronisent pas les mails sans demande explicite',async()=>{await assert.rejects(()=>runAssistantReadTool('sync_mailboxes',{},context),e=>e.status===403);await assert.rejects(()=>runAssistantReadTool('send_mail',{},context),e=>e.status===400);});
test('les outils documents exigent une demande de consultation, y compris pour les messages scolaires',async()=>{
 await assert.rejects(()=>runAssistantReadTool('search_documents',{query:'cantine'},context),e=>e.status===403);
 await assert.rejects(()=>runAssistantReadTool('get_new_documents',{}, {...context,message:'Ajoute une sortie à la cantine demain'}),e=>e.status===403);
 await assert.rejects(()=>runAssistantReadTool('get_new_documents',{}, {...context,message:'N’accède pas à mes derniers e-mails'}),e=>e.status===403);
 assert.deepEqual(await runAssistantReadTool('search_documents',{query:'cantine'},{...context,message:'Qu’a écrit l’école ?'}),{count:0,documents:[]});
});
test('les schémas des outils déclarent tous leurs paramètres stricts',()=>{for(const tool of assistantTools){assert.equal(tool.strict,true);assert.deepEqual(tool.parameters.required,Object.keys(tool.parameters.properties));assert.equal(tool.parameters.additionalProperties,false);}});
test('un résumé ne transmet pas les champs détaillés des rendez-vous au fournisseur',async()=>{
 const event={id:'evenement-test',kind:'event',title:'Réunion',start:zonedISO(today+'T10:00','Europe/Paris'),end:zonedISO(today+'T11:00','Europe/Paris'),repeat:'none',notes:'Note confidentielle',location:'Lieu privé',participants:['Personne privée']};
 const result=await runAssistantReadTool('get_daily_summary',{}, {...context,items:[event]});
 assert.equal(result.events[0].title,'Réunion');
 for(const field of ['notes','location','participants'])assert.ok(!(field in result.events[0]));
});
