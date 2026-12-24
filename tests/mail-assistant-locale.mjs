import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const folder=await mkdtemp(join(tmpdir(),'tymio-documents-en-'));
const fixture=globalThis.tymioMailLocale={reads:0,docs:[
 {id:'invoice',subject:'Facture EDF',sender:'EDF',body:'',received:'2026-10-17T10:00:00Z',kind:'Facture',category:'energie',group:'administratif',files:[],amountCents:2000},
 {id:'letter',subject:'Réunion parents',sender:'École',body:'',received:'2026-10-17T10:00:00Z',kind:'Document',category:'ecole',group:'famille',familyTopics:['ecole'],files:[],amountCents:null}
]};
const modules={
 './mail-server':"export async function requireMail(){};export async function documentsFor(){globalThis.tymioMailLocale.reads++;return globalThis.tymioMailLocale.docs;}",
 './tempo-server':"export class ApiError extends Error{};export function db(){throw new Error('Unexpected database access')}",
 './mail-sync':"export async function syncMailboxPage(){throw new Error('Unexpected mailbox sync')}"
};
await build({entryPoints:['lib/mail-assistant.ts'],outfile:join(folder,'mail.mjs'),bundle:true,platform:'node',format:'esm',plugins:[{name:'fixture',setup(b){b.onResolve({filter:/^\.(\/mail-server|\/tempo-server|\/mail-sync)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:modules[a.path],loader:'js'}));}}]});
const {mailAssistant}=await import(pathToFileURL(join(folder,'mail.mjs')));
test('English lookup finds invoices and school documents while preserving their subjects',async()=>{
 const bills=await mailAssistant('user','Show my invoices','Europe/Paris','en');
 assert.equal(bills.documents.length,1);assert.equal(bills.documents[0].subject,'Facture EDF');
 assert.match(bills.message,/1 document found/);assert.match(bills.message,/17\/10\/2026/);
 const school=await mailAssistant('user','List my school emails','Europe/Paris','en');
 assert.equal(school.documents[0].subject,'Réunion parents');
 const total=await mailAssistant('user','What is the total of my invoices','Europe/Paris','en');
 assert.match(total.message,/€20.00/);
});
test('English calendar requests and refusals do not query private documents',async()=>{
 const before=fixture.reads;
 for(const message of ['Show my calendar and my emails','Don’t read my emails','Find time to read my invoices'])assert.equal(await mailAssistant('user',message,'Europe/Paris','en'),null);
 assert.equal(fixture.reads,before);
});

test('French recent mail searches both groups without claiming to have scanned an unconnected inbox',async()=>{
 const original=fixture.docs;
 try{
  fixture.docs=original.map(doc=>({...doc,received:new Date().toISOString()}));
  const result=await mailAssistant('user','Mes nouveaux mails administratifs ou familiaux');
  assert.equal(result.documents.length,2);
  assert.match(result.message,/7 derniers jours/);
  assert.match(result.message,/déjà récupérés/);
 }finally{fixture.docs=original}
});
