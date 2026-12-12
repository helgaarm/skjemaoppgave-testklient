import { DEFAULT_ENVIRONMENT, getTestEnvironment } from './environments.js';

export const ENVIRONMENT = DEFAULT_ENVIRONMENT;
export const TASK_ENDPOINT = getTestEnvironment(DEFAULT_ENVIRONMENT).endpoint;
export const ISSUER = 'https://helseid-sts.test.nhn.no';
export const SYSTEMS = {
  uuid: 'urn:ietf:rfc:3986',
  formNumber: 'http://helsenorge.no/fhir/blankett-nummer',
  formId: 'http://helsenorge.no/fhir/skjema-id',
  embedding: 'http://helsenorge.no/fhir/questionnaire-embedding-instructions',
  taskInput: 'http://helsenorge.no/fhir/task-input',
  responseAccess: 'http://ehelse.no/fhir/ValueSet/AccessibilityToResponse',
  recipientType: 'http://helsenorge.no/fhir/ValueSet/RecipientType',
  connectionType: 'http://terminology.hl7.org/CodeSystem/endpoint-connection-type',
  herId: 'urn:oid:2.16.578.1.12.4.1.2',
  fnr: 'urn:oid:2.16.578.1.12.4.1.4.1',
  orgnr: 'urn:oid:2.16.578.1.12.4.1.4.101',
  area: 'urn:oid:2.16.578.1.12.4.1.1.7618',
  youthAccess: 'urn:oid:2.16.578.1.12.4.1.1.9603',
  sensitive: 'http://helsenorge.no/fhir/sensitiv-avsender',
  execution: 'http://helsenorge.no/fhir/KanUtforesAv',
  deadline: 'http://helsenorge.no/fhir/StructureDefinition/hn-task-deadline',
};
export const YOUTH_ACCESS = [['N', 'Normal – ungdom og foreldre'], ['NORN_FORANS', 'Kun ungdom'], ['NORN_UNGDOM', 'Kun foreldre']];
export const AREAS = [['1', 'Rettigheter og selvhjelp'], ['2', 'Pasientjournal'], ['3', 'Helsehjelp'], ['4', 'Forvaltning'], ['5', 'Sekundærbruk'], ['6', 'Ungdom']];
export function newTask(uuid = globalThis.crypto.randomUUID()) {
  return {
    resourceType: 'Task',
    meta: { security: [{ system: SYSTEMS.area, code: '3', display: 'Helsehjelp' }] },
    identifier: [{ system: SYSTEMS.uuid, value: `urn:uuid:${uuid}` }],
    status: 'ready', intent: 'proposal',
    code: { text: '' }, description: '',
    focus: { type: 'Questionnaire', identifier: { system: SYSTEMS.formNumber, value: '' } },
    owner: { type: 'Patient', identifier: { system: SYSTEMS.fnr, value: '' } },
    requester: { reference: '#requester-1', type: 'Organization' },
    contained: [{ resourceType: 'Organization', id: 'requester-1', name: '' }],
    restriction: { period: { end: '' } },
  };
}
export function exampleTask() {
  const task = newTask();
  task.code.text = 'Fyll ut testskjema';
  task.description = 'Fyll ut skjemaet på Helsenorge. Bruk bare syntetiske opplysninger i denne testen.';
  task.focus.identifier.value = 'DEMO-BLANKETT'; // Lokal markør, må erstattes før innsending.
  task.contained[0].name = 'Eksempelavsender – test';
  const date = new Date(); date.setUTCDate(date.getUTCDate() + 30);
  task.restriction.period.end = date.toISOString().slice(0, 10);
  return task; // Testperson må alltid velges eksplisitt av operatøren.
}
export const getAt = (value, path) => path.reduce((v, key) => v?.[key], value);
export function setAt(value, path, next) {
  if (!path.length) return next;
  const [key, ...rest] = path;
  if (['__proto__', 'prototype', 'constructor'].includes(String(key))) throw new Error('Ugyldig feltnavn.');
  const copy = Array.isArray(value) ? [...value] : { ...value };
  if (!rest.length && next === undefined) {
    if (Array.isArray(copy)) copy.splice(Number(key), 1); else delete copy[key];
  } else {
    const child = setAt(value?.[key] ?? (typeof rest[0] === 'number' ? [] : {}), rest, next);
    if (next === undefined && child && typeof child === 'object' && Object.keys(child).length === 0) {
      if (Array.isArray(copy)) copy.splice(Number(key), 1); else delete copy[key];
    } else copy[key] = child;
  }
  return copy;
}
export function assertSafeObject(value, depth = 0, budget = { count: 0 }) {
  if (++budget.count > 20000 || depth > 40) throw new Error('FHIR-ressursen er for stor eller har for mange nivåer.');
  if (value && typeof value === 'object') for (const key of Object.keys(value)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('FHIR-ressursen inneholder et ugyldig feltnavn.');
    assertSafeObject(value[key], depth + 1, budget);
  }
}
const uuid = /^(?:urn:uuid:)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Compare UUID identity without changing the identifier serialized in the Task.
export function normalizeUuid(value) {
  return typeof value === 'string' && uuid.test(value) ? value.replace(/^urn:uuid:/i, '').toLowerCase() : undefined;
}
export function businessIdentifier(task) {
  const identifiers = Array.isArray(task?.identifier) ? task.identifier : [];
  const values = new Set(identifiers.filter(i => i?.system === SYSTEMS.uuid).map(i => normalizeUuid(i.value)).filter(Boolean));
  return values.size === 1 ? [...values][0] : undefined;
}
const present = v => typeof v === 'string' && v.trim().length > 0;
function validCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value) || !Number.isFinite(Date.parse(value))) return false;
  const date = value.slice(0, 10);
  return new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
}
export function validateTask(task, outsideYouthAgeRange) {
  const issues = [];
  const add = (path, message, severity = 'error') => issues.push({ path, message, severity });
  if (!task || task.resourceType !== 'Task') { add('resourceType', 'Ressursen må være en FHIR Task.'); return issues; }
  try { assertSafeObject(task); } catch (e) { add('Task', e.message); return issues; }
  if (task.status !== 'ready') add('status', 'En ny oppgave må ha status ready.');
  if (!['proposal', 'plan'].includes(task.intent)) add('intent', 'Velg proposal eller plan.');
  if (task.intent === 'plan') add('intent', 'Plan skal bare brukes når oppgaven er direkte knyttet til helsehjelp.', 'warning');
  if (task.focus?.type !== 'Questionnaire') add('focus.type', 'Skjemaoppgaver må ha focus.type = Questionnaire.');
  if (!businessIdentifier(task)) add('identifier', 'Oppgi én entydig UUID som forretningsidentifikator med system urn:ietf:rfc:3986. Flere ulike UUID-er støttes ikke i denne klienten.');
  if (task.id && !uuid.test(task.id)) add('id', 'Helsenorge krever GUID som ressurs-ID.');
  if (task.id) add('id', 'Ved POST bestemmer Helsenorge ressurs-ID. Bruk identifier til oppfølging.', 'warning');
  for (const [path, value, max, required] of [
    ['code.text', task.code?.text, 250, true], ['description', task.description, 2000, true],
    ['reasonCode.text', task.reasonCode?.text, 250, false], ['statusReason.text', task.statusReason?.text, 250, false],
  ]) {
    if (required && !present(value)) add(path, 'Feltet må fylles ut.');
    if (value !== undefined && typeof value !== 'string') add(path, 'Verdien må være tekst.');
    if (typeof value === 'string' && value.length > max) add(path, `Maksimalt ${max} tegn.`);
  }
  if (Object.hasOwn(task, 'instantiatesUri')) add('instantiatesUri', 'Utelat instantiatesUri når Helsenorges skjemautfyller brukes.');
  if (task.focus?.reference) add('focus.reference', 'Bruk focus.identifier for å identifisere skjemaet.');
  const form = task.focus?.identifier;
  if (![SYSTEMS.formNumber, SYSTEMS.formId, SYSTEMS.uuid].includes(form?.system)) add('focus.identifier.system', 'Velg blankettnummer, skjema-ID eller UUID for vedlagt Questionnaire.');
  if (!present(form?.value)) add('focus.identifier.value', 'Oppgi identifikatoren til skjemaet i valgt testmiljø.');
  if (form?.system === SYSTEMS.uuid && !normalizeUuid(form?.value)) add('focus.identifier.value', 'Vedlagt Questionnaire må refereres med en UUID.');
  if (form?.value === 'DEMO-BLANKETT') add('focus.identifier.value', 'Lokalt eksempel: erstatt DEMO-BLANKETT med et publisert skjema i valgt testmiljø før innsending.', 'warning');
  const embedding = (Array.isArray(task.meta?.tag) ? task.meta.tag : []).filter(t => t?.system === SYSTEMS.embedding);
  if (embedding.length > 1 || embedding.some(t => t.code !== '1')) add('meta.tag', 'Integrert skjemavisning angis én gang med kode 1, eller utelates.');
  const inputs = Array.isArray(task.input) ? task.input : [];
  const responseAccess = inputs.filter(input => Array.isArray(input?.type?.coding) && input.type.coding.some(c => c?.system === SYSTEMS.taskInput && c.code === 'AccessibilityToResponse'));
  if (responseAccess.length > 1) add('input', 'Tilgang til skjemasvaret kan bare angis én gang.');
  for (const input of responseAccess) {
    if (input.valueCoding?.system !== SYSTEMS.responseAccess || input.valueCoding?.code !== '3') add('input', 'AccessibilityToResponse må ha valueCoding med kode 3 og riktig kodesystem, eller utelates.');
    else add('input', 'Begrensning av innbyggers tilgang til kopi av skjemasvaret krever særskilt avtale med NHN.', 'warning');
  }
  for (const [index, input] of inputs.entries()) {
    if (!Array.isArray(input?.type?.coding) || !input.type.coding.some(c => c.system === SYSTEMS.taskInput && c.code === 'Recipient')) continue;
    const codes = Array.isArray(input.valueCodeableConcept?.coding) ? input.valueCodeableConcept.coding : [];
    const code = system => codes.filter(c => c.system === system);
    if (code(SYSTEMS.herId).length !== 1 || !/^[1-9]\d*$/.test(code(SYSTEMS.herId)[0]?.code || '')) add(`input.${index}`, 'Oppgi én gyldig HER-ID for testmottakeren.');
    if (code(SYSTEMS.connectionType).length !== 1 || code(SYSTEMS.connectionType)[0]?.code !== 'kith-amqp') add(`input.${index}`, 'Bruk kith-amqp som transportkode i mottakerinformasjonen. Mottak av skjemasvar er ikke implementert i testklienten.');
    if (code(SYSTEMS.recipientType).length > 1 || code(SYSTEMS.recipientType).some(c => !['MainReceiver', 'OtherReceiver'].includes(c.code))) add(`input.${index}`, 'Velg hovedmottaker eller kopimottaker.');
  }
  if (task.owner?.type !== 'Patient' || task.owner?.identifier?.system !== SYSTEMS.fnr || !/^\d{11}$/.test(task.owner?.identifier?.value ?? '')) add('owner.identifier.value', 'Oppgi testpersonens 11-sifrede fødselsnummer/D-nummer i owner (Patient).');
  const security = Array.isArray(task.meta?.security) ? task.meta.security : [];
  if (security.some(c => c?.system === SYSTEMS.execution && c.code === '6')) add('meta.security', 'KanUtforesAv kode 6 (adressesperre) støttes ikke for skjemaoppgaver i Helsenorges dokumenterte kontrakt. Fjern overstyringen.');
  if (security.some(c => c?.system === SYSTEMS.execution && c.code === '7')) {
    add('meta.security', 'KanUtforesAv kode 7 gjelder ungdom som utfører oppgaven selv. Skjemaoppgaver støtter foreløpig ikke dette, heller ikke med foreldresamtykke. Fjern kode 7 under «Alle FHIR-felt» eller «JSON» før innsending.');
  }
  const access = security.filter(c => c?.system === SYSTEMS.youthAccess);
  if (!access.length && outsideYouthAgeRange !== true) add('meta.security', 'Velg innsyn for mottakere fra 12 til og med 15 år, eller bekreft under Frister og tilgang at testpersonen er utenfor aldersgruppen.');
  if (access.length > 1 || access.some(c => !YOUTH_ACCESS.some(([code]) => c.code === code))) add('meta.security', 'Angi én gyldig innsynskode fra kodeverk 9603.');
  const area = security.filter(c => c?.system === SYSTEMS.area);
  if (area.length !== 1 || !AREAS.some(([c]) => c === area[0]?.code)) add('meta.security', 'Velg ett gyldig tjenesteområde (kodeverk 7618).');
  const ref = task.requester?.reference;
  const contained = Array.isArray(task.contained) ? task.contained : [];
  const org = typeof ref === 'string' && ref.startsWith('#') ? contained.find(r => r?.id === ref.slice(1)) : undefined;
  if (!org || org.resourceType !== 'Organization' || task.requester?.type !== 'Organization') add('requester', 'Avsender må referere til en Organization i contained.');
  if (org && (!present(org.name) || org.name.length > 250)) add('contained.name', 'Oppgi avsenders navn (maksimalt 250 tegn).');
  for (const contact of (Array.isArray(org?.contact) ? org.contact : [])) {
    if (typeof contact?.purpose?.text === 'string' && contact.purpose.text.length > 1024) add('contained.contact.purpose.text', 'Kontaktbeskrivelse kan ha maksimalt 1024 tegn.');
  }
  const end = task.restriction?.period?.end;
  if (!validCalendarDate(end)) add('restriction.period.end', 'Oppgi en gyldig svarfrist.');
  else if (end.slice(0, 10) <= new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo', dateStyle: 'short' }).format(new Date())) add('restriction.period.end', 'Velg en svarfrist i fremtiden.');
  if (task.restriction?.period?.start) add('restriction.period.start', 'Helsenorge dokumenterer ikke støtte for tidligste startdato.', 'warning');
  const extensions = Array.isArray(task.restriction?.extension) ? task.restriction.extension : [];
  for (const item of extensions.filter(x => x?.url === SYSTEMS.deadline)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.valueDate ?? '') || !validCalendarDate(item.valueDate)) add('restriction.extension', 'Absolutt frist må være en gyldig dato.');
    else if (end && item.valueDate < end.slice(0, 10)) add('restriction.extension', 'Absolutt frist kan ikke være før svarfristen.');
  }
  if (Array.isArray(task.note) && task.note.length) add('note', 'Notater støttes bare ved senere oppdatering, ikke ved opprettelse.');
  if (task.priority) add('priority', 'Prioritet benyttes ikke av Helsenorge.', 'warning');
  return issues;
}
