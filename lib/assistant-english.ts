// Recognise command words and explicit times for the offline calendar parser.
// Keep titles, participant names, notes and the original conversation untouched.
const weekdays:Record<string,string>={sunday:'dimanche',monday:'lundi',tuesday:'mardi',wednesday:'mercredi',thursday:'jeudi',friday:'vendredi',saturday:'samedi'};
const months:Record<string,string>={january:'janvier',february:'février',march:'mars',april:'avril',may:'mai',june:'juin',july:'juillet',august:'août',september:'septembre',october:'octobre',november:'novembre',december:'décembre'};
const operations:Record<string,string>={
 add:'ajoute',create:'ajoute',schedule:'ajoute',book:'ajoute',block:'ajoute',
 move:'déplace',reschedule:'déplace',delete:'supprime',remove:'supprime',cancel:'annule',complete:'termine',finish:'termine'
};

function clockTime(_:string,hour:string,minute:string|undefined,period:string|undefined){
 const h=Number(hour);
 if(period&&(h<1||h>12))return 'à 25:00'; // Rejected by the shared time validator.
 return 'à '+(period?(h%12+(period.toLowerCase()==='pm'?12:0)):h)+':'+(minute||'00');
}
function timing(text:string){
 return text
  .replace(/\b(?:the )?day after tomorrow\b/gi,'après-demain')
  .replace(/\btomorrow\b/gi,'demain').replace(/\btoday\b/gi,'aujourd’hui')
  .replace(/\b(?:on\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/gi,(_,day:string)=>weekdays[day.toLowerCase()])
  .replace(/\b(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\b/gi,(full,n:string,month:string)=>Object.hasOwn(months,month.toLowerCase())?'le '+n+' '+months[month.toLowerCase()]:full)
  .replace(/\b(?:on\s+)?(?=\d{1,2}\/\d{1,2}\b)/gi,'le ')
  .replace(/\bon\s+(?=\d{4}-\d{2}-\d{2}\b)/gi,'')
  .replace(/\b(?:at|to)\s+(noon|midnight)\b/gi,(_,time:string)=>time.toLowerCase()==='noon'?'à 12:00':'à 00:00')
  .replace(/\b(?:at\s+|to\s+|^)(\d{1,2})(?::(\d{2}))?(?:\s*(am|pm))?\b(?![-/:])/gi,clockTime)
  .replace(/\bfor\s+(\d+)\s*[- ]?(hour|hr|h|minute|min)s?\b/gi,(_,n:string,unit:string)=>'pendant '+n+(unit.toLowerCase().startsWith('h')?'h':' minutes'))
  .replace(/\bin\s+(\d+)\s+days?\b/gi,'dans $1 jours');
}

export function englishCommand(input:string){
 let command=input.trim().replace(/^(?:(?:hi|hey)\s+)?mio[,\s:]+/i,'')
  .replace(/^(?:(?:can|could|would) you\s+)?(?:please\s+)?/i,'').replace(/[.!?]+$/,'').trim();
 if(/^(?:no|cancel|never mind|nevermind|forget it)$/i.test(command))return 'laisse tomber';
 // An ambiguous date must never turn into an event for today.
 if(/\b(?:next|last|this)\s+(?:week|weekend|month|year|[a-z]+day)\b|\byesterday\b|\bin\s+(?:\d+|a|an|two)\s+(?:weeks?|months?|hours?)\b/i.test(command))return 'semaine prochaine';
 if(/^(?:(?:show|tell|give)(?: me)? )?(?:my (?:schedule|agenda|calendar|appointments)|what(?:’s|'s| is) (?:on |in )?(?:my )?(?:schedule|calendar|agenda)|what do i have|what have i got)\b/i.test(command)){
  return 'mon programme '+timing(command);
 }
 const slot=command.match(/^(?:find|show|suggest)(?: me)? (?:an? )?(?:(\d+)[ -]?(minutes?|mins?|hours?|hrs?)[ -]?)?(?:(?:available|free|open) )?(?:time )?slots?\b/i);
 if(slot){
  const duration=slot[1]?' pendant '+slot[1]+(slot[2][0].toLowerCase()==='h'?'h':' minutes'):'';
  return 'trouve un créneau'+duration+' '+timing(command.slice(slot[0].length));
 }
 const action=command.match(/^(add|create|schedule|book|block|move|reschedule|delete|remove|cancel|complete|finish)\s+/i);
 if(!action)return timing(command.replace(/^(?:actually[,\s]+|make it |instead )/i,''));
 const verb=operations[action[1].toLowerCase()];
 command=command.slice(action[0].length);
 if(verb==='ajoute')command=command.replace(/^an?\s+/i,'').replace(/^task(?:\s+to|\s*:)?\s+/i,'une tâche ');
 else command=command.replace(/^it\b/i,'le');
 const marker=command.search(/\b(?:(?:the )?day after tomorrow|today|tomorrow|(?:on )?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)|(?:on |in )?\d{1,4}(?:\/|-|\s+(?:days?|january|february|march|april|may|june|july|august|september|october|november|december))|(?:at|to)\s+(?:\d|noon|midnight)|for\s+\d+\s*(?:h|min))/i);
 if(marker<0)return verb+' '+command;
 const title=command.slice(0,marker).trim();
 if(!title||title==='une tâche')return '';
 return verb+' '+title+' '+timing(command.slice(marker));
}
