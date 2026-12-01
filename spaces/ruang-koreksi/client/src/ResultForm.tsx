import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import {
LETTERS,
emptyAnswers,
fmt,
parseCompactAnswers,
scorePreview,
toggleAnswer,
type Exam,
type ResultItem,
type Roster,
} from "./lib";

const FIELDS = actionFields<typeof Actions>();

interface Props {
  exam: Exam;
  rosters: Roster[];
  initial?: ResultItem;
  defaultBatch?: number;
  onDone: () => void;
}

function normalizeName(s: string): string {
  return s.toLowerCase().replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim();
}

export function ResultForm({ exam, rosters, initial, defaultBatch, onDone }: Props) {
  const queryClient = useQueryClient();
  const [studentId, setStudentId] = useState<number | null>(
    initial?.studentId ?? null,
  );
  const [rosterId, setRosterId] = useState<number | null>(() => {
    if (initial?.studentId != null) {
      const found = rosters.find((r) =>
        r.students.some((s) => s.id === initial.studentId),
      );
      if (found) return found.id;
    }
    const byClass = rosters.find((r) => r.className === initial?.classLabel);
    return byClass?.id ?? rosters[0]?.id ?? null;
  });
  const [name, setName] = useState(initial?.studentName ?? "");
  const [classLabel, setClassLabel] = useState(initial?.classLabel ?? "");
  const [room, setRoom] = useState(initial?.room ?? "");
  const [batch, setBatch] = useState(initial?.batch ?? defaultBatch ?? 1);
  const [status, setStatus] = useState<"menunggu" | "terkonfirmasi">(
    initial?.status ?? "menunggu",
  );
  const [answers, setAnswers] = useState<string[]>(
    initial?.pgAnswers ?? emptyAnswers(exam.pgCount),
  );
  const [essayScores, setEssayScores] = useState<number[]>(
    initial?.essayScores ??
      Array.from({ length: exam.essayCount }, () => 0),
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState("");
  const [nameError, setNameError] = useState("");
  const [saveError, setSaveError] = useState("");

  const roster = rosters.find((r) => r.id === rosterId) ?? null;

  // Ejaan rujukan: typed name that closely matches a roster name gets a
  // one-tap spelling suggestion (the roster is a reference, never a gate).
  const nameSuggestion = useMemo(() => {
    const typed = normalizeName(name);
    if (typed.length < 4 || studentId != null) return null;
    for (const r of rosters) {
      for (const s of r.students) {
        const ref = normalizeName(s.name);
        if (
          ref !== typed &&
          (ref.startsWith(typed) ||
            typed.startsWith(ref) ||
            ref.includes(typed) ||
            typed.includes(ref))
        ) {
          return { student: s, roster: r };
        }
      }
    }
    return null;
  }, [name, rosters, studentId]);

  const preview = scorePreview(exam, answers, essayScores);
  const optionLetters = LETTERS.slice(0, exam.optionCount);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        studentId,
        studentName: name.trim(),
        classLabel: classLabel.trim(),
        room: room.trim(),
        batch,
        status,
        pgAnswers: answers,
        essayScores,
        notes: notes.trim(),
      };
      return initial
        ? await api.updateResult({ id: initial.id, ...payload })
        : await api.addResult({ examId: exam.id, ...payload });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["exam-detail", exam.id],
      });
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
      onDone();
    },
    onError: (e) => setSaveError(e.message),
  });

  function pickStudent(id: string) {
    if (!roster) return;
    const s = roster.students.find((st) => st.id === Number(id));
    if (!s) {
      setStudentId(null);
      return;
    }
    setStudentId(s.id);
    setName(s.name);
    setClassLabel(roster.className);
  }

  function applyPaste() {
    const parsed = parseCompactAnswers(pasteText, exam.pgCount);
    if (!parsed) {
      setPasteError(
        "Format tidak terbaca. Contoh: 1B 2C 3B … 19B+D (tanda + untuk jawaban ganda).",
      );
      return;
    }
    setPasteError("");
    setAnswers(parsed);
  }

  function submit() {
    if (!name.trim()) {
      setNameError(
        "Nama siswa wajib diisi — pakai nama hasil bacaan asisten dari lembar, nanti dikonfirmasi.",
      );
      return;
    }
    setNameError("");
    setSaveError("");
    save.mutate();
  }

  return (
    <section
      aria-label={initial ? "Ubah catatan koreksi" : "Tambah catatan koreksi"}
      className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
    >
      <h3 className="font-display text-lg font-semibold text-[var(--text)]">
        {initial ? "Ubah catatan koreksi" : "Catatan koreksi baru"}
      </h3>

      {/* --- Identitas & batch --- */}
      <div className="mt-4 grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Batch unggahan
            <input
              {...FIELDS.addResult.batch}
              aria-label="Batch unggahan"
              type="number"
              inputMode="numeric"
              className="tnum rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
              value={batch}
              onChange={(e) =>
                setBatch(Math.max(1, Number(e.target.value) || 1))
              }
            />
          </label>
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Ruang
            <input
              {...FIELDS.addResult.room}
              placeholder="cth. 2"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Daftar rujukan kelas
            <select
              aria-label="Daftar rujukan kelas"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-[var(--text)]"
              value={rosterId ?? ""}
              onChange={(e) => {
                setRosterId(e.target.value ? Number(e.target.value) : null);
                setStudentId(null);
              }}
            >
              <option value="">— tanpa rujukan —</option>
              {rosters.map((r) => (
                <option key={r.id} value={r.id}>
                  Kelas {r.className} ({r.jenjang})
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Ambil nama dari rujukan
            <select
              aria-label="Ambil nama dari rujukan"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-[var(--text)]"
              value={studentId ?? ""}
              onChange={(e) => pickStudent(e.target.value)}
              disabled={!roster}
            >
              <option value="">— pakai bacaan asisten —</option>
              {roster?.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="grid gap-1 text-sm text-[var(--dim)]">
          Nama siswa (hasil bacaan asisten dari tulisan tangan di lembar)
          <input
            {...FIELDS.addResult.studentName}
            placeholder="cth. Muhammad Rizqi Ramadhan"
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              const s = roster?.students.find((st) => st.id === studentId);
              if (s && s.name !== e.target.value) setStudentId(null);
            }}
          />
        </label>
        {nameError && (
          <p role="alert" className="text-sm text-[var(--red)]">
            {nameError}
          </p>
        )}
        {nameSuggestion && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[color-mix(in_srgb,var(--blue)_14%,transparent)] px-3 py-2 text-sm text-[var(--text)]">
            <span>
              Di daftar rujukan Kelas {nameSuggestion.roster.className} ada
              nama mirip: <strong>{nameSuggestion.student.name}</strong>
            </span>
            <button
              type="button"
              className="rounded-full bg-[var(--blue)] px-3 py-1 font-medium text-white"
              onClick={() => {
                setStudentId(nameSuggestion.student.id);
                setName(nameSuggestion.student.name);
                setClassLabel(nameSuggestion.roster.className);
                setRosterId(nameSuggestion.roster.id);
              }}
            >
              Pakai ejaan rujukan
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Kelas / rombel di lembar
            <input
              {...FIELDS.addResult.classLabel}
              placeholder="cth. 7A"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
              value={classLabel}
              onChange={(e) => setClassLabel(e.target.value)}
            />
          </label>
          <fieldset className="grid gap-1">
            <legend className="text-sm text-[var(--dim)]">Status nama</legend>
            <div className="flex overflow-hidden rounded-lg border border-[var(--border)]">
              <button
                type="button"
                aria-pressed={status === "menunggu"}
                className={`flex-1 px-2 py-2 text-sm ${
                  status === "menunggu"
                    ? "bg-[var(--amber)] font-semibold text-[#3a2703]"
                    : "bg-[var(--surface)] text-[var(--dim)]"
                }`}
                onClick={() => setStatus("menunggu")}
              >
                Menunggu konfirmasi
              </button>
              <button
                type="button"
                aria-pressed={status === "terkonfirmasi"}
                className={`flex-1 px-2 py-2 text-sm ${
                  status === "terkonfirmasi"
                    ? "bg-[var(--green)] font-semibold text-white"
                    : "bg-[var(--surface)] text-[var(--dim)]"
                }`}
                onClick={() => setStatus("terkonfirmasi")}
              >
                Terkonfirmasi
              </button>
            </div>
          </fieldset>
        </div>
        <p className="text-xs text-[var(--dim)]">
          Nama dari tulisan tangan sering terbaca samar — biarkan{" "}
          <em>menunggu konfirmasi</em> sampai kamu cek daftar nama satu batch
          di papan koreksi, koreksi bila perlu, baru konfirmasi.
        </p>
      </div>

      {/* --- Jawaban PG --- */}
      <div className="mt-6">
        <h4 className="font-display text-base font-semibold text-[var(--text)]">
          Jawaban pilihan ganda
        </h4>
        <label className="mt-2 grid gap-1 text-sm text-[var(--dim)]">
          Tempel hasil bacaan asisten (format ringkas)
          <textarea
            aria-label="Tempel hasil bacaan pilihan ganda"
            rows={3}
            placeholder="1B 2C 3B 4D … 19B+D 20B+D …"
            className="tnum rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="rounded-full bg-[var(--blue)] px-4 py-2 font-medium text-white"
            onClick={applyPaste}
          >
            Terapkan ke grid
          </button>
          <span className="text-sm text-[var(--dim)]">
            atau ketuk gelembungnya satu-satu — ketuk dua huruf untuk jawaban
            ganda.
          </span>
        </div>
        {pasteError && (
          <p role="alert" className="mt-2 text-sm text-[var(--red)]">
            {pasteError}
          </p>
        )}

        <div className="mt-4 grid gap-1.5 md:grid-cols-2 md:gap-x-6">
          {Array.from({ length: exam.pgCount }, (_, i) => {
            const a = answers[i] ?? "";
            const state =
              a === "" ? "kosong" : a.includes("+") ? "ganda" : "terisi";
            return (
              <div
                key={i}
                className="flex items-center gap-2 rounded-lg px-1 py-1 odd:bg-[var(--surface-alt)] md:odd:bg-transparent"
              >
                <span className="tnum w-7 shrink-0 text-right text-sm font-medium text-[var(--dim)]">
                  {i + 1}
                </span>
                <span className="tnum w-5 shrink-0 text-center text-xs text-[var(--dim)]">
                  {exam.key[i] ?? ""}
                </span>
                <div className="flex gap-1.5">
                  {optionLetters.map((letter) => {
                    const selected = a.split("+").includes(letter);
                    return (
                      <button
                        key={letter}
                        type="button"
                        aria-label={`Soal ${i + 1} opsi ${letter}`}
                        aria-pressed={selected}
                        className={`tnum h-9 w-9 rounded-full border text-sm font-semibold transition-colors ${
                          selected
                            ? state === "ganda"
                              ? "border-[var(--amber)] bg-[var(--amber)] text-[#3a2703]"
                              : "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                            : "border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
                        }`}
                        onClick={() =>
                          setAnswers((prev) => {
                            const next = [...prev];
                            next[i] = toggleAnswer(prev[i] ?? "", letter);
                            return next;
                          })
                        }
                      >
                        {letter}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-label={`Soal ${i + 1} kosongkan`}
                    className={`h-9 w-9 rounded-full border text-sm ${
                      state === "kosong"
                        ? "border-[var(--dim)] bg-[var(--surface-alt)] font-semibold text-[var(--text)]"
                        : "border-[var(--border)] text-[var(--dim)]"
                    }`}
                    onClick={() =>
                      setAnswers((prev) => {
                        const next = [...prev];
                        next[i] = "";
                        return next;
                      })
                    }
                  >
                    —
                  </button>
                </div>
                <span className="text-xs text-[var(--dim)]">
                  {state === "ganda"
                    ? "ganda"
                    : state === "kosong"
                      ? "kosong"
                      : ""}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-[var(--dim)]">
          Huruf kecil di kiri tiap baris adalah kuncinya, untuk cek cepat.
        </p>
      </div>

      {/* --- Esai --- */}
      {exam.essayCount > 0 && (
        <div className="mt-6">
          <h4 className="font-display text-base font-semibold text-[var(--text)]">
            Skor esai{" "}
            <span className="text-sm font-normal text-[var(--dim)]">
              (0–{exam.essayMax} per soal)
            </span>
          </h4>
          <p className="mt-1 text-xs text-[var(--dim)]">
            Beri poin per langkah pengerjaan sesuai rincian rubrik pada
            pedoman penilaian esai ujian ini.
          </p>
          <div className="mt-2 grid gap-2">
            {Array.from({ length: exam.essayCount }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-16 text-sm text-[var(--dim)]">
                  Esai {i + 1}
                </span>
                <button
                  type="button"
                  aria-label={`Kurangi skor esai ${i + 1}`}
                  className="h-9 w-9 rounded-full border border-[var(--border)] text-lg text-[var(--text)]"
                  onClick={() =>
                    setEssayScores((prev) => {
                      const next = [...prev];
                      next[i] = Math.max(0, (prev[i] ?? 0) - 1);
                      return next;
                    })
                  }
                >
                  −
                </button>
                <span className="tnum w-8 text-center text-lg font-semibold text-[var(--text)]">
                  {essayScores[i] ?? 0}
                </span>
                <button
                  type="button"
                  aria-label={`Tambah skor esai ${i + 1}`}
                  className="h-9 w-9 rounded-full border border-[var(--border)] text-lg text-[var(--text)]"
                  onClick={() =>
                    setEssayScores((prev) => {
                      const next = [...prev];
                      next[i] = Math.min(exam.essayMax, (prev[i] ?? 0) + 1);
                      return next;
                    })
                  }
                >
                  +
                </button>
              </div>
            ))}
          </div>
          {exam.essayGuide && (
            <details className="mt-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2">
              <summary className="cursor-pointer text-sm font-medium text-[var(--text)]">
                Pedoman penilaian esai
              </summary>
              <div className="mt-2 text-sm whitespace-pre-line text-[var(--text)]">
                {exam.essayGuide}
              </div>
            </details>
          )}
        </div>
      )}

      <label className="mt-6 grid gap-1 text-sm text-[var(--dim)]">
        Catatan lembar ini
        <textarea
          {...FIELDS.addResult.notes}
          rows={2}
          placeholder="cth. nama terbaca samar, esai no. 4 menyalin soal…"
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>

      {/* --- Live score + save --- */}
      <div className="sticky bottom-2 mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3">
        <div className="text-sm text-[var(--text)]">
          <span className="tnum font-semibold">
            Benar {preview.pgCorrect}/{exam.pgCount}
          </span>
          {" · "}PG {preview.pgScore}
          {" · "}Esai {preview.essayScore}
          {" · "}Mentah {preview.rawTotal}/{preview.rawMax}
          {preview.gandaCount > 0 && (
            <span className="font-medium text-[var(--amber)]">
              {" · "}
              {preview.gandaCount} ganda
            </span>
          )}
          {preview.kosongCount > 0 && (
            <span className="text-[var(--dim)]">
              {" · "}
              {preview.kosongCount} kosong
            </span>
          )}
        </div>
        <div className="ml-auto flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs text-[var(--dim)]">Nilai akhir</div>
            <div className="tnum font-display text-3xl leading-none font-bold text-[var(--accent)]">
              {fmt(preview.finalScore)}
            </div>
          </div>
          <button
            type="button"
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--accent-ink)] disabled:opacity-50"
            onClick={submit}
            disabled={save.isPending}
          >
            {save.isPending ? "Menyimpan…" : "Simpan catatan"}
          </button>
          <button
            type="button"
            className="rounded-full border border-[var(--border)] px-4 py-2.5 text-[var(--text)]"
            onClick={onDone}
          >
            Batal
          </button>
        </div>
        {saveError && (
          <p role="alert" className="w-full text-sm text-[var(--red)]">
            {saveError}
          </p>
        )}
      </div>
    </section>
  );
}
