import dataSource from "../src/database/config/ormconfig";
import { Answer } from "../src/modules/answer/entity/answer.entity";
import { Documentation } from "../src/modules/session/entity/documentation.entity";
import { Session } from "../src/modules/session/entity/session.entity";
import { connect, createWorld, disconnect, observationMadeOffline, sync, World } from "./helpers";

// Offline observation, then synchronisation (B27): everything made on the device reaches the
// server once, and the device receives the grid, the checklist and the published rules
describe("Synchronisation d'une observation faite hors ligne", () => {
  let world: World;
  let offline: Awaited<ReturnType<typeof observationMadeOffline>>;
  let first: any;

  beforeAll(async () => {
    await connect();
    world = await createWorld("sync");
    offline = await observationMadeOffline(world);
    first = await sync(world.schoolKeyA, offline.changes);
  });
  afterAll(disconnect);

  it("accepte l'envoi de l'appareil", () => {
    expect(first.status).toBe(200);
  });

  it("enregistre la séance complète", async () => {
    const session = await dataSource
      .getRepository(Session)
      .findOneByOrFail({ id: offline.ids.session });
    expect(session).toMatchObject({ session_status: "COMPLETED", appreciation: "FAIRLY_GOOD" });

    const count = (table: string) =>
      dataSource
        .query(`SELECT COUNT(*)::int AS n FROM ${table} WHERE session_id = $1`, [offline.ids.session])
        .then((rows) => rows[0].n);
    expect(await count("answer")).toBe(offline.questions.length);
    expect(await count("competence_score")).toBe(offline.changes.competenceScores.length);
    expect(await count("documentation")).toBe(offline.changes.documentations.length);
    expect(await count("observation_note")).toBe(1);
    expect(await count("session_signature")).toBe(2);
    expect(await count("session_activity")).toBe(1);
    expect(await count("pdp")).toBe(1);
  });

  it("garde la réponse N/A et les réponses de la checklist", async () => {
    const na = await dataSource
      .getRepository(Answer)
      .count({ where: { session_id: offline.ids.session, not_applicable: true } });
    expect(na).toBe(offline.changes.answers.filter((answer) => answer.not_applicable === 1).length);

    const no = await dataSource
      .getRepository(Documentation)
      .count({ where: { session_id: offline.ids.session, answer: false } });
    expect(no).toBe(offline.changes.documentations.filter((doc) => doc.answer === 0).length);
  });

  it("ne crée pas de doublon quand l'appareil renvoie les mêmes données", async () => {
    expect((await sync(world.schoolKeyA, offline.changes)).status).toBe(200);
    const sessions = await dataSource.getRepository(Session).count({ where: { id: offline.ids.session } });
    const answers = await dataSource.getRepository(Answer).count({ where: { session_id: offline.ids.session } });
    expect(sessions).toBe(1);
    expect(answers).toBe(offline.questions.length);
  });

  it("envoie à l'appareil la grille, la checklist et la version publiée des règles", () => {
    expect(first.body.questions.length).toBeGreaterThanOrEqual(30);
    expect(first.body.checklistItems).toHaveLength(15);
    expect(first.body.pdpRuleSets).toHaveLength(1);
    expect(first.body.pdpRuleSets[0].status).toBe("PUBLISHED");
    expect(first.body.pdpLibraryItems.length).toBeGreaterThan(0);
  });

  it("renvoie à l'appareil les séances et l'observateur de l'établissement", () => {
    expect(first.body.sessions.map((session: Session) => session.id)).toContain(offline.ids.session);
    expect(first.body.coaches.map((coach: any) => coach?.id)).toContain(world.coach.id);
  });

  it("refuse un établissement inconnu", async () => {
    expect((await sync("cle-invalide", {})).status).not.toBe(200);
  });

  it("date la synchronisation pour l'administration (B20)", async () => {
    const rows = await dataSource.query(
      `SELECT "lastPulledAt" FROM sync WHERE "deviceId" = 'test-device-1' AND deleted_at IS NULL`
    );
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows.every((row: any) => row.lastPulledAt)).toBe(true);
  });
});
