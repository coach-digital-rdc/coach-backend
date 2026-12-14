// Loads the data of a demonstration server (B32): fictitious schools, observers, teachers and
// observations, so that the dashboard, the observation records and the exports have content.
// Every name is invented; the e-mail addresses of the fictitious observers end in .invalid and
// can receive nothing. Run once, after the migrations, the territories and the DRC grid.
// Usage, in the API container:
//   node build/database/seeds/load-demo.js --admin <e-mail> [--observateur <e-mail>:<Prénom>:<Nom>]...
// or, in development: npx ts-node ./src/database/seeds/load-demo.ts <same options>
//   --admin        national administrator account of the administration (repeatable)
//   --observateur  observer account that can log in on the phone (repeatable); the person is
//                  linked to every demonstration school
import { randomUUID } from "crypto";
import { IsNull } from "typeorm";
import dataSource from "../config/ormconfig";
import { RegionService } from "../../modules/region/service";
import { SchoolService } from "../../modules/school/service";
import { SyncService } from "../../modules/sync/service";
import { School } from "../../modules/school/entity/school.entity";
import { User } from "../../modules/user/entity/user.entity";
import { Coach } from "../../modules/coach/entity/coach.entity";
import { CoachSchool } from "../../modules/coach/entity/coach-school.entity";
import { Teacher } from "../../modules/teacher/entity/teacher.entity";
import { Competence } from "../../modules/competencies/entity/competence.entity";
import { Question } from "../../modules/question/entity/question.entity";
import { ChecklistItem } from "../../modules/session/entity/checklist-item.entity";
import { Session } from "../../modules/session/entity/session.entity";
import { Answer } from "../../modules/answer/entity/answer.entity";
import { SessionActivity } from "../../modules/session/entity/session-activity.entity";
import { Documentation } from "../../modules/session/entity/documentation.entity";
import { ObservationNote } from "../../modules/session/entity/observation-note.entity";
import { CompetenceScore } from "../../modules/session/entity/competence-score.entity";
import { Image } from "../../modules/image/entity/image.entity";
import { SessionSignature } from "../../modules/session/entity/session-signature.entity";
import { Pdp } from "../../modules/pdp/entity/pdp.entity";
import { PdpObjective } from "../../modules/pdp/entity/pdp-objective.entity";
import { PdpRuleSet } from "../../modules/pdp/entity/pdp-rule-set.entity";
import { PdpLibraryItem } from "../../modules/pdp/entity/pdp-library-item.entity";
import { TlcEvaluation } from "../../modules/tlc/entity/tlc-evaluation.entity";
import { Sync } from "../../modules/sync/entity/sync.entity";

const DEMO_MARK = "DEMO-";

// Options of the command line
const options = (name: string) =>
  process.argv.flatMap((arg, index) =>
    arg === name && process.argv[index + 1] ? [process.argv[index + 1]] : []
  );

// Same sequence at each run, so that two demonstration servers show the same figures
let seed = 20261214;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const SCHOOLS = [
  ["Institut Les Palmiers", "Kinshasa", "Kinshasa Funa (KASAVUBU)", "BANDALUNGWA"],
  ["Lycée Lumière du Savoir", "Kinshasa", "Kinshasa Funa (KASAVUBU)", "KALAMU 1"],
  ["Complexe scolaire La Source", "Kinshasa", "Kinshasa Lukunga (GOMBE)", "GOMBE"],
  ["Institut Mayombe", "Kongo-Central", "Kongo-Central 1 (MATADI)", "BOMA"],
  ["École primaire Bon Berger", "Kongo-Central", "Kongo-Central 1 (MATADI)", "MATADI 1"],
];

// Fictitious observers: [first name, surname, sex, function, duty station, schools (indexes)]
const OBSERVERS: [string, string, string, string, string, number[]][] = [
  ["Paul", "Ilunga", "M", "INSPECTOR", "PROVED Kinshasa Funa", [0, 1]],
  ["Jeanne", "Mbala", "F", "ADVISOR", "PROVED Kinshasa Lukunga", [1, 2]],
  ["Didier", "Nsimba", "M", "INSPECTOR", "PROVED Kongo-Central 1", [3, 4]],
  ["Agnès", "Lukusa", "F", "SCHOOL_HEAD", "Institut Les Palmiers", [0]],
];

