# Verifisering før offentlig publisering

Etter retting av de åtte funnene besto 94 Node-tester og 26 nettlesertester på Windows med installert Chrome (`PLAYWRIGHT_CHANNEL=chrome`). Produksjonsbygget, kontrollen av Git-indeksen og `git diff --check` besto. Testene brukte lokale testservere og syntetiske data. [Gjennomgang og avgrensning](gjennomgang-2026-12-12.md)

Tidligere kontroll på grunnrevisjonen, kjørt 12. desember 2026 med Node.js 24.22.3:

| Kontroll | Resultat |
| --- | --- |
| `npm ci --ignore-scripts` | Låste avhengigheter installert uten installasjonsskript |
| `npm run check:public` | Ingen forbudte lokale filer i Git-indeksen |
| `npm test` | 88 tester besto, inkludert 5 tester av dokumentasjonens mapper |
| `npm run build` | Besto |
| `PLAYWRIGHT_EXECUTABLE=/usr/bin/chromium npm run test:ui` | 22 nettlesertester besto |
| `npm audit` | Ingen rapporterte sårbarheter |
| Gitleaks 8.30.1, kildekode og Git-historikk | Ingen funn av hemmeligheter |
| `git diff --cached --check` | Ingen whitespace-feil |

Testene dekker blant annet katalogreferanse, collection-Bundle med flere språk, valgfrie Appointment-/ServiceRequest-referanser, import/eksport, CSRF/origin-kontroll, private filer i utviklingsserveren, DPoP, størrelsesgrenser og sperre ved akseptert/ukjent levering. Nye sikkerhetstester kontrollerer at sensitive filtyper og symbolske lenker ikke kan passere publiseringskontrollen, og at importfeil ikke gjengir innsendt innhold.

## Dokumentasjon og eksempler

Dokumentasjonen er utvidet etter strukturen i informasjonsoppgave-klienten:
brukerveiledning, implementasjonsguide, HelseID, lokalt API, feilsøking,
oppkoblingssjekkliste og testplan med resultat-/avvikslogg. Oversikten finnes
i [docs/README.md](README.md) og er lenket fra hoved-README og appen.

- Mapperen er prøvd med begge katalogsystemene og collection med nb/nn/en.
  Testene kontrollerer frittstående oppgaver, valgfrie kontekstreferanser,
  metadata/initialverdier, referansebytte og feil i senere språkdefinisjoner.
- Generatoren lager komplette JSON-filer uten testperson og overskriver ikke
  eksisterende eksportfiler. Uendrede eksempler gir forventet valideringsfeil.
- Kommandolinjevalidatorens feil- og argumentkoder er kontrollert.
- Det dokumenterte cookie/CSRF-eksemplet er kjørt mot en lokal testserver
  uten reell HelseID-klient og gir forventet valideringsresultat.
- Relative dokumentasjonslenker, overskriftsankere og JSON-blokker er kontrollert.
- Bygg og alle 22 nettlesertester er kjørt på nytt etter dokumentasjonslenken i appen.

Oppkoblingstestplanens manuelle scenarioer er fortsatt merket **Ikke kjørt**.
Ingen lokalt bestått test er brukt som bevis for reell Helsenorge-aksept.

## Brukerflate og avgrensning

Katalog- og Bundle-visning er kontrollert ved 390 og 1440 piksler uten horisontal sideoverflyt. Innsendingstypen vises både som radiovalg, i oppsummeringen og på sendeknappen. Begge skrivebordsvisningene er visuelt gjennomgått.

Testene bruker lokale mock-tjenester, syntetiske oppgaver og engangsnøkler. Nettlesertestene blokkerer eksterne forespørsler. Ingen reell HelseID-autentisering eller oppgaveinnsending til Helsenorge ble utført. Full SDF-validering, API-aksept og faktisk språkvalg i Helsenorge er ikke bekreftet av lokale tester. AMQP-mottak er ikke implementert.

CI gjentar filkontroll, Gitleaks, avhengighetskontroll, tester og bygg. CodeQL kjører som egen GitHub Actions-workflow; faktisk status finnes under Actions/Security i repoet. Lokal skanning er ikke en garanti mot alle sårbarheter eller personopplysninger.
