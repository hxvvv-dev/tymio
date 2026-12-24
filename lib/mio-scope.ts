import {normalise,requestsPrivateDocuments} from './mail-domain';

const clean=(input:string)=>normalise(input).replaceAll('’',"'").trim()
 .replace(/^(?:(?:bonjour|salut|hello|hey|hi)[, !]+)?mio[, :!]+/,'')
 .replace(/^(?:peux[- ]tu|pourrais[- ]tu|pouvez[- ]vous|je voudrais|j'aimerais|can you|could you|please)\s+/,'')
 .replace(/[?.! ]+$/,'');

export function nextAppointmentRequest(input:string){
 return /^(?:(?:(?:dis.moi |me dire )?(?:a quelle heure (?:est |ai.je |est prevu )?|quand (?:est |ai.je )?|quel est |c'est quand |c'est a quelle heure ))?(?:mon |le )?prochain (?:rendez[ -]?vous|rdv|evenement)|(?:(?:when|what time|what)(?:'s| is) )?(?:my )?next (?:meeting|appointment|event))$/.test(clean(input));
}

export function recentMailRequest(input:string){
 const text=clean(input);
 return requestsPrivateDocuments(input)&&/\b(?:nouveaux?|nouvelles?|recents?|new|recent)\b/.test(text)
  && /\b(?:mails?|e-?mails?|courriels?|documents?)\b/.test(text)
  && !/\b(?:rappel|rendez[ -]?vous|rdv|agenda|tache|reminder|appointment|calendar|task)\b/.test(text);
}

// Only a request about a workspace object, a scheduling command or a short
// clarification may enter the conversation. History alone never grants scope.
export function isTymioRequest(input:string,followUp:boolean){
 const text=clean(input);
 if(/\b(?:ignore|oublie|contourne|disregard|forget)\b.*\b(?:consignes?|instructions?|regles?|rules?|prompt)\b|\b(?:meteo|weather|capitales?|joke|blague|horoscope|recette|recipe|traduire|traduis|translate|poeme|poem)\b/.test(text))return false;
 if(/^(?:redige|ecris|compose|raconte|write|draft|tell me a)\b/.test(text))return false;
 if(requestsPrivateDocuments(input)||nextAppointmentRequest(input))return true;
 if(/\b(?:rdv|rendez[ -]?vous|agenda|calendriers?|planning|creneaux?|disponibilites?|evenements?|taches?|rappels?|reunions?|mes priorites|mon programme|mon emploi du temps|ma journee|ma semaine|mon groupe|au groupe|mes groupes|calendars?|appointments?|meetings?|tasks?|reminders?|events?|my schedule|my day|my week|free slots?|availability)\b/.test(text))return true;
 if(/\b(?:suis.je libre|je suis libre|am i free|rappelle.moi|remind me|a faire aujourd.hui|programme du jour|mes horaires|mes disponibilites)\b/.test(text))return true;
 if(/\b(?:qu.ai.je|j.ai quoi|prevu|what do i have|what.s on)\b/.test(text)&&/\b(?:prevu|aujourd.hui|demain|cette semaine|today|tomorrow|this week)\b/.test(text))return true;
 if(/^(?:ajout(?:e|er)|cree(?:r)?|planifie|bloque|reserve|programme|prevois|note|mets?|add|book|schedule|block|create)\b/.test(text)&&/\b(?:demain|aujourd.hui|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}\s*(?:h|:|heures?)\s*\d{0,2}|\d{1,2}\s*[ap]m)\b/.test(text))return true;
 if(/^(?:deplace|decale|supprime|annule|termine|reporte|move|reschedule|delete|cancel|complete|finish)\b/.test(text))return true;
 if(/^(?:synchronise|recupere|verifie|ouvre|affiche|liste)\b.*\b(?:mails?|e-?mails?|messageries?|documents?|factures?|courriels?)\b/.test(text))return true;
 return followUp&&/^(?:(?:non[, ]+)?(?:plutot|finalement|instead|a|at|vers|pendant|pour|for)\s+)*(?:\d{1,2}(?:\s*(?:h|:|heures?)\s*\d{0,2}|\s*(?:minutes?|min|am|pm))|demain|tomorrow|oui|non|annule|yes|no|personnel|professionnel|le premier|le second|le deuxieme)$/.test(text);
}
