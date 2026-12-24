import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {occurrences,zonedISO,zonedInput,findSlots,conflicts,defaultSettings} from '../work/tests/tempo-types.mjs';
import {exportCalendar} from '../work/tests/calendar-export.mjs';
import {simpleAssistant} from '../work/tests/assistant.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const item=(date,extra={})=>({id:'a',calendarId:'personal',version:1,kind:'event',title:'Yoga',category:'sport',start:zonedISO(date,'Europe/Paris'),end:new Date(new Date(zonedISO(date,'Europe/Paris')).getTime()+3600000).toISOString(),due:null,duration:60,priority:'normal',status:'todo',location:'',notes:'',reminder:15,repeat:'none',repeatUntil:null,timezone:'Europe/Paris',flexible:false,participants:[],...extra});
test('Paris conserve l’heure locale avant et après le changement d’heure',()=>{
 const series=item('2026-03-27T09:00',{repeat:'daily'});
 const list=occurrences([series],new Date('2026-03-27'),new Date('2026-04-01'));
 assert.equal(list.length,5);assert.ok(list.every(i=>zonedInput(i.start,'Europe/Paris').endsWith('09:00')));
 assert.equal(list[0].start,'2026-03-27T08:00:00.000Z');assert.equal(list[2].start,'2026-03-29T07:00:00.000Z');
});
test('une heure inexistante est refusée et omise dans une série sans casser le calendrier',()=>{
 assert.throws(()=>zonedISO('2026-03-29T02:30','Europe/Paris'));
 const list=occurrences([item('2026-03-28T02:30',{repeat:'daily'})],new Date('2026-03-28'),new Date('2026-03-31'));
 assert.deepEqual(list.map(i=>zonedInput(i.start,'Europe/Paris').slice(0,10)),['2026-03-28','2026-03-30']);
});
test('une récurrence mensuelle garde son jour de référence après février',()=>{
 const list=occurrences([item('2026-01-31T10:00',{repeat:'monthly'})],new Date('2026-01-01'),new Date('2026-04-01'));
 assert.deepEqual(list.map(i=>zonedInput(i.start,'Europe/Paris').slice(0,10)),['2026-01-31','2026-02-28','2026-03-31']);
});
test('les exceptions, la date de fin et les événements qui se touchent sont respectés',()=>{
 const series=item('2026-10-01T10:00',{repeat:'daily',repeatUntil:'2026-10-03',exceptions:[zonedISO('2026-10-02T10:00','Europe/Paris')]});
 assert.equal(occurrences([series],new Date('2026-10-01'),new Date('2026-10-10')).length,2);
 assert.equal(conflicts(item('2026-10-01T11:00',{id:'b'}),[series]).length,0);
 assert.equal(conflicts(item('2026-10-01T10:30',{id:'b'}),[series]).length,1);
});
test('les anciennes séries restent visibles sans recalculer toutes les années',()=>{
 const list=occurrences([item('2000-01-01T10:00',{repeat:'daily'})],new Date('2026-10-01'),new Date('2026-10-03'));
 assert.equal(list.length,2);
});
test('la recherche évite les conflits, les week-ends et les horaires hors journée',()=>{
 const slots=findSlots([item('2026-10-02T09:00')],60,new Date('2026-10-02T06:00Z'),4,defaultSettings);
 assert.equal(zonedInput(slots[0],'Europe/Paris'),'2026-10-02T10:00');
 assert.equal(zonedInput(slots[1],'Europe/Paris'),'2026-10-05T09:00');
});
test('le mode simple prépare une création française sans enregistrer et clarifie un horaire manquant',()=>{
 const answer=simpleAssistant('Ajoute dentiste demain à 15h pendant 45 minutes',[],defaultSettings,'personal',undefined,new Date('2026-10-01T08:00Z'));
 assert.equal(answer.mode,'simple');assert.equal(answer.proposals[0].item.title,'dentiste');assert.equal(answer.proposals[0].item.duration,45);assert.equal(answer.proposals[0].item.category,'sante');assert.equal(zonedInput(answer.proposals[0].item.start,'Europe/Paris'),'2026-10-02T15:00');
 assert.equal(simpleAssistant('Ajoute dentiste demain',[],defaultSettings,'personal').proposals.length,0);
});
test('une suppression ambiguë ne produit aucune mutation',()=>{
 const answer=simpleAssistant('Supprime Yoga',[item('2026-10-01T10:00'),item('2026-10-02T10:00',{id:'b'})],defaultSettings,'personal');
 assert.equal(answer.proposals.length,0);
});

test('l’export conserve le fuseau, les exceptions, les rappels et protège les retours à la ligne',()=>{
 const ics=exportCalendar([item('2026-10-01T09:00',{repeat:'daily',exceptions:[zonedISO('2026-10-02T09:00','Europe/Paris')],title:'Réunion\nDESCRIPTION:injection'})]);
 assert.ok(ics.includes('DTSTART;TZID=Europe/Paris:20261001T090000'));assert.ok(ics.includes('EXDATE;TZID=Europe/Paris:20261002T090000'));assert.ok(ics.includes('TRIGGER:-PT15M'));assert.ok(!ics.includes('\r\nDESCRIPTION:injection'));
});

test('les conflits incluent les futures occurrences de la série créée',()=>{
 assert.equal(conflicts(item('2026-10-01T10:00',{repeat:'daily'}),[item('2026-10-03T10:30',{id:'future'})]).length,1);
});
