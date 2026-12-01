// Actions for Ruang Koreksi — a record book for corrections, not a scanner.
// Scanning/reading happens in chat (asisten reads each sheet, incl. the
// handwritten name, via vision); this space stores the outcomes per exam,
// grouped by upload batch (5–10 sheets at a time). Because names come from
// handwriting, every result carries a confirmation status: "menunggu" until
// pengguna confirms or corrects the read name, then "terkonfirmasi". Scores
// are computed here, server-side, so every view agrees. Rosters hold the
// master student lists from ProyekAnda as a spelling reference for matching
// read names — a reference, not a requirement.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

// ---------- shared shapes ----------

const examShape = z.object({
  id: z.number(),
  title: z.string(),
  jenjang: z.enum(["MTs", "MA"]),
  subject: z.string(),
  classLabel: z.string(),
  pgCount: z.number(),
  optionCount: z.number(),
  key: z.array(z.string()),
  pgWeight: z.number(),
  essayCount: z.number(),
  essayMax: z.number(),
  normalizeTo: z.number(),
  kkm: z.number(),
  essayGuide: z.string(),
  keyNotes: z.string(),
  templateStatus: z.string(),
  createdAt: z.string(),
});

const resultShape = z.object({
  id: z.number(),
  examId: z.number(),
  studentId: z.number().nullable(),
  studentName: z.string(),
  classLabel: z.string(),
  room: z.string(),
  batch: z.number(),
  status: z.enum(["menunggu", "terkonfirmasi"]),
  pgAnswers: z.array(z.string()),
  essayScores: z.array(z.number()),
  notes: z.string(),
  pgCorrect: z.number(),
  pgScore: z.number(),
  essayScore: z.number(),
  rawTotal: z.number(),
  rawMax: z.number(),
  finalScore: z.number(),
  gandaCount: z.number(),
  kosongCount: z.number(),
  createdAt: z.string(),
});

const studentShape = z.object({
  id: z.number(),
  name: z.string(),
});

const rosterShape = z.object({
  id: z.number(),
  className: z.string(),
  jenjang: z.enum(["MTs", "MA"]),
  students: z.array(studentShape),
});

type ExamRow = typeof schema.exams.$inferSelect;
type ResultRow = typeof schema.results.$inferSelect;

function parseJsonArray<T>(raw: string, fallback: T[]): T[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function examOut(row: ExamRow): z.infer<typeof examShape> {
  return {
    id: row.id,
    title: row.title,
    jenjang: row.jenjang,
    subject: row.subject,
    classLabel: row.classLabel,
    pgCount: row.pgCount,
    optionCount: row.optionCount,
    key: parseJsonArray<string>(row.keyJson, []),
    pgWeight: row.pgWeight,
    essayCount: row.essayCount,
    essayMax: row.essayMax,
    normalizeTo: row.normalizeTo,
    kkm: row.kkm,
    essayGuide: row.essayGuide,
    keyNotes: row.keyNotes,
    templateStatus: row.templateStatus,
    createdAt: row.createdAt.toISOString(),
  };
}

function scoreResult(
  exam: ExamRow,
  row: ResultRow,
): z.infer<typeof resultShape> {
  const key = parseJsonArray<string>(exam.keyJson, []);
  const answers = parseJsonArray<string>(row.pgAnswersJson, []);
  const essayScores = parseJsonArray<number>(row.essayScoresJson, []);
  let pgCorrect = 0;
  let gandaCount = 0;
  let kosongCount = 0;
  for (let i = 0; i < exam.pgCount; i++) {
    const a = answers[i] ?? "";
    if (a === "") kosongCount++;
    else if (a.includes("+")) gandaCount++;
    else if (a === (key[i] ?? "")) pgCorrect++;
  }
  const pgScore = pgCorrect * exam.pgWeight;
  const essayScore = essayScores.reduce((sum, n) => sum + (Number(n) || 0), 0);
  const rawTotal = pgScore + essayScore;
  const rawMax = exam.pgCount * exam.pgWeight + exam.essayCount * exam.essayMax;
  const finalScore =
    rawMax > 0 ? Math.round((rawTotal / rawMax) * exam.normalizeTo * 10) / 10 : 0;
  return {
    id: row.id,
    examId: row.examId,
    studentId: row.studentId,
    studentName: row.studentName,
    classLabel: row.classLabel,
    room: row.room,
    batch: row.batch,
    status: row.status,
    pgAnswers: answers,
    essayScores,
    notes: row.notes,
    pgCorrect,
    pgScore,
    essayScore,
    rawTotal,
    rawMax,
    finalScore,
    gandaCount,
    kosongCount,
    createdAt: row.createdAt.toISOString(),
  };
}

async function loadExam(ctx: Ctx, examId: number): Promise<ExamRow> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.exams)
    .where(eq(schema.exams.id, examId))
    .limit(1);
  const exam = rows[0];
  if (!exam) throw new Error("Ujian tidak ditemukan.");
  return exam;
}

