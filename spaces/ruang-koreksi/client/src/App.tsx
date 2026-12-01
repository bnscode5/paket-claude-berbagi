import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
SafeAreaTopScrim,
setFailureNoticeText,
} from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import { ExamView } from "./ExamView";
import { RosterView } from "./RosterView";
import { LETTERS, fmt, parseCompactAnswers, type ExamListItem } from "./lib";

setFailureNoticeText(
  () => "Ada gangguan saat menyimpan. Periksa koneksi, lalu coba lagi.",
);

const FIELDS = actionFields<typeof Actions>();

function ExamCard({
  exam,
  onOpen,
}: {
  exam: ExamListItem;
  onOpen: () => void;
}) {
  const rawMax = exam.pgCount * exam.pgWeight + exam.essayCount * exam.essayMax;
  return (
    <article className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl leading-snug font-bold text-[var(--text)]">
            {exam.title}
          </h3>
          <p className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-sm text-[var(--dim)]">
            <span className="rounded-full bg-[color-mix(in_srgb,var(--blue)_16%,transparent)] px-2.5 py-0.5 font-medium text-[var(--text)]">
              {exam.jenjang} · Kelas {exam.classLabel}
            </span>
            <span className="rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] px-2.5 py-0.5 font-medium text-[var(--text)]">
              {exam.subject}
            </span>
            <span>
              Penskoran: {exam.pgCount} PG A–{LETTERS[exam.optionCount - 1]}{" "}
              × {exam.pgWeight} poin · Esai {exam.essayCount} × {exam.essayMax}{" "}
              · Mentah {rawMax} → {exam.normalizeTo} · KKM {exam.kkm}
            </span>
          </p>
          <p className="tnum mt-2 text-sm text-[var(--text)]">
            {exam.resultCount > 0 ? (
              <>
                <strong>{exam.resultCount}</strong> lembar tercatat
                {exam.averageFinal != null && (
                  <>
                    {" "}· rata-rata{" "}
                    <strong>{fmt(exam.averageFinal)}</strong>
                  </>
                )}
              </>
            ) : (
              "Belum ada catatan koreksi"
            )}
          </p>
          {exam.templateStatus && (
            <p className="mt-1 text-xs text-[var(--dim)]">
              {exam.templateStatus}
            </p>
          )}
        </div>
        <button
          type="button"
          className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--accent-ink)]"
          onClick={onOpen}
        >
          Buka papan koreksi
        </button>
      </div>
    </article>
  );
}

