# Kjørbare eksempler

Fra prosjektroten kan du generere JSON-eksempler uten API-kall:

```sh
node --input-type=module -e 'import { exampleTask } from "./shared/task.js"; console.log(JSON.stringify(exampleTask(), null, 2))' > katalogoppgave.json
node --input-type=module -e 'import { exampleBundle } from "./shared/payload.js"; console.log(JSON.stringify(exampleBundle(), null, 2))' > vedlagt-skjema.json
```

Importer filen i klienten. Katalogeksemplet har den lokale markøren `DEMO-BLANKETT`. Bundle-eksemplet har type `collection` og inneholder én Task samt tre syntetiske Questionnaire-ressurser med språk nb, nn og en. Begge eksemplene mangler bevisst testperson. Angi et publisert skjema eller avtalte skjemadefinisjoner, avsender og aktiv testperson før innsending.

Et katalogskjema bruker for eksempel:

```json
{
  "focus": {
    "type": "Questionnaire",
    "identifier": {
      "system": "http://helsenorge.no/fhir/blankett-nummer",
      "value": "AVTALT-BLANKETTNUMMER"
    }
  }
}
```

Dette er et utdrag, ikke en komplett Task. Hele oppgaven bygges av `exampleTask()`. Ikke legg til `instantiatesUri`: skjemaet skal fylles ut i Helsenorge.

For å legge til egne språkfiler i grensesnittet: velg **Bundle med skjemadefinisjoner** under **Hva skal sendes til Helsenorge?**, og deretter **Legg til skjemafiler**. Velg alle JSON-/XML-filene for skjemaet. Alle definisjonene følger med ved eksport og sending; klienten genererer ikke oversettelser.

Mottak av skjemasvar via AMQP er ikke støttet foreløpig. Eksemplene gjelder opprettelse og sending av oppgaven.