function validateSheet(
  exam: ExamRow,
  pgAnswers: string[],
  essayScores: number[],
): void {
  if (pgAnswers.length !== exam.pgCount) {
    throw new Error(
      `Jumlah jawaban PG harus ${exam.pgCount}, terkirim ${pgAnswers.length}.`,
    );
  }
  const allowed = new Set(["A", "B", "C", "D", "E"].slice(0, exam.optionCount));
  for (const a of pgAnswers) {
    if (a === "") continue;
    for (const letter of a.split("+")) {
      if (!allowed.has(letter)) {
        throw new Error(`Jawaban PG tidak valid: "${a}".`);
      }
    }
  }
  if (essayScores.length !== exam.essayCount) {
    throw new Error(
      `Jumlah skor esai harus ${exam.essayCount}, terkirim ${essayScores.length}.`,
    );
  }
  for (const s of essayScores) {
    if (!Number.isFinite(s) || s < 0 || s > exam.essayMax) {
      throw new Error(`Skor esai harus antara 0 dan ${exam.essayMax}.`);
    }
  }
}

const sheetFields = {
  studentId: z.number().int().positive().nullable().optional(),
  studentName: z.string().trim().min(1, "Nama siswa wajib diisi.").max(120),
  classLabel: z.string().trim().max(20).default(""),
  room: z.string().trim().max(20).default(""),
  batch: z.number().int().min(1).max(999).default(1),
  status: z.enum(["menunggu", "terkonfirmasi"]).default("menunggu"),
  pgAnswers: z.array(z.string().max(11)).max(100),
  essayScores: z.array(z.number().min(0).max(20)).max(20),
  notes: z.string().max(1000).default(""),
};

// ---------- seed data (real keys + the one real scanned sample sheet) ----------

const MTS_KEY = [
  "C", "A", "B", "D", "D", "D", "D", "D", "C", "D",
  "D", "A", "B", "A", "B", "B", "B", "B", "A", "D",
  "A", "B", "C", "C", "A", "D", "C", "B", "B", "D",
  "D", "B", "D", "C", "B",
];

const MA_KEY = [
  "C", "D", "B", "A", "E", "C", "B", "A", "D", "C",
  "E", "B", "A", "D", "C", "A", "E", "B", "D", "C",
  "A", "D", "B", "E", "C", "A", "D", "E", "B", "C",
  "A", "D", "E", "B", "C",
];

const SAMPLE_ANSWERS = [
  "B", "C", "B", "D", "B", "B", "D", "A", "C", "B",
  "A", "B", "D", "A", "C", "D", "B", "A", "B+D", "B+D",
  "B", "C", "C", "B", "D", "B", "C", "B", "B", "A",
  "B", "C", "C", "A", "C",
];

const MTS_ESSAY_GUIDE = [
  "1. Teks deskripsi: teks yang menggambarkan objek/tempat/suasana secara rinci seolah pembaca melihat & merasakan sendiri. Ciri: objek spesifik, melibatkan pancaindra, banyak kata konkret dan kata sifat.",
  "2. Paragraf deskripsi tentang sekolah (≥5 kalimat) — dinilai dari kerincian gambaran dan penggunaan pancaindra, bukan cerita kegiatan.",
  "3. Pantun: 4 baris/bait, rima a-b-a-b, baris 1–2 sampiran, 3–4 isi. Syair: 4 baris/bait, rima a-a-a-a, semua baris isi. Gurindam: 2 baris/bait, rima a-a, baris 1 sebab/syarat, baris 2 akibat, isinya nasihat.",
  "4. Pantun persahabatan: 4 baris, rima a-b-a-b, tema persahabatan.",
  "5. Teks prosedur: teks berisi langkah-langkah melakukan/membuat sesuatu secara berurutan. Struktur: tujuan → alat/bahan → langkah-langkah → penutup.",
].join("\n");

