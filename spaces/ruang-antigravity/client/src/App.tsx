import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, setFailureNoticeText } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../server/src/actions";

setFailureNoticeText((_error, message) => `Gagal menyimpan: ${message}`);

const FIELDS = actionFields<typeof Actions>();

type Task = ApiResponse<typeof api, "listBoard">["tasks"][number];
type ActivityItem = ApiResponse<typeof api, "listBoard">["activity"][number];
type Account = ApiResponse<typeof api, "listBoard">["accounts"][number];
type ModelOption = ApiResponse<typeof api, "listBoard">["models"][number];
type GithubInfo = ApiResponse<typeof api, "listBoard">["github"];
type Workspace = ApiResponse<typeof api, "listBoard">["workspaces"][number];
type Candidate = ApiResponse<typeof api, "listBoard">["candidates"][number];
type Checkpoint = ApiResponse<typeof api, "listBoard">["checkpoints"][number];

function shortDir(dir: string): string {
  return dir.replace("/home/pengguna", "~");
}
type TaskStatus = Task["status"];

// Everyday-language status labels (design A — Krem Langkah Jelas).
const STATUS_META: Record<
  TaskStatus,
  { label: string; color: string; group: string }
> = {
  berjalan: {
    label: "Sedang dikerjakan",
    color: "var(--accent)",
    group: "Sedang dikerjakan",
  },
  antre: {
    label: "Menunggu giliran",
    color: "var(--warn)",
    group: "Menunggu giliran",
  },
  selesai: { label: "Selesai", color: "var(--dim)", group: "Riwayat" },
  gagal: { label: "Gagal", color: "var(--danger)", group: "Riwayat" },
};

const GROUP_ORDER = ["Sedang dikerjakan", "Menunggu giliran", "Riwayat"] as const;

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function StatusChip({ status }: { status: TaskStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
      style={{
        color: meta.color,
        backgroundColor: `color-mix(in srgb, ${meta.color} 12%, transparent)`,
      }}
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
  children: ReactNode;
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
      className="rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-40"
      style={{
        borderColor: danger ? "var(--danger)" : "var(--border)",
        color: danger ? "var(--danger)" : "var(--text)",
        backgroundColor: "var(--surface)",
        minHeight: "40px",
      }}
    >
      {children}
    </button>
  );
}

function PrimaryButton({
  children,
  onClick,
  disabled,
  type,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "submit" | "button";
}) {
  return (
    <button
      type={type ?? "button"}
      onClick={onClick}
      disabled={disabled}
      className="rounded-full px-6 py-3 text-base font-bold shadow-[var(--shadow)] transition-opacity hover:opacity-90 disabled:opacity-40"
      style={{
        backgroundColor: "var(--accent)",
        color: "var(--accent-ink)",
        minHeight: "52px",
      }}
    >
      {children}
    </button>
  );
}

function StepHeader({
  step,
  title,
  accentWord,
  guide,
}: {
  step: number;
  title: string;
  accentWord: string;
  guide: string;
}) {
  return (
    <div className="flex items-start gap-3.5">
      <span
        aria-hidden
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-extrabold"
        style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
      >
        {step}
      </span>
      <div className="min-w-0">
        <h2 className="text-2xl font-extrabold tracking-tight text-[var(--text)] sm:text-3xl">
          {title} <span className="serif-accent">{accentWord}</span>
        </h2>
        <p className="mt-1 text-sm leading-relaxed sm:text-base" style={{ color: "var(--dim)" }}>
          {guide}
        </p>
      </div>
    </div>
  );
}

function StatusBar({
  workspace,
  account,
  models,
}: {
  workspace?: Workspace;
  account?: Account;
  models: ModelOption[];
}) {
  const modelLabel = account?.model
    ? (models.find((m) => m.id === account.model)?.label ?? account.model)
    : "Gemini 4 Neon (High)";
  return (
    <section
      aria-label="Status saat ini"
      className="rounded-[var(--radius)] border p-4 shadow-[var(--shadow)] sm:p-5"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
        <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text)]">
          <span
            aria-hidden
            className="inline-block h-2.5 w-2.5 animate-pulse rounded-full ring-4 ring-[color-mix(in_srgb,var(--accent)_18%,transparent)]"
            style={{ backgroundColor: "var(--accent)" }}
          />
          Antigravity siap
        </span>
        <span className="text-sm" style={{ color: "var(--dim)" }}>
          Proyek aktif:{" "}
          <strong className="font-bold text-[var(--text)]">
            {workspace ? workspace.name : "Memuat…"}
          </strong>
        </span>
        <span className="text-sm" style={{ color: "var(--dim)" }}>
          Akun:{" "}
          <strong className="font-bold text-[var(--text)]">
            {account ? account.email : "akun-anda@contoh.com"}
          </strong>
        </span>
        <span className="text-sm" style={{ color: "var(--dim)" }}>
          Model:{" "}
          <strong className="font-bold text-[var(--text)]">{modelLabel}</strong>
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
        agy 1.5.19 terpasang dan login terverifikasi 29 Nov 2026. Sisa kuota
        tidak ditampilkan oleh agy, jadi tidak ada angka sisa token di sini.
      </p>
    </section>
  );
}

