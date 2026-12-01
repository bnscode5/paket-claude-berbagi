import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, setFailureNoticeText } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import { api, type ApiRequest, type ApiResponse } from "./api";
import type { Actions } from "../../server/src/actions";

setFailureNoticeText((_error, message) => `Gagal menyimpan: ${message}`);

const FIELDS = actionFields<typeof Actions>();

type Board = ApiResponse<typeof api, "listBoard">;
type Task = Board["tasks"][number];
type ActivityItem = Board["activity"][number];
type Account = Board["accounts"][number];
type ModelOption = Board["models"][number];
type Workspace = Board["workspaces"][number];
type Candidate = Board["candidates"][number];
type PipelineOption = Board["pipelines"][number];
type CreateTaskArgs = ApiRequest<typeof api, "createTask">;
type FormatOption = Board["formats"][number];
type StyleOption = Board["styles"][number];
type TemplateOption = Board["templates"][number];

function shortDir(dir: string): string {
  return dir.replace("/home/pengguna", "~");
}

type TaskStatus = Task["status"];

const STATUS_META: Record<
  TaskStatus,
  { label: string; color: string; group: string }
> = {
  berjalan: { label: "RENDER", color: "var(--accent)", group: "Sedang berjalan" },
  antre: { label: "ANTRE", color: "var(--warn)", group: "Antrean" },
  selesai: { label: "SELESAI", color: "var(--success)", group: "Riwayat" },
  gagal: { label: "GAGAL", color: "var(--danger)", group: "Riwayat" },
};

const GROUP_ORDER = ["Sedang berjalan", "Antrean", "Riwayat"] as const;

// Warm editorial palette cycled across the example cards' thumbnail
// bands (decoration only — the card content stays the real template).
const TEMPLATE_THUMBS = [
  "#e4572e",
  "#4ea8de",
  "#e8a33d",
  "#6a994e",
  "#b5654a",
  "#5b7b9a",
  "#8a6fb8",
];

const FORMAT_LABELS: Record<string, string> = {
  vertikal: "9:16",
  horizontal: "16:9",
  persegi: "1:1",
};

const STYLE_LABELS: Record<string, string> = {
  "editorial-krem": "Editorial Krem",
  claymation: "Claymation",
  "flat-2d": "Flat 2D",
  "poster-lirik": "Poster Lirik",
  "promo-ui": "Promo UI",
  stickman: "Stickman",
  bebas: "Gaya bebas",
};

const PIPELINE_HINTS: Record<string, string> = {
  hyperframes:
    "Animasi HTML/CSS/GSAP yang dirender frame demi frame jadi MP4 — jalur yang lagi ramai dipakai di Antigravity.",
  remotion: "Komposisi video React yang dirender dengan Remotion.",
  manim: "Animasi Python Manim — pas untuk video matematika dan penjelasan konsep.",
  bebas: "Agen memilih jalur (HyperFrames / Remotion / Manim) yang paling cocok untuk instruksimu.",
};

const FORMAT_HINTS: Record<string, string> = {
  vertikal: "720×1280 — untuk reel, Shorts, dan TikTok.",
  horizontal: "1280×720 — untuk YouTube dan pemutaran di kelas.",
  persegi: "1080×1080 — untuk feed media sosial.",
};

const STYLE_HINTS: Record<string, string> = {
  "editorial-krem":
    "Latar krem bertitik halus, kartu putih membulat, aksen oranye-merah + biru muda, pil header per adegan — gaya referensi @hmdn_sy dari video Tangga ×8. Bukan neon.",
  claymation:
    "Satu tokoh tanah liat yang konsisten, digambar dulu lalu dianimasikan sebagai gambar datar dari kode.",
  "flat-2d":
    "Model flat2d_explainer yang terpasang di agy — bentuk datar bersih, satu gagasan per adegan.",
  "poster-lirik":
    "Model tipografi_lirik_poster — kata bertumpuk, kata hero berpasangan, header per bait (gaya BOOM CLAP).",
  "promo-ui":
    "Model promo_cadence — opener UI 2D datar, urutan fitur, penutup ajakan (gaya promo ProyekAnda).",
  stickman:
    "Skill directing-stickman-videos — B6 Meme Story untuk fakta unik, B2 Hand-Drawn untuk cerita.",
  bebas: "Agen memilih gaya visual yang paling cocok untuk instruksimu.",
};

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDuration(sec: number): string {
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m} mnt ${s} dtk` : `${s} dtk`;
}

function formatSize(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(0)} KB`;
  return `${bytes} B`;
}

function StatusChip({ status }: { status: TaskStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-widest"
      style={{ color: meta.color }}
    >
      <span
        aria-hidden
        className={`inline-block h-2 w-2 rounded-full ${status === "berjalan" ? "animate-pulse" : ""}`}
        style={{ backgroundColor: meta.color }}
      />
      {meta.label}
    </span>
  );
}

function SmallButton({
  children,
  onClick,
  disabled,
  danger,
  ariaLabel,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      disabled={disabled}
      className="rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-40"
      style={{
        borderColor: danger ? "var(--danger)" : "var(--border)",
        color: danger ? "var(--danger)" : "var(--text)",
        backgroundColor: "var(--surface)",
        minHeight: "36px",
      }}
    >
      {children}
    </button>
  );
}

function Switch({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className="relative h-7 w-12 shrink-0 rounded-full transition-colors"
      style={{
        backgroundColor: checked ? "var(--accent)" : "var(--border)",
        minHeight: "28px",
      }}
    >
      <span
        aria-hidden
        className="absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all"
        style={{ left: checked ? "22px" : "2px" }}
      />
    </button>
  );
}

function SectionTitle({
  children,
  right,
}: {
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)]">
        {children}
      </h2>
      {right}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Console                                                             */
/* ------------------------------------------------------------------ */

