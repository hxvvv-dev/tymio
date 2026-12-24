import {nextAppointmentRequest} from './mio-scope';
import {englishCommand} from './assistant-english';
import {assistantText} from './i18n/assistant';
import {intlLocaleFor,type Locale} from './locale';
import {type Item,type Settings,zonedInput,zonedISO,findSlots,occurrences} from './tempo-types';
export type Proposal={operation:'save'|'delete';item:Item};
export type Reply={message:string;proposals:Proposal[];mode:'simple'|'ai';needsClarification?:true};
export type AssistantMessage={role:'user'|'assistant';text:string};

export function calendarItemForModel(item:Item){
 const {id,calendarId,version,kind,title,category,start,end,due,duration,priority,status,reminder,
  repeat,repeatUntil,timezone,flexible,assigneeIds,workType}=item;
 return {id,calendarId,version,kind,title,category,start,end,due,duration,priority,status,reminder,
  repeat,repeatUntil,timezone,flexible,assigneeIds,workType};
}

const fold=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const normalizeCommand=(message:string)=>message.trim().replace(/^(?:bonjour\s+)?mio[,\s:]*/i,'').replace(/^(?:s['’]il te pla[iî]t[, ]+)?(?:peux[- ]tu|pourrais[- ]tu|pourriez[- ]vous|pouvez[- ]vous|je voudrais|j['’]aimerais|je souhaite)\s+/i,'').replace(/^(?:m['’])?(ajouter|créer|creer|prévoir|prevoir|réserver|reserver|déplacer|deplacer|décaler|decaler|supprimer|annuler|terminer|planifier|programmer|bloquer)\b/i,v=>({ajouter:'ajoute',créer:'crée',creer:'cree',prévoir:'prévois',prevoir:'prevois',réserver:'réserve',reserver:'reserve',déplacer:'déplace',deplacer:'deplace',décaler:'décale',decaler:'decale',supprimer:'supprime',annuler:'annule',terminer:'termine',planifier:'planifie',programmer:'programme',bloquer:'bloque'}[v.replace(/^m['’]/,'').toLowerCase()]||v));
const weekdays=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
const months=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
function parseTiming(text:string,timezone:string,now:Date){
 const today=zonedInput(now.toISOString(),timezone).slice(0,10);let date=today,explicitDate=false;
 const iso=text.match(/\b(\d{4}-\d{2}-\d{2})\b/), french=text.match(new RegExp('\\b(\\d{1,2})(?:er)?\\s+('+months.join('|')+')(?:\\s+(\\d{4}))?\\b')),numeric=text.match(/\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}))?\b/);
 const day=new Date(today+'T12:00:00Z');
 if(iso){date=iso[1];explicitDate=true;}
 else if(french||numeric){const m=french||numeric!;const month=french?months.indexOf(m[2])+1:Number(m[2]);let year=Number(m[3]||today.slice(0,4));date=`${year}-${String(month).padStart(2,'0')}-${m[1].padStart(2,'0')}`;if(!m[3]&&date<today)date=`${++year}-${String(month).padStart(2,'0')}-${m[1].padStart(2,'0')}`;explicitDate=true;}
 else if(/apres[- ]demain/.test(text)){day.setUTCDate(day.getUTCDate()+2);explicitDate=true;}
 else if(/\bdemain\b/.test(text)){day.setUTCDate(day.getUTCDate()+1);explicitDate=true;}
 else if(/aujourd.hui|ce soir|ce matin/.test(text))explicitDate=true;
 else {const weekday=weekdays.findIndex(d=>new RegExp('\\b'+d+'\\b').test(text));if(weekday>=0){let offset=(weekday-day.getUTCDay()+7)%7;if(!offset)offset=7;if(/semaine prochaine/.test(text)){offset=(8-day.getUTCDay())%7||7;offset+=(weekday+6)%7;}day.setUTCDate(day.getUTCDate()+offset);explicitDate=true;}else if(/dans\s+\d+\s+jours?/.test(text)){day.setUTCDate(day.getUTCDate()+Number(text.match(/dans\s+(\d+)\s+jours?/)![1]));explicitDate=true;}}
 if(!iso&&!french&&!numeric)date=day.toISOString().slice(0,10);
 const invalidDate=!Number.isFinite(new Date(date+'T12:00:00Z').getTime())||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date;
 const unsupportedDate=/\b(?:hier|avant.hier|apres.demain.*demain|suivant|suivante)\b/.test(text)||/\bdans\s+/.test(text)&&!/\bdans\s+\d+\s+jours?\b|dans (?:mon|le|un|ce|notre) (?:calendrier|agenda|groupe)/.test(text)||!french&&new RegExp('\\b(?:'+months.join('|')+')\\b').test(text);
 const unknownDate=unsupportedDate||!explicitDate&&/\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|semaine|mois|annee|hier|prochain|prochaine|week.end)\b|\ble\s+\d|\bdans\s+|\bce\s+(?:matin|soir)|\b(?:lundi|mardi).*suivant/.test(text);
 const range=text.match(/\bde\s+(\d{1,2})(?:h|:)(\d{2})?\s+a\s+(\d{1,2})(?:h|:)(\d{2})?/);
 const hm=range||text.match(/(?:\ba\s+|\bvers\s+|^)(\d{1,2})(?:h|:)(\d{2})?\b/)||text.match(/(?:\ba\s+|\bvers\s+|^)(\d{1,2})\s*heures?\b/);
 const dm=text.match(/(?:pendant|durant|pour)\s+(\d+)\s*(h(?:eures?)?|min(?:utes?)?)(?:\s*(\d{1,2})(?:\s*min(?:utes?)?)?)?\b/);
 const duration=range?Number(range[3])*60+Number(range[4]||0)-Number(range[1])*60-Number(range[2]||0):dm?Number(dm[1])*(dm[2].startsWith('h')?60:1)+(dm[2].startsWith('h')?Number(dm[3]||0):0):60;
 const time=hm?`${hm[1].padStart(2,'0')}:${hm[2]||'00'}`:null;
 const invalidTime=!!hm&&(Number(hm[1])>23||Number(hm[2]||0)>59)||!!range&&(Number(range[3])>23||Number(range[4]||0)>59)||duration<5||duration>1440||!!dm&&dm[2].startsWith('h')&&Number(dm[3]||0)>59;
 const unknownTime=!hm&&/\ba\s+\d|\bvers\s+\d|\bmatin\b|\bsoir\b|\bapres.midi\b|\bmidi\b|\bminuit\b/.test(text);
 const unknownDuration=!dm&&!range&&/\b(?:pendant|durant)\s+/.test(text);
 return {date,explicitDate,time,duration,hasDuration:!!dm||!!range,error:invalidDate||unknownDate?'Précisez une date complète, par exemple « le 20 octobre 2026 ».':invalidTime||unknownTime||unknownDuration?'Précisez des horaires valides et une durée, par exemple « à 15h pendant 1h30 ».':null};
}
function nextAppointment(items:Item[],now:Date){
 let next:Item|undefined;
 for(const item of items){
  if(item.kind!=='event'||item.status==='done'||!item.start||!item.end)continue;
  const start=new Date(item.start);
  if(next&&start>=new Date(next.start!))continue;
  let candidate:Item|undefined=item;
  if(item.repeat!=='none'){
   // A monthly occurrence can be up to 31 days away; skip cancelled instances.
   let from=new Date(Math.max(now.getTime(),start.getTime()));
   candidate=undefined;
   for(let i=0;i<=(item.exceptions?.length??0)&&!candidate;i++){
    const to=new Date(from.getTime()+35*86400000);
    candidate=occurrences([item],from,to).find(event=>new Date(event.start!)>=now);
    from=to;
   }
  }
  if(candidate&&new Date(candidate.start!)>=now&&(!next||new Date(candidate.start!)<new Date(next.start!)))next=candidate;
 }
 return next;
}