const MA_ESSAY_GUIDE = [
  "1. Nilai keteladanan tokoh pendidikan: kepedulian sosial, kegigihan/pantang menyerah, keikhlasan & pengabdian — masing-masing plus contoh penerapannya bagi pelajar.",
  "2. Paragraf argumentasi (±6 kalimat): penggunaan telepon pintar perlu diatur bijak, bukan dilarang sepenuhnya — ada alasan, dampak, sisi manfaat, dan simpulan.",
  "3. Surat lamaran pekerjaan: pembuka (sumber lowongan + maksud melamar), isi (identitas, kemampuan, lampiran), penutup (harapan wawancara + terima kasih), bahasa formal dan santun.",
  "4. Fakta sejarah (peristiwa, tokoh, waktu, tempat, kronologi yang dapat dibuktikan sumber) vs unsur imajinatif (rekaan penghidup cerita); fakta utama tidak boleh diubah karena mengaburkan kebenaran dan menyesatkan pembaca.",
  "5. Lima langkah memeriksa kebenaran informasi di media sosial: periksa sumber/akun, bandingkan media tepercaya, periksa tanggal & konteks, telusuri bukti/cek fakta, jangan bagikan sebelum terverifikasi.",
].join("\n");

export const Actions = {
  listExams: defineAction({
    description:
      "Lists all exams with their answer keys, weights, and per-exam result counts and average final score.",
    request: z.object({}),
    response: z.object({
      exams: z.array(
        examShape.extend({
          resultCount: z.number(),
          averageFinal: z.number().nullable(),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const examRows = await db
        .select()
        .from(schema.exams)
        .orderBy(desc(schema.exams.id));
      const exams = [];
      for (const row of examRows) {
        const resultRows = await db
          .select()
          .from(schema.results)
          .where(eq(schema.results.examId, row.id));
        const scored = resultRows.map((r) => scoreResult(row, r));
        const averageFinal =
          scored.length > 0
            ? Math.round(
                (scored.reduce((s, r) => s + r.finalScore, 0) / scored.length) *
                  10,
              ) / 10
            : null;
        exams.push({
          ...examOut(row),
          resultCount: scored.length,
          averageFinal,
        });
      }
      return { exams };
    },
  }),

  createExam: defineAction({
    description:
      "Creates a new exam with an answer key, PG/essay weights, and normalization target.",
    request: z.object({
      title: z.string().trim().min(1, "Judul ujian wajib diisi.").max(160),
      jenjang: z.enum(["MTs", "MA"]),
      subject: z.string().trim().min(1, "Mata pelajaran wajib diisi.").max(80),
      classLabel: z.string().trim().min(1, "Kelas wajib diisi.").max(40),
      pgCount: z.number().int().min(1).max(100),
      optionCount: z.number().int().min(2).max(5),
      key: z.array(z.string().regex(/^[A-E]$/)).max(100),
      pgWeight: z.number().int().min(1).max(20),
      essayCount: z.number().int().min(0).max(20),
      essayMax: z.number().int().min(1).max(20),
      normalizeTo: z.number().int().min(1).max(1000).default(100),
      kkm: z.number().int().min(0).max(1000).default(75),
      essayGuide: z.string().max(4000).default(""),
      keyNotes: z.string().max(2000).default(""),
      templateStatus: z.string().max(300).default(""),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      if (args.key.length !== args.pgCount) {
        throw new Error(
          `Kunci harus berisi ${args.pgCount} jawaban, terkirim ${args.key.length}.`,
        );
      }
      const allowed = new Set(
        ["A", "B", "C", "D", "E"].slice(0, args.optionCount),
      );
      for (const letter of args.key) {
        if (!allowed.has(letter)) {
          throw new Error(
            `Kunci "${letter}" di luar opsi A–${["A", "B", "C", "D", "E"][args.optionCount - 1]}.`,
          );
        }
      }
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.exams)
        .values({
          title: args.title,
          jenjang: args.jenjang,
          subject: args.subject,
          classLabel: args.classLabel,
          pgCount: args.pgCount,
          optionCount: args.optionCount,
          keyJson: JSON.stringify(args.key),
          pgWeight: args.pgWeight,
          essayCount: args.essayCount,
          essayMax: args.essayMax,
          normalizeTo: args.normalizeTo,
          kkm: args.kkm,
          essayGuide: args.essayGuide,
          keyNotes: args.keyNotes,
          templateStatus: args.templateStatus,
        })
        .returning({ id: schema.exams.id });
      const row = inserted[0];
      if (!row) throw new Error("Gagal menyimpan ujian.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  updateExam: defineAction({
    description:
      "Updates an exam's key, weights, essay guide, key notes, or template status.",
    request: z.object({
      id: z.number().int().positive(),
      title: z.string().trim().min(1).max(160).optional(),
      subject: z.string().trim().min(1).max(80).optional(),
      classLabel: z.string().trim().min(1).max(40).optional(),
      key: z.array(z.string().regex(/^[A-E]$/)).max(100).optional(),
      pgWeight: z.number().int().min(1).max(20).optional(),
      essayMax: z.number().int().min(1).max(20).optional(),
      normalizeTo: z.number().int().min(1).max(1000).optional(),
      kkm: z.number().int().min(0).max(1000).optional(),
      essayGuide: z.string().max(4000).optional(),
      keyNotes: z.string().max(2000).optional(),
      templateStatus: z.string().max(300).optional(),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const exam = await loadExam(ctx, args.id);
      if (args.key && args.key.length !== exam.pgCount) {
        throw new Error(`Kunci harus berisi ${exam.pgCount} jawaban.`);
      }
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.exams)
        .set({
          ...(args.title !== undefined ? { title: args.title } : {}),
          ...(args.subject !== undefined ? { subject: args.subject } : {}),
          ...(args.classLabel !== undefined
            ? { classLabel: args.classLabel }
            : {}),
          ...(args.key !== undefined
            ? { keyJson: JSON.stringify(args.key) }
            : {}),
          ...(args.pgWeight !== undefined ? { pgWeight: args.pgWeight } : {}),
          ...(args.essayMax !== undefined ? { essayMax: args.essayMax } : {}),
          ...(args.normalizeTo !== undefined
            ? { normalizeTo: args.normalizeTo }
            : {}),
          ...(args.kkm !== undefined ? { kkm: args.kkm } : {}),
          ...(args.essayGuide !== undefined
            ? { essayGuide: args.essayGuide }
            : {}),
          ...(args.keyNotes !== undefined ? { keyNotes: args.keyNotes } : {}),
          ...(args.templateStatus !== undefined
            ? { templateStatus: args.templateStatus }
            : {}),
        })
        .where(eq(schema.exams.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteExam: defineAction({
    description: "Deletes an exam and all of its correction results.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.results)
        .where(eq(schema.results.examId, args.id));
      await db.delete(schema.exams).where(eq(schema.exams.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getExamDetail: defineAction({
    description:
      "Returns one exam plus all its scored results and class recap statistics, including the hardest questions.",
    request: z.object({ examId: z.number().int().positive() }),
    response: z.object({
      exam: examShape,
      results: z.array(resultShape),
      stats: z.object({
        count: z.number(),
        confirmedCount: z.number(),
        waitingCount: z.number(),
        average: z.number().nullable(),
        highest: z.number().nullable(),
        lowest: z.number().nullable(),
        tuntasCount: z.number(),
        batches: z.array(
          z.object({
            batch: z.number(),
            count: z.number(),
            confirmedCount: z.number(),
          }),
        ),
        hardest: z.array(
          z.object({ question: z.number(), wrong: z.number() }),
        ),
      }),
    }),
    async handler(ctx, args) {
      const exam = await loadExam(ctx, args.examId);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.results)
        .where(eq(schema.results.examId, args.examId))
        .orderBy(asc(schema.results.id));
      const results = rows.map((r) => scoreResult(exam, r));
      results.sort(
        (a, b) =>
          a.batch - b.batch ||
          b.finalScore - a.finalScore ||
          a.studentName.localeCompare(b.studentName),
      );
      const batchMap = new Map<number, { count: number; confirmed: number }>();
      for (const r of results) {
        const entry = batchMap.get(r.batch) ?? { count: 0, confirmed: 0 };
        entry.count++;
        if (r.status === "terkonfirmasi") entry.confirmed++;
        batchMap.set(r.batch, entry);
      }
      const finals = results.map((r) => r.finalScore);
      const key = parseJsonArray<string>(exam.keyJson, []);
      const wrongPerQuestion = new Array<number>(exam.pgCount).fill(0);
      for (const r of results) {
        for (let i = 0; i < exam.pgCount; i++) {
          if ((r.pgAnswers[i] ?? "") !== (key[i] ?? "")) {
            wrongPerQuestion[i] = (wrongPerQuestion[i] ?? 0) + 1;
          }
        }
      }
      const hardest = wrongPerQuestion
        .map((wrong, i) => ({ question: i + 1, wrong }))
        .filter((h) => h.wrong > 0)
        .sort((a, b) => b.wrong - a.wrong || a.question - b.question)
        .slice(0, 3);
      return {
        exam: examOut(exam),
        results,
        stats: {
          count: results.length,
          confirmedCount: results.filter((r) => r.status === "terkonfirmasi")
            .length,
          waitingCount: results.filter((r) => r.status === "menunggu").length,
          batches: [...batchMap.entries()]
            .map(([batch, v]) => ({
              batch,
              count: v.count,
              confirmedCount: v.confirmed,
            }))
            .sort((a, b) => a.batch - b.batch),
          average:
            finals.length > 0
              ? Math.round(
                  (finals.reduce((s, n) => s + n, 0) / finals.length) * 10,
                ) / 10
              : null,
          highest: finals.length > 0 ? Math.max(...finals) : null,
          lowest: finals.length > 0 ? Math.min(...finals) : null,
          tuntasCount: finals.filter((n) => n >= exam.kkm).length,
          hardest,
        },
      };
    },
  }),

  addResult: defineAction({
    description:
      "Adds one corrected answer sheet (PG answers + essay scores) to an exam and returns it fully scored.",
    request: z.object({ examId: z.number().int().positive(), ...sheetFields }),
    response: z.object({ result: resultShape }),
    async handler(ctx, args) {
      const exam = await loadExam(ctx, args.examId);
      validateSheet(exam, args.pgAnswers, args.essayScores);
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.results)
        .values({
          examId: args.examId,
          studentId: args.studentId ?? null,
          studentName: args.studentName,
          classLabel: args.classLabel,
          room: args.room,
          batch: args.batch,
          status: args.status,
          pgAnswersJson: JSON.stringify(args.pgAnswers),
          essayScoresJson: JSON.stringify(args.essayScores),
          notes: args.notes,
        })
        .returning();
      const row = inserted[0];
      if (!row) throw new Error("Gagal menyimpan hasil koreksi.");
      ctx.invalidateQueries();
      return { result: scoreResult(exam, row) };
    },
  }),

  updateResult: defineAction({
    description:
      "Updates a corrected answer sheet (identity, PG answers, essay scores, notes) and returns it rescored.",
    request: z.object({ id: z.number().int().positive(), ...sheetFields }),
    response: z.object({ result: resultShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.results)
        .where(eq(schema.results.id, args.id))
        .limit(1);
      const row = existing[0];
      if (!row) throw new Error("Hasil koreksi tidak ditemukan.");
      const exam = await loadExam(ctx, row.examId);
      validateSheet(exam, args.pgAnswers, args.essayScores);
      await db
        .update(schema.results)
        .set({
          studentId: args.studentId ?? null,
          studentName: args.studentName,
          classLabel: args.classLabel,
          room: args.room,
          batch: args.batch,
          status: args.status,
          pgAnswersJson: JSON.stringify(args.pgAnswers),
          essayScoresJson: JSON.stringify(args.essayScores),
          notes: args.notes,
        })
        .where(eq(schema.results.id, args.id));
      const updated = await db
        .select()
        .from(schema.results)
        .where(eq(schema.results.id, args.id))
        .limit(1);
      const updatedRow = updated[0];
      if (!updatedRow) throw new Error("Hasil koreksi tidak ditemukan.");
      ctx.invalidateQueries();
      return { result: scoreResult(exam, updatedRow) };
    },
  }),

  confirmResult: defineAction({
    description:
      "Confirms a result's student name (optionally with user's corrected spelling and roster link) and marks it terkonfirmasi.",
    request: z.object({
      id: z.number().int().positive(),
      studentName: z.string().trim().min(1).max(120).optional(),
      studentId: z.number().int().positive().nullable().optional(),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.results)
        .set({
          status: "terkonfirmasi",
          ...(args.studentName !== undefined
            ? { studentName: args.studentName }
            : {}),
          ...(args.studentId !== undefined
            ? { studentId: args.studentId }
            : {}),
        })
        .where(eq(schema.results.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  confirmBatch: defineAction({
    description:
      "Marks every still-waiting result in one exam batch as terkonfirmasi, after pengguna has reviewed the batch's name list.",
    request: z.object({
      examId: z.number().int().positive(),
      batch: z.number().int().min(1).max(999),
    }),
    response: z.object({ confirmed: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.results)
        .where(eq(schema.results.examId, args.examId));
      const waiting = rows.filter(
        (r) => r.batch === args.batch && r.status === "menunggu",
      );
      for (const r of waiting) {
        await db
          .update(schema.results)
          .set({ status: "terkonfirmasi" })
          .where(eq(schema.results.id, r.id));
      }
      ctx.invalidateQueries();
      return { confirmed: waiting.length };
    },
  }),

  deleteResult: defineAction({
    description: "Deletes one correction result.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.results).where(eq(schema.results.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listRosters: defineAction({
    description:
      "Lists all class rosters with their master student names (the ProyekAnda reference list for confirming handwriting-read names).",
    request: z.object({}),
    response: z.object({ rosters: z.array(rosterShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rosterRows = await db
        .select()
        .from(schema.rosters)
        .orderBy(asc(schema.rosters.className));
      const studentRows = await db
        .select()
        .from(schema.students)
        .orderBy(asc(schema.students.name));
      return {
        rosters: rosterRows.map((r) => ({
          id: r.id,
          className: r.className,
          jenjang: r.jenjang,
          students: studentRows
            .filter((s) => s.rosterId === r.id)
            .map((s) => ({
              id: s.id,
              name: s.name,
            })),
        })),
      };
    },
  }),

  createRoster: defineAction({
    description: "Creates an empty class roster (daftar induk) for a kelas.",
    request: z.object({
      className: z.string().trim().min(1, "Nama kelas wajib diisi.").max(40),
      jenjang: z.enum(["MTs", "MA"]),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.rosters)
        .values({ className: args.className, jenjang: args.jenjang })
        .returning({ id: schema.rosters.id });
      const row = inserted[0];
      if (!row) throw new Error("Gagal membuat daftar kelas.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteRoster: defineAction({
    description: "Deletes a class roster and its master students.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.students)
        .where(eq(schema.students.rosterId, args.id));
      await db.delete(schema.rosters).where(eq(schema.rosters.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  importStudents: defineAction({
    description:
      "Bulk-imports student names into a roster from pasted text (copied once from the ProyekAnda class roster): one name per line, a leading '1.' numbering is tolerated. Names already in the roster are skipped.",
    request: z.object({
      rosterId: z.number().int().positive(),
      text: z.string().min(1, "Tempel daftar nama dulu.").max(20000),
    }),
    response: z.object({ added: z.number(), skipped: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rosterRows = await db
        .select()
        .from(schema.rosters)
        .where(eq(schema.rosters.id, args.rosterId))
        .limit(1);
      if (!rosterRows[0]) throw new Error("Daftar kelas tidak ditemukan.");
      const existing = await db
        .select()
        .from(schema.students)
        .where(eq(schema.students.rosterId, args.rosterId));
      const seen = new Set(existing.map((s) => s.name.trim().toLowerCase()));
      let added = 0;
      let skipped = 0;
      for (const rawLine of args.text.split(/\r?\n/)) {
        const name = rawLine
          .trim()
          .replace(/^\d+[.)]\s*/, "")
          .trim();
        if (!name) continue;
        const dedupeKey = name.toLowerCase();
        if (seen.has(dedupeKey)) {
          skipped++;
          continue;
        }
        seen.add(dedupeKey);
        await db.insert(schema.students).values({
          rosterId: args.rosterId,
          name,
        });
        added++;
      }
      ctx.invalidateQueries();
      return { added, skipped };
    },
  }),

  addStudent: defineAction({
    description: "Adds one student name to a class roster.",
    request: z.object({
      rosterId: z.number().int().positive(),
      name: z.string().trim().min(1, "Nama siswa wajib diisi.").max(120),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.students)
        .values({
          rosterId: args.rosterId,
          name: args.name,
        })
        .returning({ id: schema.students.id });
      const row = inserted[0];
      if (!row) throw new Error("Gagal menambah siswa.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  updateStudent: defineAction({
    description: "Corrects a master student's name spelling in a roster.",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(120),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.students)
        .set({ name: args.name })
        .where(eq(schema.students.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteStudent: defineAction({
    description: "Removes one student from a class roster.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.students).where(eq(schema.students.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  seedInitialData: defineAction({
    description:
      "One-time import of the two real SAS answer keys (MTs Kelas VII and MA Kelas XII), the Kelas 7A roster shell, and the one real scanned sample sheet result. Does nothing if exams already exist.",
    request: z.object({}),
    response: z.object({ seeded: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select({ id: schema.exams.id }).from(schema.exams).limit(1);
      if (existing[0]) return { seeded: false };

      const mts = await db
        .insert(schema.exams)
        .values({
          title: "SAS Ganjil 2026/2027 — Bahasa Indonesia Kelas VII",
          jenjang: "MTs",
          subject: "Bahasa Indonesia",
          classLabel: "VII",
          pgCount: 35,
          optionCount: 4,
          keyJson: JSON.stringify(MTS_KEY),
          pgWeight: 2,
          essayCount: 5,
          essayMax: 6,
          normalizeTo: 100,
          essayGuide: MTS_ESSAY_GUIDE,
          keyNotes:
            "Soal yang perlu verifikasi guru: No. 15 (opsi B vs C/D sama-sama naratif), No. 29 (B 'Kesalahpahaman' vs D 'Salah pengertian' — sinonim), No. 35 (redaksi soal ambigu).",
          templateStatus:
            "Template OMR MTs terkalibrasi & teruji — scan lokal 35/35 cocok (±0,3 detik/lembar).",
        })
        .returning({ id: schema.exams.id });
      const mtsRow = mts[0];
      if (!mtsRow) throw new Error("Seed gagal: ujian MTs.");

      await db.insert(schema.exams).values({
        title: "SAS Ganjil 2026/2027 — Bahasa Indonesia Kelas XII",
        jenjang: "MA",
        subject: "Bahasa Indonesia",
        classLabel: "XII",
        pgCount: 35,
        optionCount: 5,
        keyJson: JSON.stringify(MA_KEY),
        pgWeight: 2,
        essayCount: 5,
        essayMax: 6,
        normalizeTo: 100,
        essayGuide: MA_ESSAY_GUIDE,
        keyNotes: "",
        templateStatus:
          "Template OMR MA belum dikalibrasi — menunggu 1 foto lembar jawaban MA asli untuk kalibrasi grid kolom E. Scan MA ditolak aman sampai kalibrasi terisi.",
      });

      await db.insert(schema.rosters).values({
        className: "7A",
        jenjang: "MTs",
      });

      await db.insert(schema.results).values({
        examId: mtsRow.id,
        studentId: null,
        studentName: "Muhammad … Rizqi …",
        classLabel: "7A",
        room: "2",
        batch: 1,
        status: "menunggu",
        pgAnswersJson: JSON.stringify(SAMPLE_ANSWERS),
        essayScoresJson: JSON.stringify([0, 2, 2, 2, 0]),
        notes:
          "Lembar sampel uji scan. Esai diskalakan proporsional dari skala 3 ke skala 6 per revisi skema Bahasa (PG 35 x 2 = 70 + esai 5 x 6 = 30, total tepat 100 tanpa normalisasi).",
      });

      ctx.invalidateQueries();
      return { seeded: true };
    },
  }),
} satisfies ActionsModule;
