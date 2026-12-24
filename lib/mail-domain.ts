export const documentCategories={impots:'Impôts',assurance:'Assurance',sante:'Santé',logement:'Logement',energie:'Énergie',telecom:'Télécommunications',automobile:'Automobile',public:'Organismes publics',contrats:'Contrats',factures:'Factures',banque:'Banque',paiements:'Paiements',remboursements:'Remboursements',abonnements:'Abonnements',achats:'Achats',echeanciers:'Échéanciers',ecole:'École',famille:'Famille',activites:'Activités des enfants'} as const;
export type DocumentCategory=keyof typeof documentCategories;
export type FamilyTopic='ecole'|'famille'|'activites';
export function documentGroup(category:DocumentCategory){return ['ecole','famille','activites'].includes(category)?'famille' as const:['factures','banque','paiements','remboursements','abonnements','achats','echeanciers'].includes(category)?'finances' as const:'administratif' as const;}
export function familyTopicsForDocument(doc:Partial<MailDocument>):FamilyTopic[]{return doc.familyTopics??familyTopicsFor(normalise([doc.subject,doc.sender,doc.body,doc.extractedText,...(doc.files||[]).map(f=>f.name)].filter(Boolean).join(' ')));}
export function isFamilyDocument(doc:Pick<MailDocument,'category'|'familyTopics'>&Partial<MailDocument>){return documentGroup(doc.category)==='famille'||familyTopicsForDocument(doc).length>0;}

