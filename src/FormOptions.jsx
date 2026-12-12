import React from 'react';
import { SYSTEMS } from '../shared/task.js';

export default function FormOptions({ task, onChange }) {
  const tags = Array.isArray(task.meta?.tag) ? task.meta.tag : [];
  const inputs = Array.isArray(task.input) ? task.input : [];
  const isRecipient = input => input?.type?.coding?.some(c => c.system === SYSTEMS.taskInput && c.code === 'Recipient');
  const isResponseAccess = input => input?.type?.coding?.some(c => c.system === SYSTEMS.taskInput && c.code === 'AccessibilityToResponse');
  const responseAccess = inputs.find(isResponseAccess);
  const recipients = inputs.map((input, index) => ({ input, index })).filter(({ input }) => isRecipient(input));
  const update = (index, next) => onChange({ ...task, input: inputs.map((input, i) => i === index ? next : input) });
  function setCode(index, input, system, code) {
    const concept = input.valueCodeableConcept || {};
    const coding = Array.isArray(concept.coding) ? concept.coding : [];
    update(index, { ...input, valueCodeableConcept: { ...concept, coding: [...coding.filter(c => c.system !== system), ...(code ? [{ system, code }] : [])] } });
  }
  return <>
    <label className="checkbox-label"><input type="checkbox" checked={tags.some(t => t.system === SYSTEMS.embedding && t.code === '1')} onChange={e => {
      const next = tags.filter(t => t.system !== SYSTEMS.embedding);
      if (e.target.checked) next.push({ system: SYSTEMS.embedding, code: '1', display: 'Integrert visning i skjemaoppgave' });
      const meta = { ...task.meta }; if (next.length) meta.tag = next; else delete meta.tag;
      onChange({ ...task, meta });
    }} /><span>Be om integrert skjemavisning i oppgaven</span></label>
    <details className="advanced-detail"><summary>Svarmottaker i oppgaven (valgfritt)</summary>
      <p>Disse feltene angir bare mottakerinformasjon i oppgaven. Testklienten støtter foreløpig ikke mottak av skjemasvar via AMQP.</p>
      {recipients.map(({ input, index }, n) => {
        const codes = input.valueCodeableConcept?.coding || [];
        const code = system => codes.find(c => c.system === system)?.code || '';
        return <div className="recipient-fields" key={index}>
          <h3>Mottaker {n + 1}</h3>
          <div className="field"><label htmlFor={`recipient-${index}`}>HER-ID for mottaker {n + 1}</label><input id={`recipient-${index}`} value={code(SYSTEMS.herId)} inputMode="numeric" onChange={e => setCode(index, input, SYSTEMS.herId, e.target.value)} /></div>
          <div className="field"><label htmlFor={`role-${index}`}>Mottakertype {n + 1}</label><select id={`role-${index}`} value={code(SYSTEMS.recipientType)} onChange={e => setCode(index, input, SYSTEMS.recipientType, e.target.value)}><option value="">Ikke angitt</option><option value="MainReceiver">Hovedmottaker</option><option value="OtherReceiver">Kopimottaker</option></select></div>
          <button className="text-button" type="button" onClick={() => { const next = { ...task }; const rest = inputs.filter((_, i) => i !== index); if (rest.length) next.input = rest; else delete next.input; onChange(next); }}>Fjern mottaker {n + 1}</button>
        </div>;
      })}
      <button className="button secondary" type="button" onClick={() => onChange({ ...task, input: [...inputs, { type: { coding: [{ system: SYSTEMS.taskInput, code: 'Recipient' }] }, valueCodeableConcept: { coding: [{ system: SYSTEMS.recipientType, code: 'MainReceiver' }, { system: SYSTEMS.connectionType, code: 'kith-amqp' }, { system: SYSTEMS.herId, code: '' }] } }] })}>Legg til svarmottaker</button>
    </details>
    <details className="advanced-detail"><summary>Innbyggers kopi av skjemasvaret</summary>
      <p id="response-access-help">Innbygger skal normalt kunne beholde en kopi av svaret. Begrensning kan bare brukes i særskilte tilfeller etter avtale med NHN.</p>
      <div className="field"><label htmlFor="response-access">Tilgang til kopi</label>
        <select id="response-access" aria-describedby="response-access-help" value={responseAccess?.valueCoding?.code || ''} onChange={e => {
          const next = inputs.filter(input => !isResponseAccess(input));
          if (e.target.value === '3') next.push({ type: { coding: [{ system: SYSTEMS.taskInput, code: 'AccessibilityToResponse' }] }, valueCoding: { system: SYSTEMS.responseAccess, code: '3', display: 'Kun mottaker ikke innbygger' } });
          const updated = { ...task }; if (next.length) updated.input = next; else delete updated.input;
          onChange(updated);
        }}>
          <option value="">Standard – innbygger kan beholde kopi</option>
          <option value="3">Kun mottaker – krever avtale med NHN</option>
        </select>
      </div>
    </details>
  </>;
}
