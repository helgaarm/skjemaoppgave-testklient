// Referansemapper fra domenedata. Ingen lagring, tokenhenting eller innsending.
import { newTask, normalizeUuid, SYSTEMS } from '../../shared/task.js';
import { addQuestionnaires, selectQuestionnaire } from '../../shared/payload.js';
import { validateResource } from '../../server/fhir.js';

export function buildPayload(input, source) {
  const uuid = normalizeUuid(input.businessId);
  if (!uuid || uuid === '00000000-0000-0000-0000-000000000000')
    throw new Error('Oppgi en gyldig, lagret oppgave-ID.');
  if (!['proposal', 'plan'].includes(input.intent))
    throw new Error('Velg proposal eller plan ut fra brukstilfellet.');

  const task = newTask(uuid);
  task.intent = input.intent;
  task.code.text = input.title;
  task.description = input.description;
  task.owner.identifier.value = input.recipient;
  task.contained[0].name = input.senderName;
  task.restriction.period.end = input.dueDate;
  task.meta.security = [{ system: SYSTEMS.area, code: input.areaCode }];
  if (input.youthAccess !== undefined) task.meta.security.push({ system: SYSTEMS.youthAccess, code: input.youthAccess });
  if (input.basedOn !== undefined) {
    if (!Array.isArray(input.basedOn)) throw new Error('basedOn må være en liste.');
    if (input.basedOn.length) task.basedOn = structuredClone(input.basedOn);
  }

  let payload;
  if (source?.mode === 'catalog') {
    const systems = { blankettnummer: SYSTEMS.formNumber, 'skjema-id': SYSTEMS.formId };
    if (!Object.hasOwn(systems, source.kind)) throw new Error('Velg blankettnummer eller skjema-id.');
    task.focus.identifier = { system: systems[source.kind], value: source.value };
    payload = task;
  } else if (source?.mode === 'bundle') {
    // Behold alle felter og alle språkversjoner; endre ingen innsendte objekter.
    payload = addQuestionnaires(task, structuredClone(source.questionnaires));
    payload = selectQuestionnaire(payload, source.focusId);
  } else {
    throw new Error('Velg catalog eller bundle.');
  }

  const issues = validateResource(payload, input.outsideYouthAgeRange);
  return { payload, issues, valid: !issues.some(issue => issue.severity === 'error') };
}
