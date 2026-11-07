import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { developmentTarget, insertFixtures, validateFixtures } from './establishments-demo.mjs';

const fixtures = JSON.parse(readFileSync(new URL('./establishments-demo.json', import.meta.url), 'utf8'));

test('approved catalogue contains three active venues, nine shared types and eighteen services', () => {
  const data = validateFixtures(fixtures);
  assert.deepEqual(data.map(f => f.establishment.est_trade_name),
    ['CafeRacer Sevilla', 'CafeRacer Málaga', 'CafeRacer Granada']);
  for (const fixture of data) {
    assert.equal(Object.keys(fixture.establishment).length, 10);
    assert.equal(fixture.establishment.est_active, true);
    assert.equal(fixture.services.length, 6);
    assert.ok(fixture.services.every(service => service.available));
  }
  const types = new Set(data.flatMap(f => f.services.map(s => s.type)));
  assert.deepEqual([...types].sort(), ['Cafetería', 'Terraza', 'Espacio cultural', 'Restaurante',
    'Música y vinilos', 'Exposición de motocicletas', 'Estudio de tatuajes', 'Barbería', 'Librería'].sort());
  assert.equal(data[1].establishment.est_opening_hours, data[2].establishment.est_opening_hours);
  assert.equal(data[2].services.find(s => s.type === 'Cafetería').name, 'Road Café');
});

test('manifest rejects fixed identities and invalid coordinates', () => {
  const identity = structuredClone(fixtures);
  identity[0].establishment.est_id = '1';
  assert.throws(() => validateFixtures(identity));
  const coordinates = structuredClone(fixtures);
  coordinates[0].establishment.est_latitude = '91.000000';
  assert.throws(() => validateFixtures(coordinates));
});

test('only the local development migration connection is admitted', () => {
  const good = new URL('postgresql://localhost/caferacer_dev');
  good.username = 'caferacer_migrator';
  assert.equal(developmentTarget(good).pathname, '/caferacer_dev');
  for (const database of ['caferacer_test', 'caferacer_repro', 'postgres']) {
    const target = new URL(good); target.pathname = `/${database}`;
    assert.throws(() => developmentTarget(target));
  }
  for (const host of ['example.com', '192.0.2.1']) {
    const target = new URL(good); target.hostname = host;
    assert.throws(() => developmentTarget(target));
  }
  const role = new URL(good); role.username = 'caferacer_app';
  assert.throws(() => developmentTarget(role));
  const options = new URL(good); options.searchParams.set('options', 'unexpected');
  assert.throws(() => developmentTarget(options));
});

test('ambiguous existing names reject the seed before any insert', async () => {
  let queries = 0;
  const client = { query: async sql => {
    queries++;
    assert.ok(sql.trim().startsWith('SELECT'));
    return { rows: [{ est_id: '8' }, { est_id: '9' }] };
  } };
  await assert.rejects(() => insertFixtures(client, fixtures, {}), /Ambiguous establishment/);
  assert.equal(queries, 1);
});

test('an existing partial establishment is not silently repaired or overwritten', async () => {
  let queries = 0;
  const client = { query: async sql => {
    queries++;
    assert.ok(sql.trim().startsWith('SELECT'));
    return { rows: [{ est_id: '8' }] };
  } };
  await assert.rejects(() => insertFixtures(client, fixtures, {}), /Existing establishment differs/);
  assert.equal(queries, 2);
});
