import {z} from 'zod';
import {businessLimits, contactFieldsSchema, normalizeBusinessKey, productFieldsSchema} from './business-domain';

/** Portable operational snapshot, deliberately separate from the historical export. */
export const recoveryBodyLimitBytes = 8_000_000;
export const recoveryBackupLimitBytes = 7_500_000;

const companyName = z.string().trim().min(2).max(120);
const timezone = z.string().min(1).max(80).refine(value => {
  try { new Intl.DateTimeFormat('fr', {timeZone: value}); return true; }
  catch { return false; }
}, 'Fuseau horaire invalide.');

const recoveryProductSchema = productFieldsSchema.extend({
  quantity: z.number().int().min(0).max(1_000_000),
  archived: z.boolean(),
}).strict().superRefine((product, context) => {
  if (product.maxStock < product.minStock) context.addIssue({code: 'custom', path: ['maxStock'], message: 'Le maximum doit être supérieur ou égal au minimum.'});
  if (product.archived && product.quantity !== 0) context.addIssue({code: 'custom', path: ['quantity'], message: 'Un produit archivé doit avoir un stock nul.'});
});

export const businessRecoveryBackupSchema = z.object({
  format: z.literal('tymio-business-recovery'),
  schemaVersion: z.literal(1),
  exportedAt: z.string().datetime({offset: true}),
  company: z.object({name: companyName, timezone, currency: z.literal('EUR')}).strict(),
  products: z.array(recoveryProductSchema).max(businessLimits.products),
  contacts: z.array(contactFieldsSchema.extend({archived: z.boolean()}).strict()).max(businessLimits.contacts),
}).strict().superRefine((backup, context) => {
  const productKeys = new Set<string>();
  backup.products.forEach((product, index) => {
    const key = normalizeBusinessKey(product.sku);
    if (productKeys.has(key)) context.addIssue({code: 'custom', path: ['products', index, 'sku'], message: 'La sauvegarde contient une référence en double.'});
    productKeys.add(key);
  });
  const contactKeys = new Set<string>();
  backup.contacts.forEach((contact, index) => {
    const key = contact.kind + ':' + normalizeBusinessKey(contact.name);
    if (contactKeys.has(key)) context.addIssue({code: 'custom', path: ['contacts', index, 'name'], message: 'La sauvegarde contient un contact en double.'});
    contactKeys.add(key);
  });
});

export const businessRecoveryRestoreSchema = z.object({
  action: z.literal('restore'),
  requestId: z.string().uuid(),
  name: companyName,
  backup: businessRecoveryBackupSchema,
}).strict();

export type BusinessRecoveryBackup = z.infer<typeof businessRecoveryBackupSchema>;
export type BusinessRecoveryRestore = z.infer<typeof businessRecoveryRestoreSchema>;
export type BusinessRecoveryResult = {ok: true; companyId: string; replayed?: true};
