# Feilsøking

Begynn med å skille mellom en lokal valideringsfeil, en HelseID-feil og et
svar fra Helsenorge. Ved **ukjent levering**, stopp nye sendeforsøk til utfallet
er avklart. Behold den stabile oppgaveidentiteten.

## Oppstart og lokal redigering

| Symptom | Kontroll og tiltak |
| --- | --- |
| Appen starter ikke | Kontroller Node-versjon, `npm ci --ignore-scripts` og at kommandoen kjøres fra prosjektroten. Bygg med `npm run build` før `npm start`. |
| Porten er i bruk | Stopp forrige kjøring eller endre både PORT og APP_ORIGIN i `.env`. Behold loopback-adressen. |
| Lokal 403 | Bruk samme localhost-adresse som appen er konfigurert for. Last siden på nytt ved utløpt økt. Eksporter først et nødvendig utkast hvis mulig. |
| JSON kan ikke brukes | Kontroller syntaks og FHIR-datatyper. Klikk **Bruk JSON** før andre endringer, eksport eller sending. |
| Importen avvises | Bruk én Task eller komplett Bundle via hovedimporten. Bruk **Legg til skjemafiler** for Questionnaire-filer. XML med DTD/entiteter støttes ikke. |
| Skjemafiler avvises samlet | Se etter duplikate GUID-er, ugyldig Questionnaire, request/response i collection, mer enn 100 definisjoner eller mer enn 1 MB. Tidligere utkast beholdes. |
| Referert definisjon kan ikke fjernes | Velg en annen **Oppgavens skjemareferanse** før sletting. |
| Sendeknappen er sperret | Rett feil, bruk/forkast JSON-utkast, kontroller tilkoblingen og bekreft testdata på nytt etter endring. |
| Eksemplet validerer ikke | Eksemplene mangler testperson med hensikt. `DEMO-BLANKETT` må også erstattes før sending. |

## Token og virksomhet

| Symptom | Kontroll og tiltak |
| --- | --- |
| Manglende konfigurasjon | Se feltene under **Tilkobling** og [HelseID-veiledningen](helseid.md). Registrert klient trenger serverkonfigurasjon og nøkkelfil. |
| `.env`-endring virker ikke | Start serveren på nytt. Lagret `secrets/connection.json` overstyrer TTT-feltene. Registrert klient ignorerer denne TTT-filen. |
| TTT avviser nøkkelen | Kontroller at egen nøkkel er gyldig i test, uten å skrive den i logger eller issue. |
| Token lykkes, innsending gir 401/403 | Tokenhenting er ikke godkjenning i Helsenorge. Kontroller API-tilgang, klientidentitet, virksomhet/delegering, scope og valgt miljø. |
| `clientid is not valid` | Avklar hvilken egen klientidentitet Helsenorge godtar i testområdet. Automatisk TTT-UUID er ikke ordinær registrering. |
| `client tenancy is unknown` | Kontroller riktig klienttype og virksomhetsoppsett; dette er noe annet enn feil klient-ID. |
| DPoP-feil | Kontroller klokke, riktig token/nøkkelpar, ny proof per kall, `POST`, nøyaktig Task-/Bundle-URL og eventuell nonce. |
| TLS-/nettverksfeil | Kontroller DNS, tillatte utgående mål, proxy og intern CA. Behold TLS-verifikasjon. |

## Helsenorge avviser oppgaven

Les `OperationOutcome.issue` dersom svaret er FHIR. Autentiseringsfeil kan også
være JSON eller tekst. Det lokale API-et kan svare 502 mens den eksterne statusen
står i resultatets `status`. Se [responsformatet](lokalt-api.md).

