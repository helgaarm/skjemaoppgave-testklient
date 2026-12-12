// Lokal JSON/FHIR XML-validering. Sender aldri innhold til Helsenorge.
import { readFile } from 'node:fs/promises';
import { importTask, validateResource } from '../../server/fhir.js';

if (process.argv.length !== 3) {
  console.error('Bruk: node docs/examples/validate.mjs <Task-eller-Bundle-fil>');
  process.exitCode = 2;
} else {
  try {
    const payload = importTask(await readFile(process.argv[2], 'utf8'));
    const issues = validateResource(payload);
    for (const issue of issues) console.log(`${issue.severity}: ${issue.path}: ${issue.message}`);
    const errors = issues.filter(issue => issue.severity === 'error').length;
    console.log(errors ? `${errors} lokale feil. Ingen innsending utført.` : 'Ingen lokale feil. Ekstern aksept er ikke verifisert.');
    if (errors) process.exitCode = 1;
  } catch {
    console.error('Filen kunne ikke leses eller importeres. Kontroller filtilgang og FHIR JSON/XML.');
    process.exitCode = 1;
  }
}
