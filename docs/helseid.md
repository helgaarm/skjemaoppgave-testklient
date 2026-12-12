# HelseID, virksomhet og DPoP

Denne veiledningen gjelder konsumentsiden: deres backend autentiserer seg mot
HelseID og sender deretter Task eller collection-Bundle direkte til Helsenorge.
Oppgaven og testpersonens identifikator sendes ikke til HelseID for tokenhenting.

## 1. Identitet og ansvar

| Identitet | Betydning |
| --- | --- |
| Lokal operatør eller domenetjeneste | Hvem eget system tillater å bestille oppgaven. Må autoriseres og spores i eget system. |
| HelseID-klient og virksomhet | Hvem som kaller API-et og hvilken helsevirksomhet det kalles på vegne av. |
| `Task.owner` | Innbyggeren oppgaven gjelder, også når noen representerer vedkommende. |
| `Task.requester` | Avsenderinformasjonen som følger oppgaven. Gir ikke i seg selv API-tilgang. |

Maskin-til-maskin-autentisering erstatter ikke operatørinnlogging i en egen
flerbrukerløsning. Testklienten har bare lokal enkeltbrukerdrift.

## 2. Test-token-tjenesten (TTT)

TTT er standard i klienten og kan brukes før dere har en ordinær klientregistrering.
Virksomheten og brukstilfellet må likevel ha nødvendig tilgang i Helsenorge.

