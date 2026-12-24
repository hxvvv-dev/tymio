import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyMioProposal, MioActionError, verifyMioProposal} from '../work/tests/mio-action-client.mjs';

const userId = 'fixture-user';
const personal = {id: 'personal', name: 'Personnel', role: 'owner', shared: 0};
const item = {
  id: 'fixture-item', calendarId: personal.id, version: 0, kind: 'event', title: 'Dentiste',
  category: 'sante', start: '2031-06-12T15:00:00.000Z', end: '2031-06-12T15:45:00.000Z',
  due: null, duration: 45, priority: 'normal', status: 'todo', location: '', notes: '',
  reminder: 15, repeat: 'none', repeatUntil: null, timezone: 'Europe/Paris', flexible: false,
  participants: [],
};
const saved = {...item, version: 1};
const save = {operation: 'save', item};
const remove = {operation: 'delete', item: saved};
const state = (items = [], calendars = [personal], id = userId) => ({user: {id}, calendars, items});

test('Mio confirme les écritures avec leur reçu même si une nouvelle lecture échouerait', async () => {
  for (const [proposal, before, method, body, result] of [
    [save, state(), 'POST', {item}, {item: saved, historyId: 'created'}],
    [remove, state([saved]), 'DELETE', {id: item.id, version: 1}, {historyId: 'deleted'}],
  ]) {
    const calls = [];
    const receipt = await applyMioProposal(proposal, async (...args) => {
      calls.push(args);
      if (args[0] === 'state' && calls.length === 1) return before;
      if (args[0] === 'items') return result;
      throw new Error('Lecture indisponible');
    }, userId);
    assert.deepEqual(calls, [['state'], ['items', body, method]]);
    assert.equal(receipt.itemId, item.id);
    assert.equal(receipt.historyId, result.historyId);
    assert.equal(receipt.recovered, false);
  }
});

test('Mio retrouve une création après une réponse perdue et ne la renvoie pas', async () => {
  let writes = 0;
  const withDefaults = {...saved, assigneeIds: [], exceptions: [], origin: {actorId: userId}};
  const call = async path => {
    if (path === 'state') return state(writes ? [withDefaults] : []);
    writes++;
    throw new TypeError('Réponse perdue après écriture');
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    const receipt = await applyMioProposal(save, call, userId);
    assert.equal(receipt.recovered, true);
    assert.deepEqual(receipt.item, withDefaults);
    assert.equal(receipt.historyId, undefined);
  }
  assert.equal(writes, 1);
});

test('Mio garde une tentative incertaine et réutilise le même identifiant et la même version après vérification', async () => {
  const payloads = [];
  const call = async (path, body) => {
    if (path === 'state') return state();
    payloads.push(body);
    if (payloads.length === 1) throw new TypeError('Connexion interrompue');
    return {item: saved, historyId: 'created'};
  };
  await assert.rejects(applyMioProposal(save, call, userId), error => error instanceof MioActionError && error.resultUncertain);
  assert.equal(payloads.length, 1);
  assert.equal((await verifyMioProposal(save, call, userId)).status, 'unchanged');
  assert.equal((await applyMioProposal(save, call, userId)).historyId, 'created');
  assert.deepEqual(payloads, [{item}, {item}]);
});

test('Mio ne déduit jamais une suppression de la seule absence dans le calendrier', async () => {
  let writes = 0;
  const call = async path => {
    if (path === 'state') return state(writes ? [] : [saved]);
    writes++;
    throw new TypeError('Réponse de suppression perdue');
  };
  const unknown = error => error instanceof MioActionError && error.resultUncertain && /historique/.test(error.message);
  await assert.rejects(applyMioProposal(remove, call, userId), unknown);
  assert.equal((await verifyMioProposal(remove, call, userId)).status, 'uncertain');
  await assert.rejects(applyMioProposal(remove, call, userId), unknown);
  assert.equal(writes, 1);
});

test('Mio exige les données attendues et la version suivante pour retrouver une écriture', async () => {
  for (const current of [{...saved, title: 'Autre rendez-vous'}, {...saved, version: 2}]) {
    const call = async () => state([current]);
    assert.equal((await verifyMioProposal(save, call, userId)).status, 'conflict');
  }
  await assert.rejects(applyMioProposal(save, async path => path === 'state' ? state() : {item: {...saved, id: 'other'}}, userId),
    error => error instanceof MioActionError && error.resultUncertain);
});

test('Mio interrompt la vérification si le compte ou les droits sur le calendrier ont changé', async () => {
  const states = [
    state([saved], [personal], 'another-user'),
    state([saved], [{...personal, role: 'reader'}]),
    state([saved], [{...personal, role: 'editor', shared: 1}]),
    state([saved], []),
    state([{...saved, calendarId: 'read-only', version: 2}], [personal, {id: 'read-only', shared: 0, role: 'reader'}]),
  ];
  for (const snapshot of states) {
    const calls = [];
    const call = async path => {
      calls.push(path);
      return snapshot;
    };
    await assert.rejects(applyMioProposal(save, call, userId), error => error instanceof MioActionError && error.resultUncertain);
    assert.deepEqual(calls, ['state']);
  }
});

test('Mio affiche le refus explicite du serveur et réserve la vérification aux résultats incertains', async () => {
  const calls = [];
  await assert.rejects(applyMioProposal(save, async path => {
    calls.push(path);
    if (path === 'state') return state();
    throw Object.assign(new Error('Conflit avec un autre rendez-vous'), {status: 409});
  }, userId), error => error instanceof MioActionError && !error.resultUncertain && /Conflit/.test(error.message));
  assert.deepEqual(calls, ['state', 'items']);
});

test('la requête Mio avec délai conserve le signal de souscription requise', async () => {
  const oldFetch = globalThis.fetch;
  const oldWindow = globalThis.window;
  const events = [];
  globalThis.window = {dispatchEvent: event => events.push(event.type)};
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(options.signal instanceof AbortSignal, true);
      return url === '/api/state'
        ? Response.json(state())
        : Response.json({error: 'Accès payant requis'}, {status: 402});
    };
    await assert.rejects(applyMioProposal(save, undefined, userId), /Accès payant requis/);
    assert.deepEqual(events, ['tymio:subscription-required']);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
  }
});
