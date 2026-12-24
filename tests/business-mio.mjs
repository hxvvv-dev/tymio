import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
await build({entryPoints:{domain:'lib/business-domain.ts',mio:'lib/business-mio.ts',route:'app/api/business/mio/route.ts'},outdir:'work/tests/business-mio',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'},plugins:[{name:'fixture',setup(b){
 b.onResolve({filter:/^@\/lib\/tempo-server$/},()=>({path:'server',namespace:'fixture'}));
 b.onResolve({filter:/^@\/lib\/business-server$/},()=>({path:'business',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({loader:'js',contents:path==='business'?`export const readBusinessMioState=async(user,id)=>{if(id!==globalThis.businessMioFixture.company.id)throw Object.assign(new Error('Forbidden'),{status:403});return globalThis.businessMioFixture;}`:`export class ApiError extends Error {constructor(status,message){super(message);this.status=status;}};export async function guard(req,fn){try{if(!globalThis.businessMioUser)throw new ApiError(401,'Non connecté');return Response.json(await fn({userId:globalThis.businessMioUser}));}catch(e){return Response.json({error:e.message},{status:e.status||400});}}`}));
}}]});
const {businessMetrics,permissionsFor,businessLimits}=await import('../work/tests/business-mio/domain.mjs');
const {businessMioReply}=await import('../work/tests/business-mio/mio.mjs');
const {POST}=await import('../work/tests/business-mio/route.mjs');
const product=(extras={})=>({id:'p1',sku:'P-01',name:'Carnet bleu',description:'',category:'Papeterie',barcode:'',unit:'unités',purchaseCents:250,saleCents:600,vatBps:2000,minStock:5,maxStock:20,quantity:3,archived:false,version:2,updatedAt:'2026-10-27T10:00:00Z',...extras});
const state=(extras={})=>({user:{id:'alice',name:'Alice'},company:{id:'A',name:'Entreprise A',role:'owner'},companies:[],permissions:permissionsFor('owner'),products:[product()],contacts:[],members:[],invitations:[],movements:[],audit:[],limits:businessLimits,...extras});
test('Mio computes exact low-stock and min/max from authorized real quantities',()=>{
 const r=businessMioReply(state(),'Quels besoins de réapprovisionnement ?',new Date('2026-10-27T12:00:00Z'));
 assert.match(r.facts[0].value,/17 unités/);assert.match(r.message,/Aucun bon de commande/);assert.equal(r.asOf,'2026-10-27T12:00:00.000Z');assert.equal(r.source,'Entreprise A');
 const threshold=businessMioReply(state({products:[product({quantity:5})]}),'Stocks en rupture');assert.equal(threshold.facts.length,1);
 const archived=businessMioReply(state({products:[product({archived:true})]}),'Quels besoins de réapprovisionnement ?');assert.equal(archived.facts.length,0);
});
test('Mio never invents turnover, future cash, margins or completed actions',()=>{
 for(const q of ['Quel chiffre d’affaires ce mois ?','Pourquoi mes ventes baissent ?','Montre la trésorerie sur trois mois','Quels produits ont la meilleure marge ?']){
  const r=businessMioReply(state(),q);assert.equal(r.facts.length,0);assert.match(r.message,/ne peux pas calculer/);
 }
 const r=businessMioReply(state(),'Ajoute 500 unités de P-01');assert.match(r.message,/lecture seule/);assert.equal(r.section,'products');assert.equal(r.facts.length,0);
});
test('Mio respects redacted costs and contact permissions',()=>{
 const employee=state({permissions:permissionsFor('employee'),products:[product({purchaseCents:null})],contacts:[]});
 for(const q of ['Valeur du stock','Mes fournisseurs','Mes clients'])assert.match(businessMioReply(employee,q).message,/ne permet pas/);
 assert(!businessMioReply(employee,'Situation de mon entreprise').facts.some(f=>/valeur|client|fournisseur/i.test(f.label)));
});
test('Monetary aggregation detects unsafe totals rather than rounding',()=>{
 const m=businessMetrics([product({quantity:3,purchaseCents:250})],[]);assert.equal(m.stockValueCents,750);
 const tooLarge=Array.from({length:1000},(_,i)=>product({id:String(i),quantity:1000000,purchaseCents:100000000}));
 const large=businessMetrics(tooLarge,[]);assert.equal(large.stockValueCents,null);assert.equal(large.stockValueUnavailable,'overflow');
 const reply=businessMioReply(state({products:tooLarge}),'Valeur du stock');assert.match(reply.message,/dépasse/);assert.equal(reply.facts.length,0);
});
test('Business Mio endpoint requires session, same origin and exact tenant scope',async()=>{
 globalThis.businessMioFixture=state();globalThis.businessMioUser='alice';
 const request=(body,origin='https://tymio.test')=>POST(new Request('https://tymio.test/api/business/mio',{method:'POST',headers:origin?{origin}:{},body:JSON.stringify(body)}));
 assert.equal((await request({companyId:'A',message:'Bilan'})).status,200);
 assert.equal((await request({companyId:'B',message:'Bilan'})).status,403);
 assert.equal((await request({companyId:'A',message:'Bilan',userId:'bob'})).status,400);
 for(const origin of [null,'null','https://evil.test'])assert.equal((await request({companyId:'A',message:'Bilan'},origin)).status,403);
 assert.equal((await request({companyId:'A',message:'x'.repeat(6000)})).status,413);
 globalThis.businessMioUser=null;assert.equal((await request({companyId:'A',message:'Bilan'})).status,401);
});

