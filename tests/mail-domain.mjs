import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classifyMail,documentQuestion,htmlText,requestsPrivateDocuments} from '../work/tests/mail-domain.mjs';
test('English document access requires an explicit lookup, not a calendar request or refusal',()=>{
 for(const message of ['Show my invoices','Mio, could you please find my latest EDF invoice?', 'List my school emails','Which documents have I received today?', 'Search my imported documents for Orange', 'Montre mes factures']){
  assert.equal(requestsPrivateDocuments(message),true,message);
 }
 for(const message of ['Invoices','My appointment about documents','Find time to read my emails','Show my invoice reminders','Show my calendar and my emails','What documents do I need for school?', 'Show me an invoice template', 'Don’t read my emails', 'Show my invoices without opening my documents', 'Ne lis pas mes factures']){
  assert.equal(requestsPrivateDocuments(message),false,message);
 }
});
test('une facture administrative conserve son organisme, montant et échéance',()=>{const d=classifyMail('Votre facture EDF','EDF <service@edf.example>','Total à payer : 1 126,40 €\nÀ régler avant le 18/10/2026\nFacture n° EF-2026-123');assert.equal(d.category,'energie');assert.equal(d.kind,'Facture');assert.equal(d.amountCents,112640);assert.equal(d.due,'2026-10-18');assert.equal(d.invoiceNumber,'EF-2026-123');assert.equal(d.action,true);});
test('les promotions ne sont pas indexées et les dates invalides ne deviennent pas des échéances',()=>{assert.equal(classifyMail('Orange newsletter','marketing@orange.example','Offres abonnements ! Unsubscribe'),null);assert.equal(classifyMail('Facture EDF','edf@example.test','Échéance : 31/02/2026, total 12.50 EUR').due,null);assert.equal(classifyMail('Salut !','friend@example.test','À bientôt.'),null);});
test('les messages HTML deviennent du texte sans code actif',()=>{assert.equal(htmlText('<script>alert(1)</script><p>Attestation &amp; assurance</p>'),'Attestation & assurance');});
test('la recherche porte sur la période demandée et le dernier document',()=>{const make=(id,received,amountCents)=>({id,received,subject:'Facture Orange',sender:'Orange',body:'',kind:'Facture',category:'telecom',amountCents,files:[]});const docs=[make('old','2025-12-30T10:00:00Z',999),make('a','2026-09-01T10:00:00Z',12900),make('b','2026-10-01T10:00:00Z',4299)];assert.equal(documentQuestion(docs,'Combien ai-je payé à Orange depuis janvier ?',new Date('2026-10-03')).total,17199);assert.equal(documentQuestion(docs,'Retrouve ma dernière facture Orange',new Date('2026-10-03')).found[0].id,'b');assert.equal(documentQuestion(docs,'Retrouve la facture de 129 € reçue le mois dernier',new Date('2026-10-03')).found[0]?.id,'a');});

