# Opprettelse av skjemaoppgaver fra ekstern applikasjon

Dette er den korte flytoversikten. Se [brukerveiledningen](brukerveiledning.md)
for betjening, [implementasjonsguiden](implementasjonsguide-skjemaoppgaver.md)
for egen backend og [dokumentasjonsoversikten](README.md) for alle veiledningene.

Testklienten er avsenderapplikasjonen. Operatøren fyller ut oppgaven her og sender den til Helsenorge. Oppgaven inneholder enten en katalogreferanse eller følger med skjemadefinisjonene i en collection-Bundle. Innbyggeren fyller deretter ut skjemaet på Helsenorge.

```mermaid
sequenceDiagram
    participant A as Operatør i ekstern testklient
    participant H as HelseID test
    participant O as Helsenorge Oppgave API
    participant I as Innbygger på Helsenorge
    A->>A: Fyll ut oppgaven og velg skjemakilde
    A->>H: Hent DPoP-bundet token
    alt Skjema i katalogen
        A->>O: POST Task med katalogreferanse
    else Vedlagte skjemadefinisjoner
        A->>O: POST collection-Bundle med Task og alle språkversjoner
    end
    O-->>A: API-kvittering for opprettelsen
    I->>O: Åpne oppgaven og fyll ut skjemaet
    Note over A: Mottak av skjemasvar via AMQP støttes ikke foreløpig
```

Grensesnittet viser de to innsendingstypene som gjensidig utelukkende radiovalg. Valgt type og oppsummeringen ved sendeknappen følger payloaden, også etter import og JSON-redigering. Knappen heter **Send Task** eller **Send Bundle** og viser valgt testmiljø.

## Katalogreferanse

`Task.focus.type = Questionnaire`. `focus.identifier` bruker systemet for blankettnummer (`http://helsenorge.no/fhir/blankett-nummer`) eller skjema-ID (`http://helsenorge.no/fhir/skjema-id`). Bare Task sendes til `/oppgave/v1/Task`. Blankettnummer viser til det logiske skjemaet, mens skjema-ID viser til en bestemt instans. Klienten henter ikke katalogdata; bruk et skjema som finnes i valgt testmiljø.

## Collection med skjemadefinisjoner

Payload er `Bundle.type = collection`, med nøyaktig én Task og én eller flere Questionnaire-ressurser. Alle språkversjonene av skjemaet skal legges ved. Hele Bundle sendes til `/oppgave/v1/Bundle`, uten `entry.request` eller `entry.response`. Alle språkversjonene sendes samlet.

Hver Questionnaire har egen GUID som `id` og samsvarende `fullUrl = urn:uuid:<id>`. `Task.focus.identifier` bruker system `urn:ietf:rfc:3986` og peker til én av definisjonene med `urn:uuid:<id>`. Listen i grensesnittet viser alle vedlagte definisjoner og deres `language`. Operatøren kan velge referansen uten å fjerne øvrige språkversjoner. Valgt definisjon kan ikke fjernes før referansen er endret. En manglende språkangivelse i en flerspråklig Bundle gir en lokal merknad.

**Legg til skjemafiler** tar flere Questionnaire-filer i JSON/XML eller en collection med bare skjemadefinisjoner. Referansen settes til første definisjon ved første opplasting. Nye filer legges til eksisterende definisjoner. Duplikate ID-er, ugyldig innhold og overskredet størrelse avviser hele tillegget; eksisterende utkast bevares. **Last inn Task / Bundle** erstatter utkastet med en komplett oppgave, etter eksisterende bekreftelsesflyt ved ulagrede endringer.

Feltredigering av Task endrer ingen Questionnaire. JSON/XML-import, JSON-eksport og innsending bevarer alle språkversjoner, initialverdier, definisjonsmetadata og extensions. Klienten oversetter ikke skjemaer og genererer ikke SDF-metadata som mangler i filene. Korrekt språkvalg i Helsenorge og profilkrav til skjemadefinisjonene må bekreftes i avtalt testmiljø.