function TaskCard({
  task,
  checkpoint,
}: {
  task: Task;
  checkpoint?: Checkpoint;
}) {
  const queryClient = useQueryClient();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingRestore, setConfirmingRestore] = useState(false);
  const [editingPlan, setEditingPlan] = useState(false);
  const [planDraft, setPlanDraft] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["board"] });
  const onErr = (e: unknown) =>
    setActionError(e instanceof Error ? e.message : String(e));

  const run = useMutation({
    mutationFn: async () => await api.runTask({ id: task.id }),
    onSuccess: invalidate,
    onError: (e) => setActionError(e instanceof Error ? e.message : String(e)),
  });
  const approve = useMutation({
    mutationFn: async (plan: string | null) =>
      await api.approvePlan({ id: task.id, plan }),
    onSuccess: () => {
      setEditingPlan(false);
      invalidate();
    },
    onError: onErr,
  });
  const reject = useMutation({
    mutationFn: async () => await api.rejectPlan({ id: task.id }),
    onSuccess: invalidate,
    onError: onErr,
  });
  const restore = useMutation({
    mutationFn: async () =>
      await api.restoreCheckpoint({
        checkpointId: checkpoint?.id ?? 0,
      }),
    onSuccess: () => {
      setConfirmingRestore(false);
      invalidate();
    },
    onError: onErr,
  });
  const setStatus = useMutation({
    mutationFn: async (status: "antre" | "selesai" | "gagal") =>
      await api.setTaskStatus({ id: task.id, status }),
    onSuccess: invalidate,
    onError: (e) => setActionError(e instanceof Error ? e.message : String(e)),
  });
  const del = useMutation({
    mutationFn: async () => await api.deleteTask({ id: task.id }),
    onSuccess: invalidate,
    onError: (e) => setActionError(e instanceof Error ? e.message : String(e)),
  });

  const busy =
    run.isPending ||
    setStatus.isPending ||
    del.isPending ||
    approve.isPending ||
    reject.isPending ||
    restore.isPending;
  const planPending =
    task.plan_state === "menyusun" || task.plan_state === "menunggu";
  const planWaiting = task.plan_state === "menunggu" && task.plan;

  return (
    <article
      className="min-w-0 rounded-[var(--radius)] border p-5 shadow-[var(--shadow)]"
      style={{
        borderColor: planWaiting ? "var(--accent)" : "var(--border)",
        borderWidth: planWaiting ? "2px" : "1px",
        backgroundColor: "var(--surface)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium" style={{ color: "var(--dim)" }}>
          Perintah #{task.id} · {formatTime(task.created_at)} WIB
          {task.workspace_name ? ` · Proyek ${task.workspace_name}` : ""}
        </span>
        <StatusChip status={task.status} />
      </div>

      <p className="mt-2.5 whitespace-pre-wrap text-base font-medium leading-relaxed text-[var(--text)]">
        {task.instruction}
      </p>

      {task.plan_state === "menyusun" && (
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--warn)" }}>
          Agen sedang menulis rencana untuk perintah ini — belum ada berkas
          yang diubah. Rencananya akan muncul di kartu ini untuk kamu setujui
          atau ubah dulu.
        </p>
      )}

      {planWaiting && (
        <div
          className="mt-3 rounded-2xl border-2 p-4"
          style={{
            borderColor: "var(--accent)",
            backgroundColor: "var(--surface-alt)",
          }}
        >
          <p
            className="text-xs font-extrabold tracking-wide"
            style={{ color: "var(--accent)" }}
          >
            RENCANA MENUNGGU PERSETUJUANMU
          </p>
          {editingPlan ? (
            <>
              <label
                htmlFor={`plan-edit-${task.id}`}
                className="mt-2 block text-sm font-semibold text-[var(--text)]"
              >
                Ubah rencana (tulis ulang langkahnya sesuai maumu)
              </label>
              <textarea
                id={`plan-edit-${task.id}`}
                {...FIELDS.approvePlan.plan}
                value={planDraft}
                onChange={(e) => setPlanDraft(e.target.value)}
                rows={8}
                className="mt-1.5 w-full rounded-2xl border p-3 text-sm leading-relaxed"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface)",
                  color: "var(--text)",
                }}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <PrimaryButton
                  onClick={() => {
                    if (!planDraft.trim()) {
                      setActionError(
                        "Rencana hasil ubahan tidak boleh kosong — isi dulu langkahnya, atau batalkan ubahan.",
                      );
                      return;
                    }
                    setActionError(null);
                    approve.mutate(planDraft.trim());
                  }}
                  disabled={busy}
                >
                  {approve.isPending
                    ? "Mengirim…"
                    : "Simpan ubahan & jalankan"}
                </PrimaryButton>
                <SmallButton
                  ariaLabel={`Batalkan ubah rencana perintah ${task.id}`}
                  onClick={() => setEditingPlan(false)}
                  disabled={busy}
                >
                  Batal
                </SmallButton>
              </div>
            </>
          ) : (
            <>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text)]">
                {task.plan}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <PrimaryButton
                  onClick={() => {
                    setActionError(null);
                    approve.mutate(null);
                  }}
                  disabled={busy}
                >
                  {approve.isPending ? "Mengirim…" : "Setujui & jalankan"}
                </PrimaryButton>
                <SmallButton
                  ariaLabel={`Ubah rencana perintah ${task.id}`}
                  onClick={() => {
                    setPlanDraft(task.plan ?? "");
                    setEditingPlan(true);
                  }}
                  disabled={busy}
                >
                  Ubah rencana
                </SmallButton>
                <SmallButton
                  ariaLabel={`Tolak rencana perintah ${task.id}`}
                  onClick={() => {
                    setActionError(null);
                    reject.mutate();
                  }}
                  disabled={busy}
                  danger
                >
                  Tolak
                </SmallButton>
              </div>
              <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
                Kalau disetujui, folder proyek disimpan dulu sebagai titik
                simpan, baru perintah dijalankan mengikuti rencana ini. Kalau
                ditolak, perintah kembali ke cara langsung dan tetap menunggu
                giliran — tidak jadi dijalankan.
              </p>
            </>
          )}
        </div>
      )}

      {task.plan_state === "disetujui" && task.plan && (
        <div
          className="mt-3 rounded-2xl border p-4"
          style={{
            borderColor: "var(--border)",
            backgroundColor: "var(--surface-alt)",
          }}
        >
          <p
            className="text-xs font-extrabold tracking-wide"
            style={{ color: "var(--accent)" }}
          >
            RENCANA (SUDAH KAMU SETUJUI)
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text)]">
            {task.plan}
          </p>
        </div>
      )}

      {task.status === "berjalan" && (
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--accent)" }}>
          Antigravity sedang bekerja di proyek{" "}
          {task.workspace_name ?? "yang dipilih"} — hasilnya muncul di kartu
          ini begitu agen pelaksana melapor.
        </p>
      )}

      {checkpoint && task.status === "antre" && checkpoint.state === "membuat" && (
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--warn)" }}>
          Titik simpan folder proyek sedang dibuat — perintah ini mulai
          dikerjakan begitu simpanan cadangannya aman.
        </p>
      )}
      {checkpoint && checkpoint.state === "memulihkan" && (
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--warn)" }}>
          Folder proyek sedang dikembalikan ke titik simpan sebelum perintah
          ini…
        </p>
      )}

      {task.result && (
        <div
          className="mt-3 rounded-2xl border p-4"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-alt)" }}
        >
          <p
            className="text-xs font-extrabold tracking-wide"
            style={{ color: "var(--dim)" }}
          >
            HASIL{task.finished_at ? ` · ${formatTime(task.finished_at)} WIB` : ""}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text)]">
            {task.result}
          </p>
        </div>
      )}

      {actionError && (
        <p className="mt-2 text-sm" style={{ color: "var(--danger)" }} role="alert">
          {actionError}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {(task.status === "antre" || task.status === "gagal") &&
          !planPending && (
            <SmallButton
              ariaLabel={`Jalankan perintah ${task.id} dengan Antigravity`}
              onClick={() => {
                setActionError(null);
                run.mutate();
              }}
              disabled={busy}
            >
              {task.status === "gagal" ? "Jalankan ulang" : "Jalankan"}
            </SmallButton>
          )}
        {task.status === "berjalan" && (
          <>
            <SmallButton
              ariaLabel={`Tandai perintah ${task.id} selesai secara manual`}
              onClick={() => setStatus.mutate("selesai")}
              disabled={busy}
            >
              Tandai selesai
            </SmallButton>
            <SmallButton
              ariaLabel={`Kembalikan perintah ${task.id} ke antrean`}
              onClick={() => setStatus.mutate("antre")}
              disabled={busy}
            >
              Ke antrean
            </SmallButton>
          </>
        )}
        {task.status === "antre" && (
          <SmallButton
            ariaLabel={`Tandai perintah ${task.id} selesai secara manual`}
            onClick={() => setStatus.mutate("selesai")}
            disabled={busy}
          >
            Tandai selesai
          </SmallButton>
        )}
        {confirmingDelete ? (
          <>
            <SmallButton
              ariaLabel={`Konfirmasi hapus perintah ${task.id}`}
              onClick={() => del.mutate()}
              disabled={busy}
              danger
            >
              Yakin hapus
            </SmallButton>
            <SmallButton
              ariaLabel={`Batalkan hapus perintah ${task.id}`}
              onClick={() => setConfirmingDelete(false)}
              disabled={busy}
            >
              Batal
            </SmallButton>
          </>
        ) : (
          <SmallButton
            ariaLabel={`Hapus perintah ${task.id}`}
            onClick={() => setConfirmingDelete(true)}
            disabled={busy}
            danger
          >
            Hapus
          </SmallButton>
        )}
        {checkpoint &&
          checkpoint.state === "siap" &&
          (task.status === "selesai" || task.status === "gagal") &&
          (confirmingRestore ? (
            <>
              <SmallButton
                ariaLabel={`Konfirmasi kembalikan proyek ke sebelum perintah ${task.id}`}
                onClick={() => {
                  setActionError(null);
                  restore.mutate();
                }}
                disabled={busy}
                danger
              >
                Yakin kembalikan foldernya
              </SmallButton>
              <SmallButton
                ariaLabel="Batalkan pengembalian folder"
                onClick={() => setConfirmingRestore(false)}
                disabled={busy}
              >
                Batal
              </SmallButton>
            </>
          ) : (
            <SmallButton
              ariaLabel={`Kembalikan folder proyek ke keadaan sebelum perintah ${task.id}`}
              onClick={() => setConfirmingRestore(true)}
              disabled={busy}
            >
              ↩ Kembalikan ke sebelumnya
            </SmallButton>
          ))}
      </div>
      {checkpoint && checkpoint.state === "siap" && task.status !== "berjalan" && (
        <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
          Titik simpan “{checkpoint.label}” ({formatTime(checkpoint.created_at)}{" "}
          WIB) tersimpan — tombol Kembalikan mengembalikan folder proyek{" "}
          {task.workspace_name ?? ""} persis ke keadaan sebelum perintah ini
          dikerjakan (folder node_modules tidak ikut disimpan dan tidak
          dihapus). Daftar semua titik simpan ada di Pengaturan lanjutan.
        </p>
      )}
    </article>
  );
}

