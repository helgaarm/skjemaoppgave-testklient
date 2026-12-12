# Testplan for oppkobling av skjemaoppgaver

Denne planen brukes til aktørens integrasjonstest mot Helsenorge. Den utfyller
[lokale testscenarioer](testplan.md) og knyttes til
[oppkoblingssjekklisten](sjekkliste-oppkobling-oppgave-api.md).
Ingen rad er forhåndsmerket som bestått: lokal kodeverifisering er ikke ekstern
API-aksept. **AMQP-mottak finnes ikke i testklienten.**

## 1. Testgrunnlag

| Opplysning | Fyll inn |
| --- | --- |
| System, versjon/commit og dato | … |
| Testmiljø, virksomhet og autentiseringsmodus | … |
| Skjema, profilversjon, katalogreferanse/Bundle og språk | … |
| Referanse til avtalt testpersonoppsett | … |
| Testansvarlig hos leverandør og helseaktør | … |
| Avtalte akseptkriterier og relevante sjekkpunkter | … |

Bruk syntetiske data lokalt og avtalte testpersoner i integrasjonstesten.
Feil, samtidighet og nettverksbrudd simuleres først lokalt. Belastning og
spesielle feiltester i delt miljø må være del av avtalt testopplegg.

## 2. Gjennomføring

1. Kjør lokalt: `npm test` og relevante nettlesertester, eller tilsvarende tester
   for egen implementasjon. Generer og importer eksempler uten innsending.
2. Avklar åpne punkter i sjekklisten og konfigurer egen virksomhet/HelseID-klient.
3. Gjennomfør relevante scenarioer nedenfor i avtalt testmiljø.
4. Registrer faktisk resultat, dato, utførende, miljø, versjon og bevisreferanse.
   Bruk **Bestått**, **Feilet**, **Blokkert** eller **Ikke relevant**, med begrunnelse.
5. Gi avvik en eier og frist. Kjør berørte scenarioer på nytt etter retting.

Testbevis lagres i en tilgangsstyrt løsning hos aktøren. Den offentlige malen
skal ikke fylles med testpersoner, oppgaveinnhold, token, nøkler eller skjemasvar.

## 3. Lokale forutsetninger og mapping

| ID | Test og forventet resultat | Sjekkpunkter | Status/bevis |
| --- | --- | --- | --- |
| T01 | Bygg frittstående katalogoppgave og Bundle uten basedOn. Begge valideres når øvrige felter er korrekte; ingen time/henvisning opprettes automatisk. | A2, S1 | Ikke kjørt — … |
| T02 | Legg til én og flere Appointment-/ServiceRequest-referanser. Import, redigering og eksport bevarer alle. | A2 | Ikke kjørt — … |
| T03 | Prøv blankettnummer og skjema-ID. Bare Task bygges; riktig identifikatorsystem og endepunkt velges. | S1–S2 | Ikke kjørt — … |
| T04 | Bygg collection med nb/nn/en og bytt focus til en annen definisjon. Alle språk, initialverdier og extensions beholdes. Ingen entry.request/response. | S3–S5 | Ikke kjørt — … |
| T05 | Prøv duplikate ID-er og for stort filtillegg. Utkastet skal bevares. Prøv så en lesbar definisjon med status `draft`, en manglende skjemareferanse og flere Task i en Bundle. Kontroller at innsending sperres. | S4–S6 | Ikke kjørt — … |
| T06 | Importer JSON/XML, rediger Task og JSON, eksporter og importer igjen. Synlig valg og oppsummering stemmer med hele payloaden. | S1, S5 | Ikke kjørt — … |

## 4. Oppkobling og innbyggerreise