// Fictitious teachers: [first name, surname, sex, subject, level (1 weak to 3 strong)]
const TEACHERS: [string, string, string, string, number][] = [
  ["Grace", "Mbuyi", "F", "Mathématiques", 2],
  ["Joseph", "Kabeya", "M", "Français", 1.5],
  ["Ruth", "Ngalula", "F", "Sciences", 2.5],
  ["Patrick", "Mulumba", "M", "Mathématiques", 1.4],
  ["Esther", "Kalonji", "F", "Histoire", 2.2],
  ["Daniel", "Tshibangu", "M", "Français", 2.7],
  ["Clarisse", "Mavungu", "F", "Mathématiques", 1.8],
  ["Albert", "Nlandu", "M", "Géographie", 2.1],
  ["Rose", "Makiese", "F", "Français", 1.6],
  ["Samuel", "Lutete", "M", "Sciences", 2.4],
];

const NOTES = [
  "L'enseignant.e rappelle la leçon précédente par des questions orales",
  "Les apprenant.e.s travaillent en groupes de quatre",
  "Plusieurs apprenant.e.s du fond de la classe ne participent pas",
  "Correction collective au tableau",
  "L'enseignant.e circule entre les rangs et aide les groupes",
  "Exercice individuel dans les cahiers",
];

const ADVICE = [
  "Varier les activités et donner la parole aux apprenant.e.s du fond de la classe",
  "Préparer une tâche pour chaque groupe et vérifier que chacun.e travaille",
  "Prévoir un temps de synthèse à la fin de la séquence",
  "Poser des questions ouvertes et laisser le temps de réfléchir",
];