function ConsoleForm({
  workspaces,
  workspaceId,
}: {
  workspaces: Workspace[];
  workspaceId: number | null;
}) {
  const queryClient = useQueryClient();
  const [instruction, setInstruction] = useState("");
  const [planMode, setPlanMode] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [sentNote, setSentNote] = useState<string | null>(null);

  const selected = workspaces.find((w) => w.id === workspaceId) ?? null;

  const create = useMutation({
    mutationFn: async (opts: { runNow: boolean; planMode: boolean }) =>
      await api.createTask({
        instruction: instruction.trim(),
        runNow: opts.runNow,
        planMode: opts.planMode,
        workspaceId,
      }),
    onSuccess: (data, opts) => {
      setInstruction("");
      setSaveError(null);
      setSentNote(
        opts.planMode
          ? data.dispatched
            ? `Perintah #${data.id} dibuat — agen sedang menulis rencananya dulu. Rencana itu muncul di Langkah 3 untuk kamu setujui atau ubah; belum ada yang dikerjakan.`
            : `Perintah #${data.id} tersimpan, tetapi penulisan rencananya gagal diteruskan ke agen; lihat kartunya di Langkah 3.`
          : opts.runNow
            ? data.dispatched
              ? `Perintah #${data.id} terkirim — titik simpan folder proyek dibuat dulu, lalu Antigravity mulai bekerja.`
              : `Perintah #${data.id} tersimpan, tetapi gagal diteruskan ke agen; lihat kartunya di Langkah 3.`
            : `Perintah #${data.id} masuk antrean — jalankan kapan pun dari Langkah 3.`,
      );
      queryClient.invalidateQueries({ queryKey: ["board"] });
    },
    onError: (e) => setSaveError(e instanceof Error ? e.message : String(e)),
  });

  function submit(runNow: boolean) {
    if (!instruction.trim()) {
      setFieldError(
        "Tulis dulu perintahmu — misalnya: “Periksa kenapa pengingat absen menampilkan error, lalu perbaiki.”",
      );
      return;
    }
    if (selected && selected.state !== "siap") {
      setFieldError(
        `Proyek “${selected.name}” belum siap dipakai — foldernya masih dibuat atau gagal dibuat. Pilih proyek lain di Langkah 1.`,
      );
      return;
    }
    setFieldError(null);
    setSaveError(null);
    setSentNote(null);
    create.mutate({ runNow, planMode });
  }

  function onFormSubmit(e: FormEvent) {
    e.preventDefault();
    submit(true);
  }

  return (
    <section
      className="min-w-0 rounded-[var(--radius)] border-2 p-5 shadow-[var(--shadow)] sm:p-6"
      style={{ borderColor: "var(--accent)", backgroundColor: "var(--surface)" }}
      aria-label="Tulis perintahmu"
    >
      <StepHeader
        step={2}
        title="Tulis"
        accentWord="perintahmu"
        guide="Tulis dengan kalimat biasa, seperti menyuruh asisten. Antigravity yang mengerjakan teknisnya di proyek yang kamu pilih."
      />
      <form onSubmit={onFormSubmit} className="mt-4">
        <label
          htmlFor="instruction"
          className="text-sm font-semibold text-[var(--text)]"
        >
          Perintah untuk proyek{" "}
          {selected ? `“${selected.name}”` : "yang dipilih"}
        </label>
        <textarea
          id="instruction"
          {...FIELDS.createTask.instruction}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          rows={5}
          placeholder="Contoh: Perbaiki halaman presensi yang error saat guru menekan tombol simpan, lalu jelaskan apa yang kamu ubah."
          className="mt-1.5 w-full rounded-2xl border p-3.5 text-base leading-relaxed"
          style={{
            borderColor: "var(--border)",
            backgroundColor: "var(--bg)",
            color: "var(--text)",
          }}
        />
        {fieldError && (
          <p className="mt-1.5 text-sm" style={{ color: "var(--danger)" }} role="alert">
            {fieldError}
          </p>
        )}
        {saveError && (
          <p className="mt-1.5 text-sm" style={{ color: "var(--danger)" }} role="alert">
            {saveError}
          </p>
        )}
        {sentNote && (
          <p className="mt-1.5 text-sm font-semibold" style={{ color: "var(--accent)" }} role="status">
            {sentNote}
          </p>
        )}

        <div className="mt-4">
          <label
            htmlFor="plan-mode"
            className="flex cursor-pointer items-start gap-3"
          >
            <input
              id="plan-mode"
              type="checkbox"
              checked={planMode}
              onChange={(e) => setPlanMode(e.target.checked)}
              className="mt-0.5 h-6 w-6 shrink-0"
              style={{ accentColor: "var(--accent)", minHeight: "1.5rem" }}
            />
            <span>
              <span className="text-base font-bold text-[var(--text)]">
                Buat rencana dulu
              </span>
              <span
                className="block text-sm leading-relaxed"
                style={{ color: "var(--dim)" }}
              >
                Agen menulis rencana dulu, kamu setujui baru dikerjakan.
                Belum ada berkas yang diubah sebelum kamu menyetujuinya.
              </span>
            </span>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <PrimaryButton type="submit" disabled={create.isPending}>
            {create.isPending
              ? "Mengirim…"
              : planMode
                ? "Buat rencananya dulu"
                : "Jalankan sekarang"}
          </PrimaryButton>
          {!planMode && (
            <button
              type="button"
              disabled={create.isPending}
              onClick={() => submit(false)}
              className="rounded-full border-2 px-6 py-3 text-base font-bold transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-40"
              style={{
                borderColor: "var(--text)",
                color: "var(--text)",
                backgroundColor: "var(--surface)",
                minHeight: "52px",
              }}
            >
              Simpan di antrean
            </button>
          )}
        </div>
        {!planMode && (
          <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
            Tenang — sebelum perintah dijalankan, folder proyek selalu
            disimpan dulu sebagai titik simpan. Kalau hasilnya tidak cocok,
            folder bisa dikembalikan persis seperti semula dari kartu
            perintahnya.
          </p>
        )}
      </form>
    </section>
  );
}

const inputStyle: React.CSSProperties = {
  borderColor: "var(--border)",
  backgroundColor: "var(--bg)",
  color: "var(--text)",
};

