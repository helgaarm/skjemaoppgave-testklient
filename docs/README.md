# Dokumentasjon for skjemaoppgave-testklienten

Testklienten er den eksterne avsenderapplikasjonen. Her opprettes oppgaven;
innbyggeren fyller ut selve skjemaet i **Helsenorges skjemautfyller**.

| Dette vil du gjøre | Start her |
| --- | --- |
| Installere, prøve klienten og sende en testoppgave | [Brukerveiledning](brukerveiledning.md) |
| Forstå kjøretidsarkitektur, datalagring og innsending | [Flyt og integrasjon](integrasjonsguide.md#arkitektur-i-testklienten) |
| Vurdere funksjonsdekning og følge opp gjennomgangen | [Gjennomgang mot Helsenorge-wikien](gjennomgang-2026-12-12.md) |
| Implementere i eget fagsystem | [Implementasjonsguide for aktører](implementasjonsguide-skjemaoppgaver.md) |
| Koble til med TTT eller registrert HelseID-klient | [HelseID, virksomhet og DPoP](helseid.md) |
| Generere, importere og validere eksempler | [Kjørbar eksempelkode](eksempelkode.md) |
| Forstå testklientens lokale API | [Lokalt API](lokalt-api.md) |
| Avklare oppkobling med helseaktøren og NHN | [Oppkoblingssjekkliste](sjekkliste-oppkobling-oppgave-api.md) |
| Gjennomføre og dokumentere integrasjonstest | [Testplan for oppkobling](testplan-oppkobling-oppgave-api.md) |
| Finne årsaken til et avslag eller ukjent levering | [Feilsøking](feilsoking.md) |
| Se hvilke kontroller som faktisk er kjørt | [Verifisering](verifisering.md) og [lokale testscenarioer](testplan.md) |
| Finne kontrakten og skille den fra klientens regler | [Kilder og avgrensninger](kilder.md) |

## To innsendingstyper

| Valg | Dette sendes | Endepunkt |
| --- | --- | --- |
| **Oppgave med skjemareferanse** | Én Task som viser til blankettnummer eller skjema-ID i skjemakatalogen | `POST /oppgave/v1/Task` |
| **Bundle med skjemadefinisjoner** | Én `collection` med én Task og alle Questionnaire-språkversjonene | `POST /oppgave/v1/Bundle` |

Timer og henvisninger er valgfrie kontekstreferanser. En oppgave kan være
frittstående. **Mottak av skjemasvar via AMQP er ikke implementert.** En
API-kvittering bekrefter innsendingen, ikke mottak eller faglig behandling av svaret.

## Anbefalte leseløp

**Operatør:** Følg brukerveiledningen først uten nettverkstilgang til Helsenorge.
Velg deretter testoppsett i HelseID-veiledningen og bruk oppkoblingstestplanen
til å dokumentere hva som faktisk vises på Helsenorge.

**Utvikler hos en aktør:** Begynn med implementasjonsguiden og eksempelkoden.
Fyll ut oppkoblingssjekklisten med helseaktøren. Koble mapper, validator og
transport inn i egen backend, og verifiser løsningen med oppkoblingstestplanen.

Dokumentasjonen beskriver denne Node/React-klienten. Repoet inneholder ikke
en egen .NET-app. Arkitekturforslag er anbefalinger; gjeldende NHN-kontrakt og
avtalt testoppsett er grunnlaget for egen integrasjon. Eksemplene er kontrollert
lokalt, ikke godkjent gjennom reell innsending til Helsenorge.

Se også [sikkerhet](../SECURITY.md), [bidrag og utvikling](../CONTRIBUTING.md)
og [MIT-lisensen](../LICENSE). Del bare rensede, syntetiske eksempler i det
offentlige repoet; lagre utfylte oppkoblingsskjemaer og testbevis hos egen virksomhet.
