import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const privateDirectories = new Set(['secrets', 'imports', 'exports', 'local', 'backups', 'artifacts', 'test-results', 'playwright-report', 'blob-report', 'node_modules', 'dist', 'coverage', '.aws', '.ssh', '.codex', '.agents', '.tools']);

// Git paths use forward slashes on every platform. Check the index, including
// forced additions that bypass .gitignore; never print file contents.
export function publicFileProblem(file, mode = '100644') {
  const parts = file.toLowerCase().split('/');
  const name = parts.at(-1);
  if (['120000', '160000'].includes(mode)) return 'Symbolske lenker og submoduler må ikke publiseres med klienten.';
  if (parts.some(part => privateDirectories.has(part))) return 'Lokal eller generert mappe er ikke tillatt i repoet.';
  if ((name === '.env' || name.startsWith('.env.')) && name !== '.env.example') return 'Miljøfil kan inneholde hemmeligheter.';
  if (['.npmrc', '.netrc', '_netrc', 'katalogoppgave.json', 'vedlagt-skjema.json', 'connection.json'].includes(name) || /^skjemaoppgave-test.*\.json$/i.test(name)) return 'Lokal konfigurasjon eller eksportert oppgave er ikke tillatt.';
  if (/\.(?:pem|key|jwk|p12|pfx|keystore|log|sarif|har|heapsnapshot|heapprofile|sqlite3?|db)$/i.test(name)) return 'Nøkkel-, data- eller rapportfil er ikke tillatt.';
  return undefined;
}

export function checkPublicFiles(cwd = process.cwd()) {
  const index = execFileSync('git', ['ls-files', '--stage', '-z'], { cwd, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
  const issues = [];
  for (const entry of index.split('\0').filter(Boolean)) {
    const separator = entry.indexOf('\t');
    const metadata = entry.slice(0, separator), file = entry.slice(separator + 1);
    const issue = publicFileProblem(file, metadata.split(' ')[0]);
    if (issue) issues.push({ file, issue });
  }
  return issues;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const issues = checkPublicFiles();
    for (const { file, issue } of issues) console.error(`${JSON.stringify(file)}: ${issue}`);
    if (issues.length) process.exitCode = 1;
    else console.log('Git-indeksen inneholder ingen forbudte lokale filer. Kjør også hemmelighetsskanning.');
  } catch {
    console.error('Kunne ikke lese Git-indeksen. Kjør kontrollen fra en Git-utsjekk med Git tilgjengelig.');
    process.exitCode = 1;
  }
}
