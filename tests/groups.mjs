import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const base='http://127.0.0.1:5173';
async function request(path,body,status=200){const r=await fetch(base+'/api/'+path,{method:body?'POST':'GET',headers:{Cookie:'__sites_local_auth=1','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));return d;}
const state=await request('state');assert.ok(state.local);
const personal=state.calendars.find(calendar=>calendar.id==='personal-'+state.user.id);
assert.ok(personal);
await request('calendars',{action:'invite',calendarId:personal.id},403);
const fixture='test-group-'+crypto.randomUUID(),token=crypto.randomUUID(),owner='test-owner-'+crypto.randomUUID();
const sql=query=>execFileSync(process.execPath,['--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js','d1','execute','DB','--local','--config','dist/server/wrangler.json','--persist-to','.wrangler/state','--command',query],{stdio:'pipe'});
let created;
try{
 created=await request('calendars',{action:'create',name:'TEST groupe à supprimer'});
 await request('calendars',{action:'rename',calendarId:created.id,name:'TEST groupe renommé'});
 assert.equal((await request('state')).calendars.find(c=>c.id===created.id).name,'TEST groupe renommé');
 const invite=await request('calendars',{action:'invite',calendarId:created.id,role:'reader'});
 await request('calendars',{action:'join',token:new URL(invite.url).searchParams.get('invite')},400);
 await request('calendars',{action:'join',token:'invalid'},400);
 // Fixtures belong only to this test in the loopback database.
 sql(`INSERT INTO calendars(id,owner,name,color,shared) VALUES ('${fixture}','${owner}','TEST lecture seule','#5273d8',1); INSERT INTO members(calendar_id,user_id,role) VALUES ('${fixture}','${owner}','owner'); INSERT INTO invitations(token,calendar_id,role,expires_at) VALUES ('${token}','${fixture}','reader','2099-01-01T00:00:00.000Z');`);
 await request('calendars',{action:'join',token});
 const joined=(await request('state')).calendars.find(c=>c.id===fixture);assert.equal(joined.role,'reader');
 await request('calendars',{action:'join',token},400);
 await request('calendars',{action:'rename',calendarId:fixture,name:'Interdit'},403);
 await request('calendars',{action:'invite',calendarId:fixture},403);
 await request('calendars',{action:'member',calendarId:fixture,userId:state.user.id,role:'editor'},403);
 const item={id:crypto.randomUUID(),calendarId:fixture,version:0,kind:'event',title:'Interdit',category:'travail',start:'2031-01-06T10:00:00.000Z',end:'2031-01-06T11:00:00.000Z',due:null,duration:60,priority:'normal',status:'todo',location:'',notes:'',reminder:-1,repeat:'none',repeatUntil:null,timezone:'Europe/Paris',flexible:true,participants:[]};
 await request('items',{item},403);
 console.log('Groupes : création, renommage, invitations uniques, lecture seule et refus d’escalade de droits validés.');
}finally{
 if(created)await request('calendars',{action:'delete',calendarId:created.id});
 sql(`DELETE FROM invitations WHERE calendar_id='${fixture}'; DELETE FROM members WHERE calendar_id='${fixture}'; DELETE FROM calendars WHERE id='${fixture}';`);
}
