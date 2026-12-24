import type {Proposal} from './assistant';
import type {AppState, Calendar, Item} from './tempo-types';

export type MioActionReceipt = {itemId: string; item?: Item; historyId?: string; recovered: boolean};
export type MioVerification =
  | {status: 'confirmed'; receipt: MioActionReceipt}
  | {status: 'unchanged'; message: string}
  | {status: 'conflict'; message: string}
  | {status: 'uncertain'; message: string};

export class MioActionError extends Error {
  constructor(message: string, readonly resultUncertain = false) {
    super(message);
    this.name = 'MioActionError';
  }
}

export type MioRequest = (path: string, body?: unknown, method?: string) => Promise<unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

const request: MioRequest = async (path, body, method = 'POST') => {
  const response = await fetch('/api/' + path, {
    method: body === undefined ? 'GET' : method,
    cache: 'no-store',
    headers: body === undefined ? undefined : {'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 402 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('tymio:subscription-required'));
    }
    const message = isRecord(data) && typeof data.error === 'string'
      ? data.error : 'Impossible de terminer cette action.';
    throw Object.assign(new Error(message), {status: response.status});
  }
  return data;
};

// Compare business fields without the storage version, server-generated origin, or optional defaults.
function fields(item: Item) {
  return JSON.stringify([
    item.calendarId, item.kind, item.title.trim(), item.category, item.start, item.end,
    item.due, item.duration, item.priority, item.status, item.location, item.notes,
    item.reminder, item.repeat, item.repeatUntil, item.timezone, item.flexible,
    item.participants.filter(Boolean), item.assigneeIds ?? [], item.workType ?? null,
    item.exceptions ?? [],
  ]);
}

function matchingSavedItem(item: unknown, expected: Item): Item | undefined {
  if (!isRecord(item) || item.id !== expected.id || item.version !== expected.version + 1
    || typeof item.title !== 'string' || !Array.isArray(item.participants)
    || !['start', 'end', 'due', 'repeatUntil'].every(key => key in item)) return;
  const saved = item as Item;
  if (fields(saved) === fields(expected)) return saved;
}

function canWrite(calendar: Calendar | undefined) {
  return !!calendar && (calendar.role === 'owner' || (!calendar.shared && calendar.role === 'editor'));
}

export function inspectMioResult(proposal: Proposal, state: AppState, expectedUserId: string): MioVerification {
  const item = proposal.item;
  const calendar = state.calendars.find(candidate => candidate.id === item.calendarId);
  if (!expectedUserId || state.user.id !== expectedUserId || !canWrite(calendar)
    || (state.access && (!state.access.ai || (item.kind === 'task' && !state.access.tasks)))) {
    return {status: 'uncertain', message: 'Vérifiez votre session et vos droits sur ce calendrier pour connaître le résultat.'};
  }

  const current = state.items.find(candidate => candidate.id === item.id);
  if (current && !canWrite(state.calendars.find(candidate => candidate.id === current.calendarId))) {
    return {status: 'uncertain', message: 'Vos droits sur cet élément ont changé. Vérifiez son état depuis le calendrier.'};
  }

  if (proposal.operation === 'delete') {
    // A missing item may have moved outside the visible calendars. Only a write receipt proves deletion.
    if (!current) {
      return {status: 'uncertain', message: 'Cet élément n’apparaît plus dans les calendriers accessibles. Consultez l’historique pour vérifier la suppression.'};
    }
    if (current.version !== item.version || fields(current) !== fields(item)) {
      return {status: 'conflict', message: 'Cet élément a changé depuis la proposition. Ouvrez sa fiche avant de confirmer une nouvelle suppression.'};
    }
    return {status: 'unchanged', message: 'L’élément est encore présent avec sa version initiale. Vous pouvez confirmer à nouveau sa suppression.'};
  }

  const saved = matchingSavedItem(current, item);
  if (saved) {
    return {status: 'confirmed', receipt: {itemId: saved.id, item: saved, recovered: true}};
  }
  if ((!current && item.version === 0) || current?.version === item.version) {
    return {status: 'unchanged', message: 'Cette modification n’est pas visible dans le calendrier. Vous pouvez réessayer avec le même brouillon.'};
  }
  return {status: 'conflict', message: 'Le calendrier a changé depuis la proposition. Ouvrez la fiche pour vérifier son état actuel avant une nouvelle action.'};
}

export async function verifyMioProposal(
  proposal: Proposal, call: MioRequest = request, expectedUserId: string,
): Promise<MioVerification> {
  try {
    const state = await call('state');
    if (!isRecord(state) || !isRecord(state.user) || typeof state.user.id !== 'string'
      || !Array.isArray(state.calendars) || !Array.isArray(state.items)) {
      throw new Error('Réponse du calendrier incomplète.');
    }
    return inspectMioResult(proposal, state as AppState, expectedUserId);
  } catch {
    return {status: 'uncertain', message: 'La vérification du calendrier est indisponible. Attendez de pouvoir vérifier le résultat avant de réessayer.'};
  }
}

function writeReceipt(proposal: Proposal, result: unknown): MioActionReceipt | undefined {
  if (!isRecord(result)) return;
  const historyId = typeof result.historyId === 'string' && result.historyId.trim() ? result.historyId : undefined;
  if (proposal.operation === 'delete') {
    return historyId ? {itemId: proposal.item.id, historyId, recovered: false} : undefined;
  }
  const saved = matchingSavedItem(result.item, proposal.item);
  if (saved) {
    return {itemId: saved.id, item: saved, historyId, recovered: false};
  }
}

/** A retry keeps the item ID and version, so the server can reject concurrent writes. */
export async function applyMioProposal(
  proposal: Proposal, call: MioRequest = request, expectedUserId: string,
): Promise<MioActionReceipt> {
  if (proposal.item.repeat !== 'none' || proposal.item.occurrence) {
    throw new MioActionError('Ouvrez la fiche pour choisir explicitement une occurrence ou toute la série.');
  }

  const before = await verifyMioProposal(proposal, call, expectedUserId);
  if (before.status === 'confirmed') return before.receipt;
  if (before.status !== 'unchanged') throw new MioActionError(before.message, before.status === 'uncertain');

  const {item} = proposal;
  try {
    const result = proposal.operation === 'save'
      ? await call('items', {item: {...item, participants: item.participants.filter(Boolean)}}, 'POST')
      : await call('items', {id: item.id, version: item.version}, 'DELETE');
    const receipt = writeReceipt(proposal, result);
    if (receipt) return receipt;
  } catch (error) {
    const status = isRecord(error) ? error.status : undefined;
    if (typeof status === 'number' && status >= 400 && status < 500 && status !== 408) {
      throw new MioActionError(error instanceof Error ? error.message : 'La modification n’a pas été enregistrée.');
    }
  }

  // An interrupted response may follow a completed write. Reread before offering a retry.
  const after = await verifyMioProposal(proposal, call, expectedUserId);
  if (after.status === 'confirmed') return after.receipt;
  throw new MioActionError(after.status === 'unchanged'
    ? 'Le calendrier ne montre pas encore la modification. Vérifiez le résultat avant de réessayer.'
    : after.message, true);
}
