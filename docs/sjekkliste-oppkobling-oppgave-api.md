# Sjekkliste for oppkobling av skjemaoppgaver

Arbeidsgrunnlag for leverandør, helseaktør og Helsenorge/NHN. Strukturen følger
informasjonsoppgave-klientens oppkoblingsdokumentasjon, tilpasset skjema som
fylles ut i Helsenorge. Punktene er avklaringer og anbefalt arbeidsform; de
erstatter ikke gjeldende avtaler eller [offisiell kontrakt](kilder.md).

L = leverandør, A = helseaktør, H = Helsenorge/NHN etter avtalt opplegg.
Oppfør ansvarlig, beslutning og bevisreferanse for hvert relevant punkt.
Bruk status **Åpen**, **Avklart**, **Blokkert** eller **Ikke relevant** med begrunnelse.
Oppbevar utfylt kopi i egen virksomhet, utenfor offentlig Git.

## Opplysninger om integrasjonen

| Opplysning | Fyll inn |
| --- | --- |
| Helseaktør, leverandør og system | … |
| Formål og faglig prosesseier | … |
| Teknisk kontakt og testansvarlig | … |
| Miljø og avtalt testperiode | … |
| Versjon/commit for klient eller egen integrasjon | … |
| Katalogreferanse, collection-Bundle eller begge | … |
| Skjema, profil/versjon og språk som inngår | … |
| Referanse til tilgangsavklaringer og testpersonoppsett | … |

## 1. Formål og oppgaveinnhold

| ID | Avklaring | Ansvar | Status og bevis |
| --- | --- | --- | --- |
| A1 | Formål, målgruppe, når oppgaven bestilles, og hvem som eier tittel, forklaring og skjema. | A / L | Åpen — … |
| A2 | Oppgaven kan være frittstående. Eventuelle Appointment-/ServiceRequest-referanser og identifikatorform er uttrykkelig avtalt. | A / L / H | Åpen — … |
| A3 | Hensikt, tjenesteområde, svarfrist og absolutt frist samsvarer med brukstilfellet. | A / H | Åpen — … |
| A4 | Riktig avsendernavn, kontaktvei og eventuell sensitiv avsender. | A / L | Åpen — … |
| A5 | Ansvar og alternativ kontaktvei ved digitalt utilgjengelig mottaker, uteblitt utfylling eller teknisk feil. | A / L | Åpen — … |

## 2. Skjema, språk og payload

| ID | Avklaring | Ansvar | Status og bevis |
| --- | --- | --- | --- |
| S1 | Én tydelig innsendingstype per bestilling: Task med katalogreferanse eller collection med vedlagte definisjoner. | L / A | Åpen — … |
| S2 | Ved katalog: blankettnummer/skjema-ID, publisering, versjon og tilgang i valgt miljø er bekreftet. | A / H | Åpen — … |
| S3 | Ved Bundle: avtalt mottak av collection, profilkrav, én Task og samtlige Questionnaire-språkversjoner er bekreftet. | L / H | Åpen — … |
| S4 | Unike definisjons-ID-er, eventuelle fullUrl, inngangsreferanse, language og nødvendig SDF-metadata/versjonskobling er kontrollert. | L / A / H | Åpen — … |
| S5 | Initialverdier og extensions bevares; kilde og faglig ansvar for eventuell preutfylling er avtalt. | L / A | Åpen — … |
| S6 | Størrelse, antall definisjoner og ressursbehov passer klientens grenser; andre behov avklares for egen integrasjon. | L / H | Åpen — … |
| S7 | Riktig skjema, alle forventede språk, utfylling og eventuell kopi prøves i Helsenorge. | A / L | Åpen — … |

## 3. Identitet, representasjon og HelseID

| ID | Avklaring | Ansvar | Status og bevis |
| --- | --- | --- | --- |
| I1 | Testpersoner og digital aktivitet er avklart i riktig miljø og tjenesteområde. | A / H | Åpen — … |
| I2 | Owner er innbyggeren; aktuelle tilfeller for egen profil, foreldre, fullmakt og ungdom er avklart. Adressesperre-overstyring tilbys ikke. | A / H / L | Åpen — … |
| I3 | Egen HelseID-klient, Oppgave-tilgang, scope og audience er godkjent. TTT-test er skilt fra ordinær klientgodkjenning. | L / H | Åpen — … |
| I4 | Single-/multi-tenant, hovedenhet, eventuell underenhet og delegering er avklart. Token-cache skiller virksomheter. | L / A / H | Åpen — … |
| I5 | Nøkkellager, rotasjon, DPoP, klokke, discovery, proxy og TLS er avklart. | L | Åpen — … |
| I6 | Lokal autorisasjon og sporbarhet i eget system er etablert; testklientens enkeltbrukerøkt er ikke brukt som produksjonsinnlogging. | L / A | Åpen — … |

