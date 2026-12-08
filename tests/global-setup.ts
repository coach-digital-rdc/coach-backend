import { execSync } from "child_process";
import { DataSource } from "typeorm";
import "./env";

// Rebuilds the test database: migrations, then the DRC grid with the checklist and version 1
// of the PDP rules, as on a new server
export default async () => {
  const database = process.env.DB_DATABASE as string;
  if (!/test|e2e/.test(database)) {
    throw new Error(`The tests only run on a test database, not on "${database}"`);
  }

  const admin = new DataSource({
    type: "postgres",
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USERNAME || undefined,
    password: process.env.DB_PASSWORD || undefined,
    database: "postgres",
  });
  await admin.initialize();
  await admin.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
  await admin.query(`CREATE DATABASE "${database}"`);
  await admin.destroy();

  const run = (command: string) =>
    execSync(command, { stdio: "pipe", env: process.env });
  run(
    "npx ts-node ./node_modules/typeorm/cli -d ./src/database/config/ormconfig.ts migration:run"
  );
  run("npx ts-node ./src/database/seeds/load-grille.ts grille-rdc.json");
};
