import {requireMail,documentsFor} from './mail-server';
import {documentQuestion,normalise,requestsPrivateDocuments,type MailDocument} from './mail-domain';
import {db,ApiError} from './tempo-server';
import {syncMailboxPage} from './mail-sync';
export const documentLinks=(documents:MailDocument[])=>documents.slice(0,15).map(d=>({id:d.id,subject:d.subject,received:d.received,files:d.files.map(f=>({name:f.name,url:'/api/mail/file?'+new URLSearchParams({document:d.id,hash:f.hash})}))}));

// Translate query filters only. Keep names and other search terms, and never rewrite stored data.
function englishDocumentQuery(text:string){
 return text
  .replace(/\blast month\b/g,'mois dernier')
  .replace(/\bthis month\b/g,'ce mois')
  .replace(/\bthis week\b/g,'cette semaine')
  .replace(/\b(?:today|this morning)\b/g,'aujourd’hui')
  .replace(/\bsince january\b/g,'depuis janvier')
  .replace(/\b(?:latest|last|most recent)\b/g,'derniere')
  .replace(/\b(?:invoices?|bills?)\b/g,'facture')
  .replace(/\bnew\b/g,'nouveaux')
  .replace(/\bschool\b/g,'ecole')
  .replace(/\bfamily\b/g,'famille')
  .replace(/\b(?:electricity|energy)\b/g,'electricite')
  .replace(/\binsurance\b/g,'assurance')
  .replace(/\badministrative\b/g,'administratif')
  .replace(/€\s*(\d+(?:[.,]\d{1,2})?)/g,'$1 €')
  .replace(/\b(?:show|list|display|find|look|search|through|check|read|open|retrieve|summari[sz]e|sync(?:hroni[sz]e)?|fetch|what|which|how|many|much|are|were|total|did|have|receive|received|from|for|all|the|any|please|can|could|would|you|saved|imported|inbox|(?:e-?)?mails?|attachments?)\b/g,' ');
}

export async function mailAssistant(userId:string,message:string,timezone='Europe/Paris',locale:'fr'|'en'='fr'){
 const en=locale==='en';
 const text=normalise(message).replaceAll('’',"'").replace(en?/^(?:(?:hi|hello|hey)[,\s]+)?(?:mio[,:]?\s+)?(?:(?:can|could|would) you\s+)?(?:please\s+)?/:/^(?:bonjour\s+)?mio[,\s:]*/,'');
 if(en){
  if(!requestsPrivateDocuments(message))return null;
 }else{
  if(/^(ajoute|cree|deplace|supprime|rappelle)\b/.test(text))return null;
  if(!/document|facture|attestation|quittance|combien.*paye|mes.*(?:orange|edf)|(?:ecole|scolaire|cantine|famille|enfants|activites).*(?:recu|message|document)|(?:retrouve|montre|cherche|quels|quelles).*(?:ecole|scolaire|cantine|famille|enfants|activites)|\b(?:mails?|e-?mails?|courriels?)\b/.test(text))return null;
 }
 await requireMail(userId);
 let syncMessage=en?'I searched your imported documents.':'Recherche dans les documents déjà récupérés.';
 const sync=en?/^(?:sync(?:hroni[sz]e)?|fetch)\s+(?:my\s+)?(?:new\s+)?(?:inbox|(?:e-?)?mails?|documents?)\b/.test(text):/synchronis|recupere|verifie.*(?:mail|recu)|(?:ai.je|est.ce).*recu.*(?:nouve|facture|document)|document important aujourd/.test(text);
 if(sync){
  const boxes=(await db().prepare('SELECT id,address FROM mailboxes WHERE user_id=? AND connected=1 AND enabled=1 ORDER BY last_attempt LIMIT 2').bind(userId).all<{id:string;address:string}>()).results;
  if(!boxes.length)syncMessage=en?'No active mailbox is connected. I only searched your imported documents.':'Aucune messagerie active n’est connectée. Je recherche uniquement dans vos documents déjà importés.';
  else {
   const results:string[]=[];const deadline=Date.now()+20000;
   for(const box of boxes){
    if(Date.now()>=deadline){results.push(en?'Continue checking your other mailboxes in Documents.':'La vérification des autres boîtes reste à poursuivre dans Documents.');break;}
    try {
     const result=await syncMailboxPage(userId,box.id,deadline);
     results.push(en
      ? `${box.address} — ${result.added} new document${result.added===1?'':'s'} imported.${result.tooLarge?` Skipped ${result.tooLarge} message${result.tooLarge===1?'':'s'} over 8 MB.`:''}${result.more?' The scan is incomplete. Continue in Documents.':''}`
      : `${box.address} : ${result.added} nouveau(x) document(s) récupéré(s).${result.tooLarge?` ${result.tooLarge} message(s) ignoré(s) au-delà de 8 Mo.`:''}${result.more?' Analyse encore en cours ; poursuivez dans Documents.':''}`);
    }catch(e){
     results.push(en
      ? `${box.address} — I couldn’t sync this mailbox. These results come from previously imported documents.`
      : `${box.address} : ${e instanceof ApiError?e.message:'La récupération est temporairement indisponible.'} Les résultats ci-dessous proviennent des documents déjà enregistrés.`);
    }
   }
   syncMessage=results.join('\n');
  }
 }
 let docs=await documentsFor(userId);
 if(en && /\battachments?\b/.test(text))docs=docs.filter(d=>d.files.length);
 const {found,total}=documentQuestion(docs,en?englishDocumentQuery(text):message,new Date(),timezone);
 const intlLocale=en?'en-GB':'fr-FR';
 const money=(n:number)=>new Intl.NumberFormat(intlLocale,{style:'currency',currency:'EUR'}).format(n/100);
 const period=/\b(?:nouveaux?|nouvelles?|recents?|new|recent)\b/.test(text)&&!/(?:aujourd|ce matin|today|this morning)/.test(text)
  ?(en?'Last 7 days. ':'Sur les 7 derniers jours. '):'';
 const summary=en
  ? `${found.length} document${found.length===1?'':'s'} found in your workspace.`
  : `${found.length} document(s) trouvé(s) dans votre espace.`;
 const matches=found.slice(0,10).map(d=>'• '+d.subject+' — '+new Date(d.received).toLocaleDateString(intlLocale,{timeZone:timezone})+(d.amountCents!==null?' — '+money(d.amountCents):'')).join('\n');
 const showTotal=en?/\b(?:how much|total)\b/.test(text):/combien|total/.test(text);
 const totalNote=en
  ? `Total amounts found — ${money(total)}. Check the original documents. Receiving an invoice does not prove it has been paid.`
  : `Total des montants repérés : ${money(total)}. À vérifier sur les originaux ; la réception d’une facture ne prouve pas son paiement.`;
 const empty=en
  ? 'No imported documents matched your request. An email may still be in a mailbox that has not been fully scanned.'
  : 'Aucun document correspondant parmi les documents récupérés. Cela ne garantit pas l’absence d’un e-mail dans une boîte dont l’analyse est incomplète.';
 return {mode:'simple',proposals:[],openDocuments:true,documentId:found[0]?.id,documents:documentLinks(found),message:syncMessage+'\n'+period+(found.length?summary+'\n'+matches+(showTotal?'\n'+totalNote:''):empty)};
}
