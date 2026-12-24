import {businessMetrics,businessMoney,replenishmentQuantity,type BusinessState} from './business-domain';
import type {Locale} from './locale';

export type BusinessSection='dashboard'|'products'|'customers'|'suppliers'|'team'|'audit'|'settings'|'mio';
export type BusinessMioReply={message:string;section?:BusinessSection;linkLabel?:string;facts:{label:string;value:string}[];source:string;asOf:string;mode:'rules';method:string};
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

/** Read-only, deterministic first business tools. No model-generated figures or mutations. */
export function businessMioReply(state:BusinessState,question:string,now=new Date(),locale:Locale='fr'):BusinessMioReply{
 const t=(fr:string,en:string)=>locale==='en'?en:fr;
 const q=normalize(question),m=businessMetrics(state.products,state.contacts),products=state.products.filter(p=>!p.archived);
 const reply:BusinessMioReply={
  message:'',facts:[],source:state.company?.name||t('Entreprise','Company'),asOf:now.toISOString(),mode:'rules',
  method:t('Lecture des données de l’entreprise, limitée à vos droits.','Mio only uses company data you have permission to view.'),
 };
 const open=(section:BusinessSection,label:string)=>{reply.section=section;reply.linkLabel=label;};
 const noLowStock=t('Aucune référence active n’est au seuil minimum ou en dessous.','All active products are above their minimum stock levels.');
 const supplier=/(fournisseur|\bsuppliers?\b|\bvendors?\b)/.test(q),customer=/(client|\bcustomers?\b)/.test(q);
 if(/\b(impaye|factur|chiffre d.affaires|ventes?|tresorerie|banqu|comptab|rentabilite|prevision|benefice|marge|unpaid|invoic|revenue|turnover|sales?|cash[ -]?flow|cash|bank|accounting|profit|forecast|margin)\w*/.test(q)){
  reply.message=t(
   'Les ventes, factures et comptes bancaires ne sont pas encore reliés à cet espace. Je ne peux pas calculer un chiffre d’affaires, une marge réalisée ou une prévision de trésorerie fiable. Je peux analyser votre catalogue, ses quantités et les seuils de réapprovisionnement.',
   'Sales, invoices and bank accounts aren’t connected to this workspace yet. I can’t calculate revenue, actual margins or a reliable cash flow forecast. I can review your catalogue, stock levels and reorder thresholds.'
  );
  reply.method=t('Aucun indicateur financier estimé sans source.','Financial estimates require supporting data.');
  open('dashboard',t('Voir les indicateurs disponibles','View available figures'));return reply;
 }
 if(/(reappro|acheter|commande.*fournisseur|besoin.*achat|stock.*\bmin|sous.*seuil|\bre[- ]?order|\bre[- ]?stock|\breplenish|\bbuy\b|order.*supplier|below.*(?:min|threshold)|under.*(?:min|threshold)|minimum stock|min\/max)/.test(q)){
  const needs=m.lowStock.map(p=>({p,quantity:replenishmentQuantity(p)}));
  reply.message=needs.length?t(
   `${needs.length} référence${needs.length>1?'s sont':' est'} au seuil minimum ou en dessous. Voici les quantités nécessaires pour atteindre le maximum défini. Aucun bon de commande n’est créé ni envoyé.`,
   `${needs.length} product${needs.length>1?'s are':' is'} at or below the minimum stock level. These quantities would bring each product up to its target maximum. No purchase order has been created or sent.`
  ):noLowStock;
  reply.facts=needs.slice(0,12).map(({p,quantity})=>({
   label:`${p.sku} · ${p.name}`,
   value:quantity?t(
    `${quantity} ${p.unit} à prévoir · stock ${p.quantity}, minimum ${p.minStock}, maximum ${p.maxStock}`,
    `Reorder ${quantity} ${p.unit} · in stock ${p.quantity}, minimum ${p.minStock}, maximum ${p.maxStock}`
   ):t('Maximum égal au stock : revoyez les seuils pour définir un besoin.','Stock is already at the maximum. Review the thresholds to set a reorder quantity.')
  }));
  reply.method=t(
   'Règle min/max : si stock ≤ minimum, quantité = max(0, maximum − stock). Sans prévision de ventes, délai fournisseur, commandes en cours ni budget à ce stade.',
   'At or below the minimum, the reorder quantity is the target maximum minus current stock, with a lower limit of zero. This excludes sales forecasts, supplier lead times, open orders and budget constraints.'
  );
  if(needs.length>12)reply.message+=t(' Les 12 premières références sont détaillées ici.',' The first 12 products are shown here.');
  open('products',t('Vérifier les stocks et les seuils','Check stock and thresholds'));return reply;
 }
 if(/\b(ajout|cre|modifi|supprim|envoi|pay|reserv|retir|transfer|planifi|enregistr|add\b|edit|update|change|remove|delete|send|save|schedule|record|archive|increase|decrease|set\b)\w*/.test(q)){
  reply.message=t(
   'Dans cette première version Business, j’analyse les données en lecture seule. Pour enregistrer un changement, ouvrez le module concerné : les formulaires vérifient vos droits, les quantités et les modifications concurrentes.',
   'I have read-only access in this version of Business. To make a change, open the relevant section. The forms check your permissions, quantities and any changes made by others.'
  );
  open(supplier?'suppliers':customer?'customers':'products',t('Ouvrir le module','Open section'));return reply;
 }
 if(/(valeur|valoris|cout|combien.*stock|\bvalu(?:e|ation)|\bcosts?\b|\bworth\b)/.test(q)){
  if(!state.permissions.includes('costs.read')){
   reply.message=t('Votre rôle ne permet pas de consulter les coûts d’achat ni la valeur du stock.','Your role does not allow you to view purchase costs or stock value.');
   return reply;
  }
  if(m.stockValueCents===null){
   reply.message=t('La valeur totale dépasse la plage de calcul prise en charge. Consultez le détail des produits ; aucun total arrondi n’est présenté.','The total exceeds the supported calculation range. Check individual product details. No rounded total is shown.');
   open('products',t('Consulter le détail','View details'));return reply;
  }
  const value=businessMoney(m.stockValueCents,locale);
  reply.message=t(
   `La valeur indicative du stock est de ${value} HT, calculée à partir des coûts d’achat renseignés.`,
   `Your estimated stock value is ${value} excluding VAT, based on the purchase costs on file.`
  );
  reply.facts=[{label:t('Références actives','Active products'),value:String(m.products)}];
  reply.method=t(
   'Somme quantité × coût d’achat actuel. Ce calcul n’est pas une valorisation comptable CUMP ou FIFO. Un coût non renseigné (0 €) ne contribue pas au total.',
   'For each product, I multiply its quantity by its current purchase cost, then add up the results. This estimate uses neither weighted average cost nor FIFO accounting. A missing cost (€0) adds nothing to the total.'
  );
  open('products',t('Consulter le catalogue','View catalogue'));return reply;
 }
 if(/(rupture|manqu|alerte|risqu|stock faible|low (?:on )?(?:stock|inventory)|stock.*low\b|running low|out of stock|run(?:ning)? out|stock[- ]?outs?|shortages?|\balerts?|\bat risk)/.test(q)){
  reply.message=m.lowStock.length?t(
   `${m.lowStock.length} référence${m.lowStock.length>1?'s nécessitent':' nécessite'} votre attention. Ces alertes reposent sur les seuils saisis ; elles ne prédisent pas la date d’une rupture.`,
   `${m.lowStock.length} product${m.lowStock.length>1?'s need':' needs'} your attention. These alerts use your stock thresholds and cannot predict when stock will run out.`
  ):noLowStock;
  reply.facts=m.lowStock.slice(0,12).map(p=>({label:`${p.sku} · ${p.name}`,value:`${p.quantity} ${p.unit} · minimum ${p.minStock}`}));
  reply.method=t('Alerte lorsque quantité disponible ≤ stock minimum.','An alert appears when available stock is at or below the minimum.');
  open('products',t('Voir les produits','View products'));return reply;
 }
 if(supplier||customer){
  const permission=supplier?'contacts.suppliers':'contacts.customers',kind=supplier?'supplier':'customer';
  if(!state.permissions.includes(permission)){
   reply.message=t('Votre rôle ne permet pas de consulter ces contacts.','Your role does not allow you to view these contacts.');return reply;
  }
  const contacts=state.contacts.filter(c=>!c.archived&&c.kind===kind);
  reply.message=t(
   `Votre entreprise compte ${contacts.length} ${supplier?'fournisseur':'client'}${contacts.length>1?'s':''} actif${contacts.length>1?'s':''}.`,
   `Your company has ${contacts.length} active ${kind}${contacts.length!==1?'s':''}.`
  );
  reply.facts=contacts.slice(0,10).map(c=>({label:c.name,value:c.email||c.phone||t('Coordonnées à compléter','Contact details missing')}));
  open(supplier?'suppliers':'customers',supplier?t('Ouvrir les fournisseurs','View suppliers'):t('Ouvrir les clients','View customers'));return reply;
 }
 const matches=products.filter(p=>q.includes(normalize(p.sku))&&p.sku.length>=2||q.includes(normalize(p.name))&&p.name.length>=3);
 if(matches.length){
  reply.message=t('Voici les quantités enregistrées pour les références trouvées.','Here are the quantities on file for the matching products.');
  reply.facts=matches.slice(0,10).map(p=>({label:`${p.sku} · ${p.name}`,value:`${p.quantity} ${p.unit} · minimum ${p.minStock}, maximum ${p.maxStock}`}));
  open('products',t('Consulter ces produits','View these products'));return reply;
 }
 if(/(bilan|resum|situation|bonjour|stock|produit|catalog|aujourd|brief|activite|summar|overview|business|company|activit|product|inventory|today|hello|dashboard)/.test(q)){
  reply.message=t(
   `Voici la situation de ${state.company?.name||'votre entreprise'} : ${m.products} référence${m.products>1?'s':''} active${m.products>1?'s':''}, dont ${m.lowStock.length} au seuil minimum ou en dessous.`,
   `${state.company?.name||'Your company'} has ${m.products} active product${m.products!==1?'s':''}, with ${m.lowStock.length} at or below the minimum stock level.`
  );
  reply.facts=[{label:t('Références au seuil minimum ou en dessous','Products at or below minimum stock'),value:String(m.lowStock.length)}];
  if(state.permissions.includes('contacts.customers'))reply.facts.push({label:t('Clients actifs','Active customers'),value:String(m.customers)});
  if(state.permissions.includes('contacts.suppliers'))reply.facts.push({label:t('Fournisseurs actifs','Active suppliers'),value:String(m.suppliers)});
  if(state.permissions.includes('costs.read')&&m.stockValueCents!==null)reply.facts.push({label:t('Valeur indicative du stock au coût actuel','Estimated stock value at current cost'),value:businessMoney(m.stockValueCents,locale)+t(' HT',' excl. VAT')});
  open('dashboard',t('Ouvrir le tableau de bord','Open dashboard'));return reply;
 }
 reply.message=t(
  'Je peux résumer l’activité enregistrée, repérer les stocks bas, calculer les besoins min/max ou retrouver vos clients et fournisseurs. Essayez « Quels produits sont sous le minimum ? » ou indiquez une référence produit.',
  'I can summarise your activity, flag low stock, calculate reorder quantities or find customers and suppliers. Try “Which products are below minimum stock?” or enter a product SKU.'
 );
 reply.method=t(
  'Compréhension par règles dans cette première version. Les agents spécialisés et la conversation avancée viendront dans les phases suivantes.',
  'This first version uses rules to interpret questions. Specialist assistants and more advanced conversations are planned for later versions.'
 );
 return reply;
}