const signature = (stroke: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120"><path d="${stroke}" fill="none" stroke="#111417" stroke-width="3"/></svg>`
  )}`;
const STROKES = [
  "M20 80 C60 20 90 110 130 60 S200 30 260 70",
  "M30 60 Q80 10 120 70 T220 60 L270 40",
  "M25 90 C70 40 110 100 150 50 C180 20 230 90 275 55",
];

const at = (date: Date, hours: number, minutes = 0) => {
  const result = new Date(date);
  result.setHours(hours, minutes, 0, 0);
  return result;
};

const run = async () => {
  const admins = options("--admin");
  const observers = options("--observateur");

  const existing = await dataSource
    .getRepository(School)
    .findOne({ where: { emis_number: `${DEMO_MARK}01` } });
  if (existing) {
    console.log("The demonstration data are already loaded: nothing done.");
    return;
  }

  const competencies = await dataSource.getRepository(Competence).find({
    where: { deleted_at: IsNull() },
    order: { display_order: "ASC" },
  });
  const questions = await dataSource.getRepository(Question).find({
    where: { deleted_at: IsNull() },
    order: { display_order: "ASC" },
  });
  const checklist = await dataSource.getRepository(ChecklistItem).find({
    where: { deleted_at: IsNull() },
    order: { display_order: "ASC" },
  });
  const ruleSet = await dataSource
    .getRepository(PdpRuleSet)
    .findOne({ where: { status: "PUBLISHED", deleted_at: IsNull() } });
  if (!questions.length || !ruleSet) {
    throw new Error("Load the DRC grid first (load-grille.js grille-rdc.json)");
  }
  const library = await dataSource
    .getRepository(PdpLibraryItem)
    .find({ where: { rule_set_id: ruleSet.id, deleted_at: IsNull() } });
  const config =
    typeof ruleSet.diagnostic_config === "string"
      ? JSON.parse(ruleSet.diagnostic_config)
      : (ruleSet.diagnostic_config as any);

  // Administration accounts
  for (const email of admins) {
    const users = dataSource.getRepository(User);
    if (!(await users.findOne({ where: { email } }))) {
      await users.save(new User({ name: "Administrateur", email, role: "admin" }));
    }
  }

  // Schools, in the regions of the territories
  const schools: School[] = [];
  for (const [index, [name, ...path]] of SCHOOLS.entries()) {
    const region = await RegionService.findOrCreateLeafRegionByNamePath(path);
    schools.push(
      await dataSource.getRepository(School).save(
        new School({
          name,
          emis_number: `${DEMO_MARK}${String(index + 1).padStart(2, "0")}`,
          region_id: region?.id,
          created_at: new Date("2026-09-01T08:00:00"),
        })
      )
    );
  }

  // Observers: the fictitious ones, then the accounts given on the command line
  const start = new Date("2026-09-01T08:00:00");
  const coaches = OBSERVERS.map(
    ([name, surname, sex, fn, duty_station, schoolIndexes]) => ({
      coach: new Coach({
        id: randomUUID(),
        name,
        surname,
        sex,
        function: fn,
        duty_station,
        email: `${name}.${surname}@demo.invalid`
          .toLowerCase()
          .normalize("NFD")
          .replace(/[̀-ͯ]/g, ""),
        created_at: start,
      }),
      schoolIndexes,
    })
  );
  for (const account of observers) {
    const [email, name, surname] = account.split(":");
    const coaches_ = dataSource.getRepository(Coach);
    if (await coaches_.findOne({ where: { email } })) continue;
    coaches.push({
      coach: new Coach({
        id: randomUUID(),
        email,
        name: name || "Observateur",
        surname: surname || "Démonstration",
        function: "INSPECTOR",
        duty_station: "PROVED Kinshasa Funa",
        created_at: start,
      }),
      schoolIndexes: schools.map((_school, index) => index),
    });
  }
  await SyncService.saveSyncByEntity(
    Coach,
    coaches.map((item) => item.coach)
  );
  await SyncService.saveSyncByEntity(
    CoachSchool,
    coaches.flatMap(({ coach, schoolIndexes }) =>
      schoolIndexes.map((index) => ({
        coach_id: coach.id,
        school_id: schools[index].id,
        created_at: start,
      }))
    )
  );

  // Two teachers per school
  const teachers = TEACHERS.map(([name, surname, sex, subject, level], index) => ({
    teacher: {
      id: randomUUID(),
      name,
      surname,
      sex,
      subject,
      weekly_load: 20 + (index % 3) * 4,
      school_id: schools[Math.floor(index / 2)].id,
      created_at: start,
    },
    level,
  }));
  await SyncService.saveSyncByEntity(
    Teacher,
    teachers.map((item) => item.teacher)
  );

  // Observations: one or two per teacher between September and December, with some progress
  // between the first and the second one
  const fictitious = coaches.slice(0, OBSERVERS.length);
  const rows: { [entity: string]: any[] } = {};
  const add = (entity: string, row: any) =>
    (rows[entity] = [...(rows[entity] || []), row]);

  teachers.forEach(({ teacher, level }, index) => {
    const schoolIndex = Math.floor(index / 2);
    const observer = fictitious.find((item) =>
      item.schoolIndexes.includes(schoolIndex)
    )!.coach;
    const visits = index % 3 === 2 ? 1 : 2;
    for (let visit = 0; visit < visits; visit++) {
      const day = new Date(2026, 8, 15 + index * 3 + visit * 42);
      if (day > new Date(2026, 11, 11)) continue;
      const observedAt = at(day, 8 + (index % 3), 0);
      const endedAt = new Date(observedAt.getTime() + 50 * 60 * 1000);
      const closedAt = new Date(endedAt.getTime() + 40 * 60 * 1000);
      const quality = clamp(level + visit * 0.4, 1, 3);
      const sessionId = randomUUID();

      // Grid: FME answers around the level of the teacher, some behaviours not applicable
      const answers: { [questionId: string]: number | null } = {};
      for (const question of questions) {
        const na = question.allow_na && random() < 0.2;
        const value = na
          ? null
          : question.type === "YES_NO"
          ? random() < 0.35 + quality / 5
            ? 1
            : 0
          : clamp(Math.round(quality + (random() - 0.5) * 1.6), 1, 3);
        answers[question.id as string] = value;
        add("answers", {
          id: randomUUID(),
          session_id: sessionId,
          question_id: question.id,
          not_applicable: na,
          value,
          created_at: endedAt,
        });
      }

      // Global scores of the sub-domains (1 to 5), from the mean of their FME answers
      const scores: { [competenceId: string]: number } = {};
      for (const competence of competencies.filter((item) => item.has_global_score)) {
        const values = questions
          .filter((q) => q.competence_id === competence.id && q.type !== "YES_NO")
          .map((q) => answers[q.id as string])
          .filter((value): value is number => value !== null);
        const mean = values.length
          ? values.reduce((sum, value) => sum + value, 0) / values.length
          : quality;
        const value = clamp(Math.round(1 + (mean - 1) * 2), 1, 5);
        scores[competence.id as string] = value;
        add("competenceScores", {
          id: randomUUID(),
          session_id: sessionId,
          competence_id: competence.id,
          suggested_value: value,
          value,
          created_at: closedAt,
        });
      }
      const mean =
        Object.values(scores).reduce((sum, value) => sum + value, 0) /
        Object.values(scores).length;
      const suggested =
        mean >= 4.5
          ? "VERY_GOOD"
          : mean >= 3.5
          ? "GOOD"
          : mean >= 2.5
          ? "FAIRLY_GOOD"
          : mean >= 1.5
          ? "INSUFFICIENT"
          : "WEAK";

      add("sessions", {
        id: sessionId,
        session_status: "COMPLETED",
        coach_id: observer.id,
        school_id: teacher.school_id,
        teacher_id: teacher.id,
        subject: teacher.subject,
        school_year: "2026-2027",
        teacher_weekly_load: teacher.weekly_load,
        observer_function: observer.function,
        suggested_appreciation: suggested,
        appreciation: suggested,
        start_time: `${String(observedAt.getHours()).padStart(2, "0")}:00`,
        end_time: `${String(observedAt.getHours()).padStart(2, "0")}:50`,
        students_count: String(35 + (index % 4) * 6),
        advice: pick(ADVICE),
        signed_place: schoolIndex < 3 ? "Kinshasa" : schoolIndex === 3 ? "Boma" : "Matadi",
        observation_started_at: observedAt,
        observation_ended_at: endedAt,
        completed_at: closedAt,
        created_at: at(day, 7, 30),
      });
      add("sessionActivities", {
        id: randomUUID(),
        session_id: sessionId,
        sub_domain: teacher.subject,
        discipline: teacher.subject,
        class_name: pick(["4e primaire", "5e primaire", "6e primaire", "7e EB", "8e EB"]),
        display_order: 1,
        created_at: observedAt,
      });
      checklist.forEach((item, itemIndex) => {
        const present = random() < 0.55 + quality / 6;
        add("documentations", {
          id: randomUUID(),
          session_id: sessionId,
          checklist_item_id: item.id,
          answer: present,
          proposal: present ? null : "À présenter à la prochaine visite",
          filled_in_phase: "PREPARATION",
          created_at: at(day, 7, 40 + (itemIndex % 10)),
        });
      });
      [5, 15, 30, 42].forEach((minutes) =>
        add("observationNotes", {
          id: randomUUID(),
          session_id: sessionId,
          noted_at: new Date(observedAt.getTime() + minutes * 60 * 1000),
          content: pick(NOTES),
          created_at: new Date(observedAt.getTime() + minutes * 60 * 1000),
        })
      );

      // Signatures of the observer and of the teacher; the school head was absent
      for (const [role, name] of [
        ["OBSERVER", `${observer.name} ${observer.surname}`],
        ["TEACHER", `${teacher.name} ${teacher.surname}`],
      ]) {
        const imageId = randomUUID();
        add("images", { id: imageId, value: signature(pick(STROKES)), created_at: closedAt });
        add("sessionSignatures", {
          id: randomUUID(),
          session_id: sessionId,
          signer_role: role,
          signer_name: name,
          image_id: imageId,
          signed_at: closedAt,
          created_at: closedAt,
        });
      }
      add("sessionSignatures", {
        id: randomUUID(),
        session_id: sessionId,
        signer_role: "SCHOOL_HEAD",
        refusal_reason: "Absent.e au moment de la signature",
        created_at: closedAt,
      });

      // PDP: diagnostic with the rules of the published version, then the objectives of the
      // first priorities, from the library
      const codeOf = (question: Question) => {
        const value = answers[question.id as string];
        if (value === null || value === undefined) return undefined;
        return question.type === "YES_NO"
          ? value === 1
            ? "YES"
            : "NO"
          : ["LOW", "MEDIUM", "HIGH"][value - 1];
      };
      const diagnostic = questions
        .map((question) => {
          const answer = codeOf(question);
          if (!answer) return undefined;
          const score = scores[question.competence_id as string];
          const low = score !== undefined && score <= config.priority_threshold;
          const strong = config.strength.includes(answer);
          const weak = config.priority.includes(answer);
          const category = strong ? "STRENGTH" : weak || low ? "PRIORITY" : "CONSOLIDATE";
          const rank = strong ? 9 : weak ? (low ? 1 : 2) : low ? 3 : 4;
          return {
            question_id: question.id,
            competence_id: question.competence_id,
            answer,
            category,
            rank,
            ...(low && !strong ? { low_score: score } : {}),
          };
        })
        .filter(Boolean)
        .sort((a, b) => a!.rank - b!.rank);
      const pdpId = randomUUID();
      add("pdps", {
        id: pdpId,
        session_id: sessionId,
        rule_set_id: ruleSet.id,
        rule_set_version: ruleSet.version,
        status: "VALIDATED",
        validated_at: closedAt,
        diagnostic: JSON.stringify(diagnostic),
        created_at: closedAt,
      });
      const due = new Date(day.getTime() + config.due_in_days * 24 * 3600 * 1000);
      diagnostic
        .filter((entry) => entry!.category !== "STRENGTH")
        .slice(0, ruleSet.max_objectives || 3)
        .forEach((entry, rank) => {
          const item = library.find((row) => row.question_id === entry!.question_id);
          if (!item) return;
          add("pdpObjectives", {
            id: randomUUID(),
            pdp_id: pdpId,
            question_id: entry!.question_id,
            category: entry!.category,
            rank: rank + 1,
            objective: item.objective,
            actions: item.actions,
            indicator: item.indicator,
            due_date: due.toISOString().slice(0, 10),
            origin: "GENERATED",
            created_at: closedAt,
          });
        });
    }
  });

  // Learning circles of the schools
  schools.slice(0, 4).forEach((school, index) => {
    const coach = fictitious.find((item) => item.schoolIndexes.includes(index))!.coach;
    const participants = teachers
      .filter((item) => item.teacher.school_id === school.id)
      .map((item) => `${item.teacher.name} ${item.teacher.surname}`);
    add("tlcEvaluations", {
      id: randomUUID(),
      unit_id: String((index % 3) + 1),
      coach_id: coach.id,
      school_id: school.id,
      evaluation: String(3 + (index % 2)),
      participants: JSON.stringify(participants),
      participants_count: participants.length,
      created_at: new Date(2026, 10, 10 + index * 5, 14, 0),
    });
  });

  // Same order as a synchronisation of a phone
  const entities: [string, any, boolean?][] = [
    ["images", Image],
    ["sessions", Session],
    ["answers", Answer],
    ["sessionActivities", SessionActivity],
    ["documentations", Documentation],
    ["observationNotes", ObservationNote, true],
    ["competenceScores", CompetenceScore],
    ["pdps", Pdp],
    ["tlcEvaluations", TlcEvaluation],
    ["sessionSignatures", SessionSignature],
    ["pdpObjectives", PdpObjective, true],
  ];
  for (const [key, Entity, keepDeletion] of entities) {
    await SyncService.saveSyncByEntity(Entity, rows[key] || [], keepDeletion);
  }

  // Phones of the fictitious observers, as seen in Administration › Synchronisations
  await dataSource.getRepository(Sync).save(
    fictitious.slice(0, 3).map((_item, index) => {
      const date = new Date(2026, 11, 8 + index, 17, 30);
      return {
        model: pick(["Tecno Spark 10", "Samsung Galaxy A14", "Infinix Hot 30"]),
        deviceId: `demo-device-${index + 1}`,
        apiLevel: 33,
        lastPulledAt: date,
        created_at: date,
        updated_at: date,
      };
    })
  );

  console.log(
    `Demonstration data loaded: ${schools.length} schools, ${coaches.length} observers, ` +
      `${teachers.length} teachers, ${(rows.sessions || []).length} observations, ` +
      `${(rows.tlcEvaluations || []).length} learning circles, ${admins.length} administrators.`
  );
};

dataSource
  .initialize()
  .then(run)
  .then(() => dataSource.destroy())
  .catch(async (err) => {
    console.error("Error while loading the demonstration data:", err);
    if (dataSource.isInitialized) await dataSource.destroy();
    process.exit(1);
  });
