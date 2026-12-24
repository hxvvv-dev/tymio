export const businessOffer = {
  monthlyCents: 1499,
  annualCents: 14999,
  currency: 'EUR',
  tax: 'exclusive',
  taxLabel: 'HT',
  features: [
    'Catalogue de produits, mouvements et seuils de stock',
    'Fiches clients et fournisseurs',
    'Invitations, rôles et historique d’activité',
    'Mio Business pour repérer les stocks bas',
    'Import, export et reprise de données',
    'Transmission de l’entreprise à un membre',
  ],
} as const;

export type BusinessInterval = 'month' | 'year';

// Keep the saved headcount visible to callers of the former calculator API.
// It is independent of the new workspace subscription amount.
export function enterpriseQuote(seats: number, interval: BusinessInterval = 'month') {
  if (!Number.isSafeInteger(seats) || seats < 1 || seats > 1000) {
    throw new Error('Indiquez un nombre entier entre 1 et 1 000 employés.');
  }
  return {
    seats,
    interval,
    currency: businessOffer.currency,
    tax: businessOffer.tax,
    version: '2026-11-business-annual',
    monthlyCents: businessOffer.monthlyCents,
    totalCents: interval === 'year' ? businessOffer.annualCents : businessOffer.monthlyCents,
  } as const;
}
