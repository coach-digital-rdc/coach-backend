import { randomUUID } from "crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { IsNull } from "typeorm";
import dataSource from "../src/database/config/ormconfig";
import CoachServer from "../src/server";
import config from "../src/config";
import { Region } from "../src/modules/region/entity/region.entity";
import { School } from "../src/modules/school/entity/school.entity";
import { User } from "../src/modules/user/entity/user.entity";
import { Coach } from "../src/modules/coach/entity/coach.entity";
import { Competence } from "../src/modules/competencies/entity/competence.entity";
import { ChecklistItem } from "../src/modules/session/entity/checklist-item.entity";
import { PdpRuleSet } from "../src/modules/pdp/entity/pdp-rule-set.entity";
import { SchoolService } from "../src/modules/school/service";

export const app = CoachServer.createApp();

export const connect = async () => {
  if (!dataSource.isInitialized) await dataSource.initialize();
};

export const disconnect = async () => {
  if (dataSource.isInitialized) await dataSource.destroy();
};

// Same token as the one the server gives after the login code
export const tokenOf = (email?: string) =>
  jwt.sign({ email }, config.secret, { expiresIn: "1h" });

export const as = (email?: string) => ({
  get: (url: string) =>
    request(app).get(url).set("Authorization", `Bearer ${tokenOf(email)}`),
  post: (url: string, body?: object) =>
    request(app)
      .post(url)
      .set("Authorization", `Bearer ${tokenOf(email)}`)
      .send(body),
  put: (url: string, body?: object) =>
    request(app)
      .put(url)
      .set("Authorization", `Bearer ${tokenOf(email)}`)
      .send(body),
  delete: (url: string) =>
    request(app).delete(url).set("Authorization", `Bearer ${tokenOf(email)}`),
});

export type World = Awaited<ReturnType<typeof createWorld>>;

// Two provinces, a PROVED, two schools, an observer and three administration users. Each test
// file builds its own world, with names of its own, on the shared test database.
export const createWorld = async (name: string) => {
  const regions = dataSource.getTreeRepository(Region);
  const provinceA = await regions.save(
    new Region({ name: `${name} Province A`, level: 0 })
  );
  const provedA = await regions.save(
    new Region({ name: `${name} PROVED A1`, level: 1, parent: provinceA })
  );
  const provinceB = await regions.save(
    new Region({ name: `${name} Province B`, level: 0 })
  );

  const schools = dataSource.getRepository(School);
  const schoolA = await schools.save(
    new School({
      name: `${name} École A`,
      emis_number: `${name}-A`,
      region_id: provedA.id,
      created_at: new Date(),
    })
  );
  const schoolB = await schools.save(
    new School({
      name: `${name} École B`,
      emis_number: `${name}-B`,
      region_id: provinceB.id,
      created_at: new Date(),
    })
  );

  const users = dataSource.getRepository(User);
  const admin = await users.save(
    new User({ name: "Admin national", email: `${name}.admin@test.cd`, role: "admin" })
  );
  const adminB = await users.save(
    new User({
      name: "Admin province B",
      email: `${name}.admin-b@test.cd`,
      role: "admin",
      region_id: provinceB.id,
    })
  );
  const analyst = await users.save(
    new User({ name: "Analyste", email: `${name}.analyst@test.cd`, role: "analyst" })
  );

  const coach = await dataSource.getRepository(Coach).save(
    new Coach({
      id: randomUUID(),
      name: "Paul",
      surname: "Ilunga",
      email: `${name}.coach@test.cd`,
      function: "INSPECTOR",
      duty_station: "PROVED A1",
      sex: "M",
      created_at: new Date(),
    })
  );

  return {
    provinceA,
    provedA,
    provinceB,
    schoolA,
    schoolB,
    admin,
    adminB,
    analyst,
    coach,
    schoolKeyA: SchoolService.encryptId(schoolA.id as string),
  };
};

