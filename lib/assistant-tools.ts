import {z} from 'zod';
import {documentLinks} from './mail-assistant';
import {documentsFor,requireMail} from './mail-server';
import {syncMailboxPage} from './mail-sync';
import {documentQuestion,requestsPrivateDocuments} from './mail-domain';
import {db,ApiError} from './tempo-server';
import {findSlots,occurrences,zonedInput,zonedISO,type Item,type Settings} from './tempo-types';
import {calendarItemForModel} from './assistant';
export const calendarActionProperties={operation:{type:'string',enum:['create','update','delete']},itemId:{type:['string','null']},calendarId:{type:'string'},kind:{type:'string',enum:['event','task']},title:{type:'string'},category:{type:'string'},startLocal:{type:['string','null'],description:'YYYY-MM-DDTHH:mm dans le fuseau utilisateur'},duration:{type:'integer'},due:{type:['string','null']},priority:{type:'string',enum:['low','normal','high']},notes:{type:['string','null'],description:'Null pour conserver les notes existantes.'},location:{type:['string','null'],description:'Null pour conserver le lieu existant.'},participants:{type:['array','null'],items:{type:'string'},description:'Null pour conserver les participants existants.'},assigneeIds:{type:'array',items:{type:'string'},description:'Identifiants des membres réels du calendrier; vide pour collectif'},workType:{type:'string',enum:['work','client','meeting','travel','training','absence','internal']},reminder:{type:'integer',description:'Minutes avant, -1 pour aucun rappel'},status:{type:'string',enum:['todo','doing','done']},flexible:{type:'boolean'}};
const tool=(name:string,description:string,properties:Record<string,unknown>)=>({type:'function',name,description,strict:true,parameters:{type:'object',properties,required:Object.keys(properties),additionalProperties:false}});
export const assistantTools=[
 tool('prepare_calendar_actions','Préparer des créations, modifications, suppressions d’événements ou tâches, achèvements et rappels. Ne modifie jamais les données : les propositions sont contrôlées puis confirmées dans Tymio.',{message:{type:'string'},actions:{type:'array',items:{type:'object',properties:calendarActionProperties,required:Object.keys(calendarActionProperties),additionalProperties:false}}}),
 tool('search_documents','Rechercher uniquement dans les documents personnels autorisés de la session.',{query:{type:'string'}}),
 tool('get_new_documents','Documents reçus ces sept derniers jours.',{}),
 tool('find_available_slots','Vérifier les créneaux libres parmi les calendriers accessibles, récurrences comprises.',{duration:{type:'integer',minimum:5,maximum:480},days:{type:'integer',minimum:1,maximum:14},startDate:{type:['string','null'],description:'Premier jour recherché YYYY-MM-DD, ou null pour aujourd’hui.'}}),
 tool('get_daily_summary','Consulter les tâches et événements du jour dans le fuseau utilisateur.',{}),
 tool('get_weekly_summary','Consulter les sept prochains jours de calendrier dans le fuseau utilisateur.',{}),
 tool('sync_mailboxes','Uniquement après une demande explicite de synchronisation : traiter une étape dans deux boîtes actives maximum. Signaler s’il reste des pages.',{})
];
export async function runAssistantReadTool(name:string,args:any,context:{userId:string;message:string;items:Item[];settings:Settings}){
 const {userId,message,items,settings}=context;
 if(name==='search_documents'||name==='get_new_documents'){
  if(!requestsPrivateDocuments(message))throw new ApiError(403,'Demandez explicitement à Mio de consulter vos documents ou vos e-mails.');
  await requireMail(userId);if(name==='search_documents'&&(typeof args.query!=='string'||args.query.length>1000))throw new ApiError(400,'Recherche invalide.');
  const all=await documentsFor(userId),documents=name==='get_new_documents'?all.filter(d=>new Date(d.received).getTime()>=Date.now()-7*86400000):documentQuestion(all,args.query,new Date(),settings.timezone).found;
  return {count:documents.length,documents:documents.slice(0,15).map(({id,subject,sender,received,amountCents,due,body,extractedText})=>({id,subject,sender,received,amountCents,due,files:documentLinks(documents.filter(d=>d.id===id))[0]?.files||[],text:(extractedText||body).slice(0,3500)}))};
 }
 if(name==='find_available_slots'){
  if(!Number.isInteger(args.duration)||args.duration<5||args.duration>480||!Number.isInteger(args.days)||args.days<1||args.days>14)throw new ApiError(400,'Durée ou période invalide.');
  let from=new Date();if(args.startDate!=null){const parsed=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(args.startDate);if(!parsed.success)throw new ApiError(400,'Date de recherche invalide.');try{from=new Date(Math.max(from.getTime(),new Date(zonedISO(parsed.data+'T00:00',settings.timezone)).getTime()));}catch{throw new ApiError(400,'Date de recherche invalide.');}}
  return {timezone:settings.timezone,slots:findSlots(items,args.duration,from,args.days,settings),scope:'Calendriers partagés avec vous uniquement ; les autres agendas sont inconnus.'};
 }
 if(name==='get_daily_summary'||name==='get_weekly_summary'){
  const today=zonedInput(new Date().toISOString(),settings.timezone).slice(0,10);const next=new Date(today+'T12:00:00Z');next.setUTCDate(next.getUTCDate()+(name==='get_daily_summary'?1:7));const from=new Date(zonedISO(today+'T00:00',settings.timezone)),until=new Date(zonedISO(next.toISOString().slice(0,10)+'T00:00',settings.timezone));
  const active=items.filter(i=>i.kind==='task'&&i.status!=='done'),endDay=next.toISOString().slice(0,10);
  return {from:from.toISOString(),until:until.toISOString(),timezone:settings.timezone,events:occurrences(items,from,until).filter(i=>i.kind==='event').slice(0,80).map(calendarItemForModel),tasks:active.filter(i=>i.start?new Date(i.start)<until&&new Date(i.end||i.start)>=from:!!i.due&&i.due<endDay).slice(0,40).map(calendarItemForModel),unscheduledTasks:active.filter(i=>!i.start&&!i.due).slice(0,40).map(calendarItemForModel)};
 }
 if(name==='sync_mailboxes'){
  if(!/synchronis|recup[eé]r.*(?:mail|document)|analys.*(?:mail|messager)/i.test(message))throw new ApiError(403,'Demandez explicitement la récupération des nouveaux documents.');
  await requireMail(userId);const boxes=(await db().prepare('SELECT id,address FROM mailboxes WHERE user_id=? AND enabled=1 AND connected=1 ORDER BY last_sync LIMIT 2').bind(userId).all<{id:string;address:string}>()).results;
  const results=[];for(const box of boxes)results.push({address:box.address,...await syncMailboxPage(userId,box.id)});
  return {results,message:boxes.length?'Une étape traitée par boîte. Si more est vrai, poursuivez dans Documents.':'Aucune messagerie connectée.'};
 }
 throw new ApiError(400,'Outil non autorisé.');
}