| ID | Test og forventet resultat | Sjekkpunkter | Status/bevis |
| --- | --- | --- | --- |
| T07 | Hent token i valgt modus og kontroller klient/virksomhet. Prøv egen registrert klient når dette inngår i oppkoblingen; TTT alene beviser ikke ordinær tilgang. | I3–I5 | Ikke kjørt — … |
| T08 | Send katalogoppgave med avtalt skjema. Kontroller ekstern status/kvittering og oppgaven på riktig testperson i Helsenorge. | S2, I1, L2 | Ikke kjørt — … |
| T09 | Send collection med avtalte definisjoner. Kontroller API-aksept og riktig inngangsskjema. Registrer responsform og eventuell Location fra denne operasjonen. | S3–S4, L2 | Ikke kjørt — … |
| T10 | Åpne og fyll ut skjema på hvert avtalt språk. Kontroller tekst, felter, validering, initialverdier og språkbytte der dette tilbys. API-aksept alene er utilstrekkelig. | S5, S7, P2 | Ikke kjørt — … |
| T11 | Kontroller avsender, kontaktinformasjon, tittel, beskrivelse, svarfrist, absolutt frist og avtalt varselopplevelse. | A3–A4 | Ikke kjørt — … |
| T12 | Prøv relevante tilfeller for egen profil og representasjon, både tillatt og avvist tilgang. Owner forblir innbyggeren. | I1–I2 | Ikke kjørt — … |
| T13 | Prøv digitalt utilgjengelig testmottaker etter avtalt opplegg. Avslag gir korrekt oppfølging; område/mottaker endres ikke for å omgå feilen. | A5, I1, L4 | Ikke kjørt — … |
| T14 | Prøv feil virksomhetskontekst, manglende tilgang og ugyldig token/DPoP i avtalt test. Ingen oppgave opprettes i feil kontekst. | I3–I6 | Ikke kjørt — … |

## 5. Levering, feil og separat oppfølging

| ID | Test og forventet resultat | Sjekkpunkter | Status/bevis |
| --- | --- | --- | --- |
| T15 | Simuler dobbeltklikk og samtidige arbeidere. Egen løsning reserverer atomisk og sender ikke to ganger for samme bestilling. Testklientens øktsperre er bare en lokal kontroll. | L1 | Ikke kjørt — … |
| T16 | Simuler timeout etter at mottak kan ha skjedd, ufullstendig respons, 408/5xx og prosesskrasj før kvittering lagres. Utfallet blir ukjent og avstemmes uten blind ny POST. | L2–L3 | Ikke kjørt — … |
| T17 | Prøv entydig avslag og duplikatrespons. Bevar stabil identitet, rett årsaken og håndter tidligere forsøk før ny sending. | L1, L4 | Ikke kjørt — … |
| T18 | Kontroller logg og feilrapportering. Nødvendige metadata kan brukes til feilsøking uten at token, nøkler eller person-/skjemadata lekker. | I5, P3 | Ikke kjørt — … |
| T19 | Gjennomgå plan for endring, utløp og kansellering i egen løsning. Test eventuelle separate funksjoner; testklienten støtter bare opprettelse. | L5 | Ikke kjørt — … |
| T20 | Hvis Recipient brukes: kontroller utgående HER-ID, rolle og transport. Merk separat mottakstest som utenfor testklienten; HTTP-kvitteringen beviser ikke AMQP-mottak. | M1–M3 | Ikke kjørt — … |
| T21 | I separat avtalt mottakerløsning: verifiser melding, kvittering, korrelasjon, duplikater og faglig oppfølging etter egen testplan. Ingen påstand om støtte i denne klienten. | M2–M4 | Ikke kjørt — … |
| T22 | Kontroller innbyggers kopi og avtalte tilgangsvalg. Begrensning med kode 3 brukes bare når avtalen finnes. | M5, P2 | Ikke kjørt — … |

T15–T17 testes med lokale testdobler før eventuell avtalt kjøring i Helsenorge.
T19 og T21 gjelder funksjoner utenfor klientens omfang; bruk **Ikke relevant**
med begrunnelse ved en ren test av denne appen, eller henvis til separat testbevis.

## 6. Resultat- og avvikslogg

Bruk én rad per scenario, variant og kjøring. Skill lokal kontroll, TTT-test,
ordinær HelseID-oppkobling og observasjon i Helsenorge.

| Test-ID og variant | Dato/utførende | Versjon/miljø | Faktisk resultat og status | Bevisreferanse | Avvik |
| --- | --- | --- | --- | --- | --- |
| … | … | … | … | … | … |

| Avvik-ID | Forventet og observert resultat | Konsekvens | Eier/frist | Tiltak og ny test | Beslutning |
| --- | --- | --- | --- | --- | --- |
| … | … | … | … | … | … |

## 7. Samlet vurdering

| Vurdering | Fyll inn |
| --- | --- |
| Gjennomført omfang, varianter og språk | … |
| Utelatte scenarioer og begrunnelse | … |
| Blokkerende avvik og gjenstående arbeid | … |
| Aksepterte restpunkter og beslutningstaker | … |
| Leverandørens vurdering, navn/dato | … |
| Helseaktørens vurdering, navn/dato | … |
| Helsenorges vurdering etter avtalt opplegg | … |

Før resultatet tilbake til P6 i oppkoblingssjekklisten. Bestått test er et
beslutningsgrunnlag og erstatter ikke nødvendige produksjonsgodkjenninger.
