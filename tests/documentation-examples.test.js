import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPayload } from '../docs/examples/build-payload.mjs';
import { exampleBundle, questionnairesFrom, taskFrom } from '../shared/payload.js';
import { importTask, validateResource } from '../server/fhir.js';
import { SYSTEMS } from '../shared/task.js';

function input() {
  const due = new Date(); due.setUTCDate(due.getUTCDate() + 30);
  return {
    businessId: '33333333-3333-4333-8333-333333333333',
    recipient: '00000000000', // Kun lokal formatkontroll; blokkeres av send-API-et.
    senderName: 'Syntetisk testavsender', title: 'Fyll ut testskjema',
    description: 'Kun lokal test av dokumentasjonens mapping.',
    dueDate: due.toISOString().slice(0, 10), areaCode: '3', intent: 'proposal', youthAccess: 'N',
  };
}

test('documented mapper supports both catalog identifier systems and standalone tasks', () => {
  for (const [kind, system] of [['blankettnummer', SYSTEMS.formNumber], ['skjema-id', SYSTEMS.formId]]) {
    const result = buildPayload(input(), { mode: 'catalog', kind, value: 'LOKAL-TEST' });
    assert.equal(result.valid, true, JSON.stringify(result.issues));
    assert.equal(result.payload.resourceType, 'Task');
    assert.deepEqual(result.payload.focus.identifier, { system, value: 'LOKAL-TEST' });
    assert.equal(Object.hasOwn(result.payload, 'basedOn'), false);
    assert.equal(Object.hasOwn(result.payload, 'instantiatesUri'), false);
  }
});

test('documented mapper preserves all languages and definition metadata when selecting another focus', () => {
  const forms = questionnairesFrom(exampleBundle());
  forms[1].item[0].initial = [{ valueString: 'Syntetisk initialverdi' }];
  forms[2].extension = [{ url: 'https://example.org/fhir/StructureDefinition/test', valueString: 'Behold' }];
  const before = structuredClone(forms);
  const result = buildPayload(input(), { mode: 'bundle', questionnaires: forms, focusId: forms[2].id });
  assert.equal(result.valid, true, JSON.stringify(result.issues));
  assert.equal(result.payload.type, 'collection');
  assert.equal(result.payload.entry.length, 4);
  assert.deepEqual(questionnairesFrom(result.payload), before);
  assert.deepEqual(forms, before);
  assert.equal(taskFrom(result.payload).focus.identifier.value, `urn:uuid:${forms[2].id}`);
  assert.equal(result.payload.entry.some(e => 'request' in e || 'response' in e), false);
  const imported = importTask(JSON.stringify(result.payload));
  assert.deepEqual(imported, result.payload);
  assert.equal(validateResource(imported).some(i => i.severity === 'error'), false);
});

test('documented mapper keeps optional appointments and referrals without changing input', () => {
  const data = { ...input(), basedOn: [
    { type: 'Appointment', reference: 'Appointment/11111111-1111-4111-8111-111111111111' },
    { type: 'ServiceRequest', reference: 'ServiceRequest/22222222-2222-4222-8222-222222222222' },
  ] };
  const before = structuredClone(data);
  const forms = questionnairesFrom(exampleBundle());
  for (const source of [
    { mode: 'catalog', kind: 'blankettnummer', value: 'LOKAL-TEST' },
    { mode: 'bundle', questionnaires: forms, focusId: forms[0].id },
  ]) {
    const result = buildPayload(data, source);
    assert.equal(result.valid, true, JSON.stringify(result.issues));
    assert.deepEqual(taskFrom(result.payload).basedOn, before.basedOn);
  }
  assert.deepEqual(data, before);
});

test('documented mapper reports missing recipient and invalid later language definition', () => {
  const catalog = buildPayload({ ...input(), recipient: '' }, { mode: 'catalog', kind: 'blankettnummer', value: 'LOKAL-TEST' });
  assert.equal(catalog.valid, false);
  assert.ok(catalog.issues.some(i => i.path === 'owner.identifier.value'));
  const forms = questionnairesFrom(exampleBundle());
  forms[2].status = 'draft';
  const bundle = buildPayload(input(), { mode: 'bundle', questionnaires: forms, focusId: forms[0].id });
  assert.equal(bundle.valid, false);
  assert.ok(bundle.issues.some(i => i.path === 'Bundle.entry.3.resource.status'));
});

test('documented mapper rejects ambiguous mode, missing focus and duplicate definition IDs', () => {
  assert.throws(() => buildPayload(input(), { mode: 'transaction' }), /catalog eller bundle/);
  assert.throws(() => buildPayload({ ...input(), businessId: '' }, { mode: 'catalog' }), /oppgave-ID/);
  const forms = questionnairesFrom(exampleBundle());
  assert.throws(() => buildPayload(input(), { mode: 'bundle', questionnaires: forms }), /skjemadefinisjon/);
  assert.throws(() => buildPayload(input(), { mode: 'bundle', questionnaires: [forms[0], forms[0]], focusId: forms[0].id }), /unike ID/);
});