function NewExamForm({ onCreated }: { onCreated: (id: number) => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [jenjang, setJenjang] = useState<"MTs" | "MA">("MTs");
  const [subject, setSubject] = useState("");
  const [classLabel, setClassLabel] = useState("");
  const [pgCount, setPgCount] = useState(35);
  const [optionCount, setOptionCount] = useState(4);
  const [keyText, setKeyText] = useState("");
  const [pgWeight, setPgWeight] = useState(2);
  const [essayCount, setEssayCount] = useState(5);
  const [essayMax, setEssayMax] = useState(3);
  const [normalizeTo, setNormalizeTo] = useState(100);
  const [kkm, setKkm] = useState(75);
  const [essayGuide, setEssayGuide] = useState("");
  const [error, setError] = useState("");

  const create = useMutation({
    mutationFn: async (key: string[]) =>
      await api.createExam({
        title: title.trim(),
        jenjang,
        subject: subject.trim(),
        classLabel: classLabel.trim(),
        pgCount,
        optionCount,
        key,
        pgWeight,
        essayCount,
        essayMax,
        normalizeTo,
        kkm,
        essayGuide: essayGuide.trim(),
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
      onCreated(res.id);
    },
    onError: (e) => setError(e.message),
  });

  function submit() {
    if (!title.trim() || !subject.trim() || !classLabel.trim()) {
      setError("Judul, mata pelajaran, dan kelas wajib diisi.");
      return;
    }
    const key = parseCompactAnswers(keyText, pgCount);
    if (
      !key ||
      key.some(
        (k) => k.length !== 1 || !LETTERS.slice(0, optionCount).includes(k),
      )
    ) {
      setError(
        `Kunci harus ${pgCount} huruf tunggal (A–${LETTERS[optionCount - 1]}), format "1C 2A 3B …" atau urutan huruf langsung.`,
      );
      return;
    }
    setError("");
    create.mutate(key);
  }

  const inputCls =
    "rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]";

  return (
    <section
      aria-label="Ujian baru"
      className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
    >
      <h3 className="font-display text-lg font-semibold text-[var(--text)]">
        Ujian baru
      </h3>
      <div className="mt-3 grid gap-3">
        <label className="grid gap-1 text-sm text-[var(--dim)]">
          Judul ujian
          <input
            {...FIELDS.createExam.title}
            placeholder="cth. SAS Ganjil 2026/2027 — Matematika Kelas VIII"
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-[var(--dim)]">Mapel cepat:</span>
          {["Matematika", "Bahasa Indonesia", "Biologi"].map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={subject === s}
              className={`rounded-full px-3.5 py-1.5 text-sm ${
                subject === s
                  ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]"
                  : "border border-[var(--border)] text-[var(--text)]"
              }`}
              onClick={() => setSubject(s)}
            >
              {s}
            </button>
          ))}
          <span className="text-xs text-[var(--dim)]">
            atau ketik mapel lain di kolom Mata pelajaran.
          </span>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Jenjang
            <select
              aria-label="Jenjang ujian"
              className={inputCls}
              value={jenjang}
              onChange={(e) => setJenjang(e.target.value as "MTs" | "MA")}
            >
              <option value="MTs">MTs</option>
              <option value="MA">MA</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Mata pelajaran
            <input
              {...FIELDS.createExam.subject}
              placeholder="cth. Matematika"
              className={inputCls}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Kelas
            <input
              {...FIELDS.createExam.classLabel}
              placeholder="cth. VIII"
              className={inputCls}
              value={classLabel}
              onChange={(e) => setClassLabel(e.target.value)}
            />
          </label>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-3">
          <h4 className="font-display text-base font-semibold text-[var(--text)]">
            Penskoran ujian ini — bisa diatur sendiri
          </h4>
          <p className="mt-1 text-sm text-[var(--dim)]">
            Skema di bawah contoh Bahasa Indonesia bukan kunci mati: tiap
            ujian punya penskorannya sendiri. Ujian Matematikamu nanti pakai
            angka yang kamu tentukan di sini — ubah preset atau isi manual,
            semua nilai yang sudah tercatat ikut dihitung ulang.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)]"
              onClick={() => {
                setPgCount(35);
                setPgWeight(2);
                setEssayCount(5);
                setEssayMax(6);
                setNormalizeTo(100);
              }}
            >
              Preset Bahasa (35 PG × 2 + 5 esai × 6 = 100)
            </button>
            <button
              type="button"
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)]"
              onClick={() => {
                setPgCount(30);
                setPgWeight(2);
                setEssayCount(5);
                setEssayMax(8);
                setNormalizeTo(100);
              }}
            >
              Preset Matematika (30 PG / 5 Esai)
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--dim)]">
            Kedua preset resmi pengguna sama-sama total tepat 100, tanpa
            normalisasi: Bahasa 35 PG × 2 = 70 + 5 esai × 6 = 30;
            Matematika 30 PG × 2 = 60 + 5 esai × 8 = 40 — nilai mentah
            langsung jadi nilai akhir. Preset hanya mengisi skema penskoran;
            soal dan kunci ujiannya tetap kamu buat sendiri.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Jumlah soal PG
            <input
              {...FIELDS.createExam.pgCount}
              type="number"
              className={`tnum ${inputCls}`}
              value={pgCount}
              onChange={(e) => setPgCount(Number(e.target.value) || 0)}
            />
          </label>
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Opsi per soal
            <select
              aria-label="Jumlah opsi per soal"
              className={inputCls}
              value={optionCount}
              onChange={(e) => setOptionCount(Number(e.target.value))}
            >
              <option value={4}>4 (A–D)</option>
              <option value={5}>5 (A–E)</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Normalisasi ke
            <input
              {...FIELDS.createExam.normalizeTo}
              type="number"
              className={`tnum ${inputCls}`}
              value={normalizeTo}
              onChange={(e) => setNormalizeTo(Number(e.target.value) || 0)}
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm text-[var(--dim)]">
          Kunci jawaban PG
          <textarea
            aria-label="Kunci jawaban PG"
            rows={3}
            placeholder="1C 2A 3B 4D … (atau urutan huruf langsung)"
            className={`tnum ${inputCls}`}
            value={keyText}
            onChange={(e) => setKeyText(e.target.value)}
          />
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Bobot PG / soal
            <input
              {...FIELDS.createExam.pgWeight}
              type="number"
              className={`tnum ${inputCls}`}
              value={pgWeight}
              onChange={(e) => setPgWeight(Number(e.target.value) || 0)}
            />
          </label>
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Jumlah esai
            <input
              {...FIELDS.createExam.essayCount}
              type="number"
              className={`tnum ${inputCls}`}
              value={essayCount}
              onChange={(e) => setEssayCount(Number(e.target.value) || 0)}
            />
          </label>
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Esai maks / soal
            <input
              {...FIELDS.createExam.essayMax}
              type="number"
              className={`tnum ${inputCls}`}
              value={essayMax}
              onChange={(e) => setEssayMax(Number(e.target.value) || 0)}
            />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            KKM / batas tuntas
            <input
              {...FIELDS.createExam.kkm}
              type="number"
              className={`tnum ${inputCls}`}
              value={kkm}
              onChange={(e) => setKkm(Number(e.target.value) || 0)}
            />
          </label>
          <div
            aria-live="polite"
            className="rounded-lg bg-[var(--surface-alt)] px-3 py-2 text-sm text-[var(--text)]"
          >
            <span className="tnum">
              PG maks {pgCount * pgWeight} ({pgCount} × {pgWeight}) · Esai
              maks {essayCount * essayMax} ({essayCount} × {essayMax}) ·
              Total mentah {pgCount * pgWeight + essayCount * essayMax}
            </span>
            {pgCount * pgWeight + essayCount * essayMax === normalizeTo ? (
              <span className="mt-0.5 block font-medium">
                Total mentah pas {normalizeTo} — tanpa normalisasi, nilai
                mentah = nilai akhir.
              </span>
            ) : (
              <span className="mt-0.5 block">
                Nilai akhir = (mentah ÷{" "}
                {pgCount * pgWeight + essayCount * essayMax}) × {normalizeTo}
                . Tuntas mulai {kkm}.
              </span>
            )}
          </div>
        </div>
        <label className="grid gap-1 text-sm text-[var(--dim)]">
          Pedoman penilaian &amp; rincian rubrik esai (opsional)
          <textarea
            {...FIELDS.createExam.essayGuide}
            rows={4}
            placeholder="Pecah poin esai per langkah di sini. Contoh untuk esai 8 poin: diketahui/ditanya 1, rumus atau strategi 2, langkah hitung 3, hasil akhir 1, kesimpulan/satuan 1 — sesuaikan dengan rubrikmu."
            className={inputCls}
            value={essayGuide}
            onChange={(e) => setEssayGuide(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-[var(--red)]">
            {error}
          </p>
        )}
        <div>
          <button
            type="button"
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--accent-ink)] disabled:opacity-50"
            disabled={create.isPending}
            onClick={submit}
          >
            {create.isPending ? "Membuat…" : "Buat ujian"}
          </button>
        </div>
      </div>
    </section>
  );
}

