import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import process from 'node:process';

// Current execution artifacts only. Historical evidence is recoverable from Git.
export function resultFile(suite, workspace = 'backend') {
  if (!/^[a-z][a-z0-9-]*$/.test(suite) || !['backend', 'frontend'].includes(workspace)) {
    throw new Error('Invalid result destination');
  }
  return new URL('../../' + workspace + '/test-results/' + suite + '/latest.json', import.meta.url);
}

export function writeResult(file, result) {
  try {
    const path = file instanceof URL ? fileURLToPath(file) : file;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(result, null, 2) + '\n');
    return true;
  } catch {
    // Preserve an existing failure, without printing filesystem paths or private errors.
    process.exitCode = 1;
    console.error('Could not write the current test result.');
    return false;
  }
}

export async function runCli(url, main, suite) {
  if (!process.argv[1] || pathToFileURL(resolve(process.argv[1])).href !== url) return;
  try { await main(); }
  catch {
    process.exitCode = 1;
    writeResult(resultFile(suite), { passed: false, phase: 'runner', code: 'VALIDATION_SETUP_FAILED' });
    console.error('Validation setup failed; private configuration and driver details omitted.');
  }
}