test('les messages école et activités sont conservés sans pièce jointe et les finances restent identifiables',()=>{
 const school=classifyMail('Sortie scolaire au musée','École <ecole@example.test>','Autorisation à retourner avant le 20 octobre 2026.');assert.equal(school.category,'ecole');assert.equal(school.group,'famille');assert.equal(school.due,'2026-10-20');assert.equal(school.action,true);
 const parents=classifyMail('Réunion parents professeurs','Collège','Réunion le 22/10/2026 à 18h.');assert.equal(parents.category,'ecole');assert.equal(parents.due,null,'La date de réunion n’est pas une échéance à payer.');
 const sports=classifyMail('Inscription football enfant','Club','Entraînement le 21/10/2026 à 17h.');assert.equal(sports.category,'activites');assert.equal(sports.group,'famille');
 const nursery=classifyMail('Contrat crèche','Accueil','Autorisation parentale à signer.');assert.equal(nursery.category,'famille');
 const bill=classifyMail('Facture de cantine','École','Total 24,50 EUR');assert.equal(bill.category,'factures');assert.equal(bill.group,'finances');assert.ok(bill.familyTopics.includes('ecole'));
 const insurance=classifyMail('Attestation assurance scolaire','Assureur','Pour votre enfant');assert.equal(insurance.category,'assurance');assert.ok(insurance.familyTopics.includes('ecole'));
});
test('les échéances françaises exigent une année explicite et une date non ambiguë',()=>{
 const deadline=body=>classifyMail('Sortie scolaire','École',body).due;
 assert.equal(deadline('À retourner avant le 1er décembre 2026'),'2026-12-01');
 assert.equal(deadline('Réponse attendue pour le 05/11/2026'),'2026-11-05');
 assert.equal(deadline('Date limite : 31 février 2026'),null);
 assert.equal(deadline('Avant le 20 octobre'),null);
 assert.equal(deadline('Avant le 20/10/26'),null);
 assert.equal(deadline('Échéance : 20/10/2026, autre échéance : 21/10/2026'),null);
});
test('le tri famille ne conserve pas les promotions ni les messages personnels génériques',()=>{
 assert.equal(classifyMail('Offre promotionnelle stage enfants','Club','Inscription football, réduction de 30 %, newsletter'),null);
 assert.equal(classifyMail('Bonjour la famille','Ami','Bon dimanche aux enfants !'),null);
 assert.equal(classifyMail('Newsletter école de commerce','Marketing','Découvrez nos offres. Unsubscribe'),null);
 assert.equal(classifyMail('Réunion parents professeurs','École','Réunion de classe. Désabonnement aux notifications.' )?.category,'ecole');
});
test('Mio retrouve les catégories famille et les factures scolaires sans exiger le mot école dans le texte',()=>{
 const make=(id,subject,category,group,familyTopics)=>({id,subject,category,group,familyTopics,sender:'Direction',body:'',received:'2026-10-17T10:00:00Z',kind:category==='factures'?'Facture':'Document',files:[],amountCents:null});
 const docs=[make('school','Réunion parents professeurs','ecole','famille',['ecole']),make('bill','Facture cantine','factures','finances',['ecole']),make('activity','Cours de danse','activites','famille',['activites']),make('other','Facture EDF','energie','administratif',[])];
 assert.deepEqual(documentQuestion(docs,'Quels mails de l’école ai-je reçus ?').found.map(d=>d.id),['school','bill']);
 assert.deepEqual(documentQuestion(docs,'Montre mes documents pour la famille').found.map(d=>d.id),['school','bill','activity']);
 assert.deepEqual(documentQuestion(docs,'Retrouve les activités des enfants').found.map(d=>d.id),['activity']);
});

test('les anciens documents scolaires restent retrouvables sans métadonnées famille',()=>{const old={id:'legacy',subject:'Facture cantine',sender:'École des Érables',body:'Total 24,50 EUR',received:'2026-10-15T10:00:00Z',kind:'Facture',category:'factures',group:'finances',files:[],amountCents:2450};assert.equal(documentQuestion([old],'Montre les documents de la famille').found[0]?.id,'legacy');assert.equal(documentQuestion([old],'Mails école').found[0]?.id,'legacy');});
test('new administrative or family mail includes either category once, only for the last seven days',()=>{
 const now=new Date('2026-10-17T10:00:00Z');
 const doc={received:now.toISOString(),subject:'Message',sender:'Test',body:'',category:'impots',group:'administratif'};
 const docs=[{...doc,id:'a'},{...doc,id:'b',group:'famille',category:'ecole'},{...doc,id:'c',group:'finances',category:'banque'},{...doc,id:'d',received:'2026-10-01T10:00:00Z'}];
 const ids=query=>documentQuestion(docs,query,now).found.map(d=>d.id);
 assert.deepEqual(ids("est ce que j'ai recu un nouveau mail administratif ou famillial"),['a','b']);
 assert.deepEqual(ids('Nouveaux mails administratifs'),['a']);
 assert.deepEqual(ids('Nouveaux mails familiaux'),['b']);
});
