import {z} from 'zod';
import {zonedISO,type Item,type Settings} from './tempo-types';
import {type AssistantCalendar,type Proposal} from './assistant';

const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value=>{
 const d=new Date(value+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
});
const actionSchema=z.object({
 operation:z.enum(['create','update','delete']),itemId:z.string().min(1).max(160).nullable(),calendarId:z.string().min(1).max(160),
 kind:z.enum(['event','task']),title:z.string().trim().min(1).max(180),category:z.string().max(60),
 startLocal:z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).nullable(),duration:z.number().int().min(5).max(1440),due:date.nullable(),
 priority:z.enum(['low','normal','high']),notes:z.string().max(5000).nullable(),location:z.string().max(300).nullable(),participants:z.array(z.string().max(100)).max(30).nullable(),
 assigneeIds:z.array(z.string().min(1).max(160)).max(100),workType:z.enum(['work','client','meeting','travel','training','absence','internal']),
 reminder:z.number().int().min(-1).max(10080),status:z.enum(['todo','doing','done']),flexible:z.boolean()
});
export class ProposalError extends Error {}
/** Model output is only a draft. Permissions and itemSchema are also checked by the route. */
export function prepareProposals(actions:unknown,items:Item[],pending:Proposal[],calendars:AssistantCalendar[],settings:Settings):Proposal[]{
 if(!Array.isArray(actions)||actions.length>8)throw new ProposalError('La proposition contient trop de changements. Faites une demande plus courte.');
 const touched=new Set<string>();
 return actions.map(raw=>{
  // A delete needs an existing target only: do not parse a fabricated date from the model.
  if(raw?.operation==='delete'){
   const old=items.find(i=>i.id===raw.itemId);if(!old)throw new ProposalError('L’élément à supprimer est introuvable. Précisez son titre.');
   if(old.repeat!=='none')throw new ProposalError('Ouvrez la fiche de cet élément pour choisir une occurrence ou toute la série.');
   if(touched.has(old.id))throw new ProposalError('Plusieurs changements visent le même élément. Précisez le résultat souhaité.');touched.add(old.id);
   return {operation:'delete',item:{...old}};
  }
  const parsed=actionSchema.safeParse(raw);if(!parsed.success)throw new ProposalError('Il manque une information valide dans la proposition. Précisez le titre, la date ou l’horaire.');
  const a=parsed.data,old=a.itemId?items.find(i=>i.id===a.itemId):undefined,draft=a.itemId?pending.find(p=>p.operation==='save'&&p.item.id===a.itemId)?.item:undefined;
  if(a.operation==='create'&&a.itemId)throw new ProposalError('Une création ne peut pas reprendre l’identifiant d’un événement existant.');
  if(a.operation==='update'&&!old&&!draft)throw new ProposalError('Je ne retrouve pas l’élément à modifier. Précisez son titre.');
  const base=draft||old;if(base?.repeat&&base.repeat!=='none')throw new ProposalError('Ouvrez la fiche de cet élément pour choisir une occurrence ou toute la série.');
  if(a.itemId&&touched.has(a.itemId))throw new ProposalError('Plusieurs changements visent le même élément. Précisez le résultat souhaité.');if(a.itemId)touched.add(a.itemId);
  const calendar=calendars.find(c=>c.id===a.calendarId);if(!calendar)throw new ProposalError('Le calendrier proposé n’est pas accessible. Choisissez un de vos calendriers.');
  if(a.assigneeIds.some(id=>!calendar.members?.some(m=>m.user_id===id)))throw new ProposalError('Un membre proposé ne fait pas partie de ce calendrier.');
  if(!settings.categories.some(c=>c.id===a.category))throw new ProposalError('Choisissez une des catégories de votre calendrier.');
  let start:string|null=null;try{start=a.startLocal?zonedISO(a.startLocal,settings.timezone):null;}catch{throw new ProposalError('Cette date ou cette heure n’existe pas. Précisez un autre horaire.');}
  if(a.kind==='event'&&!start)throw new ProposalError('À quelle date et à quelle heure souhaitez-vous ce rendez-vous ?');
  const item:Item={...base,id:base?.id||crypto.randomUUID(),version:old?.version||0,calendarId:a.calendarId,kind:a.kind,title:a.title,category:a.category,start,end:start?new Date(new Date(start).getTime()+a.duration*60000).toISOString():null,due:a.due,duration:a.duration,priority:a.priority,status:a.status,notes:a.notes??base?.notes??'',location:a.location??base?.location??'',participants:a.participants??base?.participants??[],assigneeIds:a.assigneeIds,workType:a.workType,reminder:a.reminder,flexible:a.flexible,repeat:'none',repeatUntil:null,timezone:settings.timezone};
  return {operation:'save',item};
 });
}
