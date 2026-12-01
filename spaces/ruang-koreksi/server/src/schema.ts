// Drizzle schema for Ruang Koreksi.
//
// Tables:
//   exams    — one row per ujian: answer key, weights, normalization,
//              essay rubric, and OMR template status.
//   rosters  — one row per kelas (rombel), the master class list imported
//              once from ProyekAnda.
//   students — master students belonging to a roster; used as the spelling
//              reference when confirming names asisten read from handwriting.
//   results  — one row per corrected answer sheet, grouped by upload batch
//              (5–10 sheets at a time). Names are read by asisten via vision
//              from the handwriting on each sheet, so every result carries
//              a confirmation status: "menunggu" (name awaiting user's
//              confirmation/correction) or "terkonfirmasi". PG answers are
//              stored as JSON ("" = kosong, "B" = single, "B+D" = ganda),
//              essay scores as JSON.

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const createdAt = integer("created_at", { mode: "timestamp_ms" })
  .notNull()
  .$defaultFn(() => new Date());

export const exams = sqliteTable("exams", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  jenjang: text("jenjang", { enum: ["MTs", "MA"] }).notNull(),
  subject: text("subject").notNull(),
  classLabel: text("class_label").notNull(),
  pgCount: integer("pg_count").notNull(),
  optionCount: integer("option_count").notNull(),
  keyJson: text("key_json").notNull(),
  pgWeight: integer("pg_weight").notNull(),
  essayCount: integer("essay_count").notNull(),
  essayMax: integer("essay_max").notNull(),
  normalizeTo: integer("normalize_to").notNull(),
  kkm: integer("kkm").notNull().default(75),
  essayGuide: text("essay_guide").notNull().default(""),
  keyNotes: text("key_notes").notNull().default(""),
  templateStatus: text("template_status").notNull().default(""),
  createdAt,
});

export const rosters = sqliteTable("rosters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  className: text("class_name").notNull(),
  jenjang: text("jenjang", { enum: ["MTs", "MA"] }).notNull(),
  createdAt,
});

export const students = sqliteTable("students", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  rosterId: integer("roster_id").notNull(),
  name: text("name").notNull(),
  createdAt,
});

export const results = sqliteTable("results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  examId: integer("exam_id").notNull(),
  studentId: integer("student_id"),
  studentName: text("student_name").notNull(),
  classLabel: text("class_label").notNull().default(""),
  room: text("room").notNull().default(""),
  batch: integer("batch").notNull().default(1),
  status: text("status", { enum: ["menunggu", "terkonfirmasi"] })
    .notNull()
    .default("menunggu"),
  pgAnswersJson: text("pg_answers_json").notNull(),
  essayScoresJson: text("essay_scores_json").notNull(),
  notes: text("notes").notNull().default(""),
  createdAt,
});
