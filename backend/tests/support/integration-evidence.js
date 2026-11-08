import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import process from "node:process";
import { writeResult } from "../../db/evidence.js";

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
      if (!writeResult(file, run)) throw new Error("Integration result could not be written");
    },
  };
}