## 4. Levering og senere livsløp

| ID | Avklaring | Ansvar | Status og bevis |
| --- | --- | --- | --- |
| L1 | Stabil forretnings-ID og atomisk reservasjon hindrer samtidige/doble bestillinger. | L | Åpen — … |
| L2 | Aksept, entydig avslag og ukjent levering lagres varig, med nødvendige kvitteringsmetadata. | L | Åpen — … |
| L3 | Timeout, krasj og ufullstendig respons avstemmes etter avtalt prosedyre uten blind ny POST. | L / H | Åpen — … |
| L4 | OperationOutcome, autentiseringsfeil, digital aktivitet og duplikater gir riktig oppfølging. | L / A | Åpen — … |
| L5 | Retting, utløp, eventuell oppdatering/kansellering og varsling har avklart ansvar. PATCH/kansellering finnes ikke i denne klienten. | L / A / H | Åpen — … |

## 5. Skjemasvar og faglig oppfølging

**AMQP-mottak er ikke implementert i testklienten.** Disse punktene gjelder
det separate løpet som må avklares dersom aktørens samlede løsning skal motta
og behandle skjemasvar. De skal ikke markeres som testet ved bare å sende en Task.

| ID | Avklaring | Ansvar | Status og bevis |
| --- | --- | --- | --- |
| M1 | Avtalt svarmottaker, HER-ID, mottakerrolle og transport er korrekt angitt i Task.input når dette brukes. | L / A / H | Åpen — … |
| M2 | Egen mottakerløsning, kø/kommunikasjonspart, sertifikater, meldingstype/versjon og kvitteringskontrakt er avklart. | L / H | Åpen — … |
| M3 | Korrelasjon til oppgaven, pasient/representant, duplikater, feilmeldinger og manglende kvittering håndteres i mottakerløsningen. | L / A | Åpen — … |
| M4 | Hvem leser og følger opp svaret, innen hvilken frist, og hva skjer ved feil eller uteblitt svar? | A | Åpen — … |
| M5 | Innbyggers tilgang til kopi er avklart. Kode 3 brukes bare med særskilt NHN-avtale. | A / H | Åpen — … |

## 6. Test, produksjonsbeslutning og forvaltning

| ID | Avklaring | Ansvar | Status og bevis |
| --- | --- | --- | --- |
| P1 | Relevant testomfang, testdata og akseptkriterier er avtalt etter [oppkoblingstestplanen](testplan-oppkobling-oppgave-api.md). | L / A / H | Åpen — … |
| P2 | Faglig innhold, språk, representasjon og innbyggeropplevelse er gjennomgått. | A | Åpen — … |
| P3 | Dataflyt, tilgang, logging, lagringstid, sletting og hendelseshåndtering er avklart for egen løsning. | L / A | Åpen — … |
| P4 | Separate oppsett, nøkler og godkjenninger for test/produksjon er planlagt. Testklienten er begrenset til testmiljøene. | L / H | Åpen — … |
| P5 | Ansvar for skjemaendringer, katalogversjoner, driftsvarsling, support og oppdatering av avhengigheter er navngitt. | L / A | Åpen — … |
| P6 | Resultater, åpne avvik og restpunkter er vurdert av ansvarlige; nødvendige eksterne godkjenninger er innhentet. | L / A / H | Åpen — … |

## Beslutningslogg

| Punkt | Beslutning eller avvik | Eier og frist | Bevisreferanse | Avklart dato |
| --- | --- | --- | --- | --- |
| … | … | … | … | … |

| Samlet vurdering | Fyll inn |
| --- | --- |
| Avklarte deler og gjenstående arbeid | … |
| Åpne blokkerende avvik | … |
| Aksepterte restpunkter, begrunnelse og beslutningstaker | … |
| Beslutning, ansvarlige og dato | … |
