import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const output=await mkdtemp(join(tmpdir(),'tymio-simple-'));
await build({entryPoints:['lib/assistant.ts','lib/tempo-types.ts'],outdir:output,bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'}});
const {simpleAssistant,calendarContext}=await import(pathToFileURL(join(output,'assistant.mjs')));
const {defaultSettings,zonedInput}=await import(pathToFileURL(join(output,'tempo-types.mjs')));
const now=new Date('2026-10-17T10:00:00Z');
const ask=(message,context=[],pending=[],items=[])=>simpleAssistant(message,items,defaultSettings,'personal',undefined,now,context,pending);
test('demande polie, date française et durée composée conservent le sens',()=>{const result=ask('Mio, peux-tu ajouter dentiste le 20 octobre à 15h30 pendant 1h30 ?');const item=result.proposals[0].item;assert.equal(item.title,'dentiste');assert.equal(zonedInput(item.start,'Europe/Paris'),'2026-10-20T15:30');assert.equal(item.duration,90);});
test('date ou durée non comprise ne devient pas un rendez-vous aujourd’hui',()=>{for(const message of ['Ajoute dentiste le 45 octobre à 15h','Ajoute dentiste la semaine prochaine à 15h','Ajoute dentiste le 20 à 15h','Ajoute dentiste demain à 15h pendant une heure','Ajoute dentiste le 31 février à 15h','Ajoute dentiste en novembre à 15h','Ajoute dentiste dans deux semaines à 15h','Ajoute dentiste demain à 15h pendant 1h75'])assert.equal(ask(message).proposals.length,0,message);});
test('horaire apporté après une clarification complète la demande initiale',()=>{const first='Ajoute dentiste demain';const answer=ask(first);const result=ask('à 15h',[{role:'user',text:first},{role:'assistant',text:answer.message}]);assert.equal(result.proposals[0].item.title,'dentiste');assert.equal(zonedInput(result.proposals[0].item.start,'Europe/Paris'),'2026-10-18T15:00');});
test('ajuster une proposition conserve son identifiant, sa date et sa durée',()=>{const proposal=ask('Ajoute dentiste le 20 octobre à 15h pendant 45 minutes').proposals;const revised=ask('plutôt 16h',[],proposal).proposals[0].item;assert.equal(revised.id,proposal[0].item.id);assert.equal(revised.duration,45);assert.equal(zonedInput(revised.start,'Europe/Paris'),'2026-10-20T16:00');});
test('une nouvelle demande ne reprend pas une ancienne clarification et une annulation ne mute rien',()=>{const context=[{role:'user',text:'Ajoute dentiste demain'},{role:'assistant',text:'Indiquez un horaire.'}];const result=ask('Ajoute yoga lundi à 10h',context);assert.equal(result.proposals[0].item.title,'yoga');assert.equal(ask('laisse tomber',context,result.proposals).proposals.length,0);assert.equal(ask('à 15h',[...context,{role:'user',text:'annule'},{role:'assistant',text:'D’accord.'}]).proposals.length,0);});
test('déplacer seulement l’heure conserve le jour existant',()=>{const existing={...ask('Ajoute Yoga le 20 octobre à 15h').proposals[0].item,version:1};const result=ask('Déplace Yoga à 16h',[],[],[existing]);assert.equal(zonedInput(result.proposals[0].item.start,'Europe/Paris'),'2026-10-20T16:00');});
test('heures inexistantes et fourchettes incohérentes sont clarifiées',()=>{assert.equal(ask('Ajoute Yoga le 29 mars 2026 à 2h30').proposals.length,0);assert.equal(ask('Ajoute Yoga demain de 17h à 9h').proposals.length,0);assert.equal(ask('Ajoute Yoga demain à 25h').proposals.length,0);});
test('une réunion ne force pas un calendrier professionnel absent',()=>{const personal={id:'personal',name:'Personnel',shared:0,kind:'personal',role:'owner'};assert.equal(calendarContext('Ajoute une réunion demain à 15h',[personal],'personal').calendar.id,'personal');assert.equal(calendarContext('Ajoute dans mon calendrier professionnel demain à 15h',[personal],'personal').calendar,null);});
test('plusieurs calendriers professionnels explicites nécessitent un choix',()=>{const calendars=[{id:'personal',name:'Personnel',shared:0,kind:'personal',role:'owner'},...['Entreprise','Association'].map((name,i)=>({id:'pro'+i,name,kind:'professional',shared:0,role:'owner'}))];assert.equal(calendarContext('Ajoute dans mon calendrier professionnel',calendars,'personal').calendar,null);});

test('une tâche sans date garde une échéance vide et les tâches scolaires sont familiales',()=>{const task=ask('Ajoute une tâche préparer le sac école').proposals[0].item;assert.equal(task.due,null);assert.equal(task.start,null);assert.equal(task.category,'famille');});
test('les disponibilités d’un jour demandé ne débordent pas sur la semaine',()=>{const result=ask('Mes disponibilités le 20 octobre 2026 pendant 1h');assert.match(result.message,/20 oct/);assert.doesNotMatch(result.message,/21 oct/);});

const askEnglish=(message,context=[],pending=[],items=[])=>simpleAssistant(message,items,defaultSettings,'personal',undefined,now,context,pending,'en');
test('English offline examples prepare an unchanged title with the requested time',()=>{
 const result=askEnglish('Mio, please add a workout tomorrow at 18:00.');
 assert.equal(result.proposals[0]?.item.title,'workout');
 assert.equal(zonedInput(result.proposals[0].item.start,'Europe/Paris'),'2026-10-18T18:00');
 assert.match(result.message,/Here’s my suggestion/);
 const task=askEnglish('Add a task to call Alice tomorrow');
 assert.equal(task.proposals[0]?.item.title,'call Alice');
 assert.equal(task.proposals[0]?.item.kind,'task');
 assert.equal(task.proposals[0]?.item.due,'2026-10-18');
});
test('English date clarification and draft adjustment retain context and identity',()=>{
 const message='Add dentist tomorrow',answer=askEnglish(message);
 assert.match(answer.message,/What time/);
 const context=[{role:'user',text:message},{role:'assistant',text:answer.message}];
 const drafted=askEnglish('at 3 pm for 45 minutes',context);
 assert.equal(drafted.proposals[0]?.item.title,'dentist');
 assert.equal(zonedInput(drafted.proposals[0].item.start,'Europe/Paris'),'2026-10-18T15:00');
 assert.equal(drafted.proposals[0].item.duration,45);
 const adjusted=askEnglish('at 16:00',[],drafted.proposals);
 assert.equal(adjusted.proposals[0]?.item.id,drafted.proposals[0].item.id);
 assert.equal(adjusted.proposals[0].item.duration,45);
 assert.equal(askEnglish('never mind',[],adjusted.proposals).proposals.length,0);
});
test('English agenda, explicit dates, free slots and invalid times are handled locally',()=>{
 assert.equal(askEnglish('My schedule tomorrow').message,'No events on that date.');
 assert.match(askEnglish('Find a 30-minute slot on 20 October 2026').message,/20 Oct 2026/);
 const dated=askEnglish('Add Yoga on 20 October 2026 at 15:00 for 30 minutes');
 assert.equal(dated.proposals[0]?.item.title,'Yoga');
 assert.equal(dated.proposals[0]?.item.duration,30);
 assert.equal(zonedInput(dated.proposals[0].item.start,'Europe/Paris'),'2026-10-20T15:00');
 for(const message of ['Add Yoga next week at 10:00','Add Yoga tomorrow at 25:00','Add Yoga tomorrow at 15 pm','Add Yoga on 31 February 2027 at 12:00'])assert.equal(askEnglish(message).proposals.length,0,message);
});
test('English named calendar selection does not default to an unrelated calendar',()=>{
 const personal={id:'personal',name:'Personnel',kind:'personal',role:'owner',shared:0};
 assert.equal(calendarContext('Add Yoga tomorrow at 15:00',[personal],'personal','en').calendar.id,'personal');
 const work=calendarContext('Add a meeting in my work calendar',[personal],'personal','en');
 assert.equal(work.calendar,null);
 assert.match(work.clarification,/No matching professional/);
});

test('spoken times and subjects after the time are retained',()=>{
 for(const message of ['Met moi un rendez vous demain a 7h30 chez la psychologue','Mio, mets-moi un RDV demain à 7 heures 30 chez la psychologue.']){
  const item=ask(message).proposals[0].item;
  assert.equal(zonedInput(item.start,'Europe/Paris'),'2026-10-18T07:30');
  assert.equal(item.title,'Rendez-vous chez la psychologue');
 }
});
test('next appointment ignores tasks, past events, completed events and cancelled occurrences',()=>{
 const event=ask('Ajoute Yoga demain à 15h').proposals[0].item;
 const past=ask('Ajoute Sport le 16 octobre 2026 à 14h').proposals[0].item;
 const series={...past,title:'Cours',repeat:'daily',exceptions:['2026-10-17T12:00:00.000Z']};
 const reply=ask('À quelle heure est mon prochain rendez-vous ?',[],[],[event,past,{...past,repeat:'daily',kind:'task'},{...past,repeat:'daily',status:'done'},series]);
 assert.match(reply.message,/18 octobre 2026.*14:00.*Cours/);assert.deepEqual(reply.proposals,[]);
});
