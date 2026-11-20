// Server of the end-to-end runs (B27): the mobile app (Maestro) and the administration
// (Playwright) talk to it like to a real server, on a database of their own.
// Usage: npm run e2e:server (port 3000, as the API_URL of the debug app), on the database
// coaching_e2e, dropped and rebuilt at each start
import "./env";
import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import dataSource from "../src/database/config/ormconfig";
import CoachServer from "../src/server";
import resetDatabase from "./global-setup";
import { Region } from "../src/modules/region/entity/region.entity";
import { School } from "../src/modules/school/entity/school.entity";
import { User } from "../src/modules/user/entity/user.entity";
import { Coach } from "../src/modules/coach/entity/coach.entity";
import { CoachSchool } from "../src/modules/coach/entity/coach-school.entity";
import { SchoolService } from "../src/modules/school/service";

// Accounts and school of the runs, also read by the Maestro and Playwright flows
export const E2E = {
  coachEmail: "e2e.observateur@test.cd",
  adminEmail: "e2e.admin@test.cd",
  schoolName: "École E2E Bon Départ",
};

const start = async () => {
  await resetDatabase();
  await dataSource.initialize();

  const regions = dataSource.getTreeRepository(Region);
  const province = await regions.save(new Region({ name: "Kinshasa E2E", level: 0 }));
  const proved = await regions.save(
    new Region({ name: "PROVED E2E", level: 1, parent: province })
  );
  const school = await dataSource.getRepository(School).save(
    new School({ name: E2E.schoolName, emis_number: "E2E-001", region_id: proved.id, created_at: new Date() })
  );
  await dataSource.getRepository(User).save(
    new User({ name: "Admin E2E", email: E2E.adminEmail, role: "admin" })
  );
  const coach = await dataSource.getRepository(Coach).save(
    new Coach({
      id: randomUUID(),
      name: "Paul",
      surname: "Ilunga",
      email: E2E.coachEmail,
      function: "INSPECTOR",
      duty_station: "PROVED E2E",
      sex: "M",
      created_at: new Date(),
    })
  );
  await dataSource
    .getRepository(CoachSchool)
    .save(new CoachSchool({ coach_id: coach.id, school_id: school.id, created_at: new Date() }));

  // Content of the QR code of the school, as made by the administration
  const qr = JSON.stringify({
    id: school.id,
    name: school.name,
    schoolKey: SchoolService.encryptId(school.id as string),
  });
  const out = path.join(__dirname, "..", ".e2e");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(
    path.join(out, "fixtures.json"),
    JSON.stringify({ ...E2E, schoolId: school.id, qr, otp: process.env.OTP_TEST_CODE }, null, 2)
  );

  CoachServer.start();
  console.log(`E2E server ready on database ${process.env.DB_DATABASE}; fixtures in .e2e/fixtures.json`);
};

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
