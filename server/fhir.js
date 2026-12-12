import { Fhir } from 'fhir-tool';
import { assertSafeObject, normalizeUuid } from '../shared/task.js';

import { taskFrom, validatePayload, MAX_PAYLOAD_BYTES, MAX_QUESTIONNAIRES } from '../shared/payload.js';

const fhir = new Fhir(); // Bundled HL7 FHIR R4 4.0.1 base definitions.
// fhir-tool resolves contentReference during XML conversion. Register the same item
// definition for R4 validation and the editor without expanding a recursive tree.
const definitions = fhir.parser.parsedStructureDefinitions;
fhir.parser.parsedStructureDefinitions = { ...definitions,
  '#Questionnaire.item': definitions.Questionnaire._properties.find(p => p._name === 'item'),
};
export function checkEditableStructure(task) {
  assertSafeObject(task);
  function visit(value, def, path) {
    if (def._multiple) {
      if (!Array.isArray(value)) throw new Error(`${path} må være en liste.`);
      for (const item of value) visit(item, { ...def, _multiple: false }, path);
      return;
    }
    const type = def._type;
    const typeSchema = fhir.parser.parsedStructureDefinitions[type];
    const properties = typeSchema?._kind === 'primitive-type' ? [] : def._properties?.length ? def._properties : typeSchema?._properties;
    if (type === 'Resource' || properties?.length) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${path} må være et objekt.`);
      const children = type === 'Resource' ? fhir.parser.parsedStructureDefinitions[value.resourceType]?._properties : properties;
      for (const [key, child] of Object.entries(value)) {
        const childDef = children?.find(p => p._name === key);
        if (childDef) visit(child, childDef, `${path}.${key}`);
      }
    } else {
      const expected = type === 'boolean' ? 'boolean' : ['decimal', 'integer', 'positiveInt', 'unsignedInt'].includes(type) ? 'number' : 'string';
      if (value !== null && typeof value !== expected) throw new Error(`${path} har feil datatype (forventet ${expected}).`);
    }
  }
  visit(task, { _type: task.resourceType }, task.resourceType);
}
export function validateResource(task, outsideYouthAgeRange) {
  const issues = validatePayload(task, outsideYouthAgeRange);
  if (issues.some(i => i.path === 'Task' || i.path === 'resourceType')) return issues;
  try {
    checkEditableStructure(task);
    const result = fhir.validate(task, { errorOnUnexpected: true, skipCodeValidation: true });
    issues.push(...result.messages.filter(i => ['error', 'fatal'].includes(i.severity)).map(i => ({
      path: i.location || 'Task', message: i.message, severity: 'error', source: 'FHIR R4',
    })));
  } catch { issues.push({ path: 'Task', message: 'FHIR-strukturen kunne ikke valideres. Kontroller datatyper og lister.', severity: 'error' }); }
  return issues;
}
function parseResource(text) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > MAX_PAYLOAD_BYTES) throw new Error('Velg en JSON- eller XML-fil på maksimalt 1 MB.');
  if (!text.trim().startsWith('<')) {
    let resource;
    try { resource = JSON.parse(text); }
    catch { throw new Error('Filen inneholder ugyldig JSON. Kontroller syntaksen.'); }
    assertSafeObject(resource);
    if (!resource?.resourceType) throw new Error('Filen må inneholde en FHIR-ressurs.');
    checkEditableStructure(resource);
    return resource;
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('XML med DTD eller egendefinerte entiteter støttes ikke.');
  let task;
  try {
    const validation = fhir.validate(text, { errorOnUnexpected: true, skipCodeValidation: true });
    if (!validation.valid) throw new Error();
    task = fhir.xmlToObj(text);
  } catch { throw new Error('XML-filen har ugyldig FHIR-struktur. Kontroller feltnavn, datatyper og obligatoriske FHIR-felt.'); }
  assertSafeObject(task);
  checkEditableStructure(task);
  return task;
}
export function importTask(text) {
  const payload = parseResource(text);
  taskFrom(payload);
  return payload;
}
export function importQuestionnaires(texts) {
  if (!Array.isArray(texts) || !texts.length || texts.length > MAX_QUESTIONNAIRES || texts.some(text => typeof text !== 'string')) throw new Error('Velg én eller flere JSON-/XML-filer med skjemadefinisjoner.');
  if (texts.reduce((size, text) => size + Buffer.byteLength(text), 0) > MAX_PAYLOAD_BYTES) throw new Error('Skjemafilene kan samlet være maksimalt 1 MB.');
  const forms = texts.flatMap(text => {
    const resource = parseResource(text);
    if (resource.resourceType === 'Questionnaire') return [resource];
    if (resource.resourceType !== 'Bundle' || resource.type !== 'collection' || !Array.isArray(resource.entry) || !resource.entry.length || resource.entry.some(e => e?.resource?.resourceType !== 'Questionnaire' || Object.hasOwn(e, 'request') || Object.hasOwn(e, 'response'))) throw new Error('Last opp Questionnaire-filer eller en collection med bare skjemadefinisjoner. Bruk «Last inn Task / Bundle» for en komplett oppgave.');
    for (const entry of resource.entry) if (entry.fullUrl && normalizeUuid(entry.fullUrl) !== normalizeUuid(entry.resource.id)) throw new Error('Skjemadefinisjonens fullUrl må samsvare med Questionnaire.id.');
    return resource.entry.map(e => e.resource);
  });
  if (forms.length > MAX_QUESTIONNAIRES) throw new Error(`Klienten støtter maksimalt ${MAX_QUESTIONNAIRES} skjemadefinisjoner.`);
  assertSafeObject(forms);
  return forms;
}
export function fieldSchema() {
  const schemas = fhir.parser.parsedStructureDefinitions;
  const result = {};
  const resources = ['Task', 'Organization', 'Practitioner', 'Patient', 'Questionnaire', 'Bundle'];
  function compact(properties) {
    return (properties ?? []).map(p => ({ name: p._name, type: p._type,
      multiple: !!p._multiple, required: !!p._required, ...(p._choice ? { choice: p._choice } : {}),
      ...(p._properties?.length ? { properties: compact(p._properties) } : {}) }));
  }
  for (const [name, schema] of Object.entries(schemas)) {
    if (schema._kind !== 'resource' || resources.includes(name)) result[name] = schema._kind === 'primitive-type' ? [] : compact(schema._properties);
  }
  return result;
}
