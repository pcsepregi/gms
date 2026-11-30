/**
 * E2E tesztszerver: ideiglenes adatmappa, import a szintetikus fixture-ből, majd indítás.
 * A lefordított kódot használja, ezért előtte `npm run build` kell.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { runImportCli } from '../packages/server/dist/cli/import-cli.js';
import { loadConfig } from '../packages/server/dist/config.js';
import { startServer } from '../packages/server/dist/server.js';

const port = process.argv[2] ?? '4799';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gms-e2e-'));
const fixture = new URL('../fixtures/sample-master.xlsx', import.meta.url).pathname;

const code = await runImportCli(['--file', fixture, '--data-dir', dataDir], {
  out: () => {},
  err: (l) => console.error(l),
  env: {},
});
if (code !== 0) process.exit(code);

// MS (Masterset) mintaadat: egy felvett set néhány lappal (az importot a hálózat nélkül nem lehet futtatni).
const config = loadConfig({ dataDir, env: { GMS_PORT: port } });
const seed = new Database(config.dbPath);
const en = seed.prepare("SELECT id FROM language WHERE short_code = 'EN'").get().id;
const finish = seed.prepare('SELECT id FROM finish ORDER BY id LIMIT 1').get().id;
seed
  .prepare(
    "INSERT INTO ms_set (tc_id, name, code, imported_at) VALUES (11641, 'Prismatic Evolutions', 'PRE', '2026-11-30T00:00:00Z')",
  )
  .run();
const addCard = seed.prepare(
  `INSERT INTO ms_card (owned, pokemon, set_name, set_code, card_number, finish_id, language_id, note,
                        display_id, image_status, created_at, updated_at, natural_key)
   VALUES (?, ?, 'Prismatic Evolutions', 'PRE', ?, ?, ?, '', ?, 'none', '2026-11-30T00:00:00Z', '2026-11-30T00:00:00Z', ?)`,
);
[
  [1, 'Eevee', '075/131'],
  [0, 'Umbreon ex', '060/131'],
  [0, 'Sylveon ex', '074/131'],
].forEach(([owned, name, no]) =>
  addCard.run(owned, name, no, finish, en, `EN-${name}-${no}`, `ms|${name}|${no}`),
);
seed.close();

// Az E2E-ben nincs külső hálózat: a képgyűjtő ki van kapcsolva, a kártyák `pending`-ben maradnak.
const app = await startServer(config, {
  logger: false,
  collector: false,
});
const stop = () => {
  void app.close().then(() => {
    fs.rmSync(dataDir, { recursive: true, force: true });
    process.exit(0);
  });
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
