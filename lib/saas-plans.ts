// One catalogue for the displayed prices, signup availability and core rights.
// Provider availability and paid access are checked on the server.
const baseFeatures={calendar:true,sharedCalendars:true,export:true,tasks:true,professional:true,voiceNotes:true} as const;
const proAccess={...baseFeatures,ai:true,mailDocuments:true} as const;
export const saasPlans={
 free:{name:'Tymio Gratuit',monthlyCents:0,annualCents:0,monthlyAiActions:0,mailDocuments:false,visible:true,newSubscriptions:true,features:{...baseFeatures,ai:false,mailDocuments:false}},
 // Existing Premium contracts continue to grant the same personal features.
 premium:{name:'Tymio Premium',monthlyCents:899,annualCents:8999,monthlyAiActions:null,mailDocuments:true,visible:false,newSubscriptions:false,features:proAccess},
 pro:{name:'Tymio Pro',monthlyCents:799,annualCents:7999,monthlyAiActions:null,mailDocuments:true,visible:true,newSubscriptions:true,features:proAccess},
} as const;
export type PlanId=keyof typeof saasPlans;
export const billingPolicy={trialDays:7,permanentFreePlan:true,paymentMethodRequired:true} as const;
export const businessOfferName='Tymio Business';
export const proFeatures=[
 'Mio, votre agent vocal avec IA',
 'Tri des documents',
 'Sélection des documents',
] as const;
export const formatOfferPrice=(cents:number,locale='fr-FR')=>new Intl.NumberFormat(locale==='en'?'en-GB':locale==='fr'?'fr-FR':locale,{style:'currency',currency:'EUR'}).format(cents/100);
export const individualTaxNotice='Tarifs Pro TTC, par compte.';