function WorkspaceCard({
  workspace,
  selected,
  onSelect,
}: {
  workspace: Workspace;
  selected: boolean;
  onSelect: (id: number) => void;
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [name, setName] = useState(workspace.name);
  const [description, setDescription] = useState(workspace.description);
  const [githubRepo, setGithubRepo] = useState(workspace.github_repo ?? "");
  const [githubAccount, setGithubAccount] = useState(
    workspace.github_account ?? "",
  );

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["board"] });
  const onErr = (e: unknown) =>
    setActionError(e instanceof Error ? e.message : String(e));

  const update = useMutation({
    mutationFn: async () =>
      await api.updateWorkspace({
        id: workspace.id,
        name: name.trim(),
        description: description.trim(),
        githubRepo: githubRepo.trim() === "" ? null : githubRepo.trim(),
        githubAccount:
          githubRepo.trim() === "" || githubAccount.trim() === ""
            ? null
            : githubAccount.trim(),
      }),
    onSuccess: () => {
      setEditing(false);
      invalidate();
    },
    onError: onErr,
  });
  const makeDefault = useMutation({
    mutationFn: async () => await api.setDefaultWorkspace({ id: workspace.id }),
    onSuccess: invalidate,
    onError: onErr,
  });
  const del = useMutation({
    mutationFn: async () => await api.deleteWorkspace({ id: workspace.id }),
    onSuccess: invalidate,
    onError: onErr,
  });
  const startPreview = useMutation({
    mutationFn: async () => await api.startPreview({ workspaceId: workspace.id }),
    onSuccess: invalidate,
    onError: onErr,
  });
  const stopPreview = useMutation({
    mutationFn: async () => await api.stopPreview({ workspaceId: workspace.id }),
    onSuccess: invalidate,
    onError: onErr,
  });

  const busy = update.isPending || makeDefault.isPending || del.isPending;
  const previewBusy = startPreview.isPending || stopPreview.isPending;
  const previewOn = workspace.preview_state === "jalan";

  return (
    <article
      className="min-w-0 rounded-[var(--radius)] border p-5 shadow-[var(--shadow)]"
      style={{
        borderColor: selected ? "var(--accent)" : "var(--border)",
        borderWidth: selected ? "2px" : "1px",
        backgroundColor: "var(--surface)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-words text-lg font-extrabold text-[var(--text)]">
          {workspace.name}
        </p>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {selected && (
            <span
              className="rounded-full px-3 py-1 text-xs font-bold"
              style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
            >
              ✓ Terpilih
            </span>
          )}
          {workspace.is_default && (
            <span className="text-xs font-bold" style={{ color: "var(--dim)" }}>
              Proyek utama
            </span>
          )}
          {workspace.state === "membuat" && (
            <span className="text-xs font-bold" style={{ color: "var(--warn)" }}>
              Folder sedang dibuat…
            </span>
          )}
          {workspace.state === "gagal" && (
            <span className="text-xs font-bold" style={{ color: "var(--danger)" }}>
              Folder gagal dibuat
            </span>
          )}
        </div>
      </div>

      <p className="mt-1 break-all text-xs" style={{ color: "var(--dim)" }}>
        Folder: {shortDir(workspace.dir)}
      </p>
      {workspace.description && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">
          {workspace.description}
        </p>
      )}

      <p className="mt-2.5">
        {workspace.github_repo ? (
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
            style={{
              color: "var(--sky-ink)",
              backgroundColor: "color-mix(in srgb, var(--sky) 16%, transparent)",
            }}
          >
            Terhubung ke GitHub: {workspace.github_repo}
            {workspace.github_account
              ? ` · lewat akun ${workspace.github_account}`
              : ""}
          </span>
        ) : (
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
            style={{
              color: "var(--dim)",
              backgroundColor: "var(--surface-alt)",
            }}
          >
            Hanya di komputer ini — tidak terhubung ke GitHub
          </span>
        )}
      </p>

      {workspace.status_note && (
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
          {workspace.status_note}
        </p>
      )}

      <div
        className="mt-4 rounded-2xl border p-4"
        style={{
          borderColor: "var(--border)",
          backgroundColor: "var(--surface-alt)",
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-extrabold text-[var(--text)]">
            Lihat hasil edit
          </p>
          <span
            className="inline-flex items-center gap-1.5 text-xs font-bold"
            style={{
              color:
                workspace.preview_state === "jalan"
                  ? "var(--accent)"
                  : workspace.preview_state === "gagal"
                    ? "var(--danger)"
                    : workspace.preview_state === "mati"
                      ? "var(--dim)"
                      : "var(--warn)",
            }}
          >
            <span
              aria-hidden
              className={`inline-block h-2 w-2 rounded-full ${workspace.preview_state === "jalan" || workspace.preview_state === "menyala" || workspace.preview_state === "menghentikan" ? "animate-pulse" : ""}`}
              style={{
                backgroundColor:
                  workspace.preview_state === "jalan"
                    ? "var(--accent)"
                    : workspace.preview_state === "gagal"
                      ? "var(--danger)"
                      : workspace.preview_state === "mati"
                        ? "var(--dim)"
                        : "var(--warn)",
              }}
            />
            {workspace.preview_state === "jalan"
              ? "Sedang tampil"
              : workspace.preview_state === "menyala"
                ? "Menyalakan…"
                : workspace.preview_state === "menghentikan"
                  ? "Menghentikan…"
                  : workspace.preview_state === "gagal"
                    ? "Gagal menyala"
                    : "Belum tampil"}
          </span>
        </div>

        {previewOn && workspace.preview_url && (
          <p className="mt-2">
            <a
              href={workspace.preview_url}
              target="_blank"
              rel="noreferrer"
              className="break-all text-sm font-bold underline"
              style={{ color: "var(--sky)" }}
              aria-label={`Buka tampilan hasil edit proyek ${workspace.name}`}
            >
              {workspace.preview_url} ↗
            </a>
          </p>
        )}
        {workspace.preview_note && (
          <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
            {workspace.preview_note}
          </p>
        )}
        <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
          Hasil edit ditampilkan dari komputer ini saja — periksa dulu,
          perbaiki bila perlu, dan kirim ke GitHub hanya setelah kamu yakin.
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {(workspace.preview_state === "mati" ||
            workspace.preview_state === "gagal") && (
            <SmallButton
              ariaLabel={`Tampilkan hasil edit proyek ${workspace.name}`}
              onClick={() => {
                setActionError(null);
                startPreview.mutate();
              }}
              disabled={previewBusy || workspace.state !== "siap"}
            >
              {startPreview.isPending
                ? "Mengirim…"
                : workspace.preview_state === "gagal"
                  ? "Coba tampilkan lagi"
                  : "▶ Tampilkan hasil edit"}
            </SmallButton>
          )}
          {previewOn && (
            <SmallButton
              ariaLabel={`Berhenti menampilkan hasil edit proyek ${workspace.name}`}
              onClick={() => {
                setActionError(null);
                stopPreview.mutate();
              }}
              disabled={previewBusy}
              danger
            >
              {stopPreview.isPending ? "Mengirim…" : "■ Berhenti menampilkan"}
            </SmallButton>
          )}
        </div>
      </div>

      {actionError && (
        <p className="mt-2 text-sm" style={{ color: "var(--danger)" }} role="alert">
          {actionError}
        </p>
      )}

      {editing ? (
        <form
          className="mt-4 space-y-3 border-t pt-3"
          style={{ borderColor: "var(--border)" }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) {
              setActionError("Nama proyek tidak boleh kosong.");
              return;
            }
            setActionError(null);
            update.mutate();
          }}
        >
          <div>
            <label
              htmlFor={`ws-name-${workspace.id}`}
              className="text-sm font-semibold text-[var(--text)]"
            >
              Nama proyek
            </label>
            <input
              id={`ws-name-${workspace.id}`}
              {...FIELDS.updateWorkspace.name}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-2xl border p-2.5 text-base"
              style={inputStyle}
            />
          </div>
          <div>
            <label
              htmlFor={`ws-desc-${workspace.id}`}
              className="text-sm font-semibold text-[var(--text)]"
            >
              Keterangan
            </label>
            <input
              id={`ws-desc-${workspace.id}`}
              {...FIELDS.updateWorkspace.description}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mis. Proyek coding — hanya di komputer ini"
              className="mt-1 w-full rounded-2xl border p-2.5 text-base"
              style={inputStyle}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`ws-repo-${workspace.id}`}
                className="text-sm font-semibold text-[var(--text)]"
              >
                Repo GitHub (boleh kosong)
              </label>
              <input
                id={`ws-repo-${workspace.id}`}
                {...FIELDS.updateWorkspace.githubRepo}
                value={githubRepo}
                onChange={(e) => setGithubRepo(e.target.value)}
                placeholder="pemilik/nama-repo — kosong = hanya di komputer ini"
                className="mt-1 w-full rounded-2xl border p-2.5 text-base"
                style={inputStyle}
              />
            </div>
            <div>
              <label
                htmlFor={`ws-ghacct-${workspace.id}`}
                className="text-sm font-semibold text-[var(--text)]"
              >
                Akun GitHub repo itu
              </label>
              <input
                id={`ws-ghacct-${workspace.id}`}
                {...FIELDS.updateWorkspace.githubAccount}
                value={githubAccount}
                onChange={(e) => setGithubAccount(e.target.value)}
                placeholder="Mis. akun-anda"
                className="mt-1 w-full rounded-2xl border p-2.5 text-base"
                style={inputStyle}
              />
            </div>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
            Mengisi repo di sini menghubungkan proyek ini ke GitHub;
            mengosongkannya membuat proyek ini hanya di komputer ini lagi.
            Folder kerjanya sendiri tidak berubah.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full px-5 py-2.5 text-sm font-bold disabled:opacity-40"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-ink)",
                minHeight: "44px",
              }}
            >
              {update.isPending ? "Menyimpan…" : "Simpan"}
            </button>
            <SmallButton
              ariaLabel={`Batal mengubah proyek ${workspace.name}`}
              onClick={() => {
                setEditing(false);
                setName(workspace.name);
                setDescription(workspace.description);
                setGithubRepo(workspace.github_repo ?? "");
                setGithubAccount(workspace.github_account ?? "");
              }}
              disabled={busy}
            >
              Batal
            </SmallButton>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {!selected && workspace.state === "siap" && (
            <SmallButton
              ariaLabel={`Pilih proyek ${workspace.name}`}
              onClick={() => onSelect(workspace.id)}
              disabled={busy}
            >
              Pilih proyek ini
            </SmallButton>
          )}
          {!workspace.is_default && (
            <SmallButton
              ariaLabel={`Jadikan proyek ${workspace.name} sebagai proyek utama`}
              onClick={() => {
                setActionError(null);
                makeDefault.mutate();
              }}
              disabled={busy}
            >
              Jadikan proyek utama
            </SmallButton>
          )}
          <SmallButton
            ariaLabel={`Ubah proyek ${workspace.name}`}
            onClick={() => setEditing(true)}
            disabled={busy}
          >
            Ubah
          </SmallButton>
          {!workspace.is_default &&
            (confirmingDelete ? (
              <>
                <SmallButton
                  ariaLabel={`Konfirmasi hapus proyek ${workspace.name} dari daftar`}
                  onClick={() => del.mutate()}
                  disabled={busy}
                  danger
                >
                  Yakin hapus dari daftar
                </SmallButton>
                <SmallButton
                  ariaLabel="Batalkan hapus proyek"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={busy}
                >
                  Batal
                </SmallButton>
              </>
            ) : (
              <SmallButton
                ariaLabel={`Hapus proyek ${workspace.name} dari daftar`}
                onClick={() => setConfirmingDelete(true)}
                disabled={busy}
                danger
              >
                Hapus
              </SmallButton>
            ))}
        </div>
      )}
    </article>
  );
}

