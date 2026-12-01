import { api, type ApiResponse } from "./api";

export type Exam = ApiResponse<typeof api, "getExamDetail">["exam"];
export type ExamListItem =
  ApiResponse<typeof api, "listExams">["exams"][number];
export type ExamDetail = ApiResponse<typeof api, "getExamDetail">;
export type ResultItem = ExamDetail["results"][number];
export type Roster = ApiResponse<typeof api, "listRosters">["rosters"][number];
export type Student = Roster["students"][number];

export const LETTERS = ["A", "B", "C", "D", "E"];

/** Indonesian decimal comma, one digit: 27.1 -> "27,1". */
export function fmt(n: number): string {
  return n.toFixed(1).replace(".", ",");
}

export function emptyAnswers(pgCount: number): string[] {
  return Array.from({ length: pgCount }, () => "");
}

/**
 * Parses the compact answer string the chat/OMR workflow produces, e.g.
 * "1B 2C 19B+D 20B+D" (number + letters, "+" joins a ganda answer, a bare
 * number means kosong). Also accepts a plain letter sequence whose length
 * equals pgCount ("BCBDB..."). Unparseable tokens are ignored.
 */
export function parseCompactAnswers(
  text: string,
  pgCount: number,
): string[] | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const squashed = trimmed.replace(/[\s,;]+/g, "");
  if (/^[A-E]+$/.test(squashed) && squashed.length === pgCount) {
    return squashed.split("");
  }
  const out = emptyAnswers(pgCount);
  let matched = 0;
  for (const token of trimmed.split(/[\s,;]+/)) {
    if (!token) continue;
    const m = token.match(/^(\d{1,3})([A-E](?:\+[A-E])*)?$/i);
    if (!m) continue;
    const num = Number(m[1]);
    if (num < 1 || num > pgCount) continue;
    out[num - 1] = (m[2] ?? "").toUpperCase();
    matched++;
  }
  return matched > 0 ? out : null;
}

/** Toggles one letter in an answer cell: "" -> "B" -> "B+D" -> "D". */
export function toggleAnswer(current: string, letter: string): string {
  const set = new Set(current ? current.split("+") : []);
  if (set.has(letter)) set.delete(letter);
  else set.add(letter);
  return LETTERS.filter((l) => set.has(l)).join("+");
}

export interface ScorePreview {
  pgCorrect: number;
  pgScore: number;
  essayScore: number;
  rawTotal: number;
  rawMax: number;
  finalScore: number;
  gandaCount: number;
  kosongCount: number;
}

export function scorePreview(
  exam: Pick<
    Exam,
    "key" | "pgCount" | "pgWeight" | "essayCount" | "essayMax" | "normalizeTo"
  >,
  answers: string[],
  essayScores: number[],
): ScorePreview {
  let pgCorrect = 0;
  let gandaCount = 0;
  let kosongCount = 0;
  for (let i = 0; i < exam.pgCount; i++) {
    const a = answers[i] ?? "";
    if (a === "") kosongCount++;
    else if (a.includes("+")) gandaCount++;
    else if (a === (exam.key[i] ?? "")) pgCorrect++;
  }
  const pgScore = pgCorrect * exam.pgWeight;
  const essayScore = essayScores.reduce((s, n) => s + (Number(n) || 0), 0);
  const rawTotal = pgScore + essayScore;
  const rawMax = exam.pgCount * exam.pgWeight + exam.essayCount * exam.essayMax;
  const finalScore =
    rawMax > 0
      ? Math.round((rawTotal / rawMax) * exam.normalizeTo * 10) / 10
      : 0;
  return {
    pgCorrect,
    pgScore,
    essayScore,
    rawTotal,
    rawMax,
    finalScore,
    gandaCount,
    kosongCount,
  };
}

export type AnswerState = "benar" | "salah" | "ganda" | "kosong";

export function answerState(answer: string, keyLetter: string): AnswerState {
  if (answer === "") return "kosong";
  if (answer.includes("+")) return "ganda";
  return answer === keyLetter ? "benar" : "salah";
}
