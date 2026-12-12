# Verifisering før offentlig publisering

Kjørt 12. desember 2026 med Node.js 24.22.3:

| Kontroll | Resultat |
| --- | --- |
| `npm ci --ignore-scripts` | Låste avhengigheter installert uten installasjonsskript |
| `npm run check:public` | Ingen forbudte lokale filer i Git-indeksen |
| `npm test` | 83 tester besto |
| `npm run build` | Besto |
| `PLAYWRIGHT_EXECUTABLE=/usr/bin/chromium npm run test:ui` | 22 nettlesertester besto |
| `npm audit` | Ingen rapporterte sårbarheter |
| Gitleaks 8.30.1, kildekode og Git-historikk | Ingen funn av hemmeligheter |
| `git diff --cached --check` | Ingen whitespace-feil |

Testene dekker blant annet katalogreferanse, collection-Bundle med flere språk, valgfrie Appointment-/ServiceRequest-referanser, import/eksport, CSRF/origin-kontroll, private filer i utviklingsserveren, DPoP, størrelsesgrenser og sperre ved akseptert/ukjent levering. Nye sikkerhetstester kontrollerer at sensitive filtyper og symbolske lenker ikke kan passere publiseringskontrollen, og at importfeil ikke gjengir innsendt innhold.

Katalog- og Bundle-visning er kontrollert ved 390 og 1440 piksler uten horisontal sideoverflyt. Innsendingstypen vises både som radiovalg, i oppsummeringen og på sendeknappen. Begge skrivebordsvisningene er visuelt gjennomgått.

Testene bruker lokale mock-tjenester, syntetiske oppgaver og engangsnøkler. Nettlesertestene blokkerer eksterne forespørsler. Ingen reell HelseID-autentisering eller oppgaveinnsending til Helsenorge ble utført. Full SDF-validering, API-aksept og faktisk språkvalg i Helsenorge er ikke bekreftet av lokale tester. AMQP-mottak er ikke implementert.

CI gjentar filkontroll, Gitleaks, avhengighetskontroll, tester og bygg. CodeQL kjører som egen GitHub Actions-workflow; faktisk status finnes under Actions/Security i repoet. Lokal skanning er ikke en garanti mot alle sårbarheter eller personopplysninger.
