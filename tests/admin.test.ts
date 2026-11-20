import { connect, createWorld, disconnect, observationMadeOffline, sync, as, World } from "./helpers";

// Administration (B19, B21, B26): after the synchronisation of an observation, the dashboard and
// the session sheet show it to the users of its region only; analysts read, administrators edit
describe("Administration après synchronisation", () => {
  let world: World;
  let offline: Awaited<ReturnType<typeof observationMadeOffline>>;

  beforeAll(async () => {
    await connect();
    world = await createWorld("admin");
    offline = await observationMadeOffline(world);
    expect((await sync(world.schoolKeyA, offline.changes)).status).toBe(200);
  });
  afterAll(disconnect);

  describe("Tableau de bord (B26)", () => {
    it("compte la séance dans la province de son établissement", async () => {
      const response = await as(world.admin.email).get(`/api/dashboard/rdc?regionId=${world.provinceA.id}`);
      expect(response.status).toBe(200);
      expect(response.body.totals).toMatchObject({
        sessions: 1,
        closed_sessions: 1,
        teachers: 1,
        observers: 1,
        schools: 1,
        average_score: 3,
      });
      expect(response.body.byFunction).toEqual([
        expect.objectContaining({ function: "INSPECTOR", sessions: 1, observers: 1 }),
      ]);
      expect(response.body.byArea).toEqual([
        expect.objectContaining({ id: world.provedA.id, sessions: 1, teachers: 1 }),
      ]);
      expect(response.body.appreciations).toEqual([{ appreciation: "FAIRLY_GOOD", count: 1 }]);
      expect(response.body.pdps).toEqual({ total: 1, validated: 1 });
      expect(response.body.learningCircles).toEqual({ sessions: 1, participants: 2 });
      expect(response.body.behaviours).toHaveLength(2);
    });

    it("ne montre rien d'une autre province", async () => {
      const response = await as(world.admin.email).get(`/api/dashboard/rdc?regionId=${world.provinceB.id}`);
      expect(response.body.totals.sessions).toBe(0);
    });

    it("limite un utilisateur à sa région, même s'il demande une autre région", async () => {
      const own = await as(world.adminB.email).get("/api/dashboard/rdc");
      expect(own.body.totals.sessions).toBe(0);
      const other = await as(world.adminB.email).get(`/api/dashboard/rdc?regionId=${world.provinceA.id}`);
      expect(other.body.totals.sessions).toBe(0);
    });

    it("compte une séance de l'heure qui vient de passer dans la période en cours", async () => {
      const end = new Date().toISOString();
      const start = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const response = await as(world.admin.email).get(
        `/api/dashboard/rdc?regionId=${world.provinceA.id}&startDate=${start}&endDate=${end}`
      );
      expect(response.body.totals.sessions).toBe(1);
    });

    it("filtre par période", async () => {
      const response = await as(world.admin.email).get(
        `/api/dashboard/rdc?regionId=${world.provinceA.id}&startDate=2020-01-01T00:00:00Z&endDate=2020-12-31T00:00:00Z`
      );
      expect(response.body.totals.sessions).toBe(0);
    });
  });

  describe("Séances", () => {
    it("liste la séance avec la moyenne des cotes et le PDP", async () => {
      const response = await as(world.admin.email).get(`/api/session?regionId=${world.provinceA.id}`);
      expect(response.body).toEqual([
        expect.objectContaining({ id: offline.ids.session, average_score: 3, pdp_status: "VALIDATED" }),
      ]);
    });

    it("donne la séance complète, signature en bleu stylo", async () => {
      const response = await as(world.admin.email).get(`/api/session/${offline.ids.session}/details`);
      expect(response.status).toBe(200);
      expect(response.body.answers).toHaveLength(offline.questions.length);
      expect(response.body.checklist).toHaveLength(15);
      expect(response.body.notes).toHaveLength(1);
      expect(response.body.pdp.objectives).toHaveLength(2);
      const observer = response.body.signatures.find((item: any) => item.signer_role === "OBSERVER");
      expect(observer.svg).toContain('stroke="#1A3FA8"');
      const teacher = response.body.signatures.find((item: any) => item.signer_role === "TEACHER");
      expect(teacher.refusal_reason).toBeTruthy();
    });

    it("cache la séance à un utilisateur d'une autre région", async () => {
      const response = await as(world.adminB.email).get(`/api/session/${offline.ids.session}/details`);
      expect(response.status).toBe(404);
      const list = await as(world.adminB.email).get("/api/session");
      expect(list.body).toEqual([]);
    });

    it("exporte les résultats de la région", async () => {
      const response = await as(world.admin.email).get(`/api/session/export?regionId=${world.provinceA.id}`);
      expect(response.body.sessions).toHaveLength(1);
      expect(response.body.answers).toHaveLength(offline.questions.length);
      expect(response.body.objectives).toHaveLength(2);
    });
  });

  describe("Acteurs (B21)", () => {
    it("donne l'observateur avec son établissement et son activité", async () => {
      const response = await as(world.admin.email).get(`/api/coach?regionId=${world.provinceA.id}`);
      const coach = response.body.find((item: any) => item.id === world.coach.id);
      expect(coach).toMatchObject({ function: "INSPECTOR", sessions_count: 1, teachers_count: 1 });
      expect(coach.coachSchools.map((item: any) => item.school_id)).toEqual([world.schoolA.id]);
    });

    it("enregistre le profil de l'observateur", async () => {
      const response = await as(world.admin.email).put("/api/coach", {
        id: world.coach.id,
        name: "Paul",
        email: world.coach.email,
        function: "ADVISOR",
        postal_box: "B.P. 1",
      });
      expect(response.status).toBeLessThan(300);
      const list = await as(world.admin.email).get(`/api/coach?regionId=${world.provinceA.id}`);
      expect(list.body.find((item: any) => item.id === world.coach.id)).toMatchObject({
        function: "ADVISOR",
        postal_box: "B.P. 1",
      });
    });

    it("liste les enseignant.e.s de la région avec leurs observations", async () => {
      const response = await as(world.admin.email).get(`/api/teacher?regionId=${world.provinceA.id}`);
      expect(response.body).toEqual([expect.objectContaining({ id: offline.ids.teacher, sessions_count: 1 })]);
    });

    it("liste les cercles d'apprentissage de la région (B22)", async () => {
      const response = await as(world.admin.email).get(`/api/tlc-evaluations?regionId=${world.provinceA.id}`);
      expect(response.body).toEqual([expect.objectContaining({ participants_count: 2, coach_name: "Paul Ilunga" })]);
    });
  });

  describe("Référentiel", () => {
    it("laisse l'analyste lire mais pas modifier la checklist (B12)", async () => {
      const list = await as(world.analyst.email).get("/api/checklist-items");
      expect(list.body).toHaveLength(15);
      const item = list.body[0];
      const refused = await as(world.analyst.email).put(`/api/checklist-items/${item.id}`, {
        document_name: "Autre",
        statement: "Autre",
      });
      expect(refused.status).toBe(403);
    });

    it("laisse l'administrateur corriger la checklist", async () => {
      const list = await as(world.admin.email).get("/api/checklist-items");
      const item = list.body[0];
      const saved = await as(world.admin.email).put(`/api/checklist-items/${item.id}`, {
        document_name: `${item.document_name} `,
        statement: item.statement,
      });
      expect(saved.status).toBe(200);
      expect(saved.body.document_name).toBe(item.document_name);
      const empty = await as(world.admin.email).put(`/api/checklist-items/${item.id}`, {
        document_name: "",
        statement: "x",
      });
      expect(empty.status).toBe(400);
    });

    it("réserve la modification de la grille aux administrateurs (B04)", async () => {
      const grid = await as(world.analyst.email).get("/api/competence");
      const refused = await as(world.analyst.email).put("/api/competence", {
        id: grid.body[0].id,
        questions: [],
      });
      expect(refused.status).toBe(403);
    });
  });

  describe("Règles du PDP (B19)", () => {
    it("prépare, modifie, publie une version et l'envoie aux appareils", async () => {
      const published = (await as(world.admin.email).get("/api/pdp/rule-sets")).body.find(
        (item: any) => item.status === "PUBLISHED"
      );

      const refused = await as(world.analyst.email).post("/api/pdp/rule-sets", {});
      expect(refused.status).toBe(403);

      const draft = await as(world.admin.email).post("/api/pdp/rule-sets", {});
      expect(draft.status).toBe(201);
      expect(draft.body).toMatchObject({ status: "DRAFT", version: published.version + 1 });
      expect(draft.body.library.length).toBe(published.library_count);

      const second = await as(world.admin.email).post("/api/pdp/rule-sets", {});
      expect(second.status).toBe(409);

      const invalid = await as(world.admin.email).put(`/api/pdp/rule-sets/${draft.body.id}`, {
        diagnostic_config: { ...draft.body.diagnostic_config, strength: [] },
      });
      expect(invalid.status).toBe(400);

      const library = draft.body.library.map((item: any, index: number) =>
        index === 0 ? { ...item, objective: "Objectif modifié" } : item
      );
      const updated = await as(world.admin.email).put(`/api/pdp/rule-sets/${draft.body.id}`, {
        max_objectives: 4,
        library,
      });
      expect(updated.status).toBe(200);
      expect(updated.body.max_objectives).toBe(4);

      const publish = await as(world.admin.email).post(`/api/pdp/rule-sets/${draft.body.id}/publish`);
      expect(publish.status).toBe(200);
      expect(publish.body).toMatchObject({ status: "PUBLISHED", published_by_name: "Admin national" });

      const versions = (await as(world.admin.email).get("/api/pdp/rule-sets")).body;
      expect(versions.find((item: any) => item.id === published.id).status).toBe("ARCHIVED");

      const locked = await as(world.admin.email).put(`/api/pdp/rule-sets/${draft.body.id}`, { max_objectives: 2 });
      expect(locked.status).toBe(409);

      const device = await sync(world.schoolKeyA, {});
      expect(device.body.pdpRuleSets).toEqual([expect.objectContaining({ id: draft.body.id, max_objectives: 4 })]);
      expect(
        device.body.pdpLibraryItems.some((item: any) => item.objective === "Objectif modifié")
      ).toBe(true);
    });

    it("supprime un brouillon sans toucher la version publiée", async () => {
      const draft = await as(world.admin.email).post("/api/pdp/rule-sets", {});
      expect((await as(world.admin.email).delete(`/api/pdp/rule-sets/${draft.body.id}`)).status).toBe(200);
      const versions = (await as(world.admin.email).get("/api/pdp/rule-sets")).body;
      expect(versions.find((item: any) => item.id === draft.body.id)).toBeUndefined();
      expect(versions.filter((item: any) => item.status === "PUBLISHED")).toHaveLength(1);
    });
  });

  describe("Synchronisations (B20)", () => {
    it("donne chaque appareil une fois avec sa dernière synchronisation", async () => {
      const response = await as(world.admin.email).get("/api/sync/list");
      const devices = response.body.filter((item: any) => item.deviceId === "test-device-1");
      expect(devices).toHaveLength(1);
      expect(devices[0].lastPulledAt).toBeTruthy();
      expect(devices[0].count).toBeGreaterThanOrEqual(2);
    });
  });
});
