import {z} from 'zod';
import {guard,db} from '@/lib/tempo-server';
import {enterpriseQuote} from '@/lib/enterprise-pricing';

const input = z.object({seats: z.number().int().min(1).max(1000), interval: z.enum(['month', 'year'])}).strict();

export const GET = (req: Request) => guard(req, async u => {
  const row = await db().prepare('SELECT seats,interval FROM enterprise_configurations WHERE user_id=?')
    .bind(u.userId).first<{seats: number; interval: string}>();
  return {configuration: row ? enterpriseQuote(row.seats, row.interval === 'year' ? 'year' : 'month') : null, checkoutAvailable: false};
});

export const POST = (req: Request) => guard(req, async u => {
  const selection = input.parse(await req.json());
  const quote = enterpriseQuote(selection.seats, selection.interval);
  await db().prepare('INSERT INTO enterprise_configurations(user_id,seats,interval,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET seats=excluded.seats,interval=excluded.interval,updated_at=excluded.updated_at')
    .bind(u.userId, quote.seats, quote.interval, new Date().toISOString()).run();
  return {configuration: quote, checkoutAvailable: false};
});