export type MailDocument={id:string;mailboxId:string;messageId:string;received:string;subject:string;sender:string;body:string;group:'administratif'|'finances'|'famille';familyTopics?:FamilyTopic[];category:DocumentCategory;kind:string;amountCents:number|null;due:string|null;invoiceNumber:string|null;action:boolean;done:boolean;method:'rules';extractedText?:string;extraction?:{hash:string;status:'text'|'ocr_required'|'ocr'|'unsupported'|'error'|'limit';text:string}[];files:{hash:string;name:string;size:number;mime:string}[]};
export const normalise=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function requestsPrivateDocuments(message:string){
 const text=normalise(message).replaceAll('’',"'").trim();
 // An agenda mentioning a school, a bill or a document does not authorize a private lookup.
 if(/\b(?:sans\s+|evite de\s+|ne\s+|n')(?:(?:les?|mes?|mon|ma|y)\s+)?(?:lire|lis|consulter|consulte|chercher|cherche|rechercher|recherche|retrouver|retrouve|ouvrir|ouvre|acceder|accede|parcourir|parcours)\b/.test(text))return false;
 // Require the lookup itself to be the request, with a document as its direct object.
 const request=text.replace(/^(?:(?:hi|hello|hey)[,\s]+)?(?:mio[,:]?\s+)?(?:(?:can|could|would) you\s+)?(?:please\s+)?/,'');
 const action=request.match(/^(?:show(?: me)?|list|display|find|look (?:up|for)|search(?: for| through| in)?|check(?: for)?|read|open|retrieve|summari[sz]e|sync(?:hroni[sz]e)?|fetch|what(?:'s| is) the total (?:of|for)|what|which|how many|how much (?:are|were)|do i have|did i receive|have i received)\s+/);
 if(action){
  const object=request.slice(action[0].length);
  if(/\b(?:not|never|without|avoid|exclude|except|skip|no|don't|dont|can't|cannot|shouldn't|wouldn't)\b/.test(text))return false;
  if(/\b(?:calendar|agenda|meetings?|appointments?|tasks?|reminders?|events?|schedule|to[ -]?do|settings?|address(?:es)?|templates?|drafts?|examples?|samples?|required)\b/.test(object))return false;
  if(/^(?:what|which|how many)\s+$/.test(action[0])&&!/\b(?:do i have|did i receive|have i received|in my inbox)\b/.test(object))return false;
  if(/^(?:all\s+)?(?:(?:my|the|any|a|an)\s+)?(?:(?:new|latest|last|recent|most recent|imported|saved|school|family|electricity|energy|insurance|bank|rent|orange|edf|administrative)\s+){0,3}(?:documents?|invoices?|bills?|(?:e-?)?mails?|inbox|attachments?|receipts?|statements?|certificates?)\b/.test(object))return true;
 }
 const mentionsDocument=/\b(?:documents?|(?:e-?)?mails?|courriels?|messageries?|messages?|factures?|attestations?|justificatifs?|quittances?|releves?|pieces jointes?|boite de reception)\b/.test(text);
 const asksToRead=/\b(?:retrouve|recherche|cherche|affiche|consulte|lis|liste|montre|quels?|quelles?|combien|derniers?|dernieres?|nouveaux|nouvelles|recus?|recues?)\b/.test(text);
 const listsDocuments=/^(?:mio[,:]?\s+)?(?:les|mes|mon|ma|le|la)\s+(?:(?:derniers?|dernieres?|nouveaux|nouvelles)\s+)?(?:documents?|(?:e-?)?mails?|courriels?|factures?|attestations?|justificatifs?|quittances?|releves?)\b/.test(text);
 const asksAboutSchoolMessage=/\b(?:ecole|creche|college|lycee|cantine|enseignante?)\b/.test(text)&&/\b(?:recu|envoye|ecrit|transmis)\b/.test(text);
 return (mentionsDocument&&(asksToRead||listsDocuments))||asksAboutSchoolMessage;
}
export function htmlText(html:string){return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();}
const rules:[DocumentCategory,RegExp][]=[['impots',/impots|fiscale?|dgfip|declaration de revenus/],['assurance',/assurance|assureur/],['sante',/ameli|mutuelle|securite sociale|ordonnance/],['logement',/quittance|loyer|logement|bail |syndic/],['energie',/\bedf\b|engie|electricite|energie|facture d.eau/],['telecom',/orange|sfr|bouygues|free mobile|telecommunication/],['automobile',/carte grise|automobile|controle technique/],['public',/prefecture|mairie|service.public|administration/],['banque',/releve bancaire|banque|bancaire/],['remboursements',/remboursement/],['echeanciers',/echeancier/],['abonnements',/abonnement/],['contrats',/contrat|a signer|signature/],['paiements',/recu|confirmation de paiement|prelevement|justificatif de paiement/],['factures',/facture|invoice/],['achats',/commande|achat/]];
function familyTopicsFor(text:string):FamilyTopic[]{
 const topics:FamilyTopic[]=[];
 if(/\b(?:ecole|scolaire|college|lycee|enseignant|enseignante|cantine|periscolaire|pronote|ecoledirecte)\b|parents.?professeurs|parents d.eleves|reunion (?:des )?parents/.test(text))topics.push('ecole');
 if(/\b(?:enfant|enfants|junior|juniors|cadet|cadets|poussin|poussins|adolescent)\b/.test(text)&&/\b(?:club|entrainement|sport|football|danse|natation|judo|musique|stage|cours)\b/.test(text)&&/inscription|entrainement|seance|planning|convocation|cours|horaire/.test(text))topics.push('activites');
 if(/creche|assistante? maternelle?|garde alternee|autorisation parentale|allocations? familiales|quotient familial|reunion de famille/.test(text))topics.push('famille');
 return topics;
}
/** Deadlines need an explicit year. An event date is not a payment/response deadline. */
export function explicitMailDeadline(body:string){
 const text=normalise(body),months=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
 const pattern=/(?:echeance(?: de paiement)?|avant le|au plus tard le|date limite(?: de reponse)?|reponse attendue (?:avant|pour)|a retourner (?:avant|pour|le)|a rendre (?:avant|pour|le))[^\d\n]{0,30}(\d{1,2})(?:er)?(?:[/.](\d{1,2})[/.]|\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+)(\d{4})\b/g;
 const dates=new Set<string>();
 for(const match of text.matchAll(pattern)){const month=match[2]?Number(match[2]):months.indexOf(match[3])+1;const iso=`${match[4]}-${String(month).padStart(2,'0')}-${match[1].padStart(2,'0')}`;const date=new Date(iso+'T12:00:00Z');if(!Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===iso)dates.add(iso);}
 return dates.size===1?[...dates][0]:null;
}
export function classifyMail(subject:string,sender:string,body:string,filenames:string[]=[]){
 const text=normalise([subject,sender,body,...filenames].join(' '));
 const familyTopics=familyTopicsFor(text),title=normalise(subject+' '+filenames.join(' '));
 if(/code de connexion|verification code/.test(text))return null;
 const transaction=/(facture|attestation|quittance|releve bancaire|contrat)/.test(title);
 const familyNotice=familyTopics.length>0&&/reunion|sortie scolaire|autorisation|inscription|convocation|entrainement|a retourner|date limite/.test(title);
 if(/offre promotionnelle|code promo|soldes|reduction de \d/.test(text)&&!transaction)return null;
 if(/desabonn|unsubscribe|newsletter/.test(text)&&!transaction&&!familyNotice)return null;
 const existing=rules.find(([,r])=>r.test(text))?.[0];
 const financial=!!existing&&(/facture|quittance|attestation|assurance|releve bancaire|paiement|prelevement/.test(text)||['impots','banque','remboursements','echeanciers'].includes(existing));
 const category=familyTopics.length&&!financial?familyTopics[0]:existing||familyTopics[0];if(!category)return null;
 const kind=/facture|invoice/.test(text)?'Facture':/attestation/.test(text)?'Attestation':/quittance/.test(text)?'Quittance':/contrat/.test(text)?'Contrat':/releve/.test(text)?'Relevé':'Document';
 const match=body.match(/(?:montant|total|somme|a payer|à payer)[^\d\n]{0,25}([\d][\d .\u00a0\u202f]*(?:,\d{2}|\.\d{2}))\s*(?:€|EUR|euros)/i)||body.match(/\b(\d+(?:[ .\u00a0\u202f]\d{3})*(?:,\d{2}|\.\d{2}))\s*(?:€|EUR|euros)/i);
 let amountCents:null|number=null;if(match){const s=match[1].replace(/[ \u00a0\u202f]/g,'');const n=Number(s.includes(',')?s.replace(/\./g,'').replace(',','.'):s);if(Number.isFinite(n)&&n>=0&&n<10000000)amountCents=Math.round(n*100);}
 const due=explicitMailDeadline(body);
 const invoiceNumber=body.match(/facture\s*(?:n[°o]|numero|numéro|#)\s*[:.]?\s*([\w/-]{3,60})/i)?.[1]||null;
 const action=!!due||/a signer|à signer|a regler|à régler|paiement attendu|renouvellement|autorisation.*(?:retourner|rendre|signer)|reponse attendue|réponse attendue|inscription.*avant/.test(body.toLowerCase());
 const group=documentGroup(category);
 return {category,group,familyTopics,kind,amountCents,due,invoiceNumber,action,done:false,method:'rules' as const};
}
export async function sha256(bytes:BufferSource){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
export function searchDocuments(docs:MailDocument[],query:string){const tokens=normalise(query).split(/[^a-z0-9]+/).filter(x=>x.length>2&&!['retrouve','montre','toutes','tous','mes','les','des','une','mon','derniere','dernier','documents'].includes(x));return docs.filter(d=>tokens.every(t=>normalise([d.subject,d.sender,d.body,d.extractedText||'',d.kind,documentCategories[d.category],...familyTopicsForDocument(d).map(t=>documentCategories[t]),...d.files.map(f=>f.name)].join(' ')).includes(t.replace(/factures/,'facture'))));}
export function documentQuestion(docs:MailDocument[],query:string,now=new Date(),timezone='Europe/Paris'){
 const text=normalise(query).replace(/\bfamill?ia(?:le?s?|ux)\b/g,'familial').replace(/\badministratives?\b/g,'administratif');let found=docs;
 const school=/\b(?:ecole|ecoles|scolaire|scolaires|college|lycee)\b/.test(text),family=/\b(?:famille|familial|familiaux|enfants|enfant)\b/.test(text),activities=/\b(?:activite|activites|extrascolaire|extrascolaires)\b/.test(text);
 if(school)found=found.filter(d=>d.category==='ecole'||familyTopicsForDocument(d).includes('ecole'));
 if(activities)found=found.filter(d=>d.category==='activites'||familyTopicsForDocument(d).includes('activites'));
 const administrative=/administratif/.test(text);
 if(family&&administrative)found=found.filter(d=>isFamilyDocument(d)||d.group==='administratif');
 else if(family)found=found.filter(isFamilyDocument);
 else if(administrative)found=found.filter(d=>d.group==='administratif');

 const day=(value:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
 if(/aujourd|ce matin/.test(text))found=found.filter(d=>day(d.received)===day(now.toISOString()));
 else if(/nouve|recent/.test(text))found=found.filter(d=>new Date(d.received).getTime()>=now.getTime()-7*86400000);
 if(/facture/.test(text))found=found.filter(d=>d.kind==='Facture');

 if(/cette semaine/.test(text)){const start=new Date(now);start.setUTCHours(0,0,0,0);start.setUTCDate(start.getUTCDate()-((start.getUTCDay()+6)%7));found=found.filter(d=>new Date(d.received)>=start);}
 if(/ce mois/.test(text))found=found.filter(d=>d.received.slice(0,7)===now.toISOString().slice(0,7));
 if(/mois dernier/.test(text)){const start=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1));found=found.filter(d=>d.received.slice(0,7)===start.toISOString().slice(0,7));}
 if(/depuis janvier/.test(text))found=found.filter(d=>new Date(d.received)>=new Date(Date.UTC(now.getUTCFullYear(),0,1)));
 const amount=text.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)/);if(amount)found=found.filter(d=>d.amountCents===Math.round(Number(amount[1].replace(',','.'))*100));
 const remainder=text.replace(/aujourd.hui|ce matin|cette semaine|ce mois(?:-ci)?|mois dernier|depuis janvier|\d+(?:[.,]\d{1,2})?\s*(?:€|euros?)/g,' ').split(/[^a-z0-9]+/).filter(t=>t.length>2&&!['pour','avec','ecole','ecoles','scolaire','scolaires','college','lycee','famille','familial','familiaux','enfant','enfants','activite','activites','extrascolaire','extrascolaires','concernent','reception','courriel','courriels','bonjour','mio','bonjour','verifie','cherche','chercher','nouveau','nouveaux','nouvelle','nouvelles','recent','recents','dernieres','derniers','important','importants','concernant','mails','mail','email','emails','moi','recu','retrouve','montre','toutes','tous','mes','les','des','une','mon','derniere','dernier','facture','factures','documents','document','administratifs','administratif','quels','quelles','recus','recu','recue','recues','cette','semaine','est','que','jai','ai','combien','paye','montant','depuis','toutes','assurance','mois','electricite'].includes(t));
 if(/assurance/.test(text))found=found.filter(d=>d.category==='assurance');if(/electricite/.test(text))found=found.filter(d=>d.category==='energie');
 found=found.filter(d=>remainder.every(t=>normalise([d.subject,d.sender,d.body,d.extractedText||'',documentCategories[d.category]].join(' ')).includes(t))).sort((a,b)=>b.received.localeCompare(a.received));
 if(/\bderni(?:er|ere)\b/.test(text))found=found.slice(0,1);
 const total=found.reduce((n,d)=>n+(d.amountCents||0),0);return {found,total};
}