| Symptom | Kontroll og tiltak |
| --- | --- |
| Skjema finnes ikke eller er feil | Kontroller valgt testmiljø, blankettnummer/skjema-ID, publisert versjon og avsenderens tilgang. Klienten henter ikke katalogdata. |
| Bundle avvises | Kontroller collection, nøyaktig én Task, alle definisjoner, unike GUID-er og eventuelle fullUrl og at focus peker til et vedlegg. Undersøk også SDF-profil og avtalt støtte for denne innsendingen. |
| Feil/manglende språk | Kontroller at hver språkfil faktisk er vedlagt, language og nødvendig profilmetadata. Klienten oversetter ikke og kan ikke bekrefte språkvalg lokalt. |
| Ugyldig mottaker eller område | Kontroller innbyggeren i owner, riktig tjenesteområde og aktivitet i samme miljø. |
| Avsender/representasjon avvises | Kontroller tokenets virksomhet og avtalte tilgangsregler. Payloadens requester alene gir ingen rettighet. |
| Duplikat (`002148`) | Undersøk tidligere innsending og stabil identifier. Ikke opprett ny ID for å skjule et uavklart forsøk. |
| Frist avvises | Bruk en faktisk fremtidig dato; absolutt frist må ikke være før svarfristen. Kontroller også gjeldende eksterne fristregler. |

Feilkoder må tolkes mot [gjeldende feilkatalog](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1979777036)
og den faktiske responsen, ikke bare teksten i denne tabellen.

### Digital aktivitet: 2118 / 002118

Denne feilen angir at mottakeren ikke vurderes digitalt aktiv for det aktuelle
tjenesteområdet. `OmradeHelsehjelp` gjelder område 3. Mulighet til å logge inn
beviser ikke alene at testpersonen er aktiv for alle tjenester.

1. Kontroller samme miljø, samme testperson og egen/representert profil.
2. Undersøk avtalte innstillinger for samtykke og digital aktivitet i testmiljøet.
3. Avklar virksomhet, tjenesteområde og eventuell representasjon med testansvarlig/NHN.
4. Ved motstridende resultater, registrer miljø, tidspunkt, område og korrelasjons-ID
   i en tilgangsstyrt sak for videre oppfølging.

Ikke endre område eller mottaker bare for å få en grønn test. En eventuell
kontroll mot HelsenorgeAktiv krever egen avklart tilgang og er ikke implementert
i denne klienten. Se [HelsenorgeAktiv](https://helsenorge.atlassian.net/wiki/spaces/HELSENORGE/pages/1810268162).

## Akseptert eller ukjent levering

Ved 201/annen akseptert respons, kontroller oppgaven på Helsenorge i valgt
testmiljø. Hvis den ikke vises umiddelbart, bruk kvittering og korrelasjons-ID
til oppfølging fremfor å sende en ny oppgave.

Ved timeout, nettverksbrudd, ufullstendig respons, 408 eller 5xx kan oppgaven
ha blitt mottatt. Klienten sperrer samme forretnings-ID i samme miljø/økt.
Omstart eller en ny UUID er ingen trygg avklaring. Se
[varig leveringskontroll](implementasjonsguide-skjemaoppgaver.md#7-kvittering-og-varig-leveringskontroll)
for hvordan egen integrasjon bør håndtere dette.

En eksplisitt DPoP nonce-utfordring er et eget protokolltilfelle. Transporten
kan besvare den én gang med nytt bevis; dette er ikke en generell retry av POST.

## Når et skjema er fylt ut, men klienten ikke viser svaret

Det er forventet: **mottak av skjemasvar via AMQP er ikke implementert**.
`Task.input` med Recipient beskriver bare svarmottakeren. Kontroller svar og
faglig oppfølging i separat avtalt mottakerløsning, ikke under klientens HTTP-respons.

## Dokumenter feil uten å publisere data

Noter appversjon, miljø, tidspunkt, innsendingstype, antall språk, HTTP-status,
feilkode og et renset hendelsesforløp. Oppbevar korrelasjons-ID og nødvendige
testbevis i avtalt tilgangsstyrt løsning. Fjern personidentifikatorer,
oppgavetekst, skjemasvar, token, DPoP-bevis, API-nøkler og privatnøkler fra
offentlige saker. Sikkerhetsfunn rapporteres etter [SECURITY.md](../SECURITY.md).
