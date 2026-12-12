import test from 'node:test';
import assert from 'node:assert/strict';
import { Fhir } from 'fhir-tool';
import { exampleTask, SYSTEMS } from '../shared/task.js';
import { exampleBundle, taskFrom, updateTask } from '../shared/payload.js';
import { importTask, importQuestionnaires, validateResource } from '../server/fhir.js';

const errors = payload => validateResource(payload, true).filter(i => i.severity === 'error');
const catalog = () => { const t = exampleTask(); t.owner.identifier.value = '12345678901'; t.focus.identifier.value = 'TEST-BLANKETT'; return t; };
const bundle = () => { const b = exampleBundle(); taskFrom(b).owner.identifier.value = '12345678901'; return b; };

test('catalog identifiers and optional embedding replace external launch URLs', () => {
  for (const system of [SYSTEMS.formNumber, SYSTEMS.formId]) {
    const task = catalog(); task.focus.identifier.system = system;
    task.meta.tag = [{ system: SYSTEMS.embedding, code: '1' }];
    assert.deepEqual(errors(task), []);
    assert.equal(Object.hasOwn(task, 'instantiatesUri'), false);
    for (const value of ['', 'https://test.example/form']) {
      assert.ok(errors({ ...task, instantiatesUri: value }).some(i => i.path === 'instantiatesUri'));
    }
  }
  const task = catalog(); delete task.focus.identifier;
  assert.ok(errors(task).some(i => i.path === 'focus.identifier.value'));
});
test('embedded display validates known codes without destroying unrelated tags', () => {
  const task = catalog(); task.meta.tag = [{ system: 'https://example.test/custom', code: 'keep' }, { system: SYSTEMS.embedding, code: '1' }];
  assert.deepEqual(errors(task), []);
  task.meta.tag.push({ system: SYSTEMS.embedding, code: '1' });
  assert.ok(errors(task).some(i => i.path === 'meta.tag'));
});
test('AMQP recipients require a single HER-ID and transport, with optional receiver role', () => {
  const task = catalog();
  const recipient = { type: { coding: [{ system: SYSTEMS.taskInput, code: 'Recipient' }] }, valueCodeableConcept: { coding: [{ system: SYSTEMS.herId, code: '98765' }, { system: SYSTEMS.connectionType, code: 'kith-amqp' }] } };
  task.input = [recipient]; assert.deepEqual(errors(task), []);
  recipient.valueCodeableConcept.coding[1].code = 'hl7-fhir-rest'; assert.ok(errors(task).some(i => i.path === 'input.0'));
  recipient.valueCodeableConcept.coding[1].code = 'kith-amqp';
  recipient.valueCodeableConcept.coding.push({ system: SYSTEMS.herId, code: '12345' }); assert.ok(errors(task).some(i => i.path === 'input.0'));
});
test('response-copy restriction is optional, explicit and limited to the documented code', () => {
  const task = catalog();
  assert.ok(!validateResource(task).some(i => i.message.includes('særskilt avtale')));
  const restriction = { type: { coding: [{ system: SYSTEMS.taskInput, code: 'AccessibilityToResponse' }] }, valueCoding: { system: SYSTEMS.responseAccess, code: '3' } };
  task.input = [restriction];
  assert.deepEqual(errors(task), []);
  assert.ok(validateResource(task).some(i => i.severity === 'warning' && i.message.includes('særskilt avtale')));
  for (const valueCoding of [{ system: SYSTEMS.responseAccess, code: '1' }, { system: 'https://example.test/wrong-system', code: '3' }, undefined]) {
    task.input = [{ ...restriction, valueCoding }];
    assert.ok(errors(task).some(i => i.path === 'input'));
  }
  task.input = [restriction, restriction];
  assert.ok(errors(task).some(i => i.message.includes('én gang')));
});
test('questionnaire tasks reject address-protection override while preserving supported representation codes', () => {
  const task = catalog();
  task.meta.security.push({ system: SYSTEMS.execution, code: '2' }, { system: SYSTEMS.execution, code: '4' });
  assert.deepEqual(errors(task), []);
  task.meta.security.push({ system: SYSTEMS.execution, code: '6' });
  assert.ok(errors(task).some(i => i.path === 'meta.security' && i.message.includes('kode 6')));
});
test('catalog and bundled tasks support no context or one or several Appointment/ServiceRequest references', () => {
  for (const types of [[], ['Appointment'], ['ServiceRequest'], ['Appointment', 'Appointment', 'ServiceRequest', 'ServiceRequest']]) {
    for (const initial of [catalog(), bundle()]) {
      const task = taskFrom(initial);
      assert.equal(Object.hasOwn(task, 'basedOn'), false);
      if (types.length) task.basedOn = types.map(type => ({ type, identifier: { system: SYSTEMS.uuid, value: `urn:uuid:${crypto.randomUUID()}` }, display: 'Syntetisk kontekst' }));
      task.input = [{ type: { coding: [{ system: SYSTEMS.taskInput, code: 'AccessibilityToResponse' }] }, valueCoding: { system: SYSTEMS.responseAccess, code: '3' } }];
      const payload = updateTask(initial, task);
      assert.deepEqual(errors(payload), []);
      for (const source of [JSON.stringify(payload), new Fhir().objToXml(payload)]) {
        assert.deepEqual(importTask(source), payload);
      }
    }
  }
});
test('Task and Questionnaire round-trip together, including extensions and initial values', () => {
  const b = bundle(); const q = b.entry[1].resource;
  q.item[0].initial = [{ valueString: 'Syntetisk forhåndsverdi' }];
  q.extension = [{ url: 'https://example.test/extension', valueBoolean: true }];
  assert.deepEqual(errors(b), []);
  assert.deepEqual(importTask(JSON.stringify(b)), b);
  assert.deepEqual(importTask(new Fhir().objToXml(b)), b);
  const updated = updateTask(b, { ...taskFrom(b), description: 'Ny oppgavetekst' });
  assert.deepEqual(updated.entry.slice(1), b.entry.slice(1));
  assert.equal(b.type, 'collection');
  assert.deepEqual(b.entry.slice(1).map(e => e.resource.language), ['nb', 'nn', 'en']);
  assert.ok(b.entry.every(e => !Object.hasOwn(e, 'request')));
  assert.equal(updated.entry[0].resource.description, 'Ny oppgavetekst');
});
test('nested XML and JSON forms and collection entries without fullUrl round-trip and validate', () => {
  const b = bundle();
  for (const entry of b.entry) delete entry.fullUrl;
  const q = b.entry[1].resource;
  q.item = [{ linkId: 'outer', type: 'group', item: [{ linkId: 'inner', type: 'group', item: q.item }] }];
  for (const encode of [JSON.stringify, value => new Fhir().objToXml(value)]) {
    assert.deepEqual(importQuestionnaires([encode(q)]), [q]);
    assert.deepEqual(importTask(encode(b)), b);
    assert.deepEqual(errors(b), []);
  }
  const leaf = q.item[0].item[0].item[0];
  leaf.required = 'wrong type';
  assert.throws(() => importQuestionnaires([JSON.stringify(q)]));
  delete leaf.required; delete leaf.linkId;
  assert.ok(errors(b).some(issue => issue.path.includes('linkId')));
});

