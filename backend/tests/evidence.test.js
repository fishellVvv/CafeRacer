import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import process from 'node:process';
import { afterEach, expect, it, vi } from 'vitest';
import { resultFile, writeResult, runCli } from '../db/evidence.js';
import { verifySource } from '../db/verification.js';
import { integrationEvidence } from './support/integration-evidence.js';

const file = resultFile('evidence-writer-test');
const source = new URL('../db/seeds/minimal-demo.sql', import.meta.url);
afterEach(() => { rmSync(file, { force: true }); vi.restoreAllMocks(); });

it('overwrites successful and failed executions without retaining previous cases', () => {
  const first = integrationEvidence(file, [['seed', source]]);
  first.run.cases.push({ name: 'old failure', passed: false });
  first.run.database = { rowsUnchanged: true };
  first.save();
  expect(JSON.parse(readFileSync(file)).passed).toBe(false);
  const second = integrationEvidence(file, [['seed', source]]);
  second.run.cases.push({ name: 'new success', passed: true });
  second.run.database = { rowsUnchanged: true };
  second.save();
  const saved = JSON.parse(readFileSync(file));
  expect(saved.passed).toBe(true);
  expect(saved.cases).toEqual([{ name: 'new success', passed: true }]);
  expect(saved.runs).toBeUndefined();
  expect(saved.sources.seed).toMatch(/^[a-f0-9]{64}$/);
});

it('does not report success when cleanup has not restored functional rows', () => {
  const run = integrationEvidence(file, []);
  run.run.cases.push({ name: 'request', passed: true });
  run.run.database = { rowsUnchanged: false };
  run.save();
  expect(JSON.parse(readFileSync(file)).passed).toBe(false);
});

it('reports output errors without private filesystem details or a successful exit', () => {
  const previous = process.exitCode;
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    expect(writeResult(fileURLToPath(source) + '/child.json', {})).toBe(false);
    expect(process.exitCode).toBe(1);
    expect(log).toHaveBeenCalledWith('Could not write the current test result.');
  } finally { process.exitCode = previous; }
});

it('rejects changed SQL sources against an independently pinned reference', () => {
  const sql = readFileSync(source);
  expect(() => verifySource('minimalSeed', sql)).not.toThrow();
  expect(() => verifySource('minimalSeed', Buffer.concat([sql, Buffer.from('\n-- changed')]))).toThrow();
});

it('preserves approved API-80 SQL references across checkout line endings while rejecting changed SQL', () => {
  for (const [kind, file] of [
    ['requestLimitMigration', '../db/migrations/20261108185602_request_rate_limits.sql'],
    ['requestLimitPolicy', '../db/security/request-limit-privileges.sql'],
  ]) {
    const sql = readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    expect(() => verifySource(kind, sql)).not.toThrow();
    expect(() => verifySource(kind, sql.replace(/\n/g, '\r\n'))).not.toThrow();
    expect(() => verifySource(kind, sql + '\n-- changed')).toThrow();
  }
});

it('replaces a stale success when CLI setup fails without exposing the private cause', async () => {
  const previous = process.exitCode;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  writeResult(file, { passed: true });
  try {
    await runCli(pathToFileURL(resolve(process.argv[1])).href,
      async () => { throw new Error('Private configuration detail'); }, 'evidence-writer-test');
    expect(process.exitCode).toBe(1);
    expect(JSON.parse(readFileSync(file))).toEqual({ passed: false, phase: 'runner', code: 'VALIDATION_SETUP_FAILED' });
  } finally { process.exitCode = previous; }
});

it('imports all CLI runners without reading private configuration, connecting or writing', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const script = `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    import pg from 'pg';
    const read = fs.readFileSync;
    fs.readFileSync = function(path, ...args) {
      if (String(path).includes('.env')) throw new Error('Private configuration read during import');
      return read.call(this, path, ...args);
    };
    fs.writeFileSync = () => { throw new Error('Write during import'); };
    syncBuiltinESMExports();
    pg.Client.prototype.connect = () => { throw new Error('Connection during import'); };
    for (const file of [
      'backend/db/security/development-materialization.js', 'backend/db/security/app-privileges.js',
      'backend/db/security/session-infrastructure.js',
      'backend/db/seeds/minimal-demo.js', 'backend/db/seeds/establishments-demo.js',
      'backend/tests/db/initial-schema-validation.js', 'backend/tests/db/transaction-locks-validation.js',
    ]) await import(new URL(file, 'file:///' + process.cwd().replaceAll('\\\\', '/') + '/'));
    console.log('imports-safe');
  `;
  expect(execFileSync(process.execPath, ['--input-type=module', '-e', script],
    { cwd: root, encoding: 'utf8' }).trim()).toBe('imports-safe');
});
