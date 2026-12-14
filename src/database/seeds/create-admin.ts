// Creates a national administrator of the administration, e.g. the first one of a new server
// (B32); the others are then created in the administration (Settings › Users).
// Usage, in the API container: node build/database/seeds/create-admin.js <e-mail> ["Name"]
// or, in development: npx ts-node ./src/database/seeds/create-admin.ts <e-mail> ["Name"]
import dataSource from "../config/ormconfig";
import { User } from "../../modules/user/entity/user.entity";

const [email, name] = process.argv.slice(2);

if (!email || !email.includes("@")) {
  console.error('Usage: node build/database/seeds/create-admin.js <e-mail> ["Name"]');
  process.exit(1);
}

dataSource
  .initialize()
  .then(async () => {
    const users = dataSource.getRepository(User);
    const existing = await users.findOne({ where: { email } });
    if (existing) {
      console.log(`${email} already has an account (${existing.role}): nothing done.`);
    } else {
      await users.save(new User({ name: name || "Administrateur", email, role: "admin" }));
      console.log(`National administrator ${email} created.`);
    }
    await dataSource.destroy();
  })
  .catch(async (err) => {
    console.error("Error while creating the administrator:", err);
    if (dataSource.isInitialized) await dataSource.destroy();
    process.exit(1);
  });
