import assert from 'node:assert/strict';
const base='http://127.0.0.1:5173';
async function request(path,body,{auth=true,method='POST',status=200,origin}={}){
 const r=await fetch(base+'/api/'+path,{method,headers:{...(auth?{Cookie:'__sites_local_auth=1'}:{}),...(body?{'Content-Type':'application/json'}:{}),...(origin?{Origin:origin}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const raw=await r.text();let value;try{value=JSON.parse(raw);}catch{value={error:raw};}assert.equal(r.status,status,JSON.stringify(value));return value;
}
const state=await request('state',null,{method:'GET'});
assert.equal(state.local,true,'Les tests ne doivent cibler que la prévisualisation locale.');
await request('state',null,{method:'GET',auth:false,status:401});
await request('items',{}, {auth:false,status:401});
await request('items',{}, {origin:'https://invalid.example',status:403});
const marker='TEST TEMPO '+Date.now();
const calendarId=state.calendars.find(c=>!c.shared&&c.role==='owner').id;
const item={id:crypto.randomUUID(),calendarId,version:0,kind:'event',title:marker,category:'travail',start:'2031-01-06T10:00:00.000Z',end:'2031-01-06T11:00:00.000Z',due:null,duration:60,priority:'normal',status:'todo',location:'',notes:'Test automatisé',reminder:-1,repeat:'daily',repeatUntil:'2031-01-10',timezone:'Europe/Paris',flexible:false,participants:[]};
let series,detached;
try{
 ({item:series}=await request('items',{item,allowConflict:true}));
 await request('items',{item:{...series,version:0,title:'Version périmée'}},{status:409});
 await request('items',{item:{...series,id:crypto.randomUUID(),version:0,calendarId:'calendar-without-access'}},{status:403});
 await request('items',{item:{...series,id:crypto.randomUUID(),version:0}},{status:409});
 const occurrence='2031-01-07T10:00:00.000Z';
 await request('occurrence',{item:{...series,occurrence,start:'2031-01-08T10:00:00.000Z',end:'2031-01-08T11:00:00.000Z'}},{status:409});
 let check=await request('state',null,{method:'GET'});
 assert.equal(check.items.find(i=>i.id===series.id).exceptions?.length||0,0,'Échec sans disparition de l’occurrence');
 const change=await request('occurrence',{item:{...series,occurrence,start:'2031-01-07T14:00:00.000Z',end:'2031-01-07T15:00:00.000Z'}});detached=change.item;
 check=await request('state',null,{method:'GET'});
 assert.equal(check.items.find(i=>i.id===series.id).exceptions.length,1);assert.ok(check.items.find(i=>i.id===detached.id));
 await request('history',{id:change.historyId});
 check=await request('state',null,{method:'GET'});series=check.items.find(i=>i.id===series.id);
 assert.equal(series.exceptions?.length||0,0);assert.ok(!check.items.find(i=>i.id===detached.id));detached=null;
 const removed=await request('items',{id:series.id,version:series.version},{method:'DELETE'});
 await request('history',{id:removed.historyId});
 check=await request('state',null,{method:'GET'});series=check.items.find(i=>i.id===series.id);assert.ok(series);
 console.log('API : authentification, origine, droits, conflits, versions, occurrence atomique, annulations et persistance validés.');
}finally{
 const check=await request('state',null,{method:'GET'});
 for(const record of check.items.filter(i=>i.title===marker))await request('items',{id:record.id,version:record.version},{method:'DELETE'});
}
