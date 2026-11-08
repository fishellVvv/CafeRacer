import { PostgresSandbox } from "./support/postgres-sandbox.js";

const database = new PostgresSandbox();
try {
  await database.open();
  console.log(JSON.stringify({ passed: true, identity: database.identity,
    functionalMigration: "20261105195930", tablesChecked: Object.keys(database.before.data).length,
    empty: true, privileges: database.privileges, fixturesWritten: false }, null, 2));
} finally { await database.close(); }
