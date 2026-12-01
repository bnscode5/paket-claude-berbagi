import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import { ResultForm } from "./ResultForm";
import {
LETTERS,
answerState,
fmt,
type Exam,
type ResultItem,
type Roster,
} from "./lib";

const FIELDS = actionFields<typeof Actions>();

function StatusBadge({ status }: { status: ResultItem["status"] }) {
  return status === "terkonfirmasi" ? (
    <span className="rounded-full bg-[color-mix(in_srgb,var(--green)_18%,transparent)] px-2.5 py-0.5 text-xs font-semibold text-[var(--green)]">
      ✓ Nama terkonfirmasi
    </span>
  ) : (
    <span className="rounded-full bg-[color-mix(in_srgb,var(--amber)_22%,transparent)] px-2.5 py-0.5 text-xs font-semibold text-[#8a5a00] dark:text-[var(--amber)]">
      ⏳ Menunggu konfirmasi nama
    </span>
  );
}

function AnswerGrid({ exam, result }: { exam: Exam; result: ResultItem }) {
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: exam.pgCount }, (_, i) => {
          const a = result.pgAnswers[i] ?? "";
          const state = answerState(a, exam.key[i] ?? "");
          const styles = {
            benar:
              "border-[var(--green)] bg-[color-mix(in_srgb,var(--green)_16%,transparent)] text-[var(--text)]",
            salah:
              "border-[var(--red)] bg-[color-mix(in_srgb,var(--red)_12%,transparent)] text-[var(--text)]",
            ganda:
              "border-[var(--amber)] bg-[color-mix(in_srgb,var(--amber)_20%,transparent)] text-[var(--text)]",
            kosong:
              "border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]",
          }[state];
          return (
            <div
              key={i}
              title={`Soal ${i + 1}: kunci ${exam.key[i] ?? "?"}, jawaban ${a || "kosong"}`}
              className={`tnum flex h-11 w-11 flex-col items-center justify-center rounded-lg border text-[13px] leading-tight font-semibold ${styles}`}
            >
              <span className="text-[9px] font-normal text-[var(--dim)]">
                {i + 1}
              </span>
              {a === "" ? "—" : a}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-[var(--dim)]">
        Hijau = benar · Merah = salah · Kuning = ganda · Putih = kosong.
        Esai: {result.essayScores.map((s, i) => `${i + 1}:${s}`).join("  ")} →
        total {result.essayScore} poin.
      </p>
    </div>
  );
}

function ConfirmNameRow({
  examId,
  result,
}: {
  examId: number;
  result: ResultItem;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(result.studentName);
  const [error, setError] = useState("");
  const confirm = useMutation({
    mutationFn: async () =>
      await api.confirmResult({ id: result.id, studentName: name.trim() }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["exam-detail", examId],
      });
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
    },
    onError: (e) => setError(e.message),
  });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        {...FIELDS.confirmResult.studentName}
        aria-label={`Nama terbaca untuk lembar ${result.id}`}
        className="tnum min-w-44 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <span className="tnum text-sm text-[var(--dim)]">
        nilai {fmt(result.finalScore)}
      </span>
      <button
        type="button"
        className="rounded-full bg-[var(--green)] px-4 py-2 font-medium text-white disabled:opacity-50"
        disabled={confirm.isPending || !name.trim()}
        onClick={() => {
          setError("");
          confirm.mutate();
        }}
      >
        {confirm.isPending ? "…" : "Konfirmasi nama"}
      </button>
      {error && (
        <span role="alert" className="text-sm text-[var(--red)]">
          {error}
        </span>
      )}
    </div>
  );
}

