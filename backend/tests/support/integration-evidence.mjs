import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

export function integrationEvidence(file, sources) {
  const run = { startedAt: new Date().toISOString(), node: process.version, cases: [],
    sources: Object.fromEntries(sources.map(([name, path]) => [name,
      createHash("sha256").update(readFileSync(path)).digest("hex")])) };
  return {
    run,
    async check(name, operation) {
      const result = { name, passed: false }; run.cases.push(result);
      try { await operation(); result.passed = true; }
      catch (error) { result.errorType = error.constructor.name; throw error; }
    },
    save() {
      run.finishedAt = new Date().toISOString();
      run.passed = run.cases.length > 0 && run.cases.every(c => c.passed) && run.database?.rowsUnchanged === true;
      const evidence = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { runs: [] };
      evidence.runs.push(run);
      mkdirSync(dirname(file instanceof URL ? fileURLToPath(file) : file), { recursive: true });
      writeFileSync(file, JSON.stringify(evidence, null, 2) + "\n");
    },
  };
}