// What the device sends at the end of an observation made offline (B27)
export const observationMadeOffline = async (world: World) => {
  const competencies = await dataSource.getRepository(Competence).find({
    where: { deleted_at: IsNull() },
    relations: { questions: true },
  });
  const checklist = await dataSource
    .getRepository(ChecklistItem)
    .find({ where: { deleted_at: IsNull() } });
  const ruleSet = await dataSource
    .getRepository(PdpRuleSet)
    .findOneOrFail({ where: { status: "PUBLISHED", deleted_at: IsNull() } });

  const now = new Date();
  const start = new Date(now.getTime() - 60 * 60 * 1000);
  const ids = {
    teacher: randomUUID(),
    session: randomUUID(),
    pdp: randomUUID(),
    image: randomUUID(),
  };
  const questions = competencies.flatMap((competence) => competence.questions || []);
  const svg = encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L10 10" stroke="#111417"/></svg>'
  );

  return {
    ids,
    questions,
    changes: {
      coachSchools: [
        { coach_id: world.coach.id, school_id: world.schoolA.id, created_at: now },
      ],
      teachers: [
        {
          id: ids.teacher,
          name: "Grace",
          surname: "Mbuyi",
          sex: "F",
          subject: "Mathématiques",
          weekly_load: 24,
          school_id: world.schoolA.id,
          created_at: now,
        },
      ],
      sessions: [
        {
          id: ids.session,
          session_status: "COMPLETED",
          coach_id: world.coach.id,
          school_id: world.schoolA.id,
          teacher_id: ids.teacher,
          subject: "Mathématiques",
          school_year: "2026-2027",
          teacher_weekly_load: 24,
          observer_function: "INSPECTOR",
          suggested_appreciation: "GOOD",
          appreciation: "FAIRLY_GOOD",
          start_time: "08:00",
          end_time: "08:50",
          advice: "Varier les activités de groupe",
          signed_place: "Kinshasa",
          observation_started_at: start,
          observation_ended_at: now,
          completed_at: now,
          created_at: start,
        },
      ],
      sessionActivities: [
        {
          id: randomUUID(),
          session_id: ids.session,
          sub_domain: "Mathématiques",
          discipline: "Algèbre",
          class_name: "3e",
          display_order: 1,
          created_at: start,
        },
      ],
      answers: questions.map((question, index) => ({
        id: randomUUID(),
        session_id: ids.session,
        question_id: question.id,
        // The device sends SQLite booleans
        not_applicable: question.allow_na && index === 1 ? 1 : 0,
        value: question.allow_na && index === 1 ? null : question.type === "YES_NO" ? 1 : 2,
        created_at: now,
      })),
      competenceScores: competencies
        .filter((competence) => competence.has_global_score)
        .map((competence) => ({
          id: randomUUID(),
          session_id: ids.session,
          competence_id: competence.id,
          suggested_value: 3,
          value: 3,
          created_at: now,
        })),
      documentations: checklist.map((item, index) => ({
        id: randomUUID(),
        session_id: ids.session,
        checklist_item_id: item.id,
        answer: index % 3 === 0 ? 0 : 1,
        proposal: index % 3 === 0 ? "À présenter à la prochaine visite" : null,
        filled_in_phase: "PREPARATION",
        created_at: start,
      })),
      observationNotes: [
        {
          id: randomUUID(),
          session_id: ids.session,
          noted_at: start,
          content: "Les apprenant.e.s travaillent en groupes",
          created_at: start,
        },
      ],
      images: [{ id: ids.image, value: `data:image/svg+xml;utf8,${svg}`, created_at: now }],
      sessionSignatures: [
        {
          id: randomUUID(),
          session_id: ids.session,
          signer_role: "OBSERVER",
          signer_name: "Paul Ilunga",
          image_id: ids.image,
          signed_at: now,
          created_at: now,
        },
        {
          id: randomUUID(),
          session_id: ids.session,
          signer_role: "TEACHER",
          signer_name: "Grace Mbuyi",
          refusal_reason: "Absente au moment de la signature",
          created_at: now,
        },
      ],
      pdps: [
        {
          id: ids.pdp,
          session_id: ids.session,
          rule_set_id: ruleSet.id,
          rule_set_version: ruleSet.version,
          status: "VALIDATED",
          validated_at: now,
          diagnostic: "[]",
          created_at: now,
        },
      ],
      pdpObjectives: questions.slice(0, 2).map((question, index) => ({
        id: randomUUID(),
        pdp_id: ids.pdp,
        question_id: question.id,
        category: "PRIORITY",
        rank: index + 1,
        objective: `Objectif ${index + 1}`,
        actions: "Action 1\nAction 2",
        indicator: "Indicateur",
        due_date: "2027-01-31",
        origin: "GENERATED",
        created_at: now,
      })),
      tlcEvaluations: [
        {
          id: randomUUID(),
          unit_id: "1",
          coach_id: world.coach.id,
          school_id: world.schoolA.id,
          evaluation: "4",
          participants: JSON.stringify(["Grace Mbuyi", "Ruth Kabeya"]),
          participants_count: 2,
          created_at: now,
        },
      ],
    },
  };
};

export const sync = (schoolKey: string, changes: object, lastSync?: string) =>
  request(app)
    .post("/api/sync")
    .set("token", schoolKey)
    .send({
      model: "test-device",
      deviceId: "test-device-1",
      apiLevel: 34,
      lastPulledAt: Date.now(),
      lastSync,
      changes,
    });
