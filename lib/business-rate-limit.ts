import {ApiError, db} from './tempo-server';

const windowMs = 15 * 60 * 1000;
const limits = {
  mio: {user: 30, company: 300, label: 'demandes à Mio Business'},
  export: {user: 5, company: 30, label: 'exports et sauvegardes Business'},
};

export async function claimBusinessRequest(action: keyof typeof limits, userId: string, companyId: string) {
  const now = Date.now();
  const start = Math.floor(now / windowMs) * windowMs;
  const window = new Date(start).toISOString().slice(0, 16);
  const userPrefix = `user:${userId}:business:${action}:`;
  const companyPrefix = `business:company:${companyId}:${action}:`;
  const userBucket = userPrefix + window;
  const companyBucket = companyPrefix + window;
  const limit = limits[action];
  const store = db();
  // Claim both budgets in one statement, or neither if either scope has reached its limit.
  const [claim] = await store.batch([
    store.prepare(`WITH requested(bucket, max_calls) AS (VALUES (?, ?), (?, ?))
      INSERT INTO ai_usage (bucket, calls)
      SELECT bucket, 1 FROM requested
      WHERE NOT EXISTS (
        SELECT 1 FROM requested JOIN ai_usage USING (bucket) WHERE ai_usage.calls >= requested.max_calls
      )
      ON CONFLICT(bucket) DO UPDATE SET calls = ai_usage.calls + 1`)
      .bind(userBucket, limit.user, companyBucket, limit.company),
    store.prepare(`DELETE FROM ai_usage WHERE (bucket >= ? AND bucket < ?) OR (bucket >= ? AND bucket < ?)`)
      .bind(userPrefix, userBucket, companyPrefix, companyBucket),
  ]);
  if (!claim.meta.changes) {
    const minutes = Math.ceil((start + windowMs - now) / 60_000);
    const retry = minutes === 1 ? 'une minute' : `${minutes} minutes`;
    throw new ApiError(429, `Limite de ${limit.label} atteinte. Réessayez dans ${retry}.`);
  }
}