function ProjectsPanel({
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
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["board"] });
  const onErr = (e: unknown) => {
    setFormError(e instanceof Error ? e.message : String(e));
  };

  const create = useMutation({
    mutationFn: async () =>
      await api.createWorkspace({
        name: name.trim(),
        description: description.trim(),
      }),
    onSuccess: (data) => {
      setName("");
      setDescription("");
      setFormError(null);
      setShowForm(false);
      setNote(
        data.dispatched
          ? "Proyek baru dibuat — agen sedang membuat foldernya; statusnya berubah jadi siap begitu folder selesai dibuat."
          : "Proyek tersimpan, tetapi pembuatan foldernya gagal diteruskan ke agen; lihat catatan di kartunya.",
      );
      invalidate();
    },
    onError: onErr,
  });
  const scan = useMutation({
    mutationFn: async () => await api.scanFolders({}),
    onSuccess: (data) => {
      setFormError(null);
      setNote(
        data.dispatched
          ? "Pencarian dimulai — daftar proyek coding yang ada akan muncul di bawah begitu agen selesai mendaftar."
          : "Pencarian gagal diteruskan ke agen; coba lagi sebentar lagi.",
      );
      invalidate();
    },
    onError: onErr,
  });
  const register = useMutation({
    mutationFn: async (candidateId: number) =>
      await api.registerFolder({ candidateId }),
    onSuccess: () => {
      setNote(null);
      invalidate();
    },
    onError: onErr,
  });

  return (
    <section aria-label="Pilih proyek" className="min-w-0">
      <StepHeader
        step={1}
        title="Pilih"
        accentWord="proyek"
        guide="Ruang ini khusus proyek coding. Perintahmu hanya dikerjakan di proyek coding yang terpilih — tidak ada yang otomatis tersambung ke mana-mana."
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <SmallButton
          ariaLabel="Cari proyek coding yang sudah ada di komputer ini"
          onClick={() => {
            setNote(null);
            setFormError(null);
            scan.mutate();
          }}
          disabled={scan.isPending}
        >
          {scan.isPending ? "Mencari…" : "Cari proyek coding yang sudah ada"}
        </SmallButton>
        {!showForm && (
          <SmallButton
            ariaLabel="Buat proyek baru"
            onClick={() => setShowForm(true)}
          >
            + Proyek baru
          </SmallButton>
        )}
      </div>

      {note && (
        <p className="mt-2 text-sm font-semibold" style={{ color: "var(--accent)" }} role="status">
          {note}
        </p>
      )}
      {formError && (
        <p className="mt-2 text-sm" style={{ color: "var(--danger)" }} role="alert">
          {formError}
        </p>
      )}

      {showForm && (
        <form
          className="mt-4 rounded-[var(--radius)] border p-5 shadow-[var(--shadow)]"
          style={{
            borderColor: "var(--border)",
            backgroundColor: "var(--surface)",
          }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) {
              setFormError("Isi dulu nama proyeknya.");
              return;
            }
            setFormError(null);
            create.mutate();
          }}
        >
          <div className="space-y-3">
            <div>
              <label
                htmlFor="new-workspace-name"
                className="text-sm font-semibold text-[var(--text)]"
              >
                Nama proyek baru
              </label>
              <input
                id="new-workspace-name"
                {...FIELDS.createWorkspace.name}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Aplikasi Kasir Sekolah"
                className="mt-1 w-full rounded-2xl border p-2.5 text-base"
                style={inputStyle}
              />
              <p className="mt-1 text-xs" style={{ color: "var(--dim)" }}>
                Folder proyek coding-nya dibuat otomatis di
                ~/workspace/projects dari nama ini — hanya di komputer ini,
                tanpa GitHub.
              </p>
            </div>
            <div>
              <label
                htmlFor="new-workspace-description"
                className="text-sm font-semibold text-[var(--text)]"
              >
                Keterangan (boleh kosong)
              </label>
              <input
                id="new-workspace-description"
                {...FIELDS.createWorkspace.description}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mis. Aplikasi web untuk presensi guru"
                className="mt-1 w-full rounded-2xl border p-2.5 text-base"
                style={inputStyle}
              />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={create.isPending}
              className="rounded-full px-5 py-2.5 text-sm font-bold disabled:opacity-40"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-ink)",
                minHeight: "44px",
              }}
            >
              {create.isPending ? "Membuat…" : "Buat proyek"}
            </button>
            <SmallButton
              ariaLabel="Batal membuat proyek baru"
              onClick={() => setShowForm(false)}
              disabled={create.isPending}
            >
              Batal
            </SmallButton>
          </div>
        </form>
      )}

      {candidates.length > 0 && (
        <div
          className="mt-4 rounded-[var(--radius)] border-2 border-dashed p-5"
          style={{
            borderColor: "var(--border)",
            backgroundColor: "var(--surface)",
          }}
        >
          <p className="text-sm font-extrabold text-[var(--text)]">
            Proyek coding yang sudah ada — pilih untuk dipakai
          </p>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
            Hanya folder proyek coding di ~/workspace/projects yang berisi
            kode program yang ditampilkan di sini. Folder video, buku, dan
            dokumenmu tidak ikut tercampur.
          </p>
          <ul className="mt-3 space-y-2.5">
            {candidates.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span className="min-w-0">
                  <span className="block break-words text-sm font-semibold text-[var(--text)]">
                    {c.name}
                  </span>
                  <span className="block break-all text-xs" style={{ color: "var(--dim)" }}>
                    {shortDir(c.dir)}
                  </span>
                </span>
                <SmallButton
                  ariaLabel={`Pakai folder ${c.name} sebagai proyek`}
                  onClick={() => register.mutate(c.id)}
                  disabled={register.isPending}
                >
                  Pakai folder ini
                </SmallButton>
              </li>
            ))}
          </ul>
        </div>
      )}

      {workspaces.length === 0 && !showForm && (
        <div
          className="mt-4 rounded-[var(--radius)] border-2 border-dashed p-6 text-center shadow-[var(--shadow)]"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
        >
          <p className="text-base font-semibold text-[var(--text)]">Belum ada proyek coding terdaftar.</p>
          <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
            Buat proyek coding baru, atau cari proyek coding yang sudah ada
            di komputer ini untuk memilih salah satunya.
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-3">
        {workspaces.map((w) => (
          <WorkspaceCard
            key={w.id}
            workspace={w}
            selected={w.id === selectedId}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}

function CheckpointItem({ checkpoint }: { checkpoint: Checkpoint }) {
  const queryClient = useQueryClient();
  const [confirmingRestore, setConfirmingRestore] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["board"] });
  const onErr = (e: unknown) =>
    setActionError(e instanceof Error ? e.message : String(e));

  const restoreCp = useMutation({
    mutationFn: async () => await api.restoreCheckpoint({ checkpointId: checkpoint.id }),
    onSuccess: () => {
      setConfirmingRestore(false);
      invalidate();
    },
    onError: onErr,
  });
  const deleteCp = useMutation({
    mutationFn: async () => await api.deleteCheckpoint({ checkpointId: checkpoint.id }),
    onSuccess: () => {
      setConfirmingDelete(false);
      invalidate();
    },
    onError: onErr,
  });
  const busy = restoreCp.isPending || deleteCp.isPending;

  return (
    <li
      className="rounded-2xl border p-3.5"
      style={{
        borderColor: "var(--border)",
        backgroundColor: "var(--surface-alt)",
      }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-[var(--text)]">
          {checkpoint.label}
        </span>
        <span
          className="text-xs font-bold"
          style={{
            color:
              checkpoint.state === "siap"
                ? "var(--accent)"
                : checkpoint.state === "gagal"
                  ? "var(--danger)"
                  : "var(--warn)",
          }}
        >
          {checkpoint.state === "siap"
            ? "Siap dipakai"
            : checkpoint.state === "gagal"
              ? "Gagal dibuat"
              : checkpoint.state === "membuat"
                ? "Sedang dibuat…"
                : "Sedang mengembalikan…"}
        </span>
      </div>
      <p className="mt-0.5 text-xs" style={{ color: "var(--dim)" }}>
        {formatTime(checkpoint.created_at)} WIB
        {checkpoint.task_id != null
          ? ` · pelindung perintah #${checkpoint.task_id}`
          : " · simpanan manual"}
      </p>
      {checkpoint.note && (
        <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
          {checkpoint.note}
        </p>
      )}
      {actionError && (
        <p className="mt-1.5 text-sm" style={{ color: "var(--danger)" }} role="alert">
          {actionError}
        </p>
      )}
      {(checkpoint.state === "siap" || checkpoint.state === "gagal") && (
        <div className="mt-2 flex flex-wrap gap-2">
          {checkpoint.state === "siap" &&
            (confirmingRestore ? (
              <>
                <SmallButton
                  ariaLabel={`Konfirmasi kembalikan proyek ${checkpoint.workspace_name ?? ""} ke titik simpan ${checkpoint.label}`}
                  onClick={() => {
                    setActionError(null);
                    restoreCp.mutate();
                  }}
                  disabled={busy}
                  danger
                >
                  Yakin kembalikan foldernya
                </SmallButton>
                <SmallButton
                  ariaLabel="Batalkan pengembalian titik simpan"
                  onClick={() => setConfirmingRestore(false)}
                  disabled={busy}
                >
                  Batal
                </SmallButton>
              </>
            ) : (
              <SmallButton
                ariaLabel={`Kembalikan proyek ${checkpoint.workspace_name ?? ""} ke titik simpan ${checkpoint.label}`}
                onClick={() => setConfirmingRestore(true)}
                disabled={busy}
              >
                ↩ Kembalikan ke titik ini
              </SmallButton>
            ))}
          {confirmingDelete ? (
            <>
              <SmallButton
                ariaLabel={`Konfirmasi hapus titik simpan ${checkpoint.label}`}
                onClick={() => {
                  setActionError(null);
                  deleteCp.mutate();
                }}
                disabled={busy}
                danger
              >
                Yakin hapus simpanan
              </SmallButton>
              <SmallButton
                ariaLabel="Batalkan hapus titik simpan"
                onClick={() => setConfirmingDelete(false)}
                disabled={busy}
              >
                Batal
              </SmallButton>
            </>
          ) : (
            <SmallButton
              ariaLabel={`Hapus titik simpan ${checkpoint.label}`}
              onClick={() => setConfirmingDelete(true)}
              disabled={busy}
              danger
            >
              Hapus
            </SmallButton>
          )}
        </div>
      )}
    </li>
  );
}

function CheckpointsSection({
  workspaces,
  checkpoints,
}: {
  workspaces: Workspace[];
  checkpoints: Checkpoint[];
}) {
  return (
    <div>
      <h3 className="text-lg font-extrabold tracking-tight text-[var(--text)]">
        Titik simpan folder
      </h3>
      <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
        Setiap kali sebuah perintah dijalankan, isi folder proyek disimpan
        dulu sebagai titik simpan. Mengembalikan folder akan menimpa isi
        folder proyek saat ini dengan isi simpanan itu (folder node_modules
        dikecualikan — tidak ikut disimpan dan tidak dihapus).
      </p>
      {checkpoints.length === 0 ? (
        <p className="mt-3 text-sm" style={{ color: "var(--dim)" }}>
          Belum ada titik simpan — titik simpan pertama dibuat otomatis saat
          perintah pertamamu dijalankan.
        </p>
      ) : (
        workspaces.map((w) => {
          const list = checkpoints.filter((c) => c.workspace_id === w.id);
          if (list.length === 0) return null;
          return (
            <div key={w.id} className="mt-4">
              <p className="text-sm font-bold text-[var(--text)]">
                Proyek {w.name}{" "}
                <span className="font-semibold" style={{ color: "var(--dim)" }}>
                  ({list.length} titik simpan)
                </span>
              </p>
              <ul className="mt-2 space-y-2.5">
                {list.map((cp) => (
                  <CheckpointItem key={cp.id} checkpoint={cp} />
                ))}
              </ul>
            </div>
          );
        })
      )}
    </div>
  );
}

function AccountCard({
  account,
  models,
}: {
  account: Account;
  models: ModelOption[];
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirmingSwitch, setConfirmingSwitch] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [label, setLabel] = useState(account.label);
  const [plan, setPlan] = useState(account.plan);
  const [model, setModel] = useState(account.model ?? "");
  const [quotaNote, setQuotaNote] = useState(account.quota_note ?? "");

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["board"] });
  const onErr = (e: unknown) =>
    setActionError(e instanceof Error ? e.message : String(e));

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
    onError: onErr,
  });
  const activate = useMutation({
    mutationFn: async () => await api.setActiveAccount({ id: account.id }),
    onSuccess: () => {
      setConfirmingSwitch(false);
      invalidate();
    },
    onError: onErr,
  });
  const check = useMutation({
    mutationFn: async () => await api.checkAccount({ id: account.id }),
    onSuccess: invalidate,
    onError: onErr,
  });
  const del = useMutation({
    mutationFn: async () => await api.deleteAccount({ id: account.id }),
    onSuccess: invalidate,
    onError: onErr,
  });

  const busy =
    update.isPending || activate.isPending || check.isPending || del.isPending;
  const processing = account.state !== "idle";
  const modelLabel = account.model
    ? (models.find((m) => m.id === account.model)?.label ?? account.model)
    : "Bawaan Antigravity (tidak diatur)";

  return (
    <article
      className="min-w-0 rounded-[var(--radius)] border p-5 shadow-[var(--shadow)]"
      style={{
        borderColor: account.is_active ? "var(--accent)" : "var(--border)",
        borderWidth: account.is_active ? "2px" : "1px",
        backgroundColor: "var(--surface)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-all text-base font-extrabold text-[var(--text)]">
          {account.email}
        </p>
        {account.is_active ? (
          <span
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <span
              aria-hidden
              className="inline-block h-2 w-2 animate-pulse rounded-full"
              style={{ backgroundColor: "var(--accent-ink)" }}
            />
            Sedang dipakai
          </span>
        ) : (
          <span
            className="shrink-0 rounded-full px-3 py-1 text-xs font-bold"
            style={{ color: "var(--dim)", backgroundColor: "var(--surface-alt)" }}
          >
            Cadangan
          </span>
        )}
      </div>

      <dl className="mt-3 space-y-1.5 text-sm">
        <div className="flex gap-3">
          <dt className="w-16 shrink-0 font-semibold" style={{ color: "var(--dim)" }}>
            Label
          </dt>
          <dd className="min-w-0 break-words text-[var(--text)]">
            {account.label || "—"}
          </dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-16 shrink-0 font-semibold" style={{ color: "var(--dim)" }}>
            Paket
          </dt>
          <dd className="min-w-0 break-words text-[var(--text)]">
            {account.plan || "—"}
          </dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-16 shrink-0 font-semibold" style={{ color: "var(--dim)" }}>
            Login
          </dt>
          <dd className="min-w-0 break-words text-[var(--text)]">
            {account.is_active
              ? "Sedang login di Antigravity — berkas loginnya tersimpan untuk tukar cepat"
              : "Cadangan — jadikan aktif untuk menukar loginnya ke Antigravity"}
          </dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-16 shrink-0 font-semibold" style={{ color: "var(--dim)" }}>
            Model
          </dt>
          <dd className="min-w-0 break-words text-[var(--text)]">
            {modelLabel}
          </dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-16 shrink-0 font-semibold" style={{ color: "var(--dim)" }}>
            Kuota
          </dt>
          <dd className="min-w-0 break-words text-[var(--text)]">
            {account.quota_note ??
              "Belum ada info — agy tidak menampilkan sisa kuota/token, jadi angka hanya muncul di sini bila pemeriksaan menemukannya atau kamu isi sendiri lewat tombol Ubah."}
          </dd>
        </div>
      </dl>

      {account.state === "switching" && (
        <p className="mt-3 text-sm font-semibold" style={{ color: "var(--accent)" }}>
          Agen sedang menukar login ke akun ini dan memeriksanya…
        </p>
      )}
      {account.state === "checking" && (
        <p className="mt-3 text-sm font-semibold" style={{ color: "var(--accent)" }}>
          Agen sedang memeriksa status login akun ini…
        </p>
      )}
      {account.status_note && (
        <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
          {account.status_note}
          {account.last_checked_at
            ? ` (diperiksa ${formatTime(account.last_checked_at)} WIB)`
            : ""}
        </p>
      )}

      {actionError && (
        <p className="mt-2 text-sm" style={{ color: "var(--danger)" }} role="alert">
          {actionError}
        </p>
      )}

      {editing ? (
        <form
          className="mt-4 space-y-3 border-t pt-3"
          style={{ borderColor: "var(--border)" }}
          onSubmit={(e) => {
            e.preventDefault();
            setActionError(null);
            update.mutate();
          }}
        >
          <div>
            <label
              htmlFor={`label-${account.id}`}
              className="text-sm font-semibold text-[var(--text)]"
            >
              Label
            </label>
            <input
              id={`label-${account.id}`}
              {...FIELDS.updateAccount.label}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Mis. Akun utama / Akun cadangan"
              className="mt-1 w-full rounded-2xl border p-2.5 text-base"
              style={inputStyle}
            />
          </div>
          <div>
            <label
              htmlFor={`plan-${account.id}`}
              className="text-sm font-semibold text-[var(--text)]"
            >
              Paket
            </label>
            <input
              id={`plan-${account.id}`}
              {...FIELDS.updateAccount.plan}
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              placeholder="Mis. Google AI Pro"
              className="mt-1 w-full rounded-2xl border p-2.5 text-base"
              style={inputStyle}
            />
          </div>
          <div>
            <label
              htmlFor={`model-${account.id}`}
              className="text-sm font-semibold text-[var(--text)]"
            >
              Model untuk akun ini
            </label>
            <select
              id={`model-${account.id}`}
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="mt-1 w-full rounded-2xl border p-2.5 text-base"
              style={inputStyle}
            >
              <option value="">Bawaan Antigravity (tidak diatur)</option>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs" style={{ color: "var(--dim)" }}>
              Model terpilih dipakai otomatis untuk perintah yang dijalankan
              selama akun ini aktif.
            </p>
          </div>
          <div>
            <label
              htmlFor={`quota-${account.id}`}
              className="text-sm font-semibold text-[var(--text)]"
            >
              Catatan sisa kuota (diisi sendiri)
            </label>
            <input
              id={`quota-${account.id}`}
              {...FIELDS.updateAccount.quotaNote}
              value={quotaNote}
              onChange={(e) => setQuotaNote(e.target.value)}
              placeholder="Mis. Kuota Pro diperbarui tiap 26 Des"
              className="mt-1 w-full rounded-2xl border p-2.5 text-base"
              style={inputStyle}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full px-5 py-2.5 text-sm font-bold disabled:opacity-40"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-ink)",
                minHeight: "44px",
              }}
            >
              {update.isPending ? "Menyimpan…" : "Simpan"}
            </button>
            <SmallButton
              ariaLabel={`Batal mengubah akun ${account.email}`}
              onClick={() => {
                setEditing(false);
                setLabel(account.label);
                setPlan(account.plan);
                setModel(account.model ?? "");
                setQuotaNote(account.quota_note ?? "");
              }}
              disabled={busy}
            >
              Batal
            </SmallButton>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {!account.is_active &&
            (confirmingSwitch ? (
              <>
                <SmallButton
                  ariaLabel={`Konfirmasi ganti login ke ${account.email}`}
                  onClick={() => {
                    setActionError(null);
                    activate.mutate();
                  }}
                  disabled={busy || processing}
                >
                  Ya, ganti login ke akun ini
                </SmallButton>
                <SmallButton
                  ariaLabel="Batalkan ganti akun"
                  onClick={() => setConfirmingSwitch(false)}
                  disabled={busy}
                >
                  Batal
                </SmallButton>
              </>
            ) : (
              <SmallButton
                ariaLabel={`Jadikan ${account.email} akun aktif`}
                onClick={() => setConfirmingSwitch(true)}
                disabled={busy || processing}
              >
                Jadikan aktif
              </SmallButton>
            ))}
          {account.is_active && (
            <SmallButton
              ariaLabel={`Periksa status akun ${account.email}`}
              onClick={() => {
                setActionError(null);
                check.mutate();
              }}
              disabled={busy || processing}
            >
              Periksa status
            </SmallButton>
          )}
          <SmallButton
            ariaLabel={`Ubah data akun ${account.email}`}
            onClick={() => setEditing(true)}
            disabled={busy || processing}
          >
            Ubah
          </SmallButton>
          {!account.is_active &&
            (confirmingDelete ? (
              <>
                <SmallButton
                  ariaLabel={`Konfirmasi hapus akun ${account.email}`}
                  onClick={() => del.mutate()}
                  disabled={busy}
                  danger
                >
                  Yakin hapus
                </SmallButton>
                <SmallButton
                  ariaLabel="Batalkan hapus akun"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={busy}
                >
                  Batal
                </SmallButton>
              </>
            ) : (
              <SmallButton
                ariaLabel={`Hapus akun ${account.email}`}
                onClick={() => setConfirmingDelete(true)}
                disabled={busy || processing}
                danger
              >
                Hapus
              </SmallButton>
            ))}
        </div>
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
  const [showForm, setShowForm] = useState(false);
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
      setShowForm(false);
      queryClient.invalidateQueries({ queryKey: ["board"] });
    },
    onError: (e) =>
      setFormError(e instanceof Error ? e.message : String(e)),
  });

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-lg font-extrabold tracking-tight text-[var(--text)]">
          Akun Antigravity &amp; model
        </h3>
        {!showForm && (
          <SmallButton
            ariaLabel="Tambah akun Antigravity"
            onClick={() => setShowForm(true)}
          >
            + Tambah akun
          </SmallButton>
        )}
      </div>
      <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
        Antigravity hanya menyimpan satu login aktif, jadi setiap akun cukup
        login dan verifikasi sekali saja di komputer ini — berkas loginnya
        lalu disimpan terpisah per akun. Setelah itu tombol “Jadikan aktif”
        cukup menukar berkas loginnya, tanpa kode verifikasi lagi, dan bisa
        bolak-balik kapan pun (kecuali Google mencabut sesinya). Akun yang
        belum pernah login di komputer ini belum bisa ditukar otomatis —
        agen akan memberi tahu bila login pertamanya masih diperlukan. Kata
        sandi tidak pernah disimpan di sini. Model yang dipakai tiap akun
        diatur lewat tombol Ubah di kartunya.
      </p>

      {showForm && (
        <form
          className="mt-4 rounded-[var(--radius)] border p-5 shadow-[var(--shadow)]"
          style={{
            borderColor: "var(--border)",
            backgroundColor: "var(--surface)",
          }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!email.trim()) {
              setFormError("Isi dulu email akun Google-nya.");
              return;
            }
            setFormError(null);
            add.mutate();
          }}
        >
          <div className="space-y-3">
            <div>
              <label
                htmlFor="new-account-email"
                className="text-sm font-semibold text-[var(--text)]"
              >
                Email akun Google
              </label>
              <input
                id="new-account-email"
                {...FIELDS.addAccount.email}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@contoh.com"
                className="mt-1 w-full rounded-2xl border p-2.5 text-base"
                style={inputStyle}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="new-account-label"
                  className="text-sm font-semibold text-[var(--text)]"
                >
                  Label (boleh kosong)
                </label>
                <input
                  id="new-account-label"
                  {...FIELDS.addAccount.label}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Mis. Akun cadangan"
                  className="mt-1 w-full rounded-2xl border p-2.5 text-base"
                  style={inputStyle}
                />
              </div>
              <div>
                <label
                  htmlFor="new-account-plan"
                  className="text-sm font-semibold text-[var(--text)]"
                >
                  Paket (boleh kosong)
                </label>
                <input
                  id="new-account-plan"
                  {...FIELDS.addAccount.plan}
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  placeholder="Mis. Google AI Pro"
                  className="mt-1 w-full rounded-2xl border p-2.5 text-base"
                  style={inputStyle}
                />
              </div>
            </div>
          </div>
          {formError && (
            <p className="mt-2 text-sm" style={{ color: "var(--danger)" }} role="alert">
              {formError}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={add.isPending}
              className="rounded-full px-5 py-2.5 text-sm font-bold disabled:opacity-40"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-ink)",
                minHeight: "44px",
              }}
            >
              {add.isPending ? "Menyimpan…" : "Simpan akun"}
            </button>
            <SmallButton
              ariaLabel="Batal tambah akun"
              onClick={() => setShowForm(false)}
              disabled={add.isPending}
            >
              Batal
            </SmallButton>
          </div>
        </form>
      )}

      {accounts.length === 0 && !showForm && (
        <div
          className="mt-4 rounded-[var(--radius)] border-2 border-dashed p-6 text-center shadow-[var(--shadow)]"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
        >
          <p className="text-base font-semibold text-[var(--text)]">Belum ada akun tercatat.</p>
          <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
            Tambahkan akun Google cadanganmu supaya pergantian login
            Antigravity tinggal sekali tekan.
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-3">
        {accounts.map((account) => (
          <AccountCard key={account.id} account={account} models={models} />
        ))}
      </div>
    </div>
  );
}

