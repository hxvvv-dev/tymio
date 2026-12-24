import {z} from 'zod';

export const businessRoles=['owner','manager','sales','accountant','employee'] as const;
export type BusinessRole=typeof businessRoles[number];
export const businessRoleLabels:Record<BusinessRole,string>={owner:'Dirigeant',manager:'Responsable',sales:'Commercial',accountant:'Comptable',employee:'Collaborateur'};
export const businessPermissions=['products.read','products.write','costs.read','stock.write','contacts.customers','contacts.suppliers','contacts.write','team.manage','audit.read','company.manage','data.import','data.export'] as const;
export type BusinessPermission=typeof businessPermissions[number];
const all=[...businessPermissions];
export function permissionsFor(role:BusinessRole):BusinessPermission[]{
 if(role==='owner')return all;
 if(role==='manager')return all.filter(p=>p!=='company.manage'&&p!=='team.manage');
 if(role==='sales')return ['products.read','contacts.customers','contacts.write'];
 if(role==='accountant')return ['products.read','costs.read','contacts.customers','contacts.suppliers','data.export'];
 return ['products.read'];
}
export const businessLimits={companiesPerUser:20,products:1000,contacts:1000,members:200,importRows:100} as const;
export type BusinessCompany={id:string;name:string;timezone:string;currency:'EUR';role:BusinessRole;version:number;createdAt:string};
export type BusinessProduct={id:string;sku:string;name:string;description:string;category:string;barcode:string;unit:string;purchaseCents:number|null;saleCents:number;vatBps:number;minStock:number;maxStock:number;quantity:number;version:number;archived:boolean;updatedAt:string};
export type BusinessContact={id:string;kind:'customer'|'supplier';name:string;email:string;phone:string;address:string;notes:string;version:number;archived:boolean;updatedAt:string};
export type BusinessMember={userId:string;name:string;role:BusinessRole;joinedAt:string};
export type BusinessInvitation={id:string;role:Exclude<BusinessRole,'owner'>;expiresAt:string;createdAt:string};
export type BusinessMovement={id:string;productId:string;productName:string;sku:string;delta:number;quantityAfter:number;reason:string;actorName:string;createdAt:string};
export type BusinessAudit={id:string;action:string;entityType:string;entityId:string;detail:string;actorName:string;createdAt:string};
export type BusinessState={user:{id:string;name:string};companies:BusinessCompany[];company:BusinessCompany|null;permissions:BusinessPermission[];products:BusinessProduct[];contacts:BusinessContact[];members:BusinessMember[];invitations:BusinessInvitation[];movements:BusinessMovement[];audit:BusinessAudit[];limits:typeof businessLimits};
export type BusinessResult={ok:true;companyId?:string;invitationCode?:string;replayed?:boolean};
const id=z.string().min(1).max(160);
const version=z.number().int().min(0);
const text=(n:number)=>z.string().trim().max(n);
const money=z.number().int().min(0).max(100_000_000);
export const productFieldsSchema=z.object({sku:text(80).min(1),name:text(180).min(1),description:text(2000),category:text(100),barcode:text(80),unit:text(30).min(1),purchaseCents:money,saleCents:money,vatBps:z.number().int().min(0).max(10000),minStock:z.number().int().min(0).max(1_000_000),maxStock:z.number().int().min(0).max(1_000_000)}).strict();
export const contactFieldsSchema=z.object({kind:z.enum(['customer','supplier']),name:text(180).min(1),email:z.union([z.literal(''),z.string().trim().email().max(250)]),phone:text(60),address:text(1000),notes:text(2000)}).strict();
export type BusinessProductFields=z.infer<typeof productFieldsSchema>;
export type BusinessContactFields=z.infer<typeof contactFieldsSchema>;
const inviteRole=z.enum(['manager','sales','accountant','employee']);
const timezone=z.string().max(80).refine(s=>{try{new Intl.DateTimeFormat('fr',{timeZone:s});return true;}catch{return false;}},'Fuseau horaire invalide.');
export const businessCommandSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('create_company'),name:text(120).min(2),timezone}).strict(),
 z.object({action:z.literal('delete_company'),companyId:id,version,confirmation:text(120).min(2)}).strict(),
 z.object({action:z.literal('save_company'),companyId:id,version,name:text(120).min(2),timezone}).strict(),
 z.object({action:z.literal('save_product'),companyId:id,id:id.nullable(),version,product:productFieldsSchema}).strict(),
 z.object({action:z.literal('archive_product'),companyId:id,id,version,archived:z.boolean()}).strict(),
 z.object({action:z.literal('stock'),companyId:id,productId:id,version,delta:z.number().int().min(-1_000_000).max(1_000_000).refine(n=>n!==0,'La quantité doit être différente de zéro.'),reason:text(500).min(3),requestId:z.string().uuid()}).strict(),
 z.object({action:z.literal('save_contact'),companyId:id,id:id.nullable(),version,contact:contactFieldsSchema}).strict(),
 z.object({action:z.literal('archive_contact'),companyId:id,id,version,archived:z.boolean()}).strict(),
 z.object({action:z.literal('invite'),companyId:id,role:inviteRole}).strict(),
 z.object({action:z.literal('revoke_invitation'),companyId:id,id}).strict(),
 z.object({action:z.literal('join'),code:z.string().trim().min(16).max(160)}).strict(),
 z.object({action:z.literal('member_role'),companyId:id,userId:id,role:inviteRole,expectedRole:inviteRole}).strict(),
 z.object({action:z.literal('remove_member'),companyId:id,userId:id,expectedRole:inviteRole}).strict(),
 z.object({action:z.literal('import_products'),companyId:id,rows:z.array(productFieldsSchema).min(1).max(businessLimits.importRows)}).strict(),
 z.object({action:z.literal('import_contacts'),companyId:id,rows:z.array(contactFieldsSchema).min(1).max(businessLimits.importRows)}).strict(),
]);
export type BusinessCommand=z.infer<typeof businessCommandSchema>;
export function validateStockThresholds(product:BusinessProductFields){return product.maxStock>=product.minStock;}
export function normalizeBusinessKey(value:string){return value.trim().normalize('NFKC').toLocaleUpperCase('fr-FR');}
export function businessMetrics(products:BusinessProduct[],contacts:BusinessContact[]){
 const active=products.filter(p=>!p.archived),lowStock=active.filter(p=>p.quantity<=p.minStock);
 const total=active.reduce((sum,p)=>sum+BigInt(p.quantity)*BigInt(p.purchaseCents??0),BigInt(0));
 const stockValueUnavailable=active.some(p=>p.purchaseCents===null)?'permissions' as const:total>BigInt(Number.MAX_SAFE_INTEGER)?'overflow' as const:null;
 return {products:active.length,units:active.reduce((sum,p)=>sum+p.quantity,0),lowStock,customers:contacts.filter(c=>!c.archived&&c.kind==='customer').length,suppliers:contacts.filter(c=>!c.archived&&c.kind==='supplier').length,stockValueCents:stockValueUnavailable?null:Number(total),stockValueUnavailable};
}
export function replenishmentQuantity(product:BusinessProduct){return !product.archived&&product.quantity<=product.minStock?Math.max(0,product.maxStock-product.quantity):0;}
export function businessMoney(cents:number,locale='fr-FR'){return new Intl.NumberFormat(locale==='en'?'en-GB':locale==='fr'?'fr-FR':locale,{style:'currency',currency:'EUR'}).format(cents/100);}
