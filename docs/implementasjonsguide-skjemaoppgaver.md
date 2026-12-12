# Implementere skjemaoppgaver i eget system

Denne guiden er for aktører som vil bruke testklienten som referanse når de
bygger en egen integrasjon. Den dekker oppgavebygging, skjemavalg, HelseID,
innsending og oppfølging av API-kvitteringen. Frontend kan bygges med valgfri
teknologi; mapping og transport hører hjemme i egen backend.

For å bruke selve appen, se [brukerveiledningen](brukerveiledning.md). Guiden
beskriver repoets implementasjon og anbefalinger, ikke en godkjenning fra NHN.
Bruk [kildene](kilder.md) og [oppkoblingssjekklisten](sjekkliste-oppkobling-oppgave-api.md)
til å bekrefte kontrakt, profil og tilgang i deres miljø.

## Innhold

- [1. Flyt og ansvar](#1-flyt-og-ansvar)
- [2. Arkitektur i eget system](#2-arkitektur-i-eget-system)
- [3. Fra domenedata til FHIR](#3-fra-domenedata-til-fhir)
- [4. To former for payload](#4-to-former-for-payload)
- [5. Bygg og valider uten nettverk](#5-bygg-og-valider-uten-nettverk)
- [6. Innsending fra egen backend](#6-innsending-fra-egen-backend)
- [7. Kvittering og varig leveringskontroll](#7-kvittering-og-varig-leveringskontroll)
- [8. Tilgang, livsløp og skjemasvar](#8-tilgang-livsløp-og-skjemasvar)
- [9. Finn frem i kildekoden](#9-finn-frem-i-kildekoden)
- [10. Fra eksempel til egen integrasjon](#10-fra-eksempel-til-egen-integrasjon)

## 1. Flyt og ansvar

Den eksterne applikasjonen fyller ut **oppgaven**. Innbyggeren fyller deretter ut
**skjemaet i Helsenorge**. Oppgaven sendes enten med en katalogreferanse eller i
en collection-Bundle sammen med alle nødvendige skjemadefinisjoner.

```mermaid
sequenceDiagram
    participant F as Aktørens fagsystem
    participant B as Egen integrasjonsbackend
    participant A as Helsenorge Oppgave API
    actor I as Innbygger eller representant
    F->>B: Bestill oppgave med stabil identitet
    B->>B: Velg skjemakilde, map og valider
    alt Skjema finnes i katalogen
        B->>A: Task med katalogreferanse
    else Skjemadefinisjonene legges ved
        B->>A: collection med Task og alle språkversjoner
    end
    A-->>B: Kvittering for oppgaveinnsending
    I->>A: Åpne oppgaven i Helsenorge
    I->>A: Fyll ut og send inn skjema i Helsenorges skjemautfyller
    Note over B,A: Mottak av skjemasvar via AMQP inngår ikke i testklienten
```

Skill mellom **akseptert oppgave**, **utfylt skjema** og **mottatt og behandlet
skjemasvar**. API-kvitteringen observerer det første. Testklienten gir ingen
automatisk bekreftelse på de to siste.

En oppgave kan være frittstående. En time eller henvisning er ikke nødvendig
for å bestille den. Det skal heller ikke opprettes en ekstern startadresse
eller en SMART/OIDC-uthoppsflyt for denne skjemautfylleren.

## 2. Arkitektur i eget system

```mermaid
flowchart TB
    D[Domenetjeneste og lokal autorisasjon] --> M[Mapping av Task og skjemakilde]
    M --> V[Validering av hele payloaden]
    V --> O[(Bestilling og varig utboks)]
    O --> S[Sender med kontroll av tidligere forsøk]
    S --> H[HelseID og beskyttet nøkkel]
    S --> A[Helsenorge Oppgave API]
    S --> R[(Kvittering og leveringsstatus)]
```

En varig utboks er en anbefaling for aktørens løsning. Den finnes ikke i
testklienten. Lagre bestillingen sammen med domenets utløsende hendelse, og la
en kontrollert sender håndtere nettverk og kvittering. Mapping kan da testes
uten nettverk, mens transport kan testes med en lokal testdobbel.

Tre beslutninger må tas eksplisitt av domenet: hvem oppgaven gjelder, hvilken
virksomhet det sendes på vegne av, og hvilket skjema med hvilke språk som skal
brukes. Ikke la en URL, et virksomhetsnummer eller skjemavalg fra uautorisert
brukerinput styre API-kallet direkte.

Testklientens lokale sesjon og CSRF-vern er laget for én operatør. En egen
flerbrukerbackend trenger selv operatørinnlogging, autorisasjon, kundeskille,
sporbarhet, lagringsregler og nøkkelforvaltning.

## 3. Fra domenedata til FHIR

Tabellen beskriver de feltene klienten bygger og kontrollerer. Full kontrakt
og betingede krav følger [FHIR Task](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/742948883).

| Domenedata | FHIR-felt og regel i klienten |
| --- | --- |
| Stabil identitet for bestillingen | `identifier[].system = urn:ietf:rfc:3986`, `value = urn:uuid:<UUID>` |
| Ny oppgave | `status = ready` |
| Hensikt | `intent = proposal` eller `plan`; plan bare ved direkte tilknytning til helsehjelp |
| Tittel og forklaring | `code.text` (maks 250 tegn), `description` (maks 2000) |
| Skjematype | `focus.type = Questionnaire`; se identifikatorsystemer nedenfor |
| Innbygger | `owner.type = Patient`, `owner.identifier.system = urn:oid:2.16.578.1.12.4.1.4.1`, 11-sifret verdi |
| Avsender | `requester.type = Organization`, intern referanse til Organization i `contained`; navn maks 250 tegn |
| Kontaktinformasjon | Eksempelvis `contained[].contact[].purpose.text`, maks 1024 tegn |
| Svarfrist | `restriction.period.end`; klienten krever dato i fremtiden, sammenlignet med dagens dato i Europe/Oslo |
| Absolutt frist, valgfri | `restriction.extension[]` med URL `http://helsenorge.no/fhir/StructureDefinition/hn-task-deadline` og `valueDate`; tidligst svarfristen |
| Tjenesteområde | Én `meta.security` med system `urn:oid:2.16.578.1.12.4.1.1.7618` og avtalt kode 1–6 |
| Sensitiv avsender, påkrevd når navnet er sensitivt | `meta.security` med system `http://helsenorge.no/fhir/sensitiv-avsender`, kode `1` |
| Integrert skjemavisning, valgfri | `meta.tag` med system `http://helsenorge.no/fhir/questionnaire-embedding-instructions`, kode `1` |
| Timer/henvisninger, valgfrie | `basedOn[]` med avtalte Appointment-/ServiceRequest-referanser; utelates for frittstående oppgaver |

Klientens kontroll av 11 siffer verifiserer ikke identitet, digital aktivitet
eller at verdien er syntetisk. Velg testperson gjennom avtalt testoppsett.

### Identitetene må ha ulike roller

| Identitet | Bruk |
| --- | --- |
| `Task.identifier` | Stabil forretningsidentitet. Opprett én gang per logisk bestilling og lagre i eget system. |
| `Task.id` | Ressurs-ID; Helsenorge bestemmer den ved POST. Ikke bruk en ny lokal ressurs-ID som løsning på en ukjent levering. |
| `Bundle.entry.fullUrl` for Task | Intern identitet i collection. Er ikke API-kvitteringen eller en serveradresse. |
| `Questionnaire.id` og tilhørende `fullUrl` | Identifiserer hver vedlagt definisjon. Alle må være unike i Bundle. |
| `X-Correlation-ID` | Sporer et HTTP-kall; erstatter ikke bestillingens identitet eller varig leveringskontroll. |

Normaliser UUID til samme form ved sammenligning. Store/små bokstaver og
`urn:uuid:`-prefiks skal ikke skape ulike logiske oppgaver. Klienten krever én
entydig UUID under forretningsidentifikatorens system; dette er en lokal
begrensning, ikke et generelt krav om bare én FHIR-identifikator.

### Valgfri kontekst

Helsenorges eksempler bruker en global forretningsidentifikator på referansen til timen eller henvisningen. Følgende syntetiske UUID-er illustrerer formen. [FHIR Task, basedOn](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/742948883)

```json
{
  "basedOn": [
    {
      "type": "Appointment",
      "identifier": { "system": "urn:ietf:rfc:3986", "value": "urn:uuid:11111111-1111-4111-8111-111111111111" }
    },
    {
      "type": "ServiceRequest",
      "identifier": { "system": "urn:ietf:rfc:3986", "value": "urn:uuid:22222222-2222-4222-8222-222222222222" }
    }
  ]
}
```

Fjern hele `basedOn` når konteksten ikke gjelder. Klienten henter ikke disse
ressursene, og de skal ikke legges inn som ekstra Bundle-entry i denne klienten.

## 4. To former for payload

### A. Task med katalogreferanse

| Referanse | `focus.identifier.system` | `value` |
| --- | --- | --- |
| Blankettnummer | `http://helsenorge.no/fhir/blankett-nummer` | Avtalt blankettnummer i valgt miljø |
| Skjema-ID | `http://helsenorge.no/fhir/skjema-id` | Avtalt skjema-ID i valgt miljø |

Blankettnummer viser til det logiske skjemaet, mens skjema-ID velger en bestemt
skjemainstans. Avklar versjon og publisering med skjemaforvalter. Klienten
slår ikke opp eller oversetter katalogreferansen.

Følgende JSON er en lesemal. `DIN_TESTPERSON`, `AVTALT-BLANKETTNUMMER`, dato,
tjenesteområde og eksempel-UUID må tilpasses før bruk. Den manglende reelle
testpersonen gjør at malen ikke passerer lokal validering uendret.

```json
{
  "resourceType": "Task",
  "meta": {
    "security": [{ "system": "urn:oid:2.16.578.1.12.4.1.1.7618", "code": "3" }]
  },
  "identifier": [{ "system": "urn:ietf:rfc:3986", "value": "urn:uuid:33333333-3333-4333-8333-333333333333" }],
  "status": "ready",
  "intent": "proposal",
  "code": { "text": "Fyll ut skjemaet" },
  "description": "Fyll ut skjemaet i Helsenorge. Kontakt avsender ved spørsmål.",
  "focus": {
    "type": "Questionnaire",
    "identifier": { "system": "http://helsenorge.no/fhir/blankett-nummer", "value": "AVTALT-BLANKETTNUMMER" }
  },
  "owner": {
    "type": "Patient",
    "identifier": { "system": "urn:oid:2.16.578.1.12.4.1.4.1", "value": "DIN_TESTPERSON" }
  },
  "requester": { "type": "Organization", "reference": "#sender" },
  "contained": [{ "resourceType": "Organization", "id": "sender", "name": "Avtalt testavsender" }],
  "restriction": { "period": { "end": "2027-06-01" } }
}
```

Send bare Task til `/oppgave/v1/Task`. Utelat `instantiatesUri` helt, også en
tom verdi. Bruk `focus.identifier`, ikke en ekstern utfyllingslenke eller
`focus.reference`.

### B. Collection med Task og alle skjemadefinisjoner

```text
Bundle (type = collection)
  entry[0]: Task med focus.identifier = urn:uuid:<id-nb>
  entry[1]: Questionnaire id-nb, language nb, fullUrl urn:uuid:<id-nb>
  entry[2]: Questionnaire id-nn, language nn, fullUrl urn:uuid:<id-nn>
  entry[3]: Questionnaire id-en, language en, fullUrl urn:uuid:<id-en>
```

Dette er en strukturskisse. [Eksempelgeneratoren](eksempelkode.md) lager komplett
JSON med faktiske UUID-er. Reglene for klientens collection er:

1. `resourceType = Bundle`, `type = collection` og nøyaktig én Task.
2. Én eller flere Questionnaire-ressurser, inkludert alle språkversjonene.
3. Hver Questionnaire har en unik GUID uten URN-prefiks som `id`, `status = active`
   og eventuelt `fullUrl = urn:uuid:<id>` i entry.
4. Task har `focus.type = Questionnaire`; identifikatorsystemet er
   `urn:ietf:rfc:3986`, med verdi `urn:uuid:<id>` som peker til én vedlagt definisjon.
5. Alle angitte `fullUrl` skal være unike. Collection har ingen `entry.request` eller
   `entry.response`; hele payloaden sendes til `/oppgave/v1/Bundle`.

Referansen velger ikke hvilke vedlegg som skal sendes: **alle definisjonene
beholdes**, også når Task peker til en annen språkversjon. `language` alene
beviser ikke at en definisjon er profilriktig eller at Helsenorge kan knytte
variantene sammen. Avklar nødvendig SDF-metadata, versjoner, kobling mellom
språk og valgt inngangsdefinisjon med skjemaforvalter/NHN.

Bevar item, initialverdier, extensions og andre definisjonsmetadata ved mapping,
redigering og serialisering. Ikke konstruer en ny Questionnaire ved bare å
kopiere feltene som er synlige i brukerflaten. Klienten verken oversetter
skjemaet eller henter preutfylling fra et eksternt FHIR-API.

Lokale grenser: 1 MB samlet payload og 1–100 Questionnaire-ressurser. Andre
støtteressurser som egne Bundle-entry støttes ikke. Dette er klientens rammer,
ikke en generell størrelses- eller ressursbegrensning i Helsenorge.

## 5. Bygg og valider uten nettverk

[build-payload.mjs](examples/build-payload.mjs) er et kjørbart Node-eksempel som
mapper domenedata til begge payloadvariantene og bruker repoets validator.
Importstien under gjelder kode plassert i `docs/examples/`:

```javascript
import { buildPayload } from './build-payload.mjs';

const result = buildPayload({
  businessId: bestilling.oppgaveUuid, // Lagret én gang for denne bestillingen
  recipient: bestilling.testperson,
  senderName: bestilling.avsender,
  title: bestilling.tittel,
  description: bestilling.beskrivelse,
  dueDate: bestilling.svarfrist,       // YYYY-MM-DD
  areaCode: bestilling.tjenesteomrade,
  youthAccess: bestilling.innsynskode,
  outsideYouthAgeRange: bestilling.utenforAldersgruppen,
  intent: bestilling.hensikt,
  basedOn: bestilling.kontekst         // Kan utelates helt
}, {
  mode: 'catalog',
  kind: 'blankettnummer',              // Alternativ: 'skjema-id'
  value: bestilling.skjemareferanse
});

if (!result.valid) {
  // Presenter result.issues for autorisert operatør. Ikke send.
}
```

For vedlagte språkversjoner bruker samme funksjon denne kilden:

```javascript
const source = {
  mode: 'bundle',
  questionnaires: [bokmal, nynorsk, engelsk], // Ferdige, avtalte definisjoner
  focusId: bokmal.id
};
const result = buildPayload(domenedata, source);
```

Eksemplet utfører ingen nettverkskall. Validatoren dekker FHIR R4-grunnstruktur
og utvalgte Helsenorge-regler; full SDF-profil og terminologi er ikke validert.
En lokal `valid: true` må ikke brukes som bevis på ekstern API-aksept.

For andre språk, inkludert C#/.NET: bruk samme feltmapping og kontroller
serialisert JSON mot [validatoren](eksempelkode.md) eller testklientens import.
Med Firely må R4-modellen serialiseres med en FHIR-serializer. Vanlig
objektserialisering av en SDK-modell er ikke i seg selv FHIR JSON. Se
[Firelys serialisering](https://docs.fire.ly/projects/Firely-NET-SDK/en/latest/parsing/serialization.html).

## 6. Innsending fra egen backend

Bruk [HelseID-veiledningen](helseid.md) for registrering, virksomhet, token,
DPoP og miljø. Følgende viser forbindelsen mellom deres mapper og repoets
transport. Det er et integrasjonsutdrag; variablene `bestilling`, `result`, `client` og
`leveringslager` leveres av egen applikasjon.

```javascript
import { randomUUID } from 'node:crypto';
import { businessIdentifier } from '../../shared/task.js';
import { taskFrom } from '../../shared/payload.js';
import { validateResource } from '../../server/fhir.js';

const payload = result.payload;
const issues = validateResource(payload, bestilling.utenforAldersgruppen);
if (issues.some(i => i.severity === 'error')) throw new Error('Ugyldig oppgave');

const environment = 'test02';
const businessId = businessIdentifier(taskFrom(payload));
const correlationId = randomUUID();

// Egen varig, atomisk reservasjon må skje før HTTP-kallet.
await leveringslager.reserver({ businessId, environment, correlationId });
try {
  // Navnet sendTask gjelder også en komplett collection-Bundle.
  const receipt = await client.sendTask(payload, correlationId, environment);
  await leveringslager.registrerResultat({ businessId, environment, receipt });
} catch (error) {
  // Behold reservasjonen ved ukjent utfall; ingen automatisk ny POST.
  await leveringslager.registrerUavklart({ businessId, environment, correlationId });
  throw error;
}
```

`leveringslager` er pseudokode for deres varige lagring, ikke en modul i repoet.
Håndter også feil under lagring og prosesskrasj som uavklarte forsøk. En feil
ved tokenhenting kan klassifiseres som «ikke sendt» når dere faktisk vet at
API-kallet aldri startet.

Klienten opprettes én gang per konfigurasjonskontekst med
`createHelseIdClient` fra [server/auth.js](../server/auth.js). Normal serveroppstart
bruker [connection-settings.js](../server/connection-settings.js), som også leser
lagret TTT-oppsett. Et direkte `createHelseIdClient()`-kall leser bare miljøet.
Ved egen prosess må dere også ta stilling til proxy, nøkkellagring og token-cache.

`sendTask` er en transportmetode, ikke en komplett sikker innsendingsgrense.
Den gjør ikke lokal FHIR-validering, operatørautorisasjon, testdatabekreftelse
eller varig duplikatkontroll. Testklientens [server/app.js](../server/app.js)
legger på lokale kontroller. Aktørens backend må håndtere tilsvarende ansvar.

### HTTP-kontrakten på utsiden

Dette er en lesemal, med plassholdere i stedet for autentiseringsmateriale:

```http
POST /oppgave/v1/Bundle HTTP/1.1
Host: eksternapi.hn2.test.nhn.no
Content-Type: application/fhir+json
Accept: application/fhir+json
Authorization: DPoP <access-token>
DPoP: <nytt-signert-bevis-for-bundle-endepunktet>
X-Correlation-ID: <uuid-for-kallet>

<hele collection-Bundle som JSON>
```

For katalogreferanse brukes `/oppgave/v1/Task` og bare Task som body. Ikke send
testklientens lokale konvolutt med tilkoblingsversjon, aldersbekreftelse og testdatabekreftelse til
Helsenorge. Den hører bare til [det lokale API-et](lokalt-api.md).

## 7. Kvittering og varig leveringskontroll

| Utfall | Håndtering i egen integrasjon |
| --- | --- |
| Bekreftet opprettelse | Registrer miljø, stabil oppgave-ID, korrelasjons-ID, tidspunkt, status og eventuell Location/ressurs-ID. Stopp nye opprettelsesforsøk for samme bestilling. |
| Entydig validerings-/forretningsavslag | Bevar feilkode og nødvendig diagnostikk. Rett årsaken før et kontrollert nytt forsøk. |
| `401`/`403` | Undersøk klient, scope, DPoP, virksomhet og miljø. Ikke bytt mottaker eller oppgave-ID for å omgå avslaget. |
| Duplikatmelding | Avstem tidligere forsøk. En duplikatfeil er ikke alene en full kvittering for innholdet dere ønsket å sende. |
| Timeout, nettverksbrudd, ufullstendig respons, `408` eller `5xx` | Behandle som mulig levering. Sperr automatisk ny POST og avklar utfallet. |
| Feil før HTTP-innsending startet | Registrer «ikke sendt» når dette er bekreftet. Vurder nytt forsøk etter at årsaken er rettet. |

Oppgave API beskriver `201 Created` ved opprettelse. Undersøk hele responsen og
avklart kontrakt for valgt operasjon. Ikke anta at enhver `2xx` inneholder en
Task eller at en collection-respons kan tolkes som en transaction-response.
Klientens transport returnerer `ok`, `status`, `body`, `location`,
`correlationId`, `environment`, `receivedAt` og `deliveryUnknown`.

HTTP-feil kan være OperationOutcome, OAuth-JSON eller ren tekst. Håndter dem
som data med begrenset størrelse. Responsbody kan inneholde sensitivt innhold
og bør ikke ukritisk havne i logger eller et offentlig issue.

### Forslag til lokale leveringstilstander

Dette er lokale tilstander i aktørens løsning, **ikke** nye verdier for `Task.status`:

```mermaid
stateDiagram-v2
    [*] --> Klar: Bestilling lagret med stabil ID
    Klar --> Sender: Varig reservasjon
    Sender --> Akseptert: Bekreftet opprettelse
    Sender --> Avvist: Entydig avslag
    Sender --> Ukjent: Brudd eller uavklart utfall
    Avvist --> Klar: Årsak rettet og nytt forsøk besluttet
    Ukjent --> Avklart: Kontrollert avstemming
    Akseptert --> [*]
    Avklart --> [*]
```

Bruk en databasebegrensning eller tilsvarende atomisk mekanisme som hindrer to
arbeidere i å sende samme bestilling samtidig. Nøkkelen bør omfatte virksomhet,
miljø og stabil oppgave-ID. Et krasj etter utsending, men før lagret kvittering,
gir også ukjent levering. En ny UUID løser ikke den usikkerheten.

Avklar med NHN hvilke oppslag eller prosedyrer dere kan bruke til avstemming.
Ikke anta støtte for generelle FHIR-søk eller `If-None-Exist` uten at dette
inngår i Oppgave-kontrakten. Klienten implementerer ikke avstemming.

Klienten har bare duplikatsperre i minnet, per miljø og 30-minutters serverøkt,
etter akseptert eller ukjent levering. Sperren følger forretnings-ID-en også
ved bytte mellom Task og Bundle. Den overlever ikke nødvendigvis ny økt eller
serveromstart og kan ikke erstatte varig leveringskontroll.

## 8. Tilgang, livsløp og skjemasvar

`Task.owner` skal fortsatt være innbyggeren når noen representerer vedkommende. For alderen 12–15 år krever Helsenorge et eksplisitt innsynsvalg med kodeverk 9603, også når både ungdom og foreldre skal ha innsyn. Klienten godtar én av kodene `N`, `NORN_FORANS` og `NORN_UNGDOM`. For testpersoner utenfor aldersgruppen kan operatøren i stedet bekrefte alderen lokalt. Denne bekreftelsen inngår bare i det lokale API-kallet. `KanUtforesAv` styrer hvem som kan utføre oppgaven. `AccessibilityToResponse` gjelder tilgang til en kopi av svaret. [Felles FHIR-metadata](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/743014401) · [Task.input](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/872415248)

Ungdom under 16 år kan foreløpig ikke selv motta eller utføre skjemaoppgaver, heller ikke med foreldresamtykke. Foreldre med rett til å representere barnet og tilgang til oppgaven kan motta den og fylle ut skjemaet. Ved eksplisitt foreldrerepresentasjon brukes `KanUtforesAv` kode `2` for barn under 12 år og `3` for barn fra 12 til og med 15 år.

Avklar tjenesteområde, sensitiv avsender, ungdom, foreldre og fullmakt for det
konkrete skjemaet. Klienten avviser `KanUtforesAv` kode `6` (adressesperre) og `7` (ungdom utfører selv).
Andre valgmuligheter i editoren er ikke i seg selv en bekreftelse på at alle
kombinasjoner er tillatt for deres brukstilfelle.

`Task.input` kan beskrive svarmottaker med kode `Recipient`, HER-ID, transport
`kith-amqp` og eventuell rolle `MainReceiver`/`OtherReceiver`. Dette er utgående
metadata. Mottakerens kø, sertifikat, meldingsbehandling, kvittering og faglige
oppfølging må avklares og implementeres separat. **Ingen AMQP-mottaker eller
visning av innkommende QuestionnaireResponse finnes i testklienten.**

Begrenset innbyggertilgang til kopi er et annet valgfritt input-element:
`type.coding` bruker `http://helsenorge.no/fhir/task-input`, kode
`AccessibilityToResponse`, og `valueCoding` bruker
`http://ehelse.no/fhir/ValueSet/AccessibilityToResponse`, kode `3`.
Bruk krever særskilt avtale med NHN. Utelat elementet når det ikke er avtalt.

Repoet oppretter oppgaver. Det implementerer ikke PATCH, kansellering eller
oppfølging av senere statusendringer. Aktøren må planlegge retting, utløp,
eventuell kansellering, faglig oppfølging og alternativ kontaktvei. Ikke
overfør fullføringsregler fra informasjonsoppgaver eller en ekstern utfyller
til skjemaer som fylles ut i Helsenorge.

## 9. Finn frem i kildekoden

| Ansvar | Kilde og hvordan den kan brukes |
| --- | --- |
| Task-grunnstruktur, identiteter, lokale regler | [shared/task.js](../shared/task.js) |
| Collection, språkvedlegg og referanser | [shared/payload.js](../shared/payload.js) |
| Komplett mapper fra domenedata | [docs/examples/build-payload.mjs](examples/build-payload.mjs) |
| JSON/XML-import og R4-validering | [server/fhir.js](../server/fhir.js) |
| Fast valg av testendepunkt | [shared/environments.js](../shared/environments.js) |
| Registrert HelseID-klient, DPoP og transport | [server/helseid.js](../server/helseid.js) |
| Test-token-tjenesten | [server/test-token.js](../server/test-token.js) |
| Valg av autentiseringsmodus | [server/auth.js](../server/auth.js) |
| Lokal lagring av TTT-oppsett | [server/connection-settings.js](../server/connection-settings.js) |
| Sesjon, CSRF, validering før send og lokal duplikatsperre | [server/app.js](../server/app.js) |
| Synlig skjemavalg og kontroll av vedlegg | [src/FormSource.jsx](../src/FormSource.jsx) |
| Oppsummering av faktisk payload | [src/SubmissionSummary.jsx](../src/SubmissionSummary.jsx) |
| Testgrunnlag | [tests](../tests), [testplan](testplan.md) og [verifisering](verifisering.md) |

Koden er [MIT-lisensiert](../LICENSE). Behold lisens- og opphavsrettsteksten ved
viderebruk. Avhengigheter har egne lisenser. Testklienten er ingen ferdig
produksjonsplattform for en helseaktør.

## 10. Fra eksempel til egen integrasjon

1. Avklar brukstilfelle, innholdseier, skjemakilde, språk, virksomhet, mottakere
   og ansvar for skjemasvar i [oppkoblingssjekklisten](sjekkliste-oppkobling-oppgave-api.md).
2. Bygg og test domenemapping med syntetiske data. Kontroller begge varianter,
   valgfrie kontekstreferanser og at alle vedlegg bevares.
3. Implementer autorisasjon, nøkkellager, virksomhetsskille, varig utboks og
   håndtering av kvitteringer og ukjent levering i egen backend.
4. Koble til med egen godkjent HelseID-konfigurasjon i avtalt testmiljø.
5. Gjennomfør [oppkoblingstestplanen](testplan-oppkobling-oppgave-api.md), inkludert
   visning og utfylling av hvert språk i Helsenorge. Registrer avvik og bevis.
6. Planlegg separat svarmottak og faglig oppfølging der det trengs, og innhent
   nødvendige avklaringer før produksjonssetting. Testklientens lokale resultater
   erstatter ikke disse stegene.