function GithubPanel({
  github,
  workspaceId,
}: {
  github: GithubInfo;
  workspaceId: number | null;
}) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async (instruction: string) =>
      await api.createTask({ instruction, runNow: true, workspaceId }),
    onSuccess: (data) => {
      setErr(null);
      setNote(
        data.dispatched
          ? `Perintah #${data.id} terkirim — hasilnya akan muncul di Langkah 3.`
          : `Perintah #${data.id} tersimpan, tetapi gagal diteruskan ke agen; lihat kartunya di Langkah 3.`,
      );
      queryClient.invalidateQueries({ queryKey: ["board"] });
    },
    onError: (e) => setErr(e instanceof Error ? e.message : String(e)),
  });

  const busy = create.isPending;

  const checkInstruction = `Periksa status sinkronisasi GitHub untuk repo ${github.repo_full} terhadap folder lokal ${github.local_dir}. Folder lokal ini BUKAN clone git, jadi perbandingannya dilakukan lewat koneksi GitHub akun ${github.repo_owner}: laporkan berkas lokal mana yang berbeda dari isi repo saat ini, dan berkas repo mana yang lebih baru dari salinan lokal. Pada pemeriksaan ini JANGAN push atau pull apa pun — hanya laporkan statusnya apa adanya.`;
  const pullInstruction = `Tarik (pull) perubahan terbaru dari GitHub repo ${github.repo_full} ke folder lokal ${github.local_dir} lewat koneksi GitHub akun ${github.repo_owner} (bukan perintah git — folder lokal ini bukan clone git). Bila ada berkas lokal yang sudah diubah dan akan tertimpa, jangan paksa dan jangan timpa — laporkan apa adanya supaya bisa diputuskan manual.`;
  const pushInstruction = `Dorong (push) perubahan di folder lokal ${github.local_dir} ke GitHub repo ${github.repo_full} lewat koneksi GitHub akun ${github.repo_owner} (bukan perintah git — folder lokal ini bukan clone git). Bandingkan dulu isi folder lokal dengan isi repo: bila tidak ada perbedaan, laporkan tidak ada yang perlu di-push. Bila ada berkas yang berubah, sebutkan daftarnya dalam laporan dan jelaskan apa yang didorong dan apa yang belum.`;

  return (
    <div>
      <h3 className="text-lg font-extrabold tracking-tight text-[var(--text)]">
        GitHub — ProyekAnda
      </h3>
      <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
        Folder proyek di komputer ini bukan salinan git biasa, jadi ambil
        dan kirim perubahan dilakukan lewat koneksi GitHub — bukan perintah
        git. Ketiga tombol di bawah membuat perintah yang dikerjakan agen
        lewat koneksi yang tepat; hasilnya muncul di Langkah 3.
      </p>

      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-extrabold tracking-wide" style={{ color: "var(--dim)" }}>
            AKUN GITHUB YANG TERSAMBUNG
          </p>
          <ul className="mt-2 space-y-2">
            {github.accounts.map((a) => (
              <li key={a.login} className="text-sm">
                <span className="font-bold text-[var(--text)]">{a.login}</span>{" "}
                <span
                  className="text-xs font-bold"
                  style={{ color: "var(--accent)" }}
                >
                  · {a.status}
                </span>
                <span className="block text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
                  {a.role}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs leading-relaxed" style={{ color: "var(--dim)" }}>
            Ambil &amp; kirim ProyekAnda selalu lewat koneksi {github.repo_owner}{" "}
            — bukan{" "}
            {github.accounts.find((a) => a.login !== github.repo_owner)?.login ?? "akun lain"}.
          </p>
        </div>

        <div>
          <p className="text-xs font-extrabold tracking-wide" style={{ color: "var(--dim)" }}>
            REPO PROYEK ANDA
          </p>
          <dl className="mt-2 space-y-1.5 text-sm">
            <div className="flex gap-3">
              <dt className="w-16 shrink-0 font-semibold" style={{ color: "var(--dim)" }}>Repo</dt>
              <dd className="min-w-0 break-all text-[var(--text)]">{github.repo_full}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-16 shrink-0 font-semibold" style={{ color: "var(--dim)" }}>Sifat</dt>
              <dd className="text-[var(--text)]">{github.visibility} · {github.stack}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-16 shrink-0 font-semibold" style={{ color: "var(--dim)" }}>Folder</dt>
              <dd className="min-w-0 break-all text-[var(--text)]">{github.local_dir}</dd>
            </div>
          </dl>
          <a
            href={`https://github.com/${github.repo_full}`}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block text-sm font-bold underline"
            style={{ color: "var(--sky)" }}
          >
            Buka repo di GitHub ↗
          </a>
        </div>
      </div>

      {note && (
        <p className="mt-3 text-sm font-semibold" style={{ color: "var(--accent)" }} role="status">
          {note}
        </p>
      )}
      {err && (
        <p className="mt-3 text-sm" style={{ color: "var(--danger)" }} role="alert">
          {err}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <SmallButton
          ariaLabel="Periksa status sinkronisasi GitHub ProyekAnda"
          onClick={() => { setNote(null); setErr(null); create.mutate(checkInstruction); }}
          disabled={busy}
        >
          Periksa status
        </SmallButton>
        <SmallButton
          ariaLabel="Ambil perubahan terbaru dari GitHub ProyekAnda"
          onClick={() => { setNote(null); setErr(null); create.mutate(pullInstruction); }}
          disabled={busy}
        >
          ↓ Ambil dari GitHub
        </SmallButton>
        <SmallButton
          ariaLabel="Kirim perubahan lokal ke GitHub ProyekAnda"
          onClick={() => { setNote(null); setErr(null); create.mutate(pushInstruction); }}
          disabled={busy}
        >
          ↑ Kirim ke GitHub
        </SmallButton>
      </div>
    </div>
  );
}

function ActivityLog({ items }: { items: ActivityItem[] }) {
  return (
    <div>
      <h3 className="text-lg font-extrabold tracking-tight text-[var(--text)]">
        Catatan aktivitas
      </h3>
      {items.length === 0 ? (
        <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
          Belum ada aktivitas tercatat.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex gap-3 text-sm leading-relaxed"
            >
              <span className="shrink-0 font-semibold" style={{ color: "var(--dim)" }}>
                {formatTime(item.created_at)}
              </span>
              <span className="min-w-0 break-words text-[var(--text)]">{item.message}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AdvancedSection({
  accounts,
  models,
  github,
  githubWorkspaceId,
  workspaces,
  checkpoints,
  activity,
}: {
  accounts: Account[];
  models: ModelOption[];
  github: GithubInfo;
  githubWorkspaceId: number | null;
  workspaces: Workspace[];
  checkpoints: Checkpoint[];
  activity: ActivityItem[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="Pengaturan lanjutan" className="mt-12">
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Tutup pengaturan lanjutan" : "Buka pengaturan lanjutan"}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 rounded-[var(--radius)] border p-5 text-left shadow-[var(--shadow)]"
        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
      >
        <span>
          <span className="block text-xl font-extrabold tracking-tight text-[var(--text)]">
            Pengaturan <span className="serif-accent">lanjutan</span>
          </span>
          <span className="mt-0.5 block text-sm" style={{ color: "var(--dim)" }}>
            Ganti akun &amp; model, GitHub, titik simpan, dan catatan
            aktivitas — jarang perlu dibuka.
          </span>
        </span>
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-extrabold"
          style={{ backgroundColor: "var(--surface-alt)", color: "var(--text)" }}
        >
          {open ? "−" : "+"}
        </span>
      </button>
      {open && (
        <div className="mt-4 space-y-8">
          <div
            className="rounded-[var(--radius)] border p-5 shadow-[var(--shadow)] sm:p-6"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <AccountsPanel accounts={accounts} models={models} />
          </div>
          <div
            className="rounded-[var(--radius)] border p-5 shadow-[var(--shadow)] sm:p-6"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <GithubPanel github={github} workspaceId={githubWorkspaceId} />
          </div>
          <div
            className="rounded-[var(--radius)] border p-5 shadow-[var(--shadow)] sm:p-6"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <CheckpointsSection workspaces={workspaces} checkpoints={checkpoints} />
          </div>
          <div
            className="rounded-[var(--radius)] border p-5 shadow-[var(--shadow)] sm:p-6"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <ActivityLog items={activity} />
          </div>
        </div>
      )}
    </section>
  );
}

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
  const checkpoints = board.data?.checkpoints ?? [];
  const accounts = board.data?.accounts ?? [];
  const models = board.data?.models ?? [];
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
  const proyekandaWorkspace = board.data
    ? workspaces.find((w) => w.github_repo === board.data.github.repo_full)
    : undefined;

  return (
    <div className="dotted-bg min-h-screen">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-6xl px-4 pb-14 pt-6 sm:px-6">
        <StatusBar
          workspace={selectedWorkspace}
          account={activeAccount}
          models={models}
        />

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-2">
          {board.data ? (
            <ProjectsPanel
              workspaces={workspaces}
              candidates={candidates}
              selectedId={selectedWorkspace?.id ?? null}
              onSelect={setPickedWorkspaceId}
            />
          ) : (
            <section aria-label="Pilih proyek">
              <StepHeader
                step={1}
                title="Pilih"
                accentWord="proyek"
                guide="Perintahmu hanya dikerjakan di proyek yang terpilih — tidak ada yang otomatis tersambung ke mana-mana."
              />
              <p className="mt-4 text-sm" style={{ color: "var(--dim)" }}>
                Memuat daftar proyek…
              </p>
            </section>
          )}
          <ConsoleForm
            workspaces={workspaces}
            workspaceId={selectedWorkspace?.id ?? null}
          />
        </div>

        <section aria-label="Lihat hasilnya" className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <StepHeader
              step={3}
              title="Lihat"
              accentWord="hasilnya"
              guide="Semua perintahmu dan hasilnya ada di sini. Rencana yang menunggu persetujuanmu tampil paling menonjol."
            />
            {tasks.length > 0 && (
              <p className="text-sm font-semibold" style={{ color: "var(--dim)" }}>
                {runningCount} sedang dikerjakan · {queuedCount} menunggu
                giliran · {tasks.length} total
              </p>
            )}
          </div>

          {board.isPending && (
            <p className="mt-4 text-sm" style={{ color: "var(--dim)" }}>
              Memuat daftar perintah…
            </p>
          )}
          {board.error && (
            <div className="mt-4">
              <p className="text-sm" style={{ color: "var(--danger)" }} role="alert">
                Daftar perintah gagal dimuat.{" "}
                {board.error instanceof Error ? board.error.message : ""}
              </p>
              <div className="mt-2">
                <SmallButton
                  ariaLabel="Muat ulang daftar perintah"
                  onClick={() => board.refetch()}
                >
                  Coba lagi
                </SmallButton>
              </div>
            </div>
          )}

          {board.data && tasks.length === 0 && (
            <div
              className="mt-4 rounded-[var(--radius)] border-2 border-dashed p-6 text-center shadow-[var(--shadow)]"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              <p className="text-base font-semibold text-[var(--text)]">Belum ada perintah.</p>
              <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
                Tulis perintah pertamamu di Langkah 2 — misalnya meminta
                Antigravity memeriksa kode pengingat absen ProyekAnda — lalu
                tekan Jalankan sekarang.
              </p>
            </div>
          )}

          {GROUP_ORDER.map((group) => {
            const groupTasks = tasks.filter(
              (t) => STATUS_META[t.status].group === group,
            );
            if (groupTasks.length === 0) return null;
            return (
              <section key={group} aria-label={group} className="mt-7">
                <h3
                  className="text-base font-extrabold tracking-tight"
                  style={{ color: "var(--dim)" }}
                >
                  {group} ({groupTasks.length})
                </h3>
                <div className="mt-3 grid items-start gap-3 xl:grid-cols-2">
                  {groupTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      checkpoint={checkpoints.find(
                        (c) => c.id === task.checkpoint_id,
                      )}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </section>

        {board.data && (
          <AdvancedSection
            accounts={accounts}
            models={models}
            github={board.data.github}
            githubWorkspaceId={proyekandaWorkspace?.id ?? null}
            workspaces={workspaces}
            checkpoints={checkpoints}
            activity={activity}
          />
        )}
      </main>
    </div>
  );
}
