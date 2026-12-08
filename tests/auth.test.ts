import request from "supertest";
import { app, connect, createWorld, disconnect, World } from "./helpers";

// Login by a code sent by e-mail: the fixed code of the test mode stands for the e-mail
describe("Connexion par code", () => {
  let world: World;

  beforeAll(async () => {
    await connect();
    world = await createWorld("auth");
  });
  afterAll(disconnect);

  it("connecte un administrateur avec le code reçu, puis refuse un code déjà utilisé", async () => {
    const email = world.admin.email;
    expect((await request(app).post("/api/auth").send({ email })).status).toBe(200);

    const verified = await request(app).post("/api/auth/verify").send({ email, code: "24681357" });
    expect(verified.status).toBe(200);
    expect(verified.headers.token).toBeTruthy();

    const again = await request(app).post("/api/auth/verify").send({ email, code: "24681357" });
    expect(again.status).not.toBe(200);
  });

  it("refuse un code faux", async () => {
    const email = world.analyst.email;
    await request(app).post("/api/auth").send({ email });
    const response = await request(app).post("/api/auth/verify").send({ email, code: "00000000" });
    expect(response.status).not.toBe(200);
  });

  it("connecte un observateur avec un code à 6 chiffres", async () => {
    const email = world.coach.email;
    expect((await request(app).post("/api/auth/otp").send({ email })).status).toBe(200);
    const verified = await request(app).post("/api/auth/otp/verify").send({ email, code: "246813" });
    expect(verified.status).toBe(200);
  });

  it("refuse les routes protégées sans jeton", async () => {
    expect((await request(app).get("/api/dashboard/rdc")).status).toBe(401);
  });

  it("donne les versions de l'application mobile (B28)", async () => {
    const response = await request(app).get("/api/app/version");
    expect(response.body).toMatchObject({ latest_version: "1.4.0", min_version: "1.2.0" });
  });
});