1. Hent egen API-nøkkel under [Integrasjonstesting i HelseID Selvbetjening test](https://selvbetjening.test.nhn.no/ttt).
2. Åpne **Tilkobling**. Oppgi nøkkel, hovedenhetens ni-sifrede organisasjonsnummer
   og eventuell avklart underenhet.
3. Kontroller audience `nhn:helsenorge.eksternapi` og scope
   `nhn:helsenorge.eksternapi/Oppgave` mot eget testoppsett.
4. Velg **Lagre oppsett**, deretter **Test tilkobling**.

Lagringen bruker `secrets/connection.json`, som er ignorert av Git. Serveren
oppretter mappen med modus `0700` og filen med `0600` på plattformer som støtter
disse rettighetene. Nøkkelen returneres ikke til nettleseren. Tomt nøkkelfelt ved
senere lagring beholder den lagrede nøkkelen; det sletter den ikke.

Lagret TTT-oppsett overstyrer tilsvarende `.env`-verdier. For å gå tilbake til
`.env`, stopp serveren, fjern den lokale `secrets/connection.json`-filen og start
på nytt. Ulagrede felt finnes bare i nettleserminnet. Ved lagring blir tidligere
token forkastet, slik at det nye oppsettet må testes.

| Variabel i `.env` | Betydning |
| --- | --- |
| `HELSEID_AUTH_MODE` | `test-token` |
| `HELSEID_TTT_API_KEY` | Egen API-nøkkel; holdes utenfor kode, logger og rapporter |
| `HELSEID_TTT_CLIENT_ID` | Valgfri UUID hvis testoppsettet krever en bestemt klient-ID; ellers genereres en testidentitet for serverkjøringen |
| `HELSEID_TTT_AUDIENCE` | `nhn:helsenorge.eksternapi` |
| `HELSEID_SCOPE` | `nhn:helsenorge.eksternapi/Oppgave` |
| `HELSEID_ORGNR_PARENT` | Avtalt testvirksomhets hovedenhet |
| `HELSEID_ORGNR_CHILD` | Valgfri underenhet |

TTT-kallet går til `POST https://helseid-ttt.test.nhn.no/v2/create-test-token-with-key`
med nøkkelen i `X-Auth-Key`. Klienten genererer en DPoP-nøkkel i minnet og sender
nøkkelens offentlige fingeravtrykk (`cnfJkt`). Den angir egen testklientidentitet,
single-tenant-kontekst, scope og virksomhet eksplisitt. Tokenets innhold og
DPoP-binding kontrolleres før bruk. Testidentiteten er ingen tilgangsgodkjenning
eller ordinær klientregistrering.

**En vellykket tilkoblingstest henter token; den sender ingen oppgave.** TTT
bekrefter ikke at skjema, virksomhet eller mottaker blir akseptert i Helsenorge.

## 3. Registrert klient

Avklar klientsystem, tilgang til **Helsenorge Ekstern API → Oppgave** og
virksomhetsmodell i HelseID Selvbetjening. Registrer offentlig nøkkel og oppbevar
privatnøkkelen lokalt eller i virksomhetens nøkkellager. Bruk egen registrering.

Kopier `.env.example` til `.env` og konfigurer:

| Variabel | Verdi eller regel |
| --- | --- |
| `HELSEID_AUTH_MODE` | `client_credentials`; lagret TTT-oppsett ignoreres |
| `HELSEID_CLIENT_ID` | Egen godkjent klient-ID i HelseID test |
| `HELSEID_PRIVATE_KEY_FILE` | Lokal sti til privat JWK eller PKCS#8 PEM, for eksempel `./secrets/helseid-test.jwk` |
| `HELSEID_KEY_ID` | Registrert nøkkel-ID; kan hentes fra JWKs `kid` |
| `HELSEID_SIGNING_ALG` | Registrert algoritme som samsvarer med nøkkelen; standard `PS256` |
| `HELSEID_SCOPE` | Godkjent Oppgave-scope |
| `HELSEID_MULTI_TENANT` | `false` for single-tenant; `true` krever gyldig delegering |
| `HELSEID_ORGNR_PARENT` | Påkrevd i klientens multi-tenant-oppsett; single-tenant får normalt hovedenhet fra registreringen |
| `HELSEID_ORGNR_CHILD` | Bare ved avklart behov for underenhet |

Start serveren på nytt etter endring. Privatnøkkelen leses på serveren. Ved
multi-tenant eller underenhet bygger klienten `authorization_details` i client
assertion. Virksomhet i token, oppgavens avsender og avtalt kundeforhold må stemme.

## 4. Token og DPoP i egen implementering

```mermaid
sequenceDiagram
    participant B as Egen backend
    participant H as HelseID test
    participant A as Helsenorge Oppgave API
    B->>H: client_credentials, private_key_jwt og DPoP
    H-->>B: DPoP-bundet access token
    alt Katalogreferanse
        B->>A: POST /oppgave/v1/Task
    else Alle skjemadefinisjoner vedlagt
        B->>A: POST /oppgave/v1/Bundle (collection)
    end
    Note over B,A: Authorization: DPoP + nytt DPoP-bevis for faktisk URL
    A-->>B: HTTP-status, headere og responsbody
```

Client assertion autentiserer klienten overfor HelseID. Access token gir
tilgang til API-et. DPoP-beviset binder tokenet til nøkkel, HTTP-metode og URL.
Testklienten bruker `jose` til signering og implementerer selv tokenutveksling og DPoP-håndtering. Registrert modus bruker 10 sekunders gyldighet for `client_assertion`, også ved ny nonce. PS256/384/512 og ES256/384/512 kan brukes til signering. Klienten kontrollerer eksplisitt forespurt hovedenhet og underenhet mot tokenet før bruk. For egen produksjonsintegrasjon stiller NHN krav til klientbibliotek og oppgir blant annet `openid-client` for Node.js. [HelseIDs sikkerhetskrav](https://utviklerportal.nhn.no/informasjonstjenester/helseid/protokoller-og-sikkerhetsprofil/sikkerhetsprofil/docs/sikkerhetskrav_no_nbmd) · [anbefalte klientbiblioteker](https://utviklerportal.nhn.no/informasjonstjenester/helseid/protokoller-og-sikkerhetsprofil/sikkerhetsprofil/docs/vedlegg/anbefalte_biblioteker_no_nbmd)

- Hent tokenendepunktet via discovery fra riktig issuer; klienten tillater bare
  HelseID test. Client assertion bruker issuer som audience.
- Behold DPoP-nøkkelen sammen med tokenet. Token kan gjenbrukes frem mot utløp;
  DPoP-beviset må være nytt for hvert HTTP-forsøk.
- `htm` er `POST`. `htu` er det faktiske Task- **eller** Bundle-endepunktet.
  Beviset inneholder også `jti`, `iat` og `ath` for API-kallet.
- Skill token-cache etter klient, virksomhet, miljø og scope i en flerbrukerbackend.
  Testklientens ene kontekst er ikke en ferdig slik cache.
- Håndter eksplisitt nonce-utfordring med nytt bevis. Dette er forskjellig fra
  et tidsavbrudd etter sending; ukjent levering skal ikke føre til blind ny POST.
- Hold nøkler, access token og DPoP-bevis ute av frontend, logger og feilrapporter.

Se [server/helseid.js](../server/helseid.js), [server/test-token.js](../server/test-token.js)
og [transporteksemplet](implementasjonsguide-skjemaoppgaver.md#6-innsending-fra-egen-backend).
For .NET kan aktører vurdere NHNs `HelseID.Library.ClientCredentials` og
[offisielle eksempelkode](https://github.com/NorskHelsenett/HelseID.Samples).
Repoet leverer ikke en egen .NET-implementering.

## 5. Miljø og nettverk

| Miljø | API-baseadresse | Innbyggerportal |
| --- | --- | --- |
| Test01 | `https://eksternapi.hn.test.nhn.no` | `https://tjenester.hn.test.nhn.no/` |
| Test02 (standard) | `https://eksternapi.hn2.test.nhn.no` | `https://tjenester.hn2.test.nhn.no/` |

Fast HelseID-issuer: `https://helseid-sts.test.nhn.no`. Klienten støtter ikke
produksjonsendepunkter eller en vilkårlig API-URL fra nettleseren. Bytte av
testområde endrer ikke automatisk testperson, skjema eller virksomhet.

`HTTPS_PROXY`/`HTTP_PROXY` og `NO_PROXY` støttes gjennom Undici. Bruk
`NODE_EXTRA_CA_CERTS` ved avtalt intern CA; behold TLS-verifikasjon. Synkroniser
serverklokken ved feil på tokenets tidsangivelser eller DPoP.

Se [feilsøking](feilsoking.md), [offisielle kilder](kilder.md) og
[oppkoblingssjekklisten](sjekkliste-oppkobling-oppgave-api.md) før integrasjonstest.
