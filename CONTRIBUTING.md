# Bidrag

Start i [dokumentasjonsoversikten](docs/README.md). Endringer i mapping,
tilkobling eller brukerflyt skal også beskrives i de relevante veiledningene.
Ved endringer i kodeeksemplene kjøres `node --test tests/documentation-examples.test.js`.

Klienten er et lokalt verktøy for syntetiske testdata i Helsenorge Test01/Test02. Et offentlig kildekoderepo innebærer ikke at appen er egnet for offentlig drift. Behold loopback-begrensningen, CSRF/origin-kontroller, faste testendepunkter, størrelsesgrenser og sperren ved ukjent levering.

## Før du committer

- Bruk kun syntetiske testdata. Ikke legg personopplysninger, nøkler, token, API-responser eller nettleseropptak i issues, commits eller testfiler.
- Oppbevar lokale importer og eksporter under `imports/` eller `exports/`. `.env`, `secrets/`, nøkkelfiler, logger og testresultater er ignorert. Ikke bruk `git add -f` for slike filer.
- Kontroller `git diff --cached` og kjør `npm run check:public` etter staging. Kontrollen avviser sensitive filtyper og lokale mapper, også hvis `.gitignore` er overstyrt. Den erstatter ikke innholdskontroll eller hemmelighetsskanning.
- Beskriv endringen og relevant verifisering i pull requesten. Ikke endre FHIR-mapping eller sikkerhetskontroller bare for å få en test til å passere.

## Lokal verifisering

```sh
npm ci --ignore-scripts
npm test
npm run build
npx playwright install chromium
npm run test:ui
npm audit --audit-level=high
```

Testene bruker mock-tjenester og engangsnøkler. Nettlesertestene blokkerer eksterne forespørsler. Ikke konfigurer reell HelseID-tilgang i CI.

CI kontrollerer Git-filer, skanner historikken med Gitleaks, kjører avhengighetskontroll, tester og bygg. CodeQL analyserer JavaScript separat. Actions er låst til SHA-er; Gitleaks-utgaven kontrolleres mot en fast SHA-256. Dependabot følger sikkerhetsoppdateringer for npm og oppdateringer av Actions.

Sårbarheter rapporteres privat, se [SECURITY.md](SECURITY.md).
