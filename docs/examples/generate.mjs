// Lager kun lokale læringseksempler uten testperson. Utfører ingen nettverkskall.
import { mkdir, writeFile } from 'node:fs/promises';
import { exampleTask } from '../../shared/task.js';
import { exampleBundle } from '../../shared/payload.js';

await mkdir('exports', { recursive: true, mode: 0o700 });
for (const [name, payload] of [
  ['katalogoppgave.json', exampleTask()],
  ['vedlagt-skjema.json', exampleBundle()],
]) {
  // Ikke overskriv et utkast som operatøren kan ha tilpasset etter generering.
  try {
    await writeFile(`exports/${name}`, `${JSON.stringify(payload, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
    console.log(`Opprettet exports/${name} uten testperson.`);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log(`Beholdt eksisterende exports/${name}. Flytt filen før eventuell ny generering.`);
  }
}