test('Mio bounds streamed input by bytes and cancels oversized bodies before reading them fully',async()=>{
 globalThis.businessMioFixture=state();globalThis.businessMioUser='alice';
 let cancelled=false,pulls=0;
 const body=new ReadableStream({pull(controller){pulls++;controller.enqueue(new Uint8Array(4096).fill(120));},cancel(){cancelled=true;}});
 const reply=await POST(new Request('https://tymio.test/api/business/mio',{method:'POST',headers:{origin:'https://tymio.test'},body,duplex:'half'}));
 assert.equal(reply.status,413);assert.equal(cancelled,true);assert(pulls<=3,'The endpoint must not consume the entire oversized stream');
 const unicode=await POST(new Request('https://tymio.test/api/business/mio',{method:'POST',headers:{origin:'https://tymio.test'},body:JSON.stringify({companyId:'A',message:'€'.repeat(1800)})}));
 assert.equal(unicode.status,413,'UTF-8 bytes, not JavaScript character count, enforce the limit');
 const malformed=await POST(new Request('https://tymio.test/api/business/mio',{method:'POST',headers:{origin:'https://tymio.test'},body:new Uint8Array([123,34,255,34,58,49,125])}));
 assert.equal(malformed.status,400);
});

test('English Mio suggestions use authorised stock levels, EUR values and original product names',()=>{
 const company=state({products:[product({unit:'boxes'}),product({sku:'OLD',archived:true})]});
 const ask=question=>businessMioReply(company,question,new Date('2026-10-27T12:00:00Z'),'en');
 const summary=ask('Summarise my business activity');
 assert.equal(summary.section,'dashboard');
 assert.match(summary.message,/Entreprise A has 1 active product, with 1 at or below/);
 assert.equal(summary.facts.find(f=>f.label.includes('stock value')).value,'€7.50 excl. VAT');
 const low=ask('Which products are low on stock?');
 assert.equal(low.linkLabel,'View products');
 assert.deepEqual(low.facts,[{label:'P-01 · Carnet bleu',value:'3 boxes · minimum 5'}]);
 const reorder=ask('What do I need to reorder?');
 assert.equal(reorder.section,'products');
 assert.match(reorder.message,/No purchase order has been created or sent/);
 assert.match(reorder.facts[0].value,/Reorder 17 boxes/);
 assert.match(ask('What’s my inventory worth?').message,/€7.50 excluding VAT/);
 assert.equal(ask('Show P-01').linkLabel,'View these products');
});

test('English answers enforce contact and cost permissions and keep Mio read-only',()=>{
 const employee=state({permissions:permissionsFor('employee'),products:[product({purchaseCents:null})]});
 const ask=question=>businessMioReply(employee,question,undefined,'en');
 for(const question of ['Stock value','List my suppliers','List customers']){
  const answer=ask(question);
  assert.match(answer.message,/Your role does not allow/);
  assert.equal(answer.facts.length,0);
 }
 assert.deepEqual(ask('Summarise my business activity').facts,[{label:'Products at or below minimum stock',value:'1'}]);
 assert.match(ask('Add a new product').message,/read-only/);
 assert.match(ask('What is my revenue?').message,/can’t calculate/);
 const contacts=state({contacts:[{kind:'customer',name:'Étoile',email:'',phone:'',archived:false}]});
 assert.deepEqual(businessMioReply(contacts,'Customers',undefined,'en').facts,[{label:'Étoile',value:'Contact details missing'}]);
});

test('Business Mio follows the chosen language even when the question is in the other language',async()=>{
 globalThis.businessMioFixture=state();globalThis.businessMioUser='alice';
 try{
  const request=async (path,question)=>POST(new Request('https://tymio.test/api/business/mio'+path,{
   method:'POST',headers:{origin:'https://tymio.test',cookie:'tymio-language=en'},body:JSON.stringify({companyId:'A',message:question})
  }));
  const english=await request('','Valeur du stock');
  assert.equal(english.status,200);assert.match((await english.json()).message,/€7.50 excluding VAT/);
  const french=await request('?lang=fr','What do I need to reorder?');
  assert.equal(french.status,200);assert.match((await french.json()).message,/Aucun bon de commande/);
 }finally{globalThis.businessMioUser=null;}
});