Lokale grenser er 1 MB for komplett payload og inntil 100 Questionnaire-ressurser. Støtteressurser utover Task/Questionnaire inngår ikke. Dette er klientens avgrensning, ikke en påstand om en generell grense i Helsenorge.

## Valgfrie oppgavefelter

Oppgaven kan opprettes og sendes uten tilknytning til timer eller henvisninger, både som katalogoppgave og i en collection-Bundle. `Task.basedOn` er valgfritt og kan inneholde én eller flere referanser til `Appointment` og/eller `ServiceRequest`. Uten tilknytning utelates feltet. Klienten oppretter ingen slik referanse automatisk, og eksemplene er frittstående.

Integrert visning bruker `meta.tag`, system `http://helsenorge.no/fhir/questionnaire-embedding-instructions`, kode `1`. En ekstern startadresse i `instantiatesUri` skal ikke være med: skjemaet åpnes i Helsenorges skjemautfyller.

Svarmottakere kan angis som metadata med `Task.input` / `Recipient`, HER-ID, transport `kith-amqp` og valgfri rolle `MainReceiver`/`OtherReceiver`. Dette beskriver mottakeren i oppgaven. **Klienten støtter foreløpig ikke mottak av skjemasvar via AMQP** og viser ingen innkommende QuestionnaireResponse. API-kvitteringen gjelder oppgaven, ikke et mottatt skjemasvar.

Tilgang til kopi er standard uten `AccessibilityToResponse`. Ved særskilt avtale med NHN kan operatøren velge kun mottaker: `Task.input.type.coding` bruker system `http://helsenorge.no/fhir/task-input`, kode `AccessibilityToResponse`; `valueCoding` bruker system `http://ehelse.no/fhir/ValueSet/AccessibilityToResponse`, kode `3`. Andre input-elementer bevares. Klienten kan ikke kontrollere om avtalen finnes.

Overstyring for adressesperre (`KanUtforesAv`, kode `6`) tilbys ikke og blokkeres også ved direkte API-kall. De øvrige representasjonsvalgene er videreført fra den nyere malen; bruk må avklares med NHN.

## Lokalt API

`GET /api/config` gir sesjonscookie og CSRF-token. Alle POST-kall krever cookie, `X-CSRF-Token` og korrekt Origin.

- `POST /api/tasks/import`: `{ "text": "<komplett Task/Bundle i JSON eller XML>" }`.
- `POST /api/questionnaires/import`: `{ "texts": ["<Questionnaire eller collection med definisjoner>"] }`. Returnerer definisjonene; ingen innsending utføres.
- `POST /api/tasks/validate`: `{ "task": <Task eller collection-Bundle> }`.
- `POST /api/tasks/send`: `{ "task": <payload>, "environment": "test02", "confirmTestData": true }`.

Serveren velger fast endepunkt ut fra payloadens type og valgt miljø. DPoP-bevisets `htu` bruker dette endepunktet. Nettverksbrudd gir ukjent leveringsstatus og ingen automatisk ny innsending. Eksplisitt DPoP nonce-utfordring kan besvares én gang. Gjentatt innsending av samme Task-identifikator sperres etter akseptert eller ukjent levering i samme miljø og serverøkt.

## Lokal og ekstern kontroll

Lokal kontroll dekker FHIR R4-struktur og utvalgte kontraktsregler. Full SDF-profil, rettigheter, digital aktivitet, representasjon, språkvalg og faktisk skjemautfylling kan bare bekreftes i testmiljøet. Ingen reell Helsenorge-innsending er utført under utviklingen.

Se [lokalt API](lokalt-api.md), [oppkoblingssjekklisten](sjekkliste-oppkobling-oppgave-api.md),
[oppkoblingstestplanen](testplan-oppkobling-oppgave-api.md), [lokale testscenarioer](testplan.md)
og [sikkerhetsveiledningen](../SECURITY.md).