export function App() {
  const [tab, setTab] = useState<"ujian" | "siswa">("ujian");
  const [openExamId, setOpenExamId] = useState<number | null>(null);
  const [showNewExam, setShowNewExam] = useState(false);

  const examsQuery = useQuery({
    queryKey: ["exams"],
    queryFn: () => api.listExams({}),
  });
  const rostersQuery = useQuery({
    queryKey: ["rosters"],
    queryFn: () => api.listRosters({}),
  });
  const rosters = rostersQuery.data?.rosters ?? [];

  return (
    <div className="min-h-screen">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-10">
        <p className="font-display text-base text-[var(--dim)] italic">
          Buku catatan koreksi — per ujian, per batch, per siswa.
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          Scan dan pembacaan lembar tetap berjalan di chat bersama asisten.
          Ruang ini mencatat hasilnya: nama hasil bacaan tulisan tangan
          menunggu konfirmasimu dulu, baru nilainya final.
        </p>

        <div
          role="tablist"
          aria-label="Bagian ruang koreksi"
          className="mt-4 flex gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ujian"}
            className={`rounded-full px-5 py-2.5 font-medium ${
              tab === "ujian"
                ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
            }`}
            onClick={() => {
              setTab("ujian");
              setOpenExamId(null);
            }}
          >
            Ujian &amp; Koreksi
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "siswa"}
            className={`rounded-full px-5 py-2.5 font-medium ${
              tab === "siswa"
                ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
            }`}
            onClick={() => setTab("siswa")}
          >
            Daftar Siswa
          </button>
        </div>

        <div className="mt-4">
          {tab === "siswa" ? (
            <RosterView />
          ) : openExamId != null ? (
            <ExamView
              examId={openExamId}
              rosters={rosters}
              onBack={() => setOpenExamId(null)}
              onDeleted={() => setOpenExamId(null)}
            />
          ) : (
            <div className="grid gap-4">
              {examsQuery.isPending && (
                <p className="py-8 text-center text-[var(--dim)]">
                  Memuat daftar ujian…
                </p>
              )}
              {examsQuery.error && (
                <p className="py-8 text-center text-[var(--red)]">
                  Gagal memuat daftar ujian.
                </p>
              )}
              {examsQuery.data?.exams.map((exam) => (
                <ExamCard
                  key={exam.id}
                  exam={exam}
                  onOpen={() => setOpenExamId(exam.id)}
                />
              ))}
              <button
                type="button"
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 font-medium text-[var(--text)]"
                onClick={() => setShowNewExam((v) => !v)}
                aria-expanded={showNewExam}
              >
                {showNewExam ? "Tutup formulir ujian baru" : "+ Ujian baru"}
              </button>
              {showNewExam && (
                <NewExamForm
                  onCreated={(id) => {
                    setShowNewExam(false);
                    setOpenExamId(id);
                  }}
                />
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
