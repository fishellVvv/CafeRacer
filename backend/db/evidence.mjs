import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

// Lossless storage only: historical stages, failures, cases and hashes stay intact.
// A reference identifies the SHA-256 of JSON.stringify(expandedSnapshot).
const format = 'caferacer-evidence-v1';
const snapshotFields = new Set([
  'catalog', 'before', 'after', 'privileges', 'columns', 'constraints', 'indexes',
  'tables', 'sequences', 'roles', 'cases', 'textComparisons', 'calendarObservations',
]);
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const object = value => value !== null && typeof value === 'object';

export function encodeEvidence(evidence) {
  // Match ordinary JSON serialization, including pg Date values and omitted fields.
  const data = JSON.parse(JSON.stringify(evidence));
  const candidates = new WeakMap();
  const occurrences = new Map();
  function collect(value, field) {
    if (!object(value)) return;
    assert.ok(!Object.hasOwn(value, '$snapshot'), 'Reserved snapshot reference in expanded evidence');
    if (snapshotFields.has(field) && Buffer.byteLength(JSON.stringify(value)) >= 4096) {
      const id = digest(value);
      candidates.set(value, id);
      occurrences.set(id, (occurrences.get(id) ?? 0) + 1);
    }
    for (const [key, child] of Object.entries(value)) collect(child, key);
  }
  collect(data);
  const snapshots = {};
  function children(value) {
    if (Array.isArray(value)) return value.map(encode);
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, encode(child)]));
  }
  function encode(value) {
    if (!object(value)) return value;
    const id = candidates.get(value);
    if (id && occurrences.get(id) > 1) {
      if (!Object.hasOwn(snapshots, id)) snapshots[id] = children(value);
      return { $snapshot: id };
    }
    return children(value);
  }
  const payload = encode(data);
  return { format, snapshots, evidence: payload };
}

export function decodeEvidence(document) {
  if (!Object.hasOwn(document, 'format')) return document; // Original plain JSON.
  assert.equal(document.format, format, 'Unsupported evidence format');
  assert.ok(object(document.snapshots) && !Array.isArray(document.snapshots));
  assert.ok(object(document.evidence) && !Array.isArray(document.evidence));
  const cache = new Map();
  const resolving = new Set();
  function expand(value) {
    if (!object(value)) return value;
    if (Object.hasOwn(value, '$snapshot')) {
      assert.equal(Object.keys(value).length, 1);
      const id = value.$snapshot;
      assert.match(id, /^[a-f0-9]{64}$/);
      assert.ok(Object.hasOwn(document.snapshots, id), 'Missing evidence snapshot');
      assert.ok(!resolving.has(id), 'Circular evidence snapshot');
      if (!cache.has(id)) {
        resolving.add(id);
        const snapshot = expand(document.snapshots[id]);
        assert.equal(digest(snapshot), id, 'Evidence snapshot hash mismatch');
        cache.set(id, snapshot);
        resolving.delete(id);
      }
      // Preserve the independent objects returned by an ordinary JSON.parse.
      return structuredClone(cache.get(id));
    }
    if (Array.isArray(value)) return value.map(expand);
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, expand(child)]));
  }
  return expand(document.evidence);
}

export function readEvidence(file) {
  return decodeEvidence(JSON.parse(readFileSync(file, 'utf8')));
}

export function writeEvidence(file, evidence) {
  writeFileSync(file, JSON.stringify(encodeEvidence(evidence), null, 2) + '\n');
}
