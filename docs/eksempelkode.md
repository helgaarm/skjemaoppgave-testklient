# Kjørbare eksempler

Eksemplene lager og validerer FHIR lokalt. De henter ikke token og sender ingen
oppgave til Helsenorge. Bruk Node.js 22.19+ og kjør `npm ci --ignore-scripts`
fra prosjektroten først.

## 1. Generer komplette JSON-filer

```sh
node docs/examples/generate.mjs
```

| Fil | Innhold |
| --- | --- |
| `exports/katalogoppgave.json` | En frittstående Task med katalogmarkøren `DEMO-BLANKETT` |
| `exports/vedlagt-skjema.json` | En collection med én Task og tre syntetiske Questionnaire-ressurser: nb, nn og en |

Generatoren lager nye UUID-er og en svarfrist 30 dager frem i tid. Filene mangler
bevisst testperson. Katalogmarkøren er ikke et reelt publisert skjema, og de
enkle definisjonene er ikke komplette, godkjente SDF-skjemaer.

`exports/` er ignorert av Git og avvist av publiseringskontrollen. Eksisterende
filer overskrives ikke: en fil kan allerede være tilpasset av operatøren. Flytt
den til et egnet lokalt sted før ny generering. Behandle redigerte filer etter
innholdet; en eksempelfil kan bli sensitiv etter at den er fylt ut.

## 2. Importer i testklienten

Start `npm run dev` og bruk **Last inn Task / Bundle** på den genererte filen.
Kontroller at valgt radiokort, sendeknapp og **Dette sendes til Helsenorge**
samsvarer med innholdet. Rediger Task og eksporter igjen; alle språkversjoner
og definisjonsmetadata skal beholdes.

For egne Questionnaire-filer brukes **Legg til skjemafiler**. Velg alle
språkversjoner samtidig eller legg dem til i flere omganger. Dette endrer
ikke resten av oppgaven. Se [brukerveiledningen](brukerveiledning.md).

## 3. Valider fra kommandolinjen

```sh
node docs/examples/validate.mjs exports/katalogoppgave.json
node docs/examples/validate.mjs exports/vedlagt-skjema.json
```

Begge uendrede eksemplene skal gi feil for manglende mottaker og exit-kode `1`.
Katalogeksemplet gir i tillegg merknad om `DEMO-BLANKETT`. Dette er forventet,
ikke et tegn på at installasjonen er feil.

| Exit-kode | Betydning |
| --- | --- |
| `0` | Ingen lokale valideringsfeil; eksterne profil-/tilgangskrav er fortsatt ikke bekreftet |
| `1` | Valideringsfeil eller filen kunne ikke leses/importeres |
| `2` | Manglende eller feil antall filargumenter |

Når du har kontrollert at testpersonen er utenfor aldersgruppen 12–15 år, kan du legge til `--outside-youth-age-range` etter filnavnet. Ellers kreves en gyldig innsynskode i Task.

Valideringen støtter en komplett Task eller Bundle i JSON/FHIR XML. Ved
tilpasning må dere bruke egne avtalte testverdier, skjemadefinisjoner og frister.
Ingen faktisk innsending skjer ved denne kommandoen.

## 4. Map domenedata i egen kode

[build-payload.mjs](examples/build-payload.mjs) eksporterer
`buildPayload(input, source)` og returnerer `{ payload, valid, issues }`.
Strukturelt ugyldige kildevalg, ID-er eller vedlegg kan kaste feil før resultatet
bygges. Håndter dette ved systemets inputgrense.

| Argument | Innhold |
| --- | --- |
| `input` | `businessId`, `recipient`, `senderName`, `title`, `description`, `dueDate`, `areaCode`, `intent`, `youthAccess` eller bekreftet `outsideYouthAgeRange`, eventuelt `basedOn` |
| Katalogkilde | `{ mode: 'catalog', kind: 'blankettnummer', value: '...' }`, alternativt `kind: 'skjema-id'` |
| Bundle-kilde | `{ mode: 'bundle', questionnaires: [...], focusId: '...' }` |

Mapperen krever en allerede valgt forretnings-ID. Den bruker aldri en ny
tilfeldig oppgaveidentitet som løsning på retry. Den kopierer alle vedlagte
definisjoner, velger referansen og validerer hele resultatet. Den implementerer
ikke full profilvalidering, tilgangskontroll, lagring eller transport.

Se [implementasjonsguiden](implementasjonsguide-skjemaoppgaver.md) for komplett
feltmapping, HTTP-eksempel og tilkobling til transportkoden.

## 5. Kontroller at eksemplene fortsatt stemmer

```sh
node --test tests/documentation-examples.test.js
```

Testene kontrollerer begge katalogsystemene, frittstående oppgaver, valgfrie
time-/henvisningsreferanser, alle språk og metadata etter referansebytte,
JSON-rundtur samt feil i senere språkversjoner. De bruker syntetiske lokale
verdier og utfører ingen nettverkskall. Hele prosjektets kontroller er beskrevet
i [verifisering](verifisering.md).
