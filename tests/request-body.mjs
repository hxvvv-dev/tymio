import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'esbuild';

const compiled=await build({
 entryPoints:['lib/request-body.ts'],
 bundle:true,platform:'node',format:'esm',write:false,
 plugins:[{name:'api-error-fixture',setup(builder){
  builder.onResolve({filter:/^@\/lib\/tempo-server$/},()=>({path:'api-error',namespace:'fixture'}));
  builder.onLoad({filter:/.*/,namespace:'fixture'},()=>({
   contents:'export class ApiError extends Error { constructor(status,message){ super(message); this.status=status; } }',
  }));
 }}],
});
const {readLimitedRequestText}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'));

function streamedRequest(chunks,headers={}){
 let index=0,cancelled=false;
 const body=new ReadableStream({
  pull(controller){
   if(index===chunks.length)controller.close();
   else controller.enqueue(chunks[index++]);
  },
  cancel(){cancelled=true;},
 },{highWaterMark:0});
 const request=new Request('https://audit.example/api',{method:'POST',headers,body,duplex:'half'});
 return {request,consumed:()=>index,cancelled:()=>cancelled};
}

test('the request body byte limit cancels a stream before reading the rest',async()=>{
 const fixture=streamedRequest(Array.from({length:5},()=>new Uint8Array(8)));
 await assert.rejects(readLimitedRequestText(fixture.request,16),{status:413});
 assert.equal(fixture.consumed(),3);
 assert.equal(fixture.cancelled(),true);
});

test('a known oversize body is rejected before reading any chunks',async()=>{
 const fixture=streamedRequest([new Uint8Array(24)],{'content-length':'24'});
 await assert.rejects(readLimitedRequestText(fixture.request,16),{status:413});
 assert.equal(fixture.consumed(),0);
});

test('split UTF-8 characters are decoded together and measured in bytes',async()=>{
 const bytes=new TextEncoder().encode('Équipe');
 const fixture=streamedRequest([bytes.slice(0,1),bytes.slice(1)]);
 assert.equal(await readLimitedRequestText(fixture.request,bytes.byteLength),'Équipe');
 const smaller=streamedRequest([bytes]);
 await assert.rejects(readLimitedRequestText(smaller.request,bytes.byteLength-1),{status:413});
});