function ConsoleForm({
  workspaces,
  pipelines,
  formats,
  styles,
  templates,
  workspaceId,
  onWorkspaceChange,
}: {
  workspaces: Workspace[];
  pipelines: PipelineOption[];
  formats: FormatOption[];
  styles: StyleOption[];
  templates: TemplateOption[];
  workspaceId: number | null;
  onWorkspaceChange: (id: number | null) => void;
}) {
  const queryClient = useQueryClient();
  const [instruction, setInstruction] = useState("");
  const [pipeline, setPipeline] = useState<string>("hyperframes");
  const [format, setFormat] = useState<string>("vertikal");
  const [stylePreset, setStylePreset] = useState<string>("bebas");
  const [narration, setNarration] = useState(true);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [appliedDraft, setAppliedDraft] = useState<string | null>(null);
  const [planMode, setPlanMode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async (runNow: boolean) =>
      await api.createTask({
        instruction: instruction.trim(),
        pipeline: pipeline as CreateTaskArgs["pipeline"],
        narration,
        format: format as CreateTaskArgs["format"],
        stylePreset: stylePreset as CreateTaskArgs["stylePreset"],
        runNow,
        planMode,
        workspaceId,
      }),
    onSuccess: () => {
      setInstruction("");
      setTemplateId(null);
      setAppliedDraft(null);
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["board"] });
    },
  });

  // A template only pre-fills the form. The instruction draft is
  // written into the textarea only when it is empty or still holds the
  // previously applied template's draft — text the user typed by hand
  // is never overwritten.
  function applyTemplate(t: TemplateOption) {
    setTemplateId(t.id);
    setPipeline(t.pipeline);
    setFormat(t.format);
    setStylePreset(t.style_preset);
    setNarration(t.narration);
    if (instruction.trim() === "" || instruction === appliedDraft) {
      setInstruction(t.instruction_draft);
      setAppliedDraft(t.instruction_draft);
    }
    setError(null);
  }

  const selected = workspaces.find((w) => w.id === workspaceId);
  const noWorkspace = workspaces.length === 0;

  function submit(runNow: boolean) {
    if (!instruction.trim()) {
      setError("Tulis dulu instruksi videonya — misalnya adegan, gaya, dan durasinya.");
      return;
    }
    if (selected && selected.state !== "siap") {
      setError(
        `Proyek "${selected.name}" belum siap dipakai — foldernya masih dibuat atau gagal dibuat.`,
      );
      return;
    }
    setError(null);
    create.mutate(runNow);
  }

  return (
    <section
      aria-label="Konsol render"
      className="overflow-hidden rounded-[var(--radius)] border bg-[var(--surface)] shadow-[var(--shadow)]"
      style={{ borderColor: "var(--border)" }}
    >
      <div
        className="flex items-center gap-2 border-b px-5 py-3.5"
        style={{ borderColor: "var(--border)" }}
      >
        <span
          aria-hidden
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: "var(--accent)" }}
        />
        <span className="text-base font-extrabold tracking-tight text-[var(--text)]">
          Konsol Render
        </span>
        <span className="ml-auto text-[11px] font-medium" style={{ color: "var(--dim)" }}>
          agy → kode animasi → MP4 lokal
        </span>
      </div>

      <div className="p-5">
        {templates.length > 0 && (
          <fieldset>
            <legend
              className="text-[11px] font-bold tracking-widest"
              style={{ color: "var(--dim)" }}
            >
              MULAI DARI CONTOH YANG SUDAH TERBUKTI
            </legend>
            <div
              className="mt-2 grid gap-3 sm:grid-cols-2"
              role="radiogroup"
              aria-label="Contoh produksi yang sudah terbukti"
            >
              {templates.map((t, i) => {
                const active = templateId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={`Pakai contoh ${t.name}`}
                    onClick={() => applyTemplate(t)}
                    className="overflow-hidden rounded-2xl border text-left shadow-sm transition-all"
                    style={{
                      borderColor: active ? "var(--accent)" : "var(--border)",
                      backgroundColor: "var(--surface)",
                      boxShadow: active
                        ? "0 0 0 2px var(--accent)"
                        : undefined,
                      minHeight: "44px",
                    }}
                  >
                    <span
                      aria-hidden
                      className="flex h-14 items-end px-3 pb-1.5"
                      style={{
                        backgroundColor:
                          TEMPLATE_THUMBS[i % TEMPLATE_THUMBS.length],
                      }}
                    >
                      <span className="font-display text-3xl italic leading-none text-white/90">
                        {t.name.charAt(0)}
                      </span>
                    </span>
                    <span className="block px-3 py-2.5">
                      <span
                        className="block text-sm font-bold"
                        style={{
                          color: active ? "var(--accent-strong)" : "var(--text)",
                        }}
                      >
                        {t.name}
                      </span>
                      <span
                        className="mt-0.5 block text-xs leading-relaxed"
                        style={{ color: "var(--dim)" }}
                      >
                        {t.tagline}
                      </span>
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                          style={{
                            backgroundColor: "var(--accent-2-soft)",
                            color: "var(--accent-2-strong)",
                          }}
                        >
                          {FORMAT_LABELS[t.format] ?? t.format}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                          style={{
                            backgroundColor: "var(--accent-soft)",
                            color: "var(--accent-strong)",
                          }}
                        >
                          {STYLE_LABELS[t.style_preset] ?? t.style_preset}
                        </span>
                        {t.narration && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: "var(--surface-alt)",
                              color: "var(--dim)",
                            }}
                          >
                            Narasi
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs" style={{ color: "var(--dim)" }}>
              Memilih contoh mengisi jalur, format, gaya, narasi, dan draf
              instruksi — semuanya masih bisa kamu ubah sebelum render.
            </p>
          </fieldset>
        )}

        <label
          htmlFor="console-workspace"
          className="mt-5 block text-[11px] font-bold tracking-widest"
          style={{ color: "var(--dim)" }}
        >
          PROYEK VIDEO
        </label>
        <select
          id="console-workspace"
          aria-label="Pilih proyek video"
          value={workspaceId ?? ""}
          onChange={(e) =>
            onWorkspaceChange(e.target.value ? Number(e.target.value) : null)
          }
          className="mt-1.5 w-full rounded-full border bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)]"
          style={{ borderColor: "var(--border)", minHeight: "42px" }}
        >
          {noWorkspace && <option value="">Belum ada proyek — buat dulu di panel Proyek Video</option>}
          {workspaces.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
              {w.is_default ? " (bawaan)" : ""}
              {w.state !== "siap" ? ` — ${w.state}` : ""}
            </option>
          ))}
        </select>
        {selected && (
          <p className="mt-1.5 break-all font-mono text-[11px]" style={{ color: "var(--dim)" }}>
            {shortDir(selected.dir)} · lokal saja, tanpa GitHub
          </p>
        )}

        <fieldset className="mt-5">
          <legend
            className="text-[11px] font-bold tracking-widest"
            style={{ color: "var(--dim)" }}
          >
            JALUR RENDER
          </legend>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Jalur render">
            {pipelines.map((p) => {
              const active = pipeline === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={`Jalur render ${p.label}`}
                  onClick={() => setPipeline(p.id)}
                  className="rounded-full border px-4 py-2 text-xs font-bold transition-colors"
                  style={{
                    borderColor: active ? "var(--accent)" : "transparent",
                    color: active ? "#ffffff" : "var(--text)",
                    backgroundColor: active
                      ? "var(--accent)"
                      : "var(--surface-alt)",
                    minHeight: "40px",
                  }}
                >
                  {p.label.replace(" (agen memilih)", "")}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs" style={{ color: "var(--dim)" }}>
            {PIPELINE_HINTS[pipeline] ?? ""}
          </p>
        </fieldset>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <fieldset>
            <legend
              className="text-[11px] font-bold tracking-widest"
              style={{ color: "var(--dim)" }}
            >
              FORMAT
            </legend>
            <div
              className="mt-2 flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Format video"
            >
              {formats.map((f) => {
                const active = format === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={`Format ${f.label}`}
                    onClick={() => setFormat(f.id)}
                    className="rounded-full border px-4 py-2 text-xs font-bold transition-colors"
                    style={{
                      borderColor: active ? "var(--accent-2)" : "transparent",
                      color: active ? "#ffffff" : "var(--text)",
                      backgroundColor: active
                        ? "var(--accent-2)"
                        : "var(--surface-alt)",
                      minHeight: "40px",
                    }}
                  >
                    {f.label.replace("Vertikal ", "").replace("Horizontal ", "").replace("Persegi ", "")}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs" style={{ color: "var(--dim)" }}>
              {FORMAT_HINTS[format] ?? ""}
            </p>
          </fieldset>

          <div>
            <label
              htmlFor="console-style"
              className="block text-[11px] font-bold tracking-widest"
              style={{ color: "var(--dim)" }}
            >
              GAYA VISUAL
            </label>
            <select
              id="console-style"
              aria-label="Gaya visual"
              value={stylePreset}
              onChange={(e) => setStylePreset(e.target.value)}
              className="mt-2 w-full rounded-full border bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)]"
              style={{ borderColor: "var(--border)", minHeight: "42px" }}
            >
              {styles.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs" style={{ color: "var(--dim)" }}>
              {STYLE_HINTS[stylePreset] ?? ""}
            </p>
          </div>
        </div>

        <label
          htmlFor="console-instruction"
          className="mt-5 block text-[11px] font-bold tracking-widest"
          style={{ color: "var(--dim)" }}
        >
          INSTRUKSI VIDEO
        </label>
        <textarea
          id="console-instruction"
          {...FIELDS.createTask.instruction}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          rows={5}
          placeholder="Pilih contoh di atas untuk draf siap ubah, atau tulis sendiri: adegan, isi, dan durasinya. Bagian dalam [kurung siku] pada draf contoh tinggal kamu ganti."
          className="mt-1.5 w-full rounded-2xl border bg-[var(--surface)] px-4 py-3 font-mono text-sm leading-relaxed text-[var(--text)]"
          style={{ borderColor: "var(--border)" }}
        />

        <div className="mt-4 flex items-start gap-3 text-sm text-[var(--text)]">
          <Switch
            checked={narration}
            onChange={setNarration}
            ariaLabel="Pakai narasi suara"
          />
          <span
            className="cursor-pointer leading-relaxed"
            onClick={() => setNarration(!narration)}
          >
            Pakai narasi suara — naskah Bahasa Indonesia dibacakan suara
            Considerate Bell lewat TTS, dengan teks/subtitle mengikuti
            narasi. Matikan untuk video teks saja (mis. video lirik).
          </span>
        </div>

        <div className="mt-3 flex items-start gap-3 text-sm text-[var(--text)]">
          <Switch
            checked={planMode}
            onChange={setPlanMode}
            ariaLabel="Mode storyboard dulu"
          />
          <span
            className="cursor-pointer leading-relaxed"
            onClick={() => setPlanMode(!planMode)}
          >
            Storyboard dulu — agen menyusun rencana adegan dan menunggu
            persetujuanmu sebelum render dimulai.
          </span>
        </div>

        {error && (
          <p className="mt-3 text-sm" style={{ color: "var(--danger)" }} role="alert">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            aria-label={planMode ? "Susun storyboard" : "Jalankan render sekarang"}
            onClick={() => submit(true)}
            disabled={create.isPending || noWorkspace}
            className="rounded-full px-6 py-2 text-sm font-bold text-white shadow transition-opacity disabled:opacity-40"
            style={{ backgroundColor: "var(--accent)", minHeight: "44px" }}
          >
            {planMode ? "Susun storyboard" : "▶ Render sekarang"}
          </button>
          <button
            type="button"
            aria-label="Antrekan render"
            onClick={() => submit(false)}
            disabled={create.isPending || noWorkspace}
            className="rounded-full border px-5 py-2 text-sm font-semibold transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-40"
            style={{
              borderColor: "var(--border)",
              color: "var(--text)",
              backgroundColor: "var(--surface)",
              minHeight: "44px",
            }}
          >
            Antrekan saja
          </button>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Status strip                                                        */
/* ------------------------------------------------------------------ */

function StatusStrip({
  cli,
  account,
  models,
  workspace,
  runningCount,
  queuedCount,
}: {
  cli: Board["cli"];
  account: Account | undefined;
  models: ModelOption[];
  workspace: Workspace | undefined;
  runningCount: number;
  queuedCount: number;
}) {
  const modelLabel =
    models.find((m) => m.id === account?.model)?.label ?? account?.model;
  return (
    <section
      aria-label="Status Antigravity"
      className="overflow-hidden rounded-[var(--radius)] border bg-[var(--surface)] shadow-[var(--shadow)]"
      style={{ borderColor: "var(--border)" }}
    >
      <div
        className="flex items-center gap-2 border-b px-5 py-3.5"
        style={{ borderColor: "var(--border)" }}
      >
        <span
          aria-hidden
          className="inline-block h-2.5 w-2.5 rounded-full animate-pulse"
          style={{ backgroundColor: "var(--success)" }}
        />
        <span className="text-base font-extrabold tracking-tight text-[var(--text)]">
          Status{" "}
          <span className="font-display font-semibold italic">Antigravity</span>
        </span>
        <span className="ml-auto text-[11px] font-medium" style={{ color: "var(--dim)" }}>
          CLI v{cli.version}
        </span>
      </div>
      <dl className="grid gap-3 p-5 text-xs leading-relaxed">
        <div>
          <dt style={{ color: "var(--dim)" }}>AKUN AKTIF</dt>
          <dd className="mt-0.5 break-all text-sm text-[var(--text)]">
            {account ? account.email : "Belum tercatat"}
          </dd>
          {account?.plan && (
            <dd style={{ color: "var(--dim)" }}>{account.plan}</dd>
          )}
        </div>
        <div>
          <dt style={{ color: "var(--dim)" }}>MODEL</dt>
          <dd className="mt-0.5 text-sm text-[var(--text)]">
            {modelLabel ?? "Bawaan CLI"}
          </dd>
        </div>
        <div>
          <dt style={{ color: "var(--dim)" }}>SKILL VIDEO DI AGY</dt>
          <dd className="mt-0.5 text-sm leading-relaxed text-[var(--text)]">
            HyperFrames · Remotion · Manim + model produksi
          </dd>
          <dd style={{ color: "var(--dim)" }}>
            flat2d_explainer, tipografi_lirik_poster, promo_cadence,
            anything2explainer, stickman, muse_video_director —
            terpasang global, agen membacanya sebelum produksi.
          </dd>
        </div>
        <div>
          <dt style={{ color: "var(--dim)" }}>PROYEK TERPILIH</dt>
          <dd className="mt-0.5 text-sm text-[var(--text)]">
            {workspace ? workspace.name : "—"}
          </dd>
          {workspace && (
            <dd className="break-all" style={{ color: "var(--dim)" }}>
              {shortDir(workspace.dir)}
            </dd>
          )}
        </div>
        <div>
          <dt style={{ color: "var(--dim)" }}>PAPAN RENDER</dt>
          <dd className="mt-0.5 text-sm text-[var(--text)]">
            {runningCount} berjalan · {queuedCount} antre
          </dd>
        </div>
        <p style={{ color: "var(--dim)" }}>{cli.verified_note}.</p>
      </dl>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Render task card                                                    */
/* ------------------------------------------------------------------ */

function TaskCard({
  task,
  workspace,
}: {
  task: Task;
  workspace: Workspace | undefined;
}) {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["board"] });
  const [editingPlan, setEditingPlan] = useState(false);
  const [planDraft, setPlanDraft] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const run = useMutation({
    mutationFn: async () => await api.runTask({ id: task.id }),
    onSuccess: invalidate,
  });
  const approve = useMutation({
    mutationFn: async () =>
      await api.approvePlan({
        id: task.id,
        plan: editingPlan ? planDraft : null,
      }),
    onSuccess: () => {
      setEditingPlan(false);
      invalidate();
    },
  });
  const reject = useMutation({
    mutationFn: async () => await api.rejectPlan({ id: task.id }),
    onSuccess: invalidate,
  });
  const setStatus = useMutation({
    mutationFn: async (status: "antre" | "selesai" | "gagal") =>
      await api.setTaskStatus({ id: task.id, status }),
    onSuccess: invalidate,
  });
  const del = useMutation({
    mutationFn: async () => await api.deleteTask({ id: task.id }),
    onSuccess: invalidate,
  });

  const busy =
    run.isPending ||
    approve.isPending ||
    reject.isPending ||
    setStatus.isPending ||
    del.isPending;

  const pipelineLabel =
    task.pipeline === "bebas"
      ? "Bebas"
      : task.pipeline === "hyperframes"
        ? "HyperFrames"
        : task.pipeline === "remotion"
          ? "Remotion"
          : "Manim";

  const previewLive =
    workspace?.preview_state === "jalan" && workspace.preview_url != null;
  const videoSrc =
    previewLive && task.output_rel_path
      ? `${workspace.preview_url}/${task.output_rel_path}`
      : null;

  return (
    <article
      className="rounded-[var(--radius)] border bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
      style={{ borderColor: "var(--border)" }}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <StatusChip status={task.status} />
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
          style={{
            backgroundColor: "var(--accent-soft)",
            color: "var(--accent-strong)",
          }}
        >
          {pipelineLabel}
        </span>
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
          style={{
            backgroundColor: "var(--accent-2-soft)",
            color: "var(--accent-2-strong)",
          }}
        >
          {FORMAT_LABELS[task.format] ?? task.format}
          {" · "}
          {STYLE_LABELS[task.style_preset] ?? task.style_preset}
          {task.narration ? " · Narasi" : " · Tanpa narasi"}
        </span>
        <span className="font-mono text-[11px]" style={{ color: "var(--dim)" }}>
          #{task.id} · {formatTime(task.created_at)}
          {task.workspace_name ? ` · ${task.workspace_name}` : ""}
        </span>
      </div>

      <p className="mt-2.5 whitespace-pre-wrap text-[15px] leading-relaxed text-[var(--text)]">
        {task.instruction}
      </p>

      {task.status === "berjalan" && (
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full"
          style={{ backgroundColor: "var(--surface-alt)" }}
          role="progressbar"
          aria-label="Render sedang berjalan"
        >
          <div
            className="progress-bar-indeterminate h-full w-2/5 rounded-full"
            style={{
              backgroundImage:
                "linear-gradient(90deg, var(--accent), #f08a5d)",
            }}
          />
        </div>
      )}

      {task.plan_state === "menyusun" && (
        <p className="mt-3 font-mono text-xs" style={{ color: "var(--warn)" }}>
          Agen sedang menyusun storyboard… belum ada yang dirender.
        </p>
      )}

      {task.plan != null && task.plan_state !== "menyusun" && (
        <div
          className="mt-3 rounded-xl border p-3"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-alt)" }}
        >
          <p
            className="font-mono text-[11px] font-bold tracking-widest"
            style={{ color: "var(--dim)" }}
          >
            {task.plan_state === "menunggu"
              ? "STORYBOARD — MENUNGGU PERSETUJUANMU"
              : task.plan_state === "disetujui"
                ? "STORYBOARD — SUDAH DISETUJUI"
                : "STORYBOARD"}
          </p>
          {editingPlan ? (
            <textarea
              {...FIELDS.approvePlan.plan}
              aria-label="Koreksi storyboard"
              value={planDraft}
              onChange={(e) => setPlanDraft(e.target.value)}
              rows={10}
              className="mt-2 w-full rounded-xl border bg-transparent px-3 py-2 font-mono text-xs leading-relaxed text-[var(--text)]"
              style={{ borderColor: "var(--border)" }}
            />
          ) : (
            <p className="mt-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-[var(--text)]">
              {task.plan}
            </p>
          )}
          {task.plan_state === "menunggu" && (
            <div className="mt-3 flex flex-wrap gap-2">
              <SmallButton
                ariaLabel="Setujui storyboard dan mulai render"
                onClick={() => approve.mutate()}
                disabled={busy || (editingPlan && !planDraft.trim())}
              >
                {editingPlan ? "Setujui koreksi & render" : "Setujui & render"}
              </SmallButton>
              {!editingPlan && (
                <SmallButton
                  ariaLabel="Koreksi storyboard"
                  onClick={() => {
                    setPlanDraft(task.plan ?? "");
                    setEditingPlan(true);
                  }}
                  disabled={busy}
                >
                  Koreksi
                </SmallButton>
              )}
              {editingPlan && (
                <SmallButton
                  ariaLabel="Batalkan koreksi storyboard"
                  onClick={() => setEditingPlan(false)}
                  disabled={busy}
                >
                  Batal koreksi
                </SmallButton>
              )}
              <SmallButton
                ariaLabel="Tolak storyboard"
                onClick={() => reject.mutate()}
                disabled={busy}
                danger
              >
                Tolak
              </SmallButton>
            </div>
          )}
        </div>
      )}

      {task.status === "selesai" && task.output_rel_path && (
        <div className="mt-3">
          {videoSrc ? (
            <video
              controls
              preload="metadata"
              src={videoSrc}
              poster={task.poster_url ?? undefined}
              className="w-full rounded-2xl bg-black"
              style={{ maxHeight: "420px" }}
              aria-label={`Pratinjau video render ${task.id}`}
            />
          ) : task.poster_url ? (
            <img
              src={task.poster_url}
              alt={`Cuplikan frame dari video render #${task.id}`}
              className="w-full rounded-2xl object-cover"
              style={{ maxHeight: "320px" }}
              loading="lazy"
            />
          ) : null}
          <p className="mt-2 font-mono text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
            {task.duration_sec != null && <>{formatDuration(task.duration_sec)} · </>}
            {task.width != null && task.height != null && (
              <>{task.width}×{task.height} · </>
            )}
            {task.size_bytes != null && <>{formatSize(task.size_bytes)} · </>}
            <span className="break-all">{task.output_path ? shortDir(task.output_path) : task.output_rel_path}</span>
          </p>
          {!videoSrc && (
            <p className="mt-1 text-xs" style={{ color: "var(--dim)" }}>
              {workspace
                ? "Nyalakan server pratinjau proyek ini di panel Proyek Video untuk memutar videonya di sini."
                : "Proyek video untuk render ini sudah tidak terdaftar, jadi pratinjau putar tidak tersedia."}
            </p>
          )}
        </div>
      )}

      {task.result && (
        <div
          className="mt-3 border-t pt-3"
          style={{ borderColor: "var(--border)" }}
        >
          <p
            className="font-mono text-[11px] font-bold tracking-widest"
            style={{ color: "var(--dim)" }}
          >
            {task.status === "gagal" ? "CATATAN KEGAGALAN" : "LAPORAN AGEN"}
          </p>
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text)]">
            {task.result}
          </p>
          {task.finished_at && (
            <p className="mt-1.5 font-mono text-[11px]" style={{ color: "var(--dim)" }}>
              Selesai {formatTime(task.finished_at)}
            </p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {(task.status === "antre" || task.status === "gagal") &&
          task.plan_state !== "menyusun" &&
          task.plan_state !== "menunggu" && (
            <SmallButton
              ariaLabel={`Jalankan render ${task.id}`}
              onClick={() => run.mutate()}
              disabled={busy}
            >
              {task.status === "gagal" ? "Render ulang" : "Jalankan"}
            </SmallButton>
          )}
        {task.status === "antre" && (
          <SmallButton
            ariaLabel={`Tandai render ${task.id} gagal`}
            onClick={() => setStatus.mutate("gagal")}
            disabled={busy}
          >
            Batalkan
          </SmallButton>
        )}
        {task.status === "gagal" && (
          <SmallButton
            ariaLabel={`Kembalikan render ${task.id} ke antrean`}
            onClick={() => setStatus.mutate("antre")}
            disabled={busy}
          >
            Ke antrean
          </SmallButton>
        )}
        {confirmDelete ? (
          <>
            <SmallButton
              ariaLabel={`Konfirmasi hapus render ${task.id}`}
              onClick={() => del.mutate()}
              disabled={busy}
              danger
            >
              Ya, hapus
            </SmallButton>
            <SmallButton
              ariaLabel="Batalkan penghapusan"
              onClick={() => setConfirmDelete(false)}
              disabled={busy}
            >
              Urungkan
            </SmallButton>
          </>
        ) : (
          <SmallButton
            ariaLabel={`Hapus render ${task.id}`}
            onClick={() => setConfirmDelete(true)}
            disabled={busy || task.status === "berjalan"}
            danger
          >
            Hapus
          </SmallButton>
        )}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Preview panel                                                       */
/* ------------------------------------------------------------------ */

function PreviewPanel({
  tasks,
  workspaces,
}: {
  tasks: Task[];
  workspaces: Workspace[];
}) {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["board"] });
  const start = useMutation({
    mutationFn: async (workspaceId: number) =>
      await api.startPreview({ workspaceId }),
    onSuccess: invalidate,
  });
  const stop = useMutation({
    mutationFn: async (workspaceId: number) =>
      await api.stopPreview({ workspaceId }),
    onSuccess: invalidate,
  });

  const finished = tasks.filter(
    (t) => t.status === "selesai" && t.output_rel_path != null,
  );
  const wsById = new Map(workspaces.map((w) => [w.id, w] as const));
  const withPreview = workspaces.filter(
    (w) => w.preview_state !== "mati" || finished.some((t) => t.workspace_id === w.id),
  );

  return (
    <section aria-label="Pratinjau hasil render">
      <SectionTitle
        right={
          <span className="font-mono text-xs" style={{ color: "var(--dim)" }}>
            {finished.length} video jadi
          </span>
        }
      >
        Pratinjau Hasil{" "}
        <span className="font-display font-semibold italic">Render</span>
      </SectionTitle>

      {finished.length === 0 && (
        <div
          className="mt-3 rounded-[var(--radius)] border border-dashed bg-[var(--surface)] p-6 text-center"
          style={{ borderColor: "var(--border)" }}
        >
          <p className="text-base text-[var(--text)]">Belum ada video yang jadi.</p>
          <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
            Begitu render pertamamu selesai, MP4-nya muncul di sini lengkap
            dengan poster frame, durasi, dan resolusinya — siap diputar
            setelah server pratinjau proyeknya dinyalakan.
          </p>
        </div>
      )}

      {withPreview.map((ws) => {
        const wsTasks = finished.filter((t) => t.workspace_id === ws.id);
        const live = ws.preview_state === "jalan" && ws.preview_url != null;
        return (
          <div
            key={ws.id}
            className="mt-3 rounded-[var(--radius)] border bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
            style={{ borderColor: "var(--border)" }}
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h3 className="text-base font-bold text-[var(--text)]">{ws.name}</h3>
              <span
                className="font-mono text-[11px] font-bold tracking-widest"
                style={{
                  color:
                    ws.preview_state === "jalan"
                      ? "var(--success)"
                      : ws.preview_state === "gagal"
                        ? "var(--danger)"
                        : "var(--dim)",
                }}
              >
                {ws.preview_state === "jalan"
                  ? `PRATINJAU NYALA · ${ws.preview_url ?? ""}`
                  : ws.preview_state === "menyala"
                    ? "MENYALAKAN…"
                    : ws.preview_state === "menghentikan"
                      ? "MEMATIKAN…"
                      : ws.preview_state === "gagal"
                        ? "PRATINJAU GAGAL"
                        : "PRATINJAU MATI"}
              </span>
              <span className="ml-auto flex gap-2">
                {(ws.preview_state === "mati" || ws.preview_state === "gagal") && (
                  <SmallButton
                    ariaLabel={`Nyalakan pratinjau proyek ${ws.name}`}
                    onClick={() => start.mutate(ws.id)}
                    disabled={start.isPending || stop.isPending}
                  >
                    Nyalakan pratinjau
                  </SmallButton>
                )}
                {ws.preview_state === "jalan" && (
                  <SmallButton
                    ariaLabel={`Matikan pratinjau proyek ${ws.name}`}
                    onClick={() => stop.mutate(ws.id)}
                    disabled={start.isPending || stop.isPending}
                  >
                    Matikan
                  </SmallButton>
                )}
              </span>
            </div>
            {ws.preview_note && ws.preview_state !== "jalan" && (
              <p className="mt-1.5 text-xs" style={{ color: "var(--dim)" }}>
                {ws.preview_note}
              </p>
            )}
            {wsTasks.length > 0 ? (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {wsTasks.map((t) => (
                  <figure key={t.id}>
                    {live ? (
                      <video
                        controls
                        preload="metadata"
                        src={`${ws.preview_url}/${t.output_rel_path}`}
                        poster={t.poster_url ?? undefined}
                        className="w-full rounded-2xl bg-black"
                        style={{ maxHeight: "300px" }}
                        aria-label={`Putar video render ${t.id}`}
                      />
                    ) : t.poster_url ? (
                      <div className="relative overflow-hidden rounded-2xl bg-black">
                        <img
                          src={t.poster_url}
                          alt={`Cuplikan frame dari video render #${t.id}`}
                          className="w-full object-cover"
                          style={{ maxHeight: "220px" }}
                          loading="lazy"
                        />
                        <span
                          aria-hidden
                          className="absolute inset-0 flex items-center justify-center"
                        >
                          <span
                            className="flex h-12 w-12 items-center justify-center rounded-full shadow-lg"
                            style={{ backgroundColor: "var(--accent-2)" }}
                          >
                            <svg
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="#ffffff"
                              aria-hidden
                            >
                              <path d="M8 5.5v13l11-6.5z" />
                            </svg>
                          </span>
                        </span>
                      </div>
                    ) : (
                      <div
                        className="flex h-32 items-center justify-center rounded-2xl border font-mono text-xs"
                        style={{ borderColor: "var(--border)", color: "var(--dim)" }}
                      >
                        poster belum tersedia
                      </div>
                    )}
                    <figcaption className="mt-1.5 font-mono text-[11px] leading-relaxed" style={{ color: "var(--dim)" }}>
                      #{t.id} · {t.instruction.slice(0, 60)}
                      {t.instruction.length > 60 ? "…" : ""}
                      {t.duration_sec != null && <> · {formatDuration(t.duration_sec)}</>}
                      {t.width != null && t.height != null && (
                        <> · {t.width}×{t.height}</>
                      )}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm" style={{ color: "var(--dim)" }}>
                Belum ada video jadi di proyek ini.
              </p>
            )}
          </div>
        );
      })}

      {finished.some((t) => t.workspace_id == null || !wsById.has(t.workspace_id)) && (
        <p className="mt-3 text-xs" style={{ color: "var(--dim)" }}>
          Sebagian render jadi berasal dari proyek yang sudah tidak
          terdaftar — berkas MP4-nya tetap ada di folder proyek lamanya
          (lihat path di kartu tugasnya).
        </p>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Video workspaces panel                                              */
/* ------------------------------------------------------------------ */

function WorkspaceCard({
  workspace,
  selected,
  onSelect,
}: {
  workspace: Workspace;
  selected: boolean;
  onSelect: () => void;
}) {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["board"] });
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(workspace.name);
  const [description, setDescription] = useState(workspace.description);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const update = useMutation({
    mutationFn: async () =>
      await api.updateWorkspace({
        id: workspace.id,
        name: name.trim(),
        description: description.trim(),
      }),
    onSuccess: () => {
      setEditing(false);
      invalidate();
    },
  });
  const makeDefault = useMutation({
    mutationFn: async () =>
      await api.setDefaultWorkspace({ id: workspace.id }),
    onSuccess: invalidate,
  });
  const del = useMutation({
    mutationFn: async () => await api.deleteWorkspace({ id: workspace.id }),
    onSuccess: invalidate,
  });
  const busy = update.isPending || makeDefault.isPending || del.isPending;

  const stateLabel =
    workspace.state === "siap"
      ? "SIAP"
      : workspace.state === "membuat"
        ? "DIBUAT…"
        : "GAGAL";

  return (
    <article
      className="rounded-[var(--radius)] border bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
      style={{
        borderColor: selected ? "var(--accent)" : "var(--border)",
      }}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h3 className="text-base font-bold text-[var(--text)]">{workspace.name}</h3>
        <span
          className="font-mono text-[11px] font-bold tracking-widest"
          style={{
            color:
              workspace.state === "siap"
                ? "var(--success)"
                : workspace.state === "gagal"
                  ? "var(--danger)"
                  : "var(--warn)",
          }}
        >
          {stateLabel}
        </span>
        {workspace.is_default && (
          <span
            className="rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold"
            style={{ borderColor: "var(--border)", color: "var(--dim)" }}
          >
            Bawaan
          </span>
        )}
        <span
          className="rounded border px-1.5 py-0.5 font-mono text-[11px]"
          style={{ borderColor: "var(--border)", color: "var(--dim)" }}
        >
          Lokal saja
        </span>
      </div>

      <p className="mt-1.5 break-all font-mono text-xs" style={{ color: "var(--dim)" }}>
        {shortDir(workspace.dir)}
      </p>
      {workspace.description && (
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">
          {workspace.description}
        </p>
      )}
      {workspace.status_note && (
        <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
          {workspace.status_note}
        </p>
      )}

      {editing ? (
        <form
          className="mt-3 grid gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (name.trim()) update.mutate();
          }}
        >
          <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
            Nama proyek
            <input
              {...FIELDS.updateWorkspace.name}
              aria-label="Nama proyek"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
              style={{ borderColor: "var(--border)" }}
            />
          </label>
          <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
            Keterangan
            <input
              {...FIELDS.updateWorkspace.description}
              aria-label="Keterangan proyek"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
              style={{ borderColor: "var(--border)" }}
            />
          </label>
          <div className="flex gap-2">
            <SmallButton
              ariaLabel="Simpan perubahan proyek"
              onClick={() => {
                if (name.trim()) update.mutate();
              }}
              disabled={busy || !name.trim()}
            >
              Simpan
            </SmallButton>
            <SmallButton
              ariaLabel="Batalkan pengeditan proyek"
              onClick={() => {
                setEditing(false);
                setName(workspace.name);
                setDescription(workspace.description);
              }}
              disabled={busy}
            >
              Batal
            </SmallButton>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <SmallButton
            ariaLabel={`Pakai proyek ${workspace.name} di konsol`}
            onClick={onSelect}
            disabled={selected}
          >
            {selected ? "Dipakai di konsol" : "Pakai di konsol"}
          </SmallButton>
          {!workspace.is_default && workspace.state === "siap" && (
            <SmallButton
              ariaLabel={`Jadikan ${workspace.name} proyek bawaan`}
              onClick={() => makeDefault.mutate()}
              disabled={busy}
            >
              Jadikan bawaan
            </SmallButton>
          )}
          <SmallButton
            ariaLabel={`Ubah proyek ${workspace.name}`}
            onClick={() => setEditing(true)}
            disabled={busy}
          >
            Ubah
          </SmallButton>
          {confirmDelete ? (
            <>
              <SmallButton
                ariaLabel={`Konfirmasi hapus proyek ${workspace.name} dari daftar`}
                onClick={() => del.mutate()}
                disabled={busy}
                danger
              >
                Ya, hapus dari daftar
              </SmallButton>
              <SmallButton
                ariaLabel="Batalkan penghapusan proyek"
                onClick={() => setConfirmDelete(false)}
                disabled={busy}
              >
                Urungkan
              </SmallButton>
            </>
          ) : (
            <SmallButton
              ariaLabel={`Hapus proyek ${workspace.name} dari daftar`}
              onClick={() => setConfirmDelete(true)}
              disabled={busy || workspace.is_default}
              danger
            >
              Hapus
            </SmallButton>
          )}
        </div>
      )}
      {confirmDelete && (
        <p className="mt-2 text-xs" style={{ color: "var(--dim)" }}>
          Yang dihapus hanya catatannya di daftar ini — folder dan isi
          proyeknya di disk tidak ikut terhapus.
        </p>
      )}
    </article>
  );
}

function WorkspacesPanel({
  workspaces,
  candidates,
  selectedId,
  onSelect,
}: {
  workspaces: Workspace[];
  candidates: Candidate[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["board"] });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [scanned, setScanned] = useState(false);

  const create = useMutation({
    mutationFn: async () =>
      await api.createWorkspace({
        name: name.trim(),
        description: description.trim(),
      }),
    onSuccess: () => {
      setName("");
      setDescription("");
      setFormError(null);
      invalidate();
    },
  });
  const scan = useMutation({
    mutationFn: async () => await api.scanFolders({}),
    onSuccess: () => {
      setScanned(true);
      invalidate();
    },
  });
  const register = useMutation({
    mutationFn: async (candidateId: number) =>
      await api.registerFolder({ candidateId }),
    onSuccess: invalidate,
  });

  return (
    <section aria-label="Proyek video" className="mt-12">
      <SectionTitle
        right={
          <span className="font-mono text-xs" style={{ color: "var(--dim)" }}>
            semua lokal · tanpa GitHub
          </span>
        }
      >
        Proyek{" "}
        <span className="font-display font-semibold italic">Video</span>
      </SectionTitle>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {workspaces.map((w) => (
          <WorkspaceCard
            key={w.id}
            workspace={w}
            selected={w.id === selectedId}
            onSelect={() => onSelect(w.id)}
          />
        ))}
        {workspaces.length === 0 && (
          <p className="text-sm" style={{ color: "var(--dim)" }}>
            Belum ada proyek video terdaftar. Buat folder proyek baru di
            bawah ini, atau pindai folder yang sudah ada di mesin ini.
          </p>
        )}
      </div>

      <div
        className="mt-4 rounded-[var(--radius)] border bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
        style={{ borderColor: "var(--border)" }}
      >
        <h3 className="text-sm font-extrabold tracking-tight text-[var(--text)]">
          Buat Proyek Baru
        </h3>
        <form
          className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!name.trim()) {
              setFormError("Nama proyek tidak boleh kosong.");
              return;
            }
            setFormError(null);
            create.mutate();
          }}
        >
          <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
            Nama proyek
            <input
              {...FIELDS.createWorkspace.name}
              aria-label="Nama proyek baru"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="mis. Claymation Kelas 7A"
              className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
              style={{ borderColor: "var(--border)" }}
            />
          </label>
          <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
            Keterangan (opsional)
            <input
              {...FIELDS.createWorkspace.description}
              aria-label="Keterangan proyek baru"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
              style={{ borderColor: "var(--border)" }}
            />
          </label>
          <button
            type="submit"
            aria-label="Buat proyek video baru"
            disabled={create.isPending || !name.trim()}
            className="rounded-full px-5 py-2 text-sm font-bold text-white shadow transition-opacity disabled:opacity-40"
            style={{ backgroundColor: "var(--accent)", minHeight: "42px" }}
          >
            Buat folder proyek
          </button>
        </form>
        {formError && (
          <p className="mt-2 text-sm" style={{ color: "var(--danger)" }} role="alert">
            {formError}
          </p>
        )}
        <p className="mt-2 text-xs" style={{ color: "var(--dim)" }}>
          Folder baru dibuat di ~/workspace/video-projects — lokal saja,
          tidak terhubung ke GitHub.
        </p>
      </div>

      <div
        className="mt-4 rounded-[var(--radius)] border bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-sm font-extrabold tracking-tight text-[var(--text)]">
            Pilih Folder yang Sudah Ada
          </h3>
          <span className="ml-auto">
            <SmallButton
              ariaLabel="Pindai folder proyek di mesin ini"
              onClick={() => scan.mutate()}
              disabled={scan.isPending}
            >
              {scan.isPending ? "Memindai…" : "Pindai folder"}
            </SmallButton>
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
          Pemindaian mendaftar folder di ~/workspace/video,
          ~/workspace/projects, dan ~/workspace/video-projects. Memindai
          tidak mendaftarkan apa pun — kamu yang memilih folder mana yang
          jadi proyek video.
        </p>
        {candidates.length > 0 ? (
          <ul className="mt-3 grid gap-2">
            {candidates.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border px-3 py-2"
                style={{ borderColor: "var(--border)" }}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[var(--text)]">
                    {c.name}
                  </span>
                  <span className="block break-all font-mono text-[11px]" style={{ color: "var(--dim)" }}>
                    {shortDir(c.dir)}
                  </span>
                </span>
                <span className="ml-auto">
                  <SmallButton
                    ariaLabel={`Daftarkan folder ${c.name} sebagai proyek video`}
                    onClick={() => register.mutate(c.id)}
                    disabled={register.isPending}
                  >
                    Daftarkan
                  </SmallButton>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          scanned && (
            <p className="mt-3 text-sm" style={{ color: "var(--dim)" }}>
              Hasil pindai terakhir belum menunjukkan folder baru yang
              belum terdaftar — folder yang sudah terdaftar disembunyikan
              dari daftar ini. Bila agen pindai masih bekerja, daftar akan
              terisi sendiri dalam beberapa saat.
            </p>
          )
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Accounts panel                                                      */
/* ------------------------------------------------------------------ */

function AccountCard({
  account,
  models,
}: {
  account: Account;
  models: ModelOption[];
}) {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["board"] });
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(account.label);
  const [plan, setPlan] = useState(account.plan);
  const [model, setModel] = useState<string>(account.model ?? "");
  const [quotaNote, setQuotaNote] = useState(account.quota_note ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const update = useMutation({
    mutationFn: async () =>
      await api.updateAccount({
        id: account.id,
        label: label.trim(),
        plan: plan.trim(),
        model: model === "" ? null : model,
        quotaNote: quotaNote.trim() === "" ? null : quotaNote.trim(),
      }),
    onSuccess: () => {
      setEditing(false);
      invalidate();
    },
  });
  const activate = useMutation({
    mutationFn: async () => await api.setActiveAccount({ id: account.id }),
    onSuccess: invalidate,
  });
  const check = useMutation({
    mutationFn: async () => await api.checkAccount({ id: account.id }),
    onSuccess: invalidate,
  });
  const del = useMutation({
    mutationFn: async () => await api.deleteAccount({ id: account.id }),
    onSuccess: invalidate,
  });
  const busy =
    update.isPending || activate.isPending || check.isPending || del.isPending;

  const modelLabel =
    models.find((m) => m.id === account.model)?.label ?? account.model;

  return (
    <article
      className="rounded-[var(--radius)] border bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
      style={{ borderColor: account.is_active ? "var(--accent)" : "var(--border)" }}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h3 className="break-all text-base font-bold text-[var(--text)]">
          {account.email}
        </h3>
        {account.is_active ? (
          <span
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-widest"
            style={{ color: "var(--accent)" }}
          >
            <span
              aria-hidden
              className="inline-block h-2 w-2 rounded-full animate-pulse"
              style={{ backgroundColor: "var(--accent)" }}
            />
            AKTIF
          </span>
        ) : (
          <span className="font-mono text-[11px] font-bold tracking-widest" style={{ color: "var(--dim)" }}>
            TIDAK AKTIF
          </span>
        )}
        {account.state !== "idle" && (
          <span className="font-mono text-[11px] font-bold tracking-widest" style={{ color: "var(--warn)" }}>
            {account.state === "switching" ? "MENUKAR LOGIN…" : "MEMERIKSA…"}
          </span>
        )}
      </div>

      <dl className="mt-2 grid gap-1 font-mono text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
        {account.label && (
          <div>
            Label: <span className="text-[var(--text)]">{account.label}</span>
          </div>
        )}
        {account.plan && (
          <div>
            Paket: <span className="text-[var(--text)]">{account.plan}</span>
          </div>
        )}
        <div>
          Model bawaan:{" "}
          <span className="text-[var(--text)]">{modelLabel ?? "Bawaan CLI"}</span>
        </div>
        <div>
          Sisa kuota:{" "}
          <span className="text-[var(--text)]">
            {account.quota_note ??
              "CLI agy tidak menampilkan angka kuota — kolom ini hanya terisi bila pemeriksaan menemukan info nyata, atau kamu isi sendiri."}
          </span>
        </div>
        {account.last_checked_at && (
          <div>Terakhir diperiksa: {formatTime(account.last_checked_at)}</div>
        )}
      </dl>
      {account.status_note && (
        <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
          {account.status_note}
        </p>
      )}

      {editing ? (
        <form
          className="mt-3 grid gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            update.mutate();
          }}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
              Label
              <input
                {...FIELDS.updateAccount.label}
                aria-label="Label akun"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
                style={{ borderColor: "var(--border)" }}
              />
            </label>
            <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
              Paket
              <input
                {...FIELDS.updateAccount.plan}
                aria-label="Paket akun"
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                placeholder="mis. Google AI Pro"
                className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
                style={{ borderColor: "var(--border)" }}
              />
            </label>
          </div>
          <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
            Model bawaan
            <select
              aria-label="Model bawaan akun"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
              style={{ borderColor: "var(--border)", minHeight: "40px" }}
            >
              <option value="">Bawaan CLI</option>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
            Catatan sisa kuota (diisi manual bila tahu)
            <input
              {...FIELDS.updateAccount.quotaNote}
              aria-label="Catatan sisa kuota"
              value={quotaNote}
              onChange={(e) => setQuotaNote(e.target.value)}
              className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
              style={{ borderColor: "var(--border)" }}
            />
          </label>
          <div className="flex gap-2">
            <SmallButton
              ariaLabel="Simpan perubahan akun"
              onClick={() => update.mutate()}
              disabled={busy}
            >
              Simpan
            </SmallButton>
            <SmallButton
              ariaLabel="Batalkan pengeditan akun"
              onClick={() => setEditing(false)}
              disabled={busy}
            >
              Batal
            </SmallButton>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {!account.is_active && (
            <SmallButton
              ariaLabel={`Aktifkan akun ${account.email}`}
              onClick={() => activate.mutate()}
              disabled={busy || account.state !== "idle"}
            >
              Aktifkan
            </SmallButton>
          )}
          {account.is_active && (
            <SmallButton
              ariaLabel={`Periksa status akun ${account.email}`}
              onClick={() => check.mutate()}
              disabled={busy || account.state !== "idle"}
            >
              Periksa status
            </SmallButton>
          )}
          <SmallButton
            ariaLabel={`Ubah akun ${account.email}`}
            onClick={() => setEditing(true)}
            disabled={busy}
          >
            Ubah
          </SmallButton>
          {confirmDelete ? (
            <>
              <SmallButton
                ariaLabel={`Konfirmasi hapus akun ${account.email}`}
                onClick={() => del.mutate()}
                disabled={busy}
                danger
              >
                Ya, hapus
              </SmallButton>
              <SmallButton
                ariaLabel="Batalkan penghapusan akun"
                onClick={() => setConfirmDelete(false)}
                disabled={busy}
              >
                Urungkan
              </SmallButton>
            </>
          ) : (
            <SmallButton
              ariaLabel={`Hapus akun ${account.email}`}
              onClick={() => setConfirmDelete(true)}
              disabled={busy || account.is_active}
              danger
            >
              Hapus
            </SmallButton>
          )}
        </div>
      )}
      {!account.is_active && (
        <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
          Mengaktifkan akun menukar login CLI lewat token tersimpan.
          Akun yang belum pernah login di mesin ini perlu satu kali login
          interaktif dulu; setelah itu pergantian cukup tukar token.
        </p>
      )}
    </article>
  );
}

function AccountsPanel({
  accounts,
  models,
}: {
  accounts: Account[];
  models: ModelOption[];
}) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [label, setLabel] = useState("");
  const [plan, setPlan] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const add = useMutation({
    mutationFn: async () =>
      await api.addAccount({
        email: email.trim(),
        label: label.trim(),
        plan: plan.trim(),
      }),
    onSuccess: () => {
      setEmail("");
      setLabel("");
      setPlan("");
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ["board"] });
    },
  });

  return (
    <section aria-label="Akun Antigravity" className="mt-12">
      <SectionTitle
        right={
          <span className="font-mono text-xs" style={{ color: "var(--dim)" }}>
            sama seperti Ruang Antigravity
          </span>
        }
      >
        Akun &amp;{" "}
        <span className="font-display font-semibold italic">Model</span>{" "}
        Antigravity
      </SectionTitle>
      <div className="mt-4 grid gap-3">
        {accounts.map((a) => (
          <AccountCard key={a.id} account={a} models={models} />
        ))}
        {accounts.length === 0 && (
          <p className="text-sm" style={{ color: "var(--dim)" }}>
            Belum ada akun tercatat.
          </p>
        )}
      </div>

      <div
        className="mt-4 rounded-[var(--radius)] border bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
        style={{ borderColor: "var(--border)" }}
      >
        <h3 className="text-sm font-extrabold tracking-tight text-[var(--text)]">
          Tambah Akun
        </h3>
        <form
          className="mt-3 grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!email.trim()) {
              setFormError("Email akun tidak boleh kosong.");
              return;
            }
            setFormError(null);
            add.mutate();
          }}
        >
          <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
            Email Google
            <input
              {...FIELDS.addAccount.email}
              aria-label="Email akun baru"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.com"
              className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
              style={{ borderColor: "var(--border)" }}
            />
          </label>
          <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
            Label
            <input
              {...FIELDS.addAccount.label}
              aria-label="Label akun baru"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
              style={{ borderColor: "var(--border)" }}
            />
          </label>
          <label className="grid gap-1 text-xs" style={{ color: "var(--dim)" }}>
            Paket
            <input
              {...FIELDS.addAccount.plan}
              aria-label="Paket akun baru"
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              placeholder="mis. Google AI Pro"
              className="rounded-xl border bg-transparent px-3 py-2 text-sm text-[var(--text)]"
              style={{ borderColor: "var(--border)" }}
            />
          </label>
          <button
            type="submit"
            aria-label="Tambah akun Antigravity"
            disabled={add.isPending || !email.trim()}
            className="rounded-full px-5 py-2 text-sm font-bold text-white shadow transition-opacity disabled:opacity-40"
            style={{ backgroundColor: "var(--accent)", minHeight: "42px" }}
          >
            Tambah
          </button>
        </form>
        {formError && (
          <p className="mt-2 text-sm" style={{ color: "var(--danger)" }} role="alert">
            {formError}
          </p>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Activity log                                                        */
/* ------------------------------------------------------------------ */

function ActivityLog({ items }: { items: ActivityItem[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-label="Log aktivitas" className="mt-12">
      <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)]">
        Aktivitas
      </h2>
      <ul className="mt-3 grid gap-1.5">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex gap-3 font-mono text-xs leading-relaxed sm:text-sm"
          >
            <span className="shrink-0" style={{ color: "var(--dim)" }}>
              {formatTime(item.created_at)}
            </span>
            <span className="min-w-0 break-words text-[var(--text)]">
              {item.message}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

export function App() {
  const board = useQuery({
    queryKey: ["board"],
    queryFn: () => api.listBoard({ activityLimit: 30 }),
    refetchInterval: 15000,
  });

  const [pickedWorkspaceId, setPickedWorkspaceId] = useState<number | null>(
    null,
  );

  const tasks = board.data?.tasks ?? [];
  const accounts = board.data?.accounts ?? [];
  const models = board.data?.models ?? [];
  const pipelines = board.data?.pipelines ?? [];
  const formats = board.data?.formats ?? [];
  const styles = board.data?.styles ?? [];
  const templates = board.data?.templates ?? [];
  const workspaces = board.data?.workspaces ?? [];
  const candidates = board.data?.candidates ?? [];
  const activeAccount = accounts.find((a) => a.is_active);
  const activity = board.data?.activity ?? [];
  const runningCount = tasks.filter((t) => t.status === "berjalan").length;
  const queuedCount = tasks.filter((t) => t.status === "antre").length;

  const selectedWorkspace =
    workspaces.find((w) => w.id === pickedWorkspaceId) ??
    workspaces.find((w) => w.is_default) ??
    workspaces[0];

  useEffect(() => {
    if (board.data && pickedWorkspaceId == null && selectedWorkspace) {
      setPickedWorkspaceId(selectedWorkspace.id);
    }
  }, [board.data, pickedWorkspaceId, selectedWorkspace]);

  const wsById = new Map(workspaces.map((w) => [w.id, w] as const));

  const headerModelLabel =
    models.find((m) => m.id === activeAccount?.model)?.label ??
    activeAccount?.model;

  return (
    <div className="dot-bg min-h-screen bg-[var(--bg)] font-sans">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-4xl font-extrabold tracking-tight text-[var(--text)]">
              Ruang Video{" "}
              <span className="font-display font-semibold italic">
                Antigravity
              </span>
            </h1>
            <p
              className="mt-2 max-w-xl text-sm leading-relaxed"
              style={{ color: "var(--dim)" }}
            >
              Konsol render video — Antigravity menulis kode animasinya
              (HyperFrames, Remotion, Manim) dan MP4-nya dirender di mesin
              ini.
            </p>
          </div>
          {board.data && activeAccount && (
            <div
              className="flex max-w-full items-center gap-2 rounded-full border bg-[var(--surface)] py-2 pl-3.5 pr-4 shadow-[var(--shadow)]"
              style={{ borderColor: "var(--border)" }}
            >
              <span
                aria-hidden
                className="inline-block h-2.5 w-2.5 shrink-0 animate-pulse rounded-full"
                style={{ backgroundColor: "var(--success)" }}
              />
              <span className="truncate text-sm font-bold text-[var(--text)]">
                {activeAccount.email}
              </span>
              {headerModelLabel && (
                <>
                  <span aria-hidden style={{ color: "var(--dim)" }}>
                    ·
                  </span>
                  <span
                    className="truncate text-sm"
                    style={{ color: "var(--dim)" }}
                  >
                    {headerModelLabel}
                  </span>
                </>
              )}
            </div>
          )}
        </header>

        {board.isPending && (
          <p className="mt-6 font-mono text-sm" style={{ color: "var(--dim)" }}>
            Memuat ruang video…
          </p>
        )}
        {board.error && (
          <div className="mt-6">
            <p className="text-sm" style={{ color: "var(--danger)" }} role="alert">
              Ruang video gagal dimuat.{" "}
              {board.error instanceof Error ? board.error.message : ""}
            </p>
            <div className="mt-2">
              <SmallButton
                ariaLabel="Muat ulang ruang video"
                onClick={() => board.refetch()}
              >
                Coba lagi
              </SmallButton>
            </div>
          </div>
        )}

        {board.data && (
          <div className="mt-7 grid items-start gap-5 lg:grid-cols-5">
            <div className="flex min-w-0 flex-col gap-5 lg:col-span-3">
              <ConsoleForm
                workspaces={workspaces}
                pipelines={pipelines}
                formats={formats}
                styles={styles}
                templates={templates}
                workspaceId={selectedWorkspace?.id ?? null}
                onWorkspaceChange={setPickedWorkspaceId}
              />
            </div>

            <div className="flex min-w-0 flex-col gap-7 lg:col-span-2">
              <StatusStrip
                cli={board.data.cli}
                account={activeAccount}
                models={models}
                workspace={selectedWorkspace}
                runningCount={runningCount}
                queuedCount={queuedCount}
              />

              <section aria-label="Papan render">
                <SectionTitle
                  right={
                    tasks.length > 0 ? (
                      <span
                        className="font-mono text-xs"
                        style={{ color: "var(--dim)" }}
                      >
                        {runningCount} berjalan · {queuedCount} antre ·{" "}
                        {tasks.length} total
                      </span>
                    ) : undefined
                  }
                >
                  Papan{" "}
                  <span className="font-display font-semibold italic">
                    Render
                  </span>
                </SectionTitle>

                {tasks.length === 0 && (
                  <div
                    className="mt-3 rounded-[var(--radius)] border border-dashed bg-[var(--surface)] p-6 text-center shadow-[var(--shadow)]"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <p className="text-base text-[var(--text)]">
                      Belum ada render.
                    </p>
                    <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
                      Mulai dari contoh yang sudah terbukti di konsol —
                      pilih contohnya, sesuaikan draf instruksinya, lalu
                      tekan Render sekarang. Antigravity menulis kode
                      animasinya dan MP4-nya dirender di mesin ini.
                    </p>
                  </div>
                )}

                {GROUP_ORDER.map((group) => {
                  const groupTasks = tasks.filter(
                    (t) => STATUS_META[t.status].group === group,
                  );
                  if (groupTasks.length === 0) return null;
                  const groupColor =
                    group === "Sedang berjalan"
                      ? "var(--accent)"
                      : group === "Antrean"
                        ? "var(--warn)"
                        : "var(--success)";
                  return (
                    <section key={group} aria-label={group} className="mt-5">
                      <h3 className="flex items-center gap-2 text-base font-extrabold tracking-tight text-[var(--text)]">
                        {group === "Riwayat" ? (
                          <span
                            aria-hidden
                            className="flex h-5 w-5 items-center justify-center rounded-full"
                            style={{ backgroundColor: "var(--success)" }}
                          >
                            <svg
                              width="11"
                              height="11"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#ffffff"
                              strokeWidth="3.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden
                            >
                              <path d="M4 12.5l5 5L20 6.5" />
                            </svg>
                          </span>
                        ) : (
                          <span
                            aria-hidden
                            className={`inline-block h-2.5 w-2.5 rounded-full ${group === "Sedang berjalan" ? "animate-pulse" : ""}`}
                            style={{ backgroundColor: groupColor }}
                          />
                        )}
                        {group}
                        <span
                          className="rounded-full px-2 py-0.5 text-xs font-bold"
                          style={{
                            backgroundColor:
                              group === "Sedang berjalan"
                                ? "var(--accent)"
                                : "var(--surface-alt)",
                            color:
                              group === "Sedang berjalan"
                                ? "#ffffff"
                                : "var(--dim)",
                          }}
                        >
                          {groupTasks.length}
                        </span>
                      </h3>
                      <div className="mt-3 grid gap-3">
                        {groupTasks.map((task) => (
                          <TaskCard
                            key={task.id}
                            task={task}
                            workspace={
                              task.workspace_id != null
                                ? wsById.get(task.workspace_id)
                                : undefined
                            }
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </section>

              <PreviewPanel tasks={tasks} workspaces={workspaces} />
            </div>
          </div>
        )}

        {board.data && (
          <WorkspacesPanel
            workspaces={workspaces}
            candidates={candidates}
            selectedId={selectedWorkspace?.id ?? null}
            onSelect={setPickedWorkspaceId}
          />
        )}

        {board.data && <AccountsPanel accounts={accounts} models={models} />}

        {board.data && <ActivityLog items={activity} />}
      </main>
    </div>
  );
}