test('dangling or ambiguous bundles and external transaction targets are rejected', () => {
  const variants = [
    b => { b.type = 'transaction'; },
    b => { b.entry.push(b.entry[0]); },
    b => { b.entry[1].resource.id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'; },
    b => { b.entry[1].request = { method: 'POST', url: 'https://unexpected.example/Questionnaire' }; },
    b => { b.entry[1].fullUrl = b.entry[0].fullUrl; },
    b => { b.entry[1].resource.item[0].unknown = 'bad'; },
    b => { b.entry[1].resource.item[0].type = 23; },
    b => { b.entry[1].resource.status = 'draft'; },
    b => { b.entry[2].resource.status = 'draft'; },
    b => { b.entry[2].resource.id = b.entry[1].resource.id; },
    b => { b.entry[2].resource.language = 23; },
    b => { b.entry[3].response = {}; },
    b => { b.entry.push(null); },
    b => { b.entry.push({ resource: { resourceType: 'Observation' } }); },
    b => { b.entry.splice(1); },
  ];
  for (const mutate of variants) { const b = bundle(); mutate(b); assert.ok(errors(b).length, mutate.toString()); }
  assert.ok(errors(taskFrom(bundle())).some(i => i.path === 'focus.identifier'));
  assert.throws(() => importTask(JSON.stringify({ resourceType: 'Bundle', type: 'transaction', entry: [] })));
});