// Move the subject before the time so the standard parser preserves it.
export function spokenAppointment(message:string){
 const command=normalizeCommand(message).replace(/^(?:mets?|ajoute|programme|prevois|prévois)(?:[- ]moi)?\s+(?:un\s+)?(?:rdv|rendez[ -]?vous)\b/i,'Ajoute rendez-vous')
  .replace(/(\d{1,2})\s*(?:heures?|h)\s*(\d{2})\b/i,'$1h$2');
 const match=command.match(/^Ajoute rendez-vous ((?:demain|aujourd.hui|après-demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) (?:[aà]|vers) \d{1,2}(?:h|:| heures?)\d{0,2}) ((?:chez|avec|pour) [^,;?!]+?)[.!]?$/i);
 if(match&&!/\b(?:puis|et ajoute|et mets|ensuite|groupe|calendrier)\b/i.test(match[2]))return 'Ajoute Rendez-vous '+match[2]+' '+match[1].replace(/ a /i,' à ');
 return null;
}

export function simpleAssistant(message:string,items:Item[],settings:Settings,calendarId:string,lastId?:string,now=new Date(),context:AssistantMessage[]=[],pending:Proposal[]=[],locale:Locale='fr'):Reply{
 const reply=(message:string,proposals:Proposal[]=[]):Reply=>({message:assistantText(message,locale),proposals,mode:'simple'});
 const clarify=(message:string):Reply=>({...reply(message),needsClarification:true});
 if(nextAppointmentRequest(message)){
  const next=nextAppointment(items,now);
  if(!next)return reply(locale==='en'?'No upcoming appointments.':'Aucun rendez-vous à venir.');
  const when=new Intl.DateTimeFormat(intlLocaleFor(locale),{timeZone:settings.timezone,dateStyle:'full',timeStyle:'short'}).format(new Date(next.start!));
  return reply((locale==='en'?'Your next appointment is ':'Votre prochain rendez-vous est le ')+when+' — '+next.title+'.');
 }
 message=normalizeCommand(locale==='en'?englishCommand(message):spokenAppointment(message)??message).replace(/^mets?[- ]moi\s+/i,'Ajoute ');let text=fold(message);
 if(/^(?:non|annule|laisse tomber|oublie)[.! ]*$/.test(text))return reply('D’accord, aucune nouvelle proposition.');
 const shortTiming=/^(?:(?:non[, ]+)?(?:plutot|finalement|alors)\s+)?(?:(?:a|vers)\s+)?(?:\d{1,2}(?:h|:)\d{0,2}|demain|apres-demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|le \d|pendant \d)/.test(text);
 if(shortTiming&&pending.length===1&&pending[0].operation==='save'){
  const item={...pending[0].item};if(item.repeat!=='none')return reply('Modifiez cette série depuis sa fiche.');
  const timing=parseTiming(text.replace(/^(?:non[, ]+)?(?:plutot|finalement|alors)\s+/,''),settings.timezone,now);if(timing.error)return clarify(timing.error);
  const date=timing.explicitDate?timing.date:item.start?zonedInput(item.start,settings.timezone).slice(0,10):item.due||timing.date;
  const time=timing.time||(item.start?zonedInput(item.start,settings.timezone).slice(11,16):null);
  item.duration=timing.hasDuration?timing.duration:item.duration;
  try{if(time){item.start=zonedISO(date+'T'+time,settings.timezone);item.end=new Date(new Date(item.start).getTime()+item.duration*60000).toISOString();}else if(item.kind==='task')item.due=date;else return clarify('À quelle heure ?');}catch{return clarify('Cet horaire n’existe pas dans votre fuseau. Choisissez une autre heure.');}
  return reply('Voici la proposition ajustée, à confirmer.',[{operation:'save',item}]);
 }
 if(shortTiming&&!pending.length){const previous=context.slice(-2);if(previous.length===2&&previous[0].role==='user'&&previous[1].role==='assistant'&&/quelle heure|horaire|date complète|durée|precisez|précisez|what time|full date|valid time/i.test(previous[1].text)){const original=normalizeCommand(locale==='en'?englishCommand(previous[0].text):previous[0].text);if(/^(ajoute|cree|prevois|reserve|note|programme|bloque|mets|deplace|decale)\b/.test(fold(original))){message=original+' '+message;text=fold(message);}}}
 const timing=parseTiming(text,settings.timezone,now),{date,time,duration}=timing;
 if(timing.error)return clarify(timing.error);
 const isMutation=/^(ajoute|cree|programme|planifie|bloque|mets|deplace|decale|supprime|annule|termine|reserve|note|prevois)\b/.test(text);
 if(!isMutation&&/programme|planning|qu.ai.je|qu.est.ce|ma journee|mes rendez|prevu/.test(text)){const next=new Date(date+'T12:00:00Z');next.setUTCDate(next.getUTCDate()+1);const list=occurrences(items,new Date(zonedISO(date+'T00:00',settings.timezone)),new Date(zonedISO(next.toISOString().slice(0,10)+'T00:00',settings.timezone)));return reply(list.length?list.map(i=>`${new Date(i.start!).toLocaleTimeString(intlLocaleFor(locale),{timeZone:settings.timezone,hour:'2-digit',minute:'2-digit'})} · ${i.title}`).join('\n'):'Aucun événement à cette date.');}
 if(/creneau|disponib/.test(text)){const from=timing.explicitDate?new Date(Math.max(now.getTime(),new Date(zonedISO(date+'T00:00',settings.timezone)).getTime())):now;const slots=findSlots(items,duration,from,timing.explicitDate?1:7,settings);return reply(slots.length?(locale==='en'?'Here are some free slots\n':'Voici des créneaux libres :\n')+slots.map(s=>new Date(s).toLocaleString(intlLocaleFor(locale),{timeZone:settings.timezone,dateStyle:'medium',timeStyle:'short'})).join('\n'):timing.explicitDate?'Aucun créneau trouvé à cette date dans vos horaires disponibles.':'Aucun créneau trouvé sur les sept prochains jours.');}
 if(/^(decale|deplace|supprime|annule|termine|planifie)/.test(text)){let matches=items.filter(i=>text.includes(fold(i.title)));if(!matches.length&&lastId&&/\b(le|la|il|elle|ce|cette)\b/.test(text))matches=items.filter(i=>i.id===lastId);if(!matches.length&&text.startsWith('planifie'))matches=items.filter(i=>i.kind==='task'&&!i.start&&i.status!=='done');if(matches.length!==1)return clarify('Précisez le titre exact de l’événement ou de la tâche à modifier.');const item={...matches[0]};if(item.repeat!=='none')return reply('Cet élément se répète. Ouvrez sa fiche pour choisir une occurrence ou toute la série.');if(/^(supprime|annule)/.test(text))return reply('Voici la suppression proposée.',[{operation:'delete',item}]);if(text.startsWith('termine')){item.status='done';return reply('Marquer cette tâche comme terminée ?',[{operation:'save',item}]);}if(text.startsWith('planifie')){const slots=findSlots(items.filter(i=>i.id!==item.id),item.duration,now,7,settings).filter(s=>!item.due||zonedInput(s,settings.timezone).slice(0,10)<=item.due!);if(!slots.length)return reply('Aucun créneau disponible avant l’échéance.');item.start=slots[0];item.end=new Date(new Date(slots[0]).getTime()+item.duration*60000).toISOString();return reply('J’ai trouvé ce créneau pour votre tâche.',[{operation:'save',item}]);}if(!time)return clarify('À quelle heure souhaitez-vous le déplacer ?');try{item.start=zonedISO((timing.explicitDate?date:item.start?zonedInput(item.start,settings.timezone).slice(0,10):date)+'T'+time,settings.timezone);}catch{return clarify('Cet horaire n’existe pas dans votre fuseau. Choisissez une autre heure.');}if(timing.hasDuration)item.duration=duration;item.end=new Date(new Date(item.start).getTime()+item.duration*60000).toISOString();return reply('Voici le déplacement proposé.',[{operation:'save',item}]);}
 if(/^(ajoute|cree|prevois|reserve|note|programme|bloque|mets)/.test(text)){const task=/tache|a faire/.test(text);if(!task&&!time)return clarify('Indiquez un horaire. Par exemple : « à 15h pendant 45 minutes ».');const title=message.replace(/^(ajoute|crée|cree|prévois|prevois|réserve|reserve|note|programme|bloque|mets)\s+(une?\s+)?(tâche\s+)?/i,'').split(/\s+(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|aujourd’hui|aujourd'hui|après-demain|le\s+\d|\d{4}-\d{2}-\d{2}|à\s+\d|pendant\s+\d|pour\s+\d|de\s+\d{1,2}h)/i)[0].replace(/[?.!]$/,'').trim();if(!title)return clarify('Quel titre souhaitez-vous donner à cet élément ?');let start:string|null=null;try{start=time?zonedISO(date+'T'+time,settings.timezone):null;}catch{return clarify('Cet horaire n’existe pas dans votre fuseau. Choisissez une autre heure.');}const category=/ecole|scolaire|cantine|enfants?|parents|famille|creche/.test(text)?'famille':/dentiste|medecin|psychologue|sante/.test(text)?'sante':/sport|courir|course|yoga/.test(text)?'sport':/reunion|projet|dossier|client/.test(text)?'travail':'personnel';const item:Item={id:crypto.randomUUID(),calendarId,version:0,kind:task?'task':'event',title,category,start,end:start?new Date(new Date(start).getTime()+duration*60000).toISOString():null,due:task&&timing.explicitDate?date:null,duration,priority:'normal',status:'todo',location:'',notes:'',reminder:15,repeat:'none',repeatUntil:null,timezone:settings.timezone,flexible:task,participants:[]};return reply('Voici ma proposition. Vous pouvez l’appliquer ou la modifier.',[{operation:'save',item}]);}
 return reply('Précisez votre demande, par exemple « Ajoute dentiste demain à 15h », « Mon programme demain » ou « Décale Yoga à 16h ».');
}

export type AssistantCalendar={id:string;name:string;shared:number;role:string;kind?:'personal'|'professional'|'group';members?:{user_id:string;name:string;role:string}[]};
export function calendarContext(message:string,calendars:AssistantCalendar[],selectedId:string,locale:Locale='fr'){
 const text=fold(message),kind=(c:AssistantCalendar)=>c.kind||(c.shared?'group':'personal');
 const named=calendars.filter(c=>c.name.length>2&&new RegExp('(?:^|[^a-z0-9])'+fold(c.name).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:$|[^a-z0-9])').test(text));
 const group=/\bgroupe\b|\bequipe\b|\bgroup calendar\b|\bteam calendar\b|\bplanning\b.*\b(?:pour|de)\b|ajoute\s+\p{L}+\s+au planning/u.test(text);
 const professional=/professional calendar|work calendar|calendrier professionnel|agenda professionnel|professionnellement|dans (?:mon|le) pro\b|horaires? de travail/.test(text);
 let choices=named.length?named:group?calendars.filter(c=>kind(c)==='group'):professional?calendars.filter(c=>kind(c)==='professional'||c.id===selectedId&&kind(c)==='group'):calendars.filter(c=>c.id===selectedId);
 // A selected group is explicit interface context, but a generic personal view is not a professional choice.
 if(!named.length&&(group||professional)){const selected=choices.find(c=>c.id===selectedId);if(selected)choices=[selected];}
 if(choices.length!==1)return {calendar:null,clarification:locale==='en'?(choices.length?`Which calendar would you like to use? ${choices.map(c=>c.name).join(', ')}`:`No matching ${group?'group':professional?'professional':''} calendar is available. Create or join one first.`):(choices.length?`Quel calendrier souhaitez-vous utiliser : ${choices.map(c=>c.name).join(', ')} ?`:`Aucun calendrier ${group?'de groupe':professional?'professionnel':'correspondant'} n’est disponible. Créez-le ou rejoignez-le d’abord.`),assigneeIds:[] as string[]};
 const calendar=choices[0];
 const members=calendar.members||[];
 const namedMembers=members.filter(m=>{const name=fold(m.name||'').trim();return name.length>1&&new RegExp('(?:^|[^a-z])'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:$|[^a-z])').test(text);});
 const ambiguous=namedMembers.some(m=>namedMembers.some(n=>n.user_id!==m.user_id&&fold(n.name||'')===fold(m.name||'')));
 if(ambiguous)return {calendar:null,clarification:assistantText('Plusieurs membres portent ce nom. Précisez le membre depuis le calendrier du groupe.',locale),assigneeIds:[] as string[]};
 const assignedRequest=/ajoute\s+\p{L}+\s+au planning|(?:rendez-vous|horaire|planning)\s+(?:a|pour)\s+\p{L}+/u.test(text)&&!/pour (?:toute?|le groupe|une? |la |demain|aujourd)/.test(text);
 if(kind(calendar)==='group'&&assignedRequest&&!namedMembers.length)return {calendar:null,clarification:assistantText('À quel membre du groupe faut-il attribuer cet événement ? Indiquez son nom exact ou choisissez-le dans le planning.',locale),assigneeIds:[] as string[]};
 return {calendar,clarification:null,assigneeIds:namedMembers.map(m=>m.user_id)};
}