function ResultCard({
  exam,
  result,
  rosters,
  rank,
}: {
  exam: Exam;
  result: ResultItem;
  rosters: Roster[];
  rank: number;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useMutation({
    mutationFn: async () => await api.deleteResult({ id: result.id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["exam-detail", exam.id],
      });
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
    },
  });

  if (editing) {
    return (
      <ResultForm
        exam={exam}
        rosters={rosters}
        initial={result}
        onDone={() => setEditing(false)}
      />
    );
  }

  return (
    <article className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
      <div className="flex flex-wrap items-start gap-3">
        <span className="tnum font-display text-lg font-bold text-[var(--dim)]">
          #{rank}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="font-display text-lg leading-snug font-semibold text-[var(--text)]">
            {result.studentName}
          </h4>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--dim)]">
            {result.classLabel && <span>Kelas {result.classLabel}</span>}
            {result.room && <span>· Ruang {result.room}</span>}
            <StatusBadge status={result.status} />
            {result.studentId != null && (
              <span className="text-xs">· sesuai daftar rujukan</span>
            )}
          </p>
          <p className="tnum mt-1 text-sm text-[var(--text)]">
            PG benar {result.pgCorrect}/{exam.pgCount} ({result.pgScore} poin)
            {" · "}Esai {result.essayScore}
            {" · "}Mentah {result.rawTotal}/{result.rawMax}
            {result.gandaCount > 0 && (
              <span className="font-medium text-[#8a5a00] dark:text-[var(--amber)]">
                {" · "}
                {result.gandaCount} ganda
              </span>
            )}
            {result.kosongCount > 0 && (
              <span className="text-[var(--dim)]">
                {" · "}
                {result.kosongCount} kosong
              </span>
            )}
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-[var(--dim)]">Nilai akhir</div>
          <div className="tnum font-display text-4xl leading-none font-bold text-[var(--accent)]">
            {fmt(result.finalScore)}
          </div>
        </div>
      </div>

      {result.status === "menunggu" && (
        <div className="mt-3 rounded-lg bg-[color-mix(in_srgb,var(--amber)_12%,transparent)] px-3 py-2.5">
          <p className="mb-2 text-xs text-[var(--dim)]">
            Nama di atas hasil bacaan asisten dari tulisan tangan — cek ejaannya,
            koreksi bila perlu, lalu konfirmasi:
          </p>
          <ConfirmNameRow examId={exam.id} result={result} />
        </div>
      )}

      {open && (
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <AnswerGrid exam={exam} result={result} />
          {result.notes && (
            <p className="mt-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm whitespace-pre-line text-[var(--text)]">
              {result.notes}
            </p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm text-[var(--text)]"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? "Tutup rincian" : "Rincian jawaban"}
        </button>
        <button
          type="button"
          className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm text-[var(--text)]"
          onClick={() => setEditing(true)}
        >
          Ubah
        </button>
        {confirmDelete ? (
          <>
            <button
              type="button"
              className="rounded-full bg-[var(--red)] px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              disabled={del.isPending}
              onClick={() => del.mutate()}
            >
              Ya, hapus catatan ini
            </button>
            <button
              type="button"
              className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm text-[var(--text)]"
              onClick={() => setConfirmDelete(false)}
            >
              Batal
            </button>
          </>
        ) : (
          <button
            type="button"
            className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm text-[var(--red)]"
            onClick={() => setConfirmDelete(true)}
          >
            Hapus
          </button>
        )}
      </div>
    </article>
  );
}

function KeyEditor({
  exam,
  onDeleted,
}: {
  exam: Exam;
  onDeleted: () => void;
}) {
  const queryClient = useQueryClient();
  const [key, setKey] = useState<string[]>(exam.key);
  const [keyNotes, setKeyNotes] = useState(exam.keyNotes);
  const [templateStatus, setTemplateStatus] = useState(exam.templateStatus);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = useMutation({
    mutationFn: async () =>
      await api.updateExam({
        id: exam.id,
        key,
        keyNotes,
        templateStatus,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["exam-detail", exam.id],
      });
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
    },
    onError: (e) => setError(e.message),
  });
  const del = useMutation({
    mutationFn: async () => await api.deleteExam({ id: exam.id }),
    onSuccess: onDeleted,
  });
  const letters = LETTERS.slice(0, exam.optionCount);

  return (
    <section
      aria-label="Kunci dan bobot"
      className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
    >
      <h3 className="font-display text-lg font-semibold text-[var(--text)]">
        Kunci jawaban
      </h3>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Format ringkas kunci:{" "}
        <span className="tnum font-medium text-[var(--text)]">
          {key.map((k, i) => `${i + 1}${k}`).join(" ")}
        </span>
      </p>
      <div className="mt-3 grid gap-1.5 md:grid-cols-2 md:gap-x-6">
        {Array.from({ length: exam.pgCount }, (_, i) => (
          <div key={i} className="flex items-center gap-2 px-1 py-0.5">
            <span className="tnum w-7 text-right text-sm font-medium text-[var(--dim)]">
              {i + 1}
            </span>
            <div className="flex gap-1.5">
              {letters.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  aria-label={`Kunci soal ${i + 1} huruf ${letter}`}
                  aria-pressed={key[i] === letter}
                  className={`tnum h-8 w-8 rounded-full border text-sm font-semibold ${
                    key[i] === letter
                      ? "border-[var(--blue)] bg-[var(--blue)] text-white"
                      : "border-[var(--border)] text-[var(--dim)]"
                  }`}
                  onClick={() =>
                    setKey((prev) => {
                      const next = [...prev];
                      next[i] = letter;
                      return next;
                    })
                  }
                >
                  {letter}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <label className="mt-4 grid gap-1 text-sm text-[var(--dim)]">
        Catatan soal ambigu / perlu verifikasi
        <textarea
          {...FIELDS.updateExam.keyNotes}
          rows={3}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
          value={keyNotes}
          onChange={(e) => setKeyNotes(e.target.value)}
        />
      </label>
      <label className="mt-3 grid gap-1 text-sm text-[var(--dim)]">
        Status template scan
        <input
          {...FIELDS.updateExam.templateStatus}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
          value={templateStatus}
          onChange={(e) => setTemplateStatus(e.target.value)}
        />
      </label>

      {error && (
        <p role="alert" className="mt-3 text-sm text-[var(--red)]">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--accent-ink)] disabled:opacity-50"
          disabled={save.isPending}
          onClick={() => {
            setError("");
            save.mutate();
          }}
        >
          {save.isPending ? "Menyimpan…" : "Simpan kunci"}
        </button>
        <span className="text-xs text-[var(--dim)]">
          Mengubah kunci menghitung ulang semua nilai ujian ini.
        </span>
        <span className="ml-auto flex gap-2">
          {confirmDelete ? (
            <>
              <button
                type="button"
                className="rounded-full bg-[var(--red)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                disabled={del.isPending}
                onClick={() => del.mutate()}
              >
                Ya, hapus ujian + semua catatannya
              </button>
              <button
                type="button"
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm text-[var(--text)]"
                onClick={() => setConfirmDelete(false)}
              >
                Batal
              </button>
            </>
          ) : (
            <button
              type="button"
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm text-[var(--red)]"
              onClick={() => setConfirmDelete(true)}
            >
              Hapus ujian
            </button>
          )}
        </span>
      </div>
    </section>
  );
}

function ScoringPanel({ exam }: { exam: Exam }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [pgWeight, setPgWeight] = useState(exam.pgWeight);
  const [essayMax, setEssayMax] = useState(exam.essayMax);
  const [normalizeTo, setNormalizeTo] = useState(exam.normalizeTo);
  const [kkm, setKkm] = useState(exam.kkm);
  const [essayGuide, setEssayGuide] = useState(exam.essayGuide);
  const [error, setError] = useState("");

  const save = useMutation({
    mutationFn: async () =>
      await api.updateExam({
        id: exam.id,
        pgWeight,
        essayMax,
        normalizeTo,
        kkm,
        essayGuide,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["exam-detail", exam.id],
      });
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
      setEditing(false);
    },
    onError: (e) => setError(e.message),
  });

  const pgTotal = exam.pgCount * exam.pgWeight;
  const essayTotal = exam.essayCount * exam.essayMax;
  const rawMax = pgTotal + essayTotal;
  const noNormalization = rawMax === exam.normalizeTo;
  const inputCls =
    "tnum rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]";

  if (!editing) {
    return (
      <section
        aria-label="Penskoran ujian ini"
        className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-lg font-semibold text-[var(--text)]">
            Penskoran — bisa diatur per ujian
          </h3>
          <button
            type="button"
            className="ml-auto rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)]"
            onClick={() => {
              setPgWeight(exam.pgWeight);
              setEssayMax(exam.essayMax);
              setNormalizeTo(exam.normalizeTo);
              setKkm(exam.kkm);
              setEssayGuide(exam.essayGuide);
              setError("");
              setEditing(true);
            }}
          >
            Atur penskoran
          </button>
        </div>
        <div className="tnum mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
          {[
            {
              label: `PG ${exam.pgCount} soal × ${exam.pgWeight}`,
              value: String(pgTotal),
            },
            {
              label: `Esai ${exam.essayCount} soal × ${exam.essayMax}`,
              value: String(essayTotal),
            },
            { label: "Total mentah", value: String(rawMax) },
            { label: "Skala nilai akhir", value: String(exam.normalizeTo) },
            { label: "KKM / tuntas", value: String(exam.kkm) },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-lg bg-[var(--surface-alt)] px-2 py-2.5"
            >
              <div className="font-display text-2xl font-bold text-[var(--text)]">
                {s.value}
              </div>
              <div className="text-xs text-[var(--dim)]">{s.label}</div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">
          {noNormalization
            ? "Total mentah pas sama dengan skala akhir — tanpa normalisasi, nilai mentah langsung jadi nilai akhir."
            : `Nilai akhir = (skor mentah ÷ ${rawMax}) × ${exam.normalizeTo}.`}{" "}
          Skema ini khusus ujian ini ({exam.subject}); ujian mapel lain —
          misalnya Matematika — memakai penskorannya sendiri.
        </p>
      </section>
    );
  }

  const editRawMax =
    exam.pgCount * pgWeight + exam.essayCount * essayMax;

  return (
    <section
      aria-label="Atur penskoran ujian ini"
      className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
    >
      <h3 className="font-display text-lg font-semibold text-[var(--text)]">
        Atur penskoran — {exam.subject}
      </h3>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Jumlah soal PG ({exam.pgCount}) dan esai ({exam.essayCount}) mengikuti
        kunci ujian ini; yang diatur di sini bobot dan skalanya. Menyimpan
        akan menghitung ulang semua nilai yang sudah tercatat.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <span className="text-sm text-[var(--dim)]">Preset resmi:</span>
        <button
          type="button"
          className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm font-medium text-[var(--text)]"
          onClick={() => {
            setPgWeight(2);
            setEssayMax(6);
            setNormalizeTo(100);
          }}
        >
          Bahasa — PG × 2, esai × 6
        </button>
        <button
          type="button"
          className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm font-medium text-[var(--text)]"
          onClick={() => {
            setPgWeight(2);
            setEssayMax(8);
            setNormalizeTo(100);
          }}
        >
          Matematika (30 PG / 5 Esai) — PG × 2, esai × 8
        </button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="grid gap-1 text-sm text-[var(--dim)]">
          Bobot PG / soal
          <input
            {...FIELDS.updateExam.pgWeight}
            type="number"
            className={inputCls}
            value={pgWeight}
            onChange={(e) => setPgWeight(Number(e.target.value) || 0)}
          />
        </label>
        <label className="grid gap-1 text-sm text-[var(--dim)]">
          Esai maks / soal
          <input
            {...FIELDS.updateExam.essayMax}
            type="number"
            className={inputCls}
            value={essayMax}
            onChange={(e) => setEssayMax(Number(e.target.value) || 0)}
          />
        </label>
        <label className="grid gap-1 text-sm text-[var(--dim)]">
          Normalisasi ke
          <input
            {...FIELDS.updateExam.normalizeTo}
            type="number"
            className={inputCls}
            value={normalizeTo}
            onChange={(e) => setNormalizeTo(Number(e.target.value) || 0)}
          />
        </label>
        <label className="grid gap-1 text-sm text-[var(--dim)]">
          KKM / batas tuntas
          <input
            {...FIELDS.updateExam.kkm}
            type="number"
            className={inputCls}
            value={kkm}
            onChange={(e) => setKkm(Number(e.target.value) || 0)}
          />
        </label>
      </div>
      <p aria-live="polite" className="tnum mt-3 rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm text-[var(--text)]">
        Pratinjau: PG maks {exam.pgCount * pgWeight} + esai maks{" "}
        {exam.essayCount * essayMax} = mentah {editRawMax}
        {editRawMax === normalizeTo
          ? ` — pas ${normalizeTo}, tanpa normalisasi (mentah = nilai akhir).`
          : ` → nilai akhir = (mentah ÷ ${editRawMax}) × ${normalizeTo}.`}{" "}
        Tuntas mulai {kkm}.
      </p>
      <label className="mt-4 grid gap-1 text-sm text-[var(--dim)]">
        Pedoman penilaian &amp; rincian rubrik esai
        <textarea
          {...FIELDS.updateExam.essayGuide}
          rows={5}
          placeholder="Pecah poin esai per langkah di sini. Contoh untuk esai 8 poin (Matematika): diketahui/ditanya 1, rumus atau strategi 2, langkah hitung 3, hasil akhir 1, kesimpulan/satuan 1 — sesuaikan dengan rubrikmu."
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
          value={essayGuide}
          onChange={(e) => setEssayGuide(e.target.value)}
        />
      </label>
      <p className="mt-1 text-xs text-[var(--dim)]">
        Rincian per langkah ini yang dipakai saat memberi skor esai per nomor
        (0–{essayMax}) di formulir catatan koreksi.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[var(--red)]">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--accent-ink)] disabled:opacity-50"
          disabled={save.isPending}
          onClick={() => {
            setError("");
            save.mutate();
          }}
        >
          {save.isPending ? "Menyimpan…" : "Simpan penskoran"}
        </button>
        <button
          type="button"
          className="rounded-full border border-[var(--border)] px-4 py-2.5 text-[var(--text)]"
          onClick={() => setEditing(false)}
        >
          Batal
        </button>
      </div>
    </section>
  );
}

export function ExamView({
  examId,
  rosters,
  onBack,
  onDeleted,
}: {
  examId: number;
  rosters: Roster[];
  onBack: () => void;
  onDeleted: () => void;
}) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const detail = useQuery({
    queryKey: ["exam-detail", examId],
    queryFn: () => api.getExamDetail({ examId }),
  });
  const confirmBatch = useMutation({
    mutationFn: async (batch: number) =>
      await api.confirmBatch({ examId, batch }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["exam-detail", examId],
      });
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
    },
  });

  if (detail.isPending) {
    return <p className="py-10 text-center text-[var(--dim)]">Memuat papan koreksi…</p>;
  }
  if (detail.error || !detail.data) {
    return (
      <div className="py-10 text-center">
        <p className="text-[var(--red)]">
          Gagal memuat ujian. {detail.error?.message ?? ""}
        </p>
        <button
          type="button"
          className="mt-3 rounded-full border border-[var(--border)] px-4 py-2 text-[var(--text)]"
          onClick={onBack}
        >
          ← Kembali
        </button>
      </div>
    );
  }

  const { exam, results, stats } = detail.data;
  const lastBatch = stats.batches[stats.batches.length - 1];
  const defaultBatch = !lastBatch
    ? 1
    : lastBatch.count >= 10
      ? lastBatch.batch + 1
      : lastBatch.batch;

  return (
    <div className="grid gap-4">
      <div>
        <button
          type="button"
          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-sm text-[var(--text)]"
          onClick={onBack}
        >
          ← Semua ujian
        </button>
        <h2 className="font-display mt-3 text-2xl leading-tight font-bold text-[var(--text)]">
          {exam.title}
        </h2>
        <p className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-sm text-[var(--dim)]">
          <span className="rounded-full bg-[color-mix(in_srgb,var(--blue)_16%,transparent)] px-2.5 py-0.5 font-medium text-[var(--text)]">
            {exam.jenjang} · Kelas {exam.classLabel}
          </span>
          <span>
            {exam.pgCount} PG (opsi A–{LETTERS[exam.optionCount - 1]}) ·{" "}
            {exam.pgWeight} poin/soal · Esai {exam.essayCount} × maks{" "}
            {exam.essayMax} · Mentah{" "}
            {exam.pgCount * exam.pgWeight + exam.essayCount * exam.essayMax} →{" "}
            {exam.normalizeTo} · KKM {exam.kkm}
          </span>
        </p>
        {exam.templateStatus && (
          <p className="mt-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm text-[var(--text)]">
            {exam.templateStatus}
          </p>
        )}
        {exam.keyNotes && (
          <p className="mt-2 rounded-lg bg-[color-mix(in_srgb,var(--amber)_14%,transparent)] px-3 py-2 text-sm text-[var(--text)]">
            <strong>Catatan soal:</strong> {exam.keyNotes}
          </p>
        )}
      </div>

      <ScoringPanel exam={exam} />

      {/* Rekap */}
      <section
        aria-label="Rekap kelas"
        className="grid grid-cols-3 gap-2 sm:grid-cols-6"
      >
        {[
          { label: "Lembar tercatat", value: String(stats.count) },
          { label: "Terkonfirmasi", value: String(stats.confirmedCount) },
          { label: "Menunggu", value: String(stats.waitingCount) },
          {
            label: "Rata-rata",
            value: stats.average != null ? fmt(stats.average) : "—",
          },
          {
            label: "Tertinggi",
            value: stats.highest != null ? fmt(stats.highest) : "—",
          },
          {
            label: `Tuntas ≥${exam.kkm}`,
            value: `${stats.tuntasCount}${stats.count ? `/${stats.count}` : ""}`,
          },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-center shadow-sm"
          >
            <div className="tnum font-display text-2xl font-bold text-[var(--text)]">
              {s.value}
            </div>
            <div className="text-xs text-[var(--dim)]">{s.label}</div>
          </div>
        ))}
      </section>
      {stats.hardest.length > 0 && (
        <p className="text-sm text-[var(--dim)]">
          Soal paling banyak salah:{" "}
          {stats.hardest.map((h) => (
            <span
              key={h.question}
              className="tnum mx-0.5 rounded-full bg-[color-mix(in_srgb,var(--red)_12%,transparent)] px-2 py-0.5 font-medium text-[var(--text)]"
            >
              No. {h.question} ({h.wrong}×)
            </span>
          ))}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--accent-ink)]"
          onClick={() => setShowForm((v) => !v)}
        >
          {showForm ? "Tutup formulir" : "+ Catat hasil koreksi"}
        </button>
        <button
          type="button"
          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-[var(--text)]"
          onClick={() => setShowKey((v) => !v)}
          aria-expanded={showKey}
        >
          {showKey ? "Tutup kunci jawaban" : "Kunci jawaban"}
        </button>
      </div>

      {showForm && (
        <ResultForm
          exam={exam}
          rosters={rosters}
          defaultBatch={defaultBatch}
          onDone={() => setShowForm(false)}
        />
      )}
      {showKey && <KeyEditor exam={exam} onDeleted={onDeleted} />}

      {/* Per batch */}
      {stats.batches.length === 0 && (
        <p className="rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-8 text-center text-[var(--dim)]">
          Belum ada catatan koreksi untuk ujian ini. Unggah lembar ke asisten di
          chat (bertahap 5–10 lembar per batch), lalu catat hasilnya di sini.
        </p>
      )}
      {stats.batches.map((b) => {
        const batchResults = results.filter((r) => r.batch === b.batch);
        const waiting = batchResults.filter((r) => r.status === "menunggu");
        return (
          <section key={b.batch} aria-label={`Batch ${b.batch}`} className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <h3 className="font-display text-xl font-bold text-[var(--text)]">
                Batch {b.batch}
              </h3>
              <span className="text-sm text-[var(--dim)]">
                {b.count} lembar · {b.confirmedCount} terkonfirmasi
                {waiting.length > 0 && ` · ${waiting.length} menunggu`}
              </span>
              {waiting.length > 0 && (
                <button
                  type="button"
                  className="ml-auto rounded-full bg-[var(--green)] px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                  disabled={confirmBatch.isPending}
                  onClick={() => confirmBatch.mutate(b.batch)}
                >
                  Konfirmasi semua nama batch ini
                </button>
              )}
            </div>
            {waiting.length > 0 && (
              <p className="text-sm text-[var(--dim)]">
                Nama-nama di bawah ini hasil bacaan asisten dari tulisan tangan.
                Cek satu-satu (koreksi ejaan langsung di kotaknya bila perlu),
                atau konfirmasi semuanya sekaligus bila sudah yakin.
              </p>
            )}
            {batchResults.map((r, idx) => (
              <ResultCard
                key={r.id}
                exam={exam}
                result={r}
                rosters={rosters}
                rank={idx + 1}
              />
            ))}
          </section>
        );
      })}
    </div>
  );
}
