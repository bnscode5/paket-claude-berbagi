// Actions for Ruang Antigravity — the dedicated work room for Antigravity
// (Google's `agy` CLI) work on the user's projects, starting with ProyekAnda.
//
// The board is user-owned data: the user writes an instruction, and either
// queues it or dispatches it. Dispatching hands the instruction to a
// background agent task (ctx.agent.spawnTask) that actually runs the `agy`
// CLI inside the local ProyekAnda folder and reports the outcome back through
// the saveRunResult action, so the result lands on the same board.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq, isNull } from "drizzle-orm";
import * as schema from "./schema";

const PROJECT_DIR = "/home/pengguna/workspace/projects/proyekanda";
// New workspaces are created under here, and the folder scan looks ONLY
// here: this room is for coding projects, so the picker must never mix in
// the user's other folders (videos, books, PKKM documents, …) that live at
// the top level of ~/workspace.
const PROJECTS_ROOT = "/home/pengguna/workspace/projects";
// Workspace folder snapshots (checkpoints) live here, one folder per
// checkpoint: ~/.antigravity-backups/ws-<workspaceId>/cp-<checkpointId>.
// Preview server pid/log files live under PREVIEWS_ROOT.
const BACKUPS_ROOT = "/home/pengguna/.antigravity-backups";
const PREVIEWS_ROOT = "/home/pengguna/.antigravity-previews";

// Models exactly as listed by `agy models` on this machine (probed
// 2026-11-29). Ids are passed to the CLI via --model.
export const MODEL_OPTIONS: Array<{ id: string; label: string }> = [
  { id: "gemini-4-neon-high", label: "Gemini 4 Neon (High)" },
  { id: "gemini-4-neon-xhigh", label: "Gemini 4 Neon (XHigh)" },
  { id: "gemini-4-neon-medium", label: "Gemini 4 Neon (Medium)" },
  { id: "gemini-4-neon-low", label: "Gemini 4 Neon (Low)" },
  { id: "gemini-4-carbon-medium", label: "Gemini 4 Carbon (Medium)" },
  { id: "gemini-4-carbon-high", label: "Gemini 4 Carbon (High)" },
  { id: "gemini-4-carbon-low", label: "Gemini 4 Carbon (Low)" },
  { id: "gemini-4-argon-medium", label: "Gemini 4 Argon (Medium)" },
  { id: "gemini-4-argon-high", label: "Gemini 4 Argon (High)" },
  { id: "gemini-4-argon-low", label: "Gemini 4 Argon (Low)" },
  { id: "gemini-4-hydrogen-high", label: "Gemini 4 Hydrogen (High)" },
  { id: "gemini-4-hydrogen-xhigh", label: "Gemini 4 Hydrogen (XHigh)" },
  { id: "gemini-4-hydrogen-medium", label: "Gemini 4 Hydrogen (Medium)" },
  { id: "gemini-4-hydrogen-low", label: "Gemini 4 Hydrogen (Low)" },
  { id: "gemini-pro-orchestrator-neon", label: "Orchestrator (Neon)" },
  { id: "gemini-pro-orchestrator", label: "Orchestrator (Carbon)" },
  { id: "gemini-pro-orchestrator-argon", label: "Orchestrator (Argon)" },
  { id: "gemini-3.8-flash-high", label: "Gemini 3.8 Flash (High)" },
  { id: "gemini-3.8-flash-medium", label: "Gemini 3.8 Flash (Medium)" },
  { id: "gemini-3.8-flash-low", label: "Gemini 3.8 Flash (Low)" },
  { id: "claude-opus-5-5-low", label: "Claude Opus 5.5 (Low)" },
  { id: "claude-opus-5-5-medium", label: "Claude Opus 5.5 (Medium)" },
  { id: "claude-opus-5-5-high", label: "Claude Opus 5.5 (High)" },
  { id: "claude-sonnet-5-5-low", label: "Claude Sonnet 5.5 (Low)" },
  { id: "claude-sonnet-5-5-medium", label: "Claude Sonnet 5.5 (Medium)" },
  { id: "claude-sonnet-5-5-high", label: "Claude Sonnet 5.5 (High)" },
  { id: "gpt-oss-120b-medium", label: "GPT-OSS 120B (Medium)" },
];

const MODEL_IDS = MODEL_OPTIONS.map((m) => m.id);

// GitHub connections verified in chat on 29 Nov 2026: two accounts are
// connected to this workspace — akun-kedua (the default account, older repos
// including repo-grup-chat) and akun-anda (ProyekAnda and the other current
// repos). The local ProyekAnda folder is NOT a git clone (no local git
// history), so push/pull for it goes through the akun-anda GitHub
// connection, not ordinary git commands, and must not use the akun-kedua
// account.
export const GITHUB_INFO = {
  accounts: [
    {
      login: "akun-anda",
      role: "Repo aktif — ProyekAnda dan repo-repo saat ini",
      status: "Terhubung",
    },
    {
      login: "akun-kedua",
      role: "Akun bawaan — repo lama, termasuk repo-grup-chat",
      status: "Terhubung",
    },
  ],
  repo_owner: "akun-anda",
  repo_name: "ProyekAnda",
  repo_full: "akun-anda/ProyekAnda",
  visibility: "Private",
  local_dir: PROJECT_DIR,
  stack: "Next.js + TypeScript",
} as const;

const githubShape = z.object({
  accounts: z.array(
    z.object({ login: z.string(), role: z.string(), status: z.string() }),
  ),
  repo_owner: z.string(),
  repo_name: z.string(),
  repo_full: z.string(),
  visibility: z.string(),
  local_dir: z.string(),
  stack: z.string(),
});

const taskShape = z.object({
  id: z.number(),
  instruction: z.string(),
  status: z.enum(["antre", "berjalan", "selesai", "gagal"]),
  result: z.string().nullable(),
  plan: z.string().nullable(),
  plan_state: z.enum(["langsung", "menyusun", "menunggu", "disetujui"]),
  checkpoint_id: z.number().nullable(),
  workspace_id: z.number().nullable(),
  workspace_name: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  finished_at: z.string().nullable(),
});

const checkpointShape = z.object({
  id: z.number(),
  workspace_id: z.number(),
  workspace_name: z.string().nullable(),
  task_id: z.number().nullable(),
  label: z.string(),
  state: z.enum(["membuat", "siap", "gagal", "memulihkan"]),
  note: z.string().nullable(),
  created_at: z.string(),
});

const workspaceShape = z.object({
  id: z.number(),
  name: z.string(),
  dir: z.string(),
  description: z.string(),
  github_repo: z.string().nullable(),
  github_account: z.string().nullable(),
  is_default: z.boolean(),
  state: z.enum(["membuat", "siap", "gagal"]),
  status_note: z.string().nullable(),
  preview_state: z.enum(["mati", "menyala", "jalan", "menghentikan", "gagal"]),
  preview_url: z.string().nullable(),
  preview_note: z.string().nullable(),
  created_at: z.string(),
});

const candidateShape = z.object({
  id: z.number(),
  name: z.string(),
  dir: z.string(),
});

const okResponse = z.object({ ok: z.literal(true) });

const accountShape = z.object({
  id: z.number(),
  email: z.string(),
  label: z.string(),
  plan: z.string(),
  model: z.string().nullable(),
  quota_note: z.string().nullable(),
  is_active: z.boolean(),
  state: z.enum(["idle", "switching", "checking"]),
  status_note: z.string().nullable(),
  last_checked_at: z.string().nullable(),
  created_at: z.string(),
});

type AccountRow = typeof schema.accounts.$inferSelect;

function toAccountShape(row: AccountRow): z.infer<typeof accountShape> {
  return {
    id: row.id,
    email: row.email,
    label: row.label,
    plan: row.plan,
    model: row.model,
    quota_note: row.quotaNote,
    is_active: row.isActive,
    state: row.state,
    status_note: row.statusNote,
    last_checked_at: row.lastCheckedAt
      ? row.lastCheckedAt.toISOString()
      : null,
    created_at: row.createdAt.toISOString(),
  };
}

type TaskRow = typeof schema.tasks.$inferSelect;

function toTaskShape(
  row: TaskRow,
  workspaceName: string | null,
): z.infer<typeof taskShape> {
  return {
    id: row.id,
    instruction: row.instruction,
    status: row.status,
    result: row.result,
    plan: row.plan,
    plan_state: row.planState,
    checkpoint_id: row.checkpointId,
    workspace_id: row.workspaceId,
    workspace_name: workspaceName,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    finished_at: row.finishedAt ? row.finishedAt.toISOString() : null,
  };
}

type CheckpointRow = typeof schema.checkpoints.$inferSelect;

function toCheckpointShape(
  row: CheckpointRow,
  workspaceName: string | null,
): z.infer<typeof checkpointShape> {
  return {
    id: row.id,
    workspace_id: row.workspaceId,
    workspace_name: workspaceName,
    task_id: row.taskId,
    label: row.label,
    state: row.state,
    note: row.note,
    created_at: row.createdAt.toISOString(),
  };
}

type WorkspaceRow = typeof schema.workspaces.$inferSelect;

function toWorkspaceShape(row: WorkspaceRow): z.infer<typeof workspaceShape> {
  return {
    id: row.id,
    name: row.name,
    dir: row.dir,
    description: row.description,
    github_repo: row.githubRepo,
    github_account: row.githubAccount,
    is_default: row.isDefault,
    state: row.state,
    status_note: row.statusNote,
    preview_state: row.previewState,
    preview_url: row.previewUrl,
    preview_note: row.previewNote,
    created_at: row.createdAt.toISOString(),
  };
}

// The workspace a task dispatch runs in. Falls back to the historical
// ProyekAnda folder if the row vanished, so a dispatch never loses its
// working directory.
type WorkspaceTarget = {
  id: number | null;
  name: string;
  dir: string;
  githubRepo: string | null;
  githubAccount: string | null;
};

function toTarget(row: WorkspaceRow): WorkspaceTarget {
  return {
    id: row.id,
    name: row.name,
    dir: row.dir,
    githubRepo: row.githubRepo,
    githubAccount: row.githubAccount,
  };
}

const FALLBACK_TARGET: WorkspaceTarget = {
  id: null,
  name: "ProyekAnda",
  dir: PROJECT_DIR,
  githubRepo: "akun-anda/ProyekAnda",
  githubAccount: "akun-anda",
};

async function resolveWorkspace(
  ctx: Ctx,
  workspaceId: number | null,
): Promise<WorkspaceTarget> {
  const db = ctx.db<typeof schema>();
  if (workspaceId != null) {
    const rows = await db
      .select()
      .from(schema.workspaces)
      .where(eq(schema.workspaces.id, workspaceId))
      .limit(1);
    if (rows[0]) return toTarget(rows[0]);
  }
  const defaults = await db
    .select()
    .from(schema.workspaces)
    .where(eq(schema.workspaces.isDefault, true))
    .limit(1);
  if (defaults[0]) return toTarget(defaults[0]);
  return FALLBACK_TARGET;
}

async function logActivity(ctx: Ctx, taskId: number | null, message: string) {
  const db = ctx.db<typeof schema>();
  await db.insert(schema.activity).values({ taskId, message });
}

// Hands one queued task to a background agent that runs the Antigravity CLI
// in the project folder and reports back via saveRunResult. Returns true when
// the dispatch was accepted; on failure the task is marked gagal with the
// reason, so the board never shows a phantom "berjalan".
async function dispatchTask(
  ctx: Ctx,
  task: { id: number; instruction: string; plan?: string | null },
  target: WorkspaceTarget,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const activeRows = await db
    .select()
    .from(schema.accounts)
    .where(eq(schema.accounts.isActive, true))
    .limit(1);
  const activeAccount = activeRows[0];
  const loginLine = activeAccount
    ? `sudah login sebagai ${activeAccount.email}`
    : "sudah login (akun aktif belum tercatat di papan akun)";
  const modelLine =
    activeAccount?.model != null
      ? ` Model bawaan akun aktif adalah "${activeAccount.model}": tambahkan flag --model ${activeAccount.model} pada setiap pemanggilan agy untuk tugas ini.`
      : "";
  const githubLine =
    target.githubRepo != null
      ? ` Workspace ini terhubung ke repo GitHub ${target.githubRepo} lewat koneksi akun ${target.githubAccount ?? "yang tercatat di panel GitHub"}. Perhatian: folder lokal ini BUKAN clone git (tidak ada riwayat git lokal), jadi bila instruksi menyangkut push/pull, lakukan lewat koneksi GitHub akun tersebut — bukan perintah git biasa.`
      : " Workspace ini LOKAL SAJA — TIDAK terhubung ke GitHub sama sekali. Semua pekerjaan hanya di dalam folder lokal ini; jangan push, pull, atau menyentuh GitHub dalam bentuk apa pun untuk tugas ini.";
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Antigravity milik pengguna.",
    "",
    `Tugasmu: jalankan instruksi berikut memakai Antigravity CLI (binary \`agy\`, terpasang di ~/.local/bin/agy, ${loginLine}) di dalam folder workspace "${target.name}" (${target.dir}).${modelLine}${githubLine}`,
    "",
    "Instruksi pengguna:",
    '"""',
    task.instruction,
    '"""',
    ...(task.plan
      ? [
          "",
          "Rencana kerja yang SUDAH DISETUJUI pengguna untuk tugas ini — ikuti rencana ini langkah demi langkah; menyimpanglah hanya bila ada halangan teknis nyata, dan sebutkan penyimpangannya dalam laporan:",
          '"""',
          task.plan,
          '"""',
        ]
      : []),
    "",
    "Cara kerja:",
    `1. Bekerja dari folder ${target.dir}. Jalankan agy secara non-interaktif (mode print; periksa \`agy --help\` bila perlu untuk format flag-nya) dengan prompt yang meneruskan instruksi pengguna di atas secara utuh, dalam konteks folder workspace tersebut.`,
    `2. Biarkan agy bekerja sampai selesai, lalu periksa hasil kerjanya sendiri (daftar berkas yang berubah di ${target.dir} dan ringkasan perubahannya; folder ini bukan clone git, jadi jangan mengandalkan git status/diff) agar laporanmu mencerminkan apa yang benar-benar berubah, bukan sekadar klaim agy.`,
    target.githubRepo != null
      ? "3. JANGAN push ke GitHub kecuali instruksi pengguna secara eksplisit memintanya; push pun dilakukan lewat koneksi GitHub, bukan perintah git."
      : "3. Workspace ini lokal saja: jangan hubungkan ke GitHub, jangan buat repo, dan jangan push/pull apa pun.",
    `4. Laporkan hasil akhir lewat action saveRunResult dengan taskId=${task.id}: outcome "selesai" bila instruksi terlaksana, "gagal" bila tidak bisa dijalankan atau agy error. Isi summary dalam Bahasa Indonesia (maksimal sekitar 200 kata): apa yang dikerjakan agy, berkas apa saja yang berubah, dan hal penting yang perlu pengguna tahu (termasuk pesan error bila ada).`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveRunResult",
    dedupeKey: `antigravity-task-${task.id}-${Date.now()}`,
  });

  const now = new Date();
  if (res.ok) {
    await db
      .update(schema.tasks)
      .set({
        status: "berjalan",
        agentTaskId: res.taskId,
        result: null,
        finishedAt: null,
        updatedAt: now,
      })
      .where(eq(schema.tasks.id, task.id));
    await logActivity(
      ctx,
      task.id,
      `Tugas #${task.id} diteruskan ke agen — Antigravity mulai bekerja di workspace ${target.name}.`,
    );
    return true;
  }

  await db
    .update(schema.tasks)
    .set({
      status: "gagal",
      result: `Tugas tidak berhasil diteruskan ke agen: ${res.error}`,
      finishedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.tasks.id, task.id));
  await logActivity(
    ctx,
    task.id,
    `Tugas #${task.id} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that composes a PLAN for a task without executing
// anything: it inspects the workspace folder, asks agy (in a plan-only
// prompt) how it would carry out the instruction, and reports the plan
// back through saveTaskPlan. The task only executes after the user
// approves the plan (approvePlan).
async function dispatchPlanComposer(
  ctx: Ctx,
  task: { id: number; instruction: string },
  target: WorkspaceTarget,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const message = [
    "Kamu adalah agen perencana untuk Ruang Antigravity milik pengguna.",
    "",
    `Tugasmu: susun RENCANA KERJA untuk instruksi berikut di dalam folder workspace "${target.name}" (${target.dir}) — TANPA mengubah satu berkas pun. Ini mode rencana dulu: pengguna akan membaca, menyetujui, atau mengoreksi rencanamu sebelum eksekusi apa pun dimulai.`,
    "",
    "Instruksi pengguna:",
    '"""',
    task.instruction,
    '"""',
    "",
    "Langkah kerja:",
    `1. Jelajahi folder ${target.dir} secukupnya untuk memahami struktur proyeknya (daftar berkas, berkas konfigurasi utama seperti package.json bila ada) — hanya membaca, jangan menulis/mengubah apa pun.`,
    `2. Jalankan Antigravity CLI (\`agy\` di ~/.local/bin/agy, mode print non-interaktif) dari folder ${target.dir} dengan prompt yang meminta rencana langkah demi langkah untuk instruksi di atas dan secara eksplisit melarang agy mengubah berkas apa pun pada tahap ini.`,
    "3. Gabungkan temuanmu sendiri dan jawaban agy menjadi SATU rencana yang konkret dalam Bahasa Indonesia: langkah-langkah bernomor, berkas/folder mana saja yang kemungkinan akan dibuat/diubah/dihapus di tiap langkah, cara memverifikasi hasilnya, dan risiko atau hal yang perlu diperhatikan pengguna. Maksimal sekitar 400 kata, format teks biasa (boleh memakai penomoran dan baris baru, tanpa tabel).",
    `4. Laporkan rencana itu lewat action saveTaskPlan dengan taskId=${task.id} dan plan=rencana lengkapnya. JANGAN memanggil saveRunResult — tugas ini belum dieksekusi sama sekali.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveTaskPlan",
    dedupeKey: `antigravity-plan-${task.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(
      ctx,
      task.id,
      `Tugas #${task.id}: agen sedang menyusun rencana dulu di workspace ${target.name} — belum ada yang dieksekusi.`,
    );
    return true;
  }
  await db
    .update(schema.tasks)
    .set({
      planState: "langsung",
      result: `Penyusunan rencana gagal diteruskan ke agen: ${res.error}. Tugas dikembalikan ke mode langsung — kamu bisa menjalankannya dari kartu tugas.`,
      updatedAt: now,
    })
    .where(eq(schema.tasks.id, task.id));
  await logActivity(
    ctx,
    task.id,
    `Tugas #${task.id}: penyusunan rencana gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// The single entry point for executing a task: it first registers a
// checkpoint of the target workspace folder and dispatches the snapshot
// agent; the actual task dispatch happens in saveCheckpoint once the
// snapshot is safely stored, so a run NEVER starts before its rollback
// point exists. Workspaces without a registry row (the historical
// fallback target) skip the checkpoint and dispatch directly.
async function startExecution(
  ctx: Ctx,
  task: { id: number; instruction: string; plan?: string | null },
  target: WorkspaceTarget,
): Promise<boolean> {
  if (target.id == null) {
    return dispatchTask(ctx, task, target);
  }
  const db = ctx.db<typeof schema>();
  const inserted = await db
    .insert(schema.checkpoints)
    .values({
      workspaceId: target.id,
      taskId: task.id,
      label: `Sebelum tugas #${task.id}`,
      dir: "",
      state: "membuat",
    })
    .returning({ id: schema.checkpoints.id });
  const cp = inserted[0];
  if (!cp) return dispatchTask(ctx, task, target);
  const dir = `${BACKUPS_ROOT}/ws-${target.id}/cp-${cp.id}`;
  await db
    .update(schema.checkpoints)
    .set({ dir })
    .where(eq(schema.checkpoints.id, cp.id));
  await db
    .update(schema.tasks)
    .set({ checkpointId: cp.id, updatedAt: new Date() })
    .where(eq(schema.tasks.id, task.id));
  return dispatchCheckpointSnapshot(
    ctx,
    { id: cp.id, dir },
    task,
    target,
  );
}

// Dispatches an agent that physically copies the workspace folder into
// the checkpoint folder (excluding node_modules and .next — dependency
// and build-cache folders that can be regenerated) and reports back
// through saveCheckpoint, which then dispatches the protected task.
async function dispatchCheckpointSnapshot(
  ctx: Ctx,
  checkpoint: { id: number; dir: string },
  task: { id: number; instruction: string; plan?: string | null },
  target: WorkspaceTarget,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Antigravity milik pengguna.",
    "",
    `Tugasmu: buat snapshot (checkpoint) folder workspace "${target.name}" (${target.dir}) ke folder ${checkpoint.dir}, supaya pekerjaan tugas #${task.id} nanti bisa dikembalikan (rollback) ke keadaan persis seperti sekarang bila hasilnya jelek.`,
    "",
    "Langkah kerja:",
    `1. Buat folder tujuan: \`mkdir -p ${checkpoint.dir}\`.`,
    `2. Salin SELURUH isi ${target.dir} ke ${checkpoint.dir} dengan mempertahankan struktur dan atribut (mis. \`cp -a ${target.dir}/. ${checkpoint.dir}/\`), KECUALI folder \`node_modules\` dan \`.next\` di tingkat mana pun — keduanya folder dependensi/cache build yang bisa dibuat ulang, jadi lewati agar snapshot cepat dan hemat ruang. Bila folder sumbernya kosong, snapshot kosong pun sah.`,
    `3. Verifikasi: bandingkan daftar berkas hasil salinan dengan sumbernya (di luar yang dikecualikan) dan pastikan tidak ada error penyalinan. JANGAN mengubah isi folder sumber sama sekali, dan jangan menyentuh folder lain.`,
    `4. Laporkan lewat action saveCheckpoint dengan checkpointId=${checkpoint.id}: ok=true bila snapshot lengkap dan terverifikasi. Isi message dalam Bahasa Indonesia, singkat: berapa berkas tersalin dan ukuran totalnya (mis. dari \`du -sh\`), atau alasan kegagalannya. Setelah laporanmu diterima, sistem otomatis menjalankan tugas #${task.id} — kamu TIDAK perlu menjalankan tugas itu.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveCheckpoint",
    dedupeKey: `antigravity-checkpoint-${checkpoint.id}-${Date.now()}`,
  });
  if (res.ok) {
    await logActivity(
      ctx,
      task.id,
      `Tugas #${task.id}: checkpoint folder workspace ${target.name} sedang dibuat — tugas dijalankan begitu snapshot aman.`,
    );
    return true;
  }
  await db
    .update(schema.checkpoints)
    .set({
      state: "gagal",
      note: `Snapshot gagal diteruskan ke agen: ${res.error}`,
    })
    .where(eq(schema.checkpoints.id, checkpoint.id));
  const now = new Date();
  await db
    .update(schema.tasks)
    .set({
      status: "gagal",
      result: `Tugas tidak dijalankan karena checkpoint folder workspace gagal dibuat: ${res.error}`,
      finishedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.tasks.id, task.id));
  await logActivity(
    ctx,
    task.id,
    `Tugas #${task.id} tidak dijalankan — checkpoint gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that rolls a workspace folder back to a checkpoint:
// it empties the workspace folder (except node_modules, which snapshots
// never contained) and copies the snapshot back in. Reports through
// saveRestoreResult.
async function dispatchRestore(
  ctx: Ctx,
  checkpoint: { id: number; dir: string; label: string },
  target: WorkspaceTarget,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Antigravity milik pengguna.",
    "",
    `Tugasmu: KEMBALIKAN (rollback) folder workspace "${target.name}" (${target.dir}) ke keadaan checkpoint "${checkpoint.label}" yang tersimpan di ${checkpoint.dir}.`,
    "",
    "Langkah kerja:",
    `1. Pastikan folder snapshot ${checkpoint.dir} ada dan tidak kosong (kecuali bila workspace aslinya memang kosong). Bila snapshot tidak ditemukan, JANGAN hapus apa pun — langsung laporkan kegagalan.`,
    `2. Kosongkan isi folder ${target.dir} — hapus semua isinya KECUALI folder \`node_modules\` (snapshot memang tidak menyertakan node_modules, dan menghapusnya hanya akan memaksa install ulang). Folder ${target.dir} itu sendiri JANGAN dihapus, hanya isinya.`,
    `3. Salin seluruh isi ${checkpoint.dir} kembali ke ${target.dir} dengan \`cp -a\`.`,
    "4. Verifikasi dengan mendaftar isi folder hasil pengembalian dan membandingkannya dengan isi snapshot. JANGAN menyentuh folder lain selain dua folder di atas, dan jangan menghapus folder snapshotnya.",
    `5. Laporkan lewat action saveRestoreResult dengan checkpointId=${checkpoint.id}: ok=true bila folder workspace sekarang persis seperti isi snapshot. Isi message dalam Bahasa Indonesia, singkat: apa yang dikembalikan dan hasil verifikasinya, atau alasan kegagalannya.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveRestoreResult",
    dedupeKey: `antigravity-restore-${checkpoint.id}-${Date.now()}`,
  });
  if (res.ok) {
    await logActivity(
      ctx,
      null,
      `Pengembalian workspace ${target.name} ke checkpoint "${checkpoint.label}" dimulai.`,
    );
    return true;
  }
  await db
    .update(schema.checkpoints)
    .set({
      state: "siap",
      note: `Pengembalian gagal diteruskan ke agen: ${res.error}`,
    })
    .where(eq(schema.checkpoints.id, checkpoint.id));
  await logActivity(
    ctx,
    null,
    `Pengembalian workspace ${target.name} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that starts the workspace's local dev/preview
// server in the background on this machine and reports the URL through
// savePreviewStatus. The server is left running until stopPreview.
async function dispatchPreviewStart(
  ctx: Ctx,
  target: WorkspaceTarget,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  if (target.id == null) return false;
  const pidFile = `${PREVIEWS_ROOT}/ws-${target.id}.pid`;
  const logFile = `${PREVIEWS_ROOT}/ws-${target.id}.log`;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Antigravity milik pengguna.",
    "",
    `Tugasmu: nyalakan server preview lokal untuk workspace "${target.name}" (${target.dir}) di mesin ini, supaya pengguna bisa meninjau hasil edit SEBELUM apa pun di-push ke GitHub.`,
    "",
    "Langkah kerja:",
    `1. Periksa isi ${target.dir}: bila ada package.json, pakai skrip "dev" di dalamnya (bila tidak ada, skrip "start"); manajer paketnya ikuti berkas kunci yang ada (bun.lock/bun.lockb → bun, pnpm-lock.yaml → pnpm, yarn.lock → yarn, selain itu npm). Bila tidak ada package.json tetapi ada berkas HTML, jalankan server statis \`python3 -m http.server\`. Bila foldernya kosong atau tidak ada cara masuk akal untuk menyajikan preview, laporkan kegagalan dengan alasannya — jangan mengarang server.`,
    `2. Pilih port bebas mulai dari 3100 (periksa dengan \`ss -ltn\` atau percobaan curl) dan nyalakan servernya di latar belakang dari folder ${target.dir} dengan port itu (lewat variabel lingkungan PORT dan/atau flag --port sesuai jenis servernya), contoh pola: \`mkdir -p ${PREVIEWS_ROOT} && cd ${target.dir} && nohup <perintah> > ${logFile} 2>&1 & echo $! > ${pidFile}\`. Simpan PID proses utamanya persis ke ${pidFile} dan log-nya ke ${logFile}.`,
    "3. Tunggu sampai server benar-benar merespons: coba `curl -s -o /dev/null -w \"%{http_code}\"` ke http://localhost:<port> beberapa kali selama maksimal ~90 detik. Kode 2xx/3xx berarti hidup.",
    `4. Laporkan lewat action savePreviewStatus dengan workspaceId=${target.id}: state "jalan" + url "http://localhost:<port>" bila server merespons; state "gagal" bila tidak bisa menyala. Isi note dalam Bahasa Indonesia, singkat: perintah yang dipakai, port-nya, dan bila gagal, cuplikan akhir log yang menjelaskan sebabnya.`,
    "5. Server ini SENGAJA dibiarkan menyala setelah kamu selesai — jangan dimatikan. Jangan mengubah berkas proyek apa pun dan jangan menyentuh GitHub.",
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "savePreviewStatus",
    dedupeKey: `antigravity-preview-start-${target.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(
      ctx,
      null,
      `Server preview workspace ${target.name} sedang dinyalakan.`,
    );
    return true;
  }
  await db
    .update(schema.workspaces)
    .set({
      previewState: "gagal",
      previewUrl: null,
      previewNote: `Penyalakan preview gagal diteruskan ke agen: ${res.error}`,
      updatedAt: now,
    })
    .where(eq(schema.workspaces.id, target.id));
  await logActivity(
    ctx,
    null,
    `Server preview workspace ${target.name} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that stops the workspace's preview server (via the
// pidfile written at start, falling back to killing whatever listens on
// the recorded port) and reports through savePreviewStatus.
async function dispatchPreviewStop(
  ctx: Ctx,
  target: WorkspaceTarget,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  if (target.id == null) return false;
  const pidFile = `${PREVIEWS_ROOT}/ws-${target.id}.pid`;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Antigravity milik pengguna.",
    "",
    `Tugasmu: matikan server preview lokal workspace "${target.name}" yang sedang berjalan untuk folder ${target.dir}.`,
    "",
    "Langkah kerja:",
    `1. Baca PID dari ${pidFile} dan hentikan proses itu beserta anak-anak prosesnya (mis. \`pkill -P <pid>\` lalu \`kill <pid>\`; beri waktu beberapa detik, lalu \`kill -9\` bila masih hidup). Bila pidfile tidak ada atau prosesnya sudah mati, cari proses yang mendengarkan port preview workspace ini (dari catatan url di panel, atau \`ss -ltnp\`) dan hentikan proses itu.`,
    `2. Verifikasi port-nya sudah bebas (curl ke url-nya harus gagal tersambung) dan hapus berkas ${pidFile}.`,
    `3. Laporkan lewat action savePreviewStatus dengan workspaceId=${target.id}: state "mati" bila server sudah berhenti; state "gagal" bila tidak bisa dihentikan. Isi note dalam Bahasa Indonesia, singkat. Jangan mengubah berkas proyek apa pun.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "savePreviewStatus",
    dedupeKey: `antigravity-preview-stop-${target.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(
      ctx,
      null,
      `Server preview workspace ${target.name} sedang dimatikan.`,
    );
    return true;
  }
  await db
    .update(schema.workspaces)
    .set({
      previewState: "jalan",
      previewNote: `Perintah berhenti gagal diteruskan ke agen: ${res.error}`,
      updatedAt: now,
    })
    .where(eq(schema.workspaces.id, target.id));
  await logActivity(
    ctx,
    null,
    `Perintah berhenti preview workspace ${target.name} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that deletes a checkpoint's snapshot folder from
// disk after its registry row was removed. Reports through
// saveCheckpointCleanup (activity log only).
async function dispatchCheckpointCleanup(
  ctx: Ctx,
  checkpoint: { id: number; dir: string },
): Promise<void> {
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Antigravity milik pengguna.",
    "",
    `Tugasmu: hapus folder snapshot checkpoint yang sudah tidak terdaftar, yaitu PERSIS folder ${checkpoint.dir} beserta seluruh isinya (\`rm -rf\`).`,
    "",
    "Perhatian: hapus HANYA folder itu. Jangan menyentuh folder workspace mana pun atau folder snapshot lain.",
    `Setelah selesai (atau gagal), laporkan lewat action saveCheckpointCleanup dengan checkpointId=${checkpoint.id}, ok=true/false, dan message singkat berbahasa Indonesia.`,
  ].join("\n");
  await ctx.agent.spawnTask(message, {
    expectsAction: "saveCheckpointCleanup",
    dedupeKey: `antigravity-cp-cleanup-${checkpoint.id}-${Date.now()}`,
  });
}

// Dispatches an agent that physically switches the agy CLI login to the
// target account using the token-swap setup verified on this machine and
// approved by the user in chat (29 Nov 2026): agy keeps ONE live OAuth
// token at ~/.gemini/antigravity-cli/antigravity-oauth-token, and every
// account that has completed one interactive Google sign-in has a saved
// copy at ~/.gemini/antigravity-cli/profiles/<email-local-part>.token
// (akun-anda.token is already saved and verified). Switching copies the
// target's saved token over the live one — helper script
// ~/workspace/antigravity/ganti-akun.sh <name> does exactly that — and
// verifies with `agy models`, so no new verification code is needed
// unless Google revokes the session. Token contents never enter the
// artifact DB or any report. If the target account has no saved token
// yet, the agent leaves the live login untouched and reports that the
// user must complete that one first interactive sign-in.
async function dispatchAccountSwitch(
  ctx: Ctx,
  target: { id: number; email: string },
  currentEmail: string | null,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const targetName = target.email.split("@")[0] ?? target.email;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Antigravity milik pengguna.",
    "",
    `Tugasmu: ganti login Antigravity CLI (\`agy\`, terpasang di ~/.local/bin/agy) di mesin ini ke akun Google ${target.email} dengan cara menukar berkas token tersimpan.`,
    "",
    "Latar belakang teknis (sudah diverifikasi di mesin ini): agy TIDAK punya perintah login/logout. Token OAuth yang sedang aktif hanya satu berkas: ~/.gemini/antigravity-cli/antigravity-oauth-token. Salinan token per akun tersimpan di ~/.gemini/antigravity-cli/profiles/<nama>.token, dengan <nama> = bagian email sebelum tanda @ (contoh: akun-anda untuk akun-anda@contoh.com). Berkas ~/.gemini/antigravity-cli/profiles/aktif.txt menandai akun yang tokennya sedang terpasang (isinya bisa berupa email lengkap atau nama singkat). Skrip pembantu: ~/workspace/antigravity/ganti-akun.sh <nama> menyalin profiles/<nama>.token ke token aktif, mengatur izin 600, dan memperbarui aktif.txt.",
    currentEmail
      ? `Menurut papan akun, yang sedang login saat ini: ${currentEmail}.`
      : "Akun yang sedang login saat ini tidak tercatat di papan; tentukan dari aktif.txt.",
    "",
    "Langkah kerja:",
    "1. Baca ~/.gemini/antigravity-cli/profiles/aktif.txt untuk mengetahui token akun mana yang sedang terpasang (potong bagian sesudah @ bila isinya email lengkap). Bila aktif.txt tidak ada, pakai email akun aktif dari papan di atas; bila keduanya tidak diketahui, perlakukan token aktif sekarang sebagai milik akun tak dikenal dan tetap cadangkan sebelum mengganti.",
    "2. Cadangkan token aktif sekarang: bila nama akunnya diketahui dan salinannya di profiles/<nama>.token belum sama persis (periksa dengan cmp -s), salin ~/.gemini/antigravity-cli/antigravity-oauth-token ke profiles/<nama>.token lalu chmod 600. Bila nama akunnya tidak diketahui, salin ke profiles/cadangan-tak-dikenal.token.",
    `3. Periksa apakah ~/.gemini/antigravity-cli/profiles/${targetName}.token sudah ada (token tersimpan untuk akun tujuan ${target.email}).`,
    `4a. BILA ADA: jalankan ~/workspace/antigravity/ganti-akun.sh ${targetName} (bila skrip gagal, lakukan setaranya secara manual: cp profiles/${targetName}.token ke antigravity-oauth-token, chmod 600, tulis "${targetName}" ke aktif.txt). Lalu verifikasi dengan \`agy models\` — perintah itu harus berhasil memuat daftar model (bukti login akun tujuan valid).`,
    "4b. BILA TIDAK ADA: JANGAN ubah token yang sekarang aktif sama sekali. Laporkan bahwa akun tujuan belum pernah login di mesin ini — pengguna perlu masuk SATU kali secara interaktif dengan akun itu (menjalankan agy lalu menyelesaikan login Google dan pemeriksaan kelayakan); setelah login pertama itu berhasil, tokennya disimpan ke profiles/ dan pergantian berikutnya cukup tukar token tanpa kode verifikasi lagi.",
    "5. JANGAN PERNAH menampilkan, menyalin ke tempat lain, atau menuliskan isi berkas token apa pun ke dalam laporan. Yang boleh dilaporkan hanya: berhasil/gagal, dan fakta yang terlihat dari perintah verifikasi.",
    `6. Laporkan hasil akhir lewat action saveAccountSwitch dengan accountId=${target.id}: ok=true bila login CLI sekarang benar-benar memakai akun ${target.email} (terverifikasi lewat \`agy models\`), ok=false bila belum bisa. Isi message dalam Bahasa Indonesia, singkat: apa yang terjadi dan, bila gagal, apa yang perlu dilakukan pengguna.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveAccountSwitch",
    dedupeKey: `antigravity-switch-${target.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await db
      .update(schema.accounts)
      .set({ state: "switching", updatedAt: now })
      .where(eq(schema.accounts.id, target.id));
    await logActivity(
      ctx,
      null,
      `Pergantian login ke ${target.email} dimulai — agen sedang menukar kredensial CLI.`,
    );
    return true;
  }
  await db
    .update(schema.accounts)
    .set({
      state: "idle",
      statusNote: `Pergantian gagal diteruskan ke agen: ${res.error}`,
      updatedAt: now,
    })
    .where(eq(schema.accounts.id, target.id));
  await logActivity(
    ctx,
    null,
    `Pergantian login ke ${target.email} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that checks what the CLI can actually report about
// the currently logged-in account: whether `agy models` loads, which model
// ids exist, and any remaining-quota info that is genuinely visible (the
// CLI has no quota command, so usually there is none — the agent must say
// so rather than guess).
async function dispatchAccountCheck(
  ctx: Ctx,
  account: { id: number; email: string },
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Antigravity milik pengguna.",
    "",
    `Tugasmu: periksa status login Antigravity CLI (\`agy\` di ~/.local/bin/agy) yang saat ini tercatat memakai akun ${account.email}, lalu laporkan fakta yang benar-benar bisa diverifikasi.`,
    "",
    "Langkah kerja:",
    "1. Jalankan `agy models` dan catat apakah daftar model berhasil dimuat (itu bukti login masih valid) serta model apa saja yang tersedia.",
    "2. Baca penanda ~/.gemini/antigravity-cli/profiles/aktif.txt (isinya nama akun atau email, BUKAN rahasia) dan periksa apakah berkas token tersimpan ~/.gemini/antigravity-cli/profiles/<nama-akun-ini>.token ada — <nama> adalah bagian email sebelum tanda @. Ini memastikan token akun ini memang sudah tersimpan untuk pergantian cepat berikutnya. JANGAN membuka atau menampilkan isi berkas token apa pun.",
    "3. Cari info sisa kuota/token yang BENAR-BENAR ditampilkan CLI (periksa `agy --help` dan subcommand yang ada). Perhatian: agy tidak punya perintah kuota — bila memang tidak ada info kuota yang terlihat, katakan apa adanya; JANGAN mengarang angka sisa token/kuota.",
    "4. JANGAN menampilkan isi berkas kredensial/token apa pun.",
    `5. Laporkan lewat action saveAccountCheck dengan accountId=${account.id}: loginOk=true bila \`agy models\` berhasil dimuat. Isi quotaNote HANYA bila ada info kuota nyata yang terlihat dari CLI (salin apa adanya); bila tidak ada, kosongkan/null. Isi message dalam Bahasa Indonesia, singkat: status login, apakah token tersimpan akun ini ada, jumlah model yang tersedia, dan catatan kuota apa adanya.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveAccountCheck",
    dedupeKey: `antigravity-check-${account.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await db
      .update(schema.accounts)
      .set({ state: "checking", updatedAt: now })
      .where(eq(schema.accounts.id, account.id));
    await logActivity(
      ctx,
      null,
      `Pemeriksaan status akun ${account.email} dimulai.`,
    );
    return true;
  }
  await db
    .update(schema.accounts)
    .set({
      state: "idle",
      statusNote: `Pemeriksaan gagal diteruskan ke agen: ${res.error}`,
      updatedAt: now,
    })
    .where(eq(schema.accounts.id, account.id));
  await logActivity(
    ctx,
    null,
    `Pemeriksaan akun ${account.email} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that physically creates a new workspace folder on
// disk (mkdir -p under ~/workspace/projects) and reports back through
// saveWorkspaceSetup. Creating the folder never connects anything to
// GitHub — a new workspace is local-only unless the user later links a
// repo to it by hand.
async function dispatchWorkspaceCreate(
  ctx: Ctx,
  workspace: { id: number; name: string; dir: string },
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Antigravity milik pengguna.",
    "",
    `Tugasmu: buat folder workspace baru bernama "${workspace.name}" di ${workspace.dir}.`,
    "",
    "Langkah kerja:",
    `1. Jalankan \`mkdir -p ${workspace.dir}\` untuk membuat foldernya (folder induk ${PROJECTS_ROOT} sudah ada).`,
    `2. Verifikasi foldernya benar-benar ada dan bisa ditulis: jalankan \`ls -ld ${workspace.dir}\` dan pastikan tidak ada error.`,
    "3. JANGAN membuat repo git, JANGAN menghubungkan ke GitHub, dan jangan mengisi folder dengan berkas contoh apa pun — workspace baru ini lokal saja dan sengaja kosong.",
    `4. Laporkan hasil akhir lewat action saveWorkspaceSetup dengan workspaceId=${workspace.id}: ok=true bila foldernya ada dan bisa dipakai, ok=false bila gagal. Isi message dalam Bahasa Indonesia, singkat: apa yang terjadi dan, bila gagal, alasannya.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveWorkspaceSetup",
    dedupeKey: `antigravity-ws-create-${workspace.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(
      ctx,
      null,
      `Pembuatan folder workspace "${workspace.name}" dimulai — agen sedang membuat ${workspace.dir}.`,
    );
    return true;
  }
  await db
    .update(schema.workspaces)
    .set({
      state: "gagal",
      statusNote: `Pembuatan folder gagal diteruskan ke agen: ${res.error}`,
      updatedAt: now,
    })
    .where(eq(schema.workspaces.id, workspace.id));
  await logActivity(
    ctx,
    null,
    `Pembuatan folder workspace "${workspace.name}" gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that lists the CODING project folders that already
// exist on this machine — only direct subfolders of ~/workspace/projects
// that actually look like code projects — and reports them back through
// saveFolderScan, so the user can pick one to register as a workspace.
// The rest of ~/workspace (video projects, books, PKKM documents, media,
// archives) is deliberately never scanned: this room is coding-only, and
// mixing those folders in is exactly what confused the user. The scan
// itself registers nothing.
async function dispatchFolderScan(ctx: Ctx): Promise<boolean> {
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Antigravity milik pengguna.",
    "",
    "Tugasmu: daftarkan folder PROYEK CODING yang SUDAH ADA di mesin ini supaya pengguna bisa memilih salah satunya sebagai workspace Antigravity. Ruang ini khusus proyek coding — folder lain (video, buku, dokumen, media) TIDAK BOLEH ikut terdaftar.",
    "",
    "Langkah kerja:",
    `1. Lihat HANYA subfolder langsung (satu tingkat) di dalam ${PROJECTS_ROOT}. JANGAN melihat folder lain di luar itu — khususnya JANGAN mendaftar subfolder di tingkat atas ~/workspace (di sana ada folder video, buku, dokumen PKKM, dan arsip yang bukan proyek coding).`,
    "2. Sebuah subfolder hanya boleh didaftarkan bila benar-benar terlihat seperti proyek coding, yaitu di dalamnya ada SALAH SATU penanda ini: berkas package.json, folder .git, berkas tsconfig.json, berkas vite.config.* atau next.config.*, berkas requirements.txt atau pyproject.toml, berkas Cargo.toml, berkas go.mod, berkas composer.json, berkas Gemfile, berkas pom.xml atau build.gradle, atau folder src/. Folder tanpa penanda apa pun (folder kosong, folder berkas lepas) TIDAK didaftarkan.",
    "3. Lewati folder tersembunyi (nama diawali titik). Hanya folder, bukan berkas.",
    `4. Laporkan daftarnya lewat action saveFolderScan: untuk setiap folder kirim { name: nama foldernya saja, dir: path absolut lengkap }. Urutkan berdasarkan nama. Bila sebuah folder tidak bisa dibaca, lewati saja tanpa mengarang.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveFolderScan",
    dedupeKey: `antigravity-ws-scan-${Date.now()}`,
  });
  if (res.ok) {
    await logActivity(
      ctx,
      null,
      "Pemindaian proyek coding dimulai — agen sedang mendaftar folder proyek coding yang sudah ada di mesin ini.",
    );
    return true;
  }
  await logActivity(
    ctx,
    null,
    `Pemindaian folder gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

export const Actions = {
  listBoard: defineAction({
    description:
      "Lists the Antigravity task board (running, queued, finished) and the room's recent activity log.",
    request: z.object({
      activityLimit: z.number().int().positive().max(100).default(30),
    }),
    response: z.object({
      tasks: z.array(taskShape),
      checkpoints: z.array(checkpointShape),
      accounts: z.array(accountShape),
      workspaces: z.array(workspaceShape),
      candidates: z.array(candidateShape),
      github: githubShape,
      models: z.array(z.object({ id: z.string(), label: z.string() })),
      activity: z.array(
        z.object({
          id: z.number(),
          task_id: z.number().nullable(),
          message: z.string(),
          created_at: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.tasks)
        .orderBy(desc(schema.tasks.id));
      const accountRows = await db
        .select()
        .from(schema.accounts)
        .orderBy(desc(schema.accounts.id));
      const workspaceRows = await db
        .select()
        .from(schema.workspaces)
        .orderBy(desc(schema.workspaces.id));
      const workspaceNameById = new Map(
        workspaceRows.map((w) => [w.id, w.name] as const),
      );
      const registeredDirs = new Set(workspaceRows.map((w) => w.dir));
      const candidateRows = await db
        .select()
        .from(schema.folderCandidates)
        .orderBy(schema.folderCandidates.name);
      const rank: Record<TaskRow["status"], number> = {
        berjalan: 0,
        antre: 1,
        selesai: 2,
        gagal: 3,
      };
      const sorted = [...rows].sort(
        (a, b) => rank[a.status] - rank[b.status] || b.id - a.id,
      );
      const checkpointRows = await db
        .select()
        .from(schema.checkpoints)
        .orderBy(desc(schema.checkpoints.id))
        .limit(60);
      const activityRows = await db
        .select()
        .from(schema.activity)
        .orderBy(desc(schema.activity.id))
        .limit(args.activityLimit);
      return {
        tasks: sorted.map((row) =>
          toTaskShape(
            row,
            row.workspaceId != null
              ? (workspaceNameById.get(row.workspaceId) ?? null)
              : null,
          ),
        ),
        checkpoints: checkpointRows.map((row) =>
          toCheckpointShape(
            row,
            workspaceNameById.get(row.workspaceId) ?? null,
          ),
        ),
        accounts: accountRows.map(toAccountShape),
        workspaces: workspaceRows.map(toWorkspaceShape),
        candidates: candidateRows
          .filter((c) => !registeredDirs.has(c.dir))
          // Coding-only picker: candidates from older scans may still hold
          // non-coding folders from the top level of ~/workspace — never
          // show anything outside the projects root.
          .filter((c) => c.dir.startsWith(`${PROJECTS_ROOT}/`))
          .map((c) => ({ id: c.id, name: c.name, dir: c.dir })),
        github: {
          accounts: GITHUB_INFO.accounts.map((a) => ({ ...a })),
          repo_owner: GITHUB_INFO.repo_owner,
          repo_name: GITHUB_INFO.repo_name,
          repo_full: GITHUB_INFO.repo_full,
          visibility: GITHUB_INFO.visibility,
          local_dir: GITHUB_INFO.local_dir,
          stack: GITHUB_INFO.stack,
        },
        models: MODEL_OPTIONS,
        activity: activityRows.map((row) => ({
          id: row.id,
          task_id: row.taskId,
          message: row.message,
          created_at: row.createdAt.toISOString(),
        })),
      };
    },
  }),

  createTask: defineAction({
    description:
      "Creates an Antigravity task from the user's instruction in the chosen workspace (or the default workspace when none is given). With planMode, a planning agent composes a plan first and nothing executes until the user approves it. With runNow (direct mode) the task executes immediately — always after an automatic checkpoint snapshot of the workspace folder.",
    request: z.object({
      instruction: z
        .string()
        .trim()
        .min(1, "Instruksi tidak boleh kosong")
        .max(4000),
      runNow: z.boolean().default(false),
      planMode: z.boolean().default(false),
      workspaceId: z.number().int().positive().nullable().default(null),
    }),
    response: z.object({ id: z.number(), dispatched: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const target = await resolveWorkspace(ctx, args.workspaceId);
      if (target.id != null) {
        const wsRows = await db
          .select({ state: schema.workspaces.state })
          .from(schema.workspaces)
          .where(eq(schema.workspaces.id, target.id))
          .limit(1);
        if (wsRows[0] && wsRows[0].state !== "siap") {
          throw new Error(
            `Workspace "${target.name}" belum siap dipakai (foldernya masih dibuat atau gagal dibuat). Pilih workspace lain atau tunggu sampai siap.`,
          );
        }
      }
      const inserted = await db
        .insert(schema.tasks)
        .values({
          instruction: args.instruction,
          status: "antre",
          workspaceId: target.id,
          planState: args.planMode ? "menyusun" : "langsung",
        })
        .returning({ id: schema.tasks.id });
      const row = inserted[0];
      if (!row) throw new Error("createTask: insert returned no rows");
      await logActivity(
        ctx,
        row.id,
        args.planMode
          ? `Tugas #${row.id} dibuat untuk workspace ${target.name} dalam mode rencana dulu — belum ada yang dieksekusi.`
          : `Tugas #${row.id} dibuat untuk workspace ${target.name} dan masuk antrean.`,
      );
      let dispatched = false;
      if (args.planMode) {
        dispatched = await dispatchPlanComposer(
          ctx,
          { id: row.id, instruction: args.instruction },
          target,
        );
      } else if (args.runNow) {
        dispatched = await startExecution(
          ctx,
          { id: row.id, instruction: args.instruction },
          target,
        );
      }
      ctx.invalidateQueries();
      return { id: row.id, dispatched };
    },
  }),

  runTask: defineAction({
    description:
      "Dispatches one queued or failed Antigravity task to the background agent, which runs the agy CLI in the ProyekAnda folder.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(
      ctx,
      args,
    ): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.id, args.id))
        .limit(1);
      const task = rows[0];
      if (!task) throw new Error("Tugas tidak ditemukan.");
      if (task.status === "berjalan") {
        throw new Error("Tugas ini sudah sedang berjalan.");
      }
      if (task.status === "selesai") {
        throw new Error("Tugas ini sudah selesai; buat tugas baru untuk menjalankan lagi.");
      }
      if (task.planState === "menyusun") {
        throw new Error(
          "Rencana tugas ini masih disusun agen — tunggu sampai rencananya muncul di kartu tugas.",
        );
      }
      if (task.planState === "menunggu") {
        throw new Error(
          "Tugas ini menunggu persetujuan rencana — setujui atau koreksi dulu rencananya di kartu tugas.",
        );
      }
      const target = await resolveWorkspace(ctx, task.workspaceId);
      const dispatched = await startExecution(
        ctx,
        {
          id: task.id,
          instruction: task.instruction,
          plan: task.planState === "disetujui" ? task.plan : null,
        },
        target,
      );
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  saveTaskPlan: defineAction({
    description:
      "Records the plan composed by the planning agent for a plan-mode task; the task then waits for the user's approval before anything executes.",
    request: z.object({
      taskId: z.number().int().positive(),
      plan: z.string().trim().min(1).max(8000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.tasks)
        .set({
          plan: args.plan,
          planState: "menunggu",
          updatedAt: new Date(),
        })
        .where(eq(schema.tasks.id, args.taskId))
        .returning({ id: schema.tasks.id });
      if (!updated[0]) throw new Error("saveTaskPlan: task not found");
      await logActivity(
        ctx,
        args.taskId,
        `Tugas #${args.taskId}: rencana selesai disusun dan menunggu persetujuanmu — belum ada yang dieksekusi.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  approvePlan: defineAction({
    description:
      "Approves a plan-mode task's plan (optionally with the user's corrected plan text) and starts execution: an automatic checkpoint of the workspace folder is taken first, then the task is dispatched following the approved plan.",
    request: z.object({
      id: z.number().int().positive(),
      plan: z.string().trim().min(1).max(8000).nullable().default(null),
    }),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(
      ctx,
      args,
    ): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.id, args.id))
        .limit(1);
      const task = rows[0];
      if (!task) throw new Error("Tugas tidak ditemukan.");
      if (task.planState !== "menunggu") {
        throw new Error("Tugas ini tidak sedang menunggu persetujuan rencana.");
      }
      if (task.status !== "antre") {
        throw new Error("Tugas ini sudah tidak berada di antrean.");
      }
      const finalPlan = args.plan ?? task.plan;
      await db
        .update(schema.tasks)
        .set({
          plan: finalPlan,
          planState: "disetujui",
          updatedAt: new Date(),
        })
        .where(eq(schema.tasks.id, args.id));
      await logActivity(
        ctx,
        args.id,
        args.plan != null && args.plan !== task.plan
          ? `Tugas #${args.id}: rencana dikoreksi lalu disetujui — checkpoint dibuat, lalu tugas dijalankan mengikuti rencana hasil koreksi.`
          : `Tugas #${args.id}: rencana disetujui — checkpoint dibuat, lalu tugas dijalankan mengikuti rencana itu.`,
      );
      const target = await resolveWorkspace(ctx, task.workspaceId);
      const dispatched = await startExecution(
        ctx,
        { id: task.id, instruction: task.instruction, plan: finalPlan },
        target,
      );
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  rejectPlan: defineAction({
    description:
      "Rejects a plan-mode task's plan and returns the task to direct mode (plan text kept on the card for reference); the task stays queued and can be run directly or deleted.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.tasks)
        .set({ planState: "langsung", updatedAt: new Date() })
        .where(eq(schema.tasks.id, args.id))
        .returning({ id: schema.tasks.id });
      if (!updated[0]) throw new Error("Tugas tidak ditemukan.");
      await logActivity(
        ctx,
        args.id,
        `Tugas #${args.id}: rencana ditolak — tugas kembali ke mode langsung dan tetap di antrean.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveCheckpoint: defineAction({
    description:
      "Records the outcome of a checkpoint snapshot reported by the executing agent; on success it immediately dispatches the task the checkpoint protects, on failure the task is marked gagal without running.",
    request: z.object({
      checkpointId: z.number().int().positive(),
      ok: z.boolean(),
      message: z.string().trim().min(1).max(2000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.checkpoints)
        .where(eq(schema.checkpoints.id, args.checkpointId))
        .limit(1);
      const cp = rows[0];
      if (!cp) throw new Error("saveCheckpoint: checkpoint not found");
      const now = new Date();
      if (!args.ok) {
        await db
          .update(schema.checkpoints)
          .set({ state: "gagal", note: args.message })
          .where(eq(schema.checkpoints.id, args.checkpointId));
        if (cp.taskId != null) {
          await db
            .update(schema.tasks)
            .set({
              status: "gagal",
              result: `Tugas tidak dijalankan karena checkpoint folder workspace gagal dibuat: ${args.message}`,
              finishedAt: now,
              updatedAt: now,
            })
            .where(eq(schema.tasks.id, cp.taskId));
          await logActivity(
            ctx,
            cp.taskId,
            `Tugas #${cp.taskId} tidak dijalankan — checkpoint gagal dibuat: ${args.message}`,
          );
        }
        ctx.invalidateQueries();
        return { ok: true };
      }
      await db
        .update(schema.checkpoints)
        .set({ state: "siap", note: args.message })
        .where(eq(schema.checkpoints.id, args.checkpointId));
      await logActivity(
        ctx,
        cp.taskId,
        `Checkpoint #${args.checkpointId} (${cp.label}) tersimpan: ${args.message}`,
      );
      if (cp.taskId != null) {
        const taskRows = await db
          .select()
          .from(schema.tasks)
          .where(eq(schema.tasks.id, cp.taskId))
          .limit(1);
        const task = taskRows[0];
        if (task && task.status === "antre") {
          const target = await resolveWorkspace(ctx, task.workspaceId);
          await dispatchTask(
            ctx,
            {
              id: task.id,
              instruction: task.instruction,
              plan: task.planState === "disetujui" ? task.plan : null,
            },
            target,
          );
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  restoreCheckpoint: defineAction({
    description:
      "Rolls a workspace folder back to one of its checkpoints: dispatches an agent that empties the folder (except node_modules) and copies the snapshot back. Blocked while a task is running in that workspace.",
    request: z.object({ checkpointId: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(
      ctx,
      args,
    ): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.checkpoints)
        .where(eq(schema.checkpoints.id, args.checkpointId))
        .limit(1);
      const cp = rows[0];
      if (!cp) throw new Error("Checkpoint tidak ditemukan.");
      if (cp.state !== "siap") {
        throw new Error(
          "Checkpoint ini belum siap dipakai (masih dibuat, gagal, atau sedang dipakai mengembalikan).",
        );
      }
      const wsTasks = await db
        .select({ id: schema.tasks.id, status: schema.tasks.status })
        .from(schema.tasks)
        .where(eq(schema.tasks.workspaceId, cp.workspaceId));
      if (wsTasks.some((t) => t.status === "berjalan")) {
        throw new Error(
          "Masih ada tugas yang sedang berjalan di workspace ini — tunggu sampai selesai sebelum mengembalikan folder.",
        );
      }
      const target = await resolveWorkspace(ctx, cp.workspaceId);
      await db
        .update(schema.checkpoints)
        .set({ state: "memulihkan" })
        .where(eq(schema.checkpoints.id, args.checkpointId));
      const dispatched = await dispatchRestore(
        ctx,
        { id: cp.id, dir: cp.dir, label: cp.label },
        target,
      );
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  saveRestoreResult: defineAction({
    description:
      "Records the outcome of a checkpoint restore reported by the executing agent; the checkpoint returns to siap either way (the snapshot itself is never consumed).",
    request: z.object({
      checkpointId: z.number().int().positive(),
      ok: z.boolean(),
      message: z.string().trim().min(1).max(2000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.checkpoints)
        .set({ state: "siap", note: args.message })
        .where(eq(schema.checkpoints.id, args.checkpointId))
        .returning({
          id: schema.checkpoints.id,
          label: schema.checkpoints.label,
          workspaceId: schema.checkpoints.workspaceId,
        });
      const row = updated[0];
      if (!row) throw new Error("saveRestoreResult: checkpoint not found");
      const wsRows = await db
        .select({ name: schema.workspaces.name })
        .from(schema.workspaces)
        .where(eq(schema.workspaces.id, row.workspaceId))
        .limit(1);
      const wsName = wsRows[0]?.name ?? "workspace";
      await logActivity(
        ctx,
        null,
        args.ok
          ? `Workspace ${wsName} dikembalikan ke checkpoint "${row.label}": ${args.message}`
          : `Pengembalian workspace ${wsName} ke checkpoint "${row.label}" gagal: ${args.message}`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteCheckpoint: defineAction({
    description:
      "Removes a checkpoint from the list and dispatches an agent to delete its snapshot folder from disk.",
    request: z.object({ checkpointId: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.checkpoints)
        .where(eq(schema.checkpoints.id, args.checkpointId))
        .limit(1);
      const cp = rows[0];
      if (!cp) throw new Error("Checkpoint tidak ditemukan.");
      if (cp.state === "membuat" || cp.state === "memulihkan") {
        throw new Error(
          "Checkpoint ini sedang dipakai (dibuat atau dipakai mengembalikan) — tunggu sampai selesai.",
        );
      }
      await db
        .delete(schema.checkpoints)
        .where(eq(schema.checkpoints.id, args.checkpointId));
      await logActivity(
        ctx,
        cp.taskId,
        `Checkpoint "${cp.label}" dihapus dari daftar — folder snapshotnya sedang dihapus dari disk.`,
      );
      await dispatchCheckpointCleanup(ctx, { id: cp.id, dir: cp.dir });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveCheckpointCleanup: defineAction({
    description:
      "Reports the deletion of a checkpoint's snapshot folder by the cleanup agent; recorded in the activity log only.",
    request: z.object({
      checkpointId: z.number().int().positive(),
      ok: z.boolean(),
      message: z.string().trim().min(1).max(2000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      await logActivity(
        ctx,
        null,
        args.ok
          ? `Folder snapshot checkpoint #${args.checkpointId} sudah dihapus dari disk.`
          : `Folder snapshot checkpoint #${args.checkpointId} belum terhapus: ${args.message}`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  startPreview: defineAction({
    description:
      "Starts the workspace's local preview server: dispatches an agent that runs the project's dev server (or a static server) in the background on this machine and reports its localhost URL. Nothing is pushed to GitHub.",
    request: z.object({ workspaceId: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(
      ctx,
      args,
    ): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.workspaces)
        .where(eq(schema.workspaces.id, args.workspaceId))
        .limit(1);
      const ws = rows[0];
      if (!ws) throw new Error("Workspace tidak ditemukan.");
      if (ws.state !== "siap") {
        throw new Error("Workspace ini belum siap — foldernya belum selesai dibuat.");
      }
      if (ws.previewState === "jalan") {
        throw new Error("Server preview workspace ini sudah menyala.");
      }
      if (ws.previewState === "menyala" || ws.previewState === "menghentikan") {
        throw new Error("Server preview sedang diproses — tunggu sebentar.");
      }
      await db
        .update(schema.workspaces)
        .set({
          previewState: "menyala",
          previewUrl: null,
          previewNote: "Agen sedang menyalakan server preview…",
          updatedAt: new Date(),
        })
        .where(eq(schema.workspaces.id, args.workspaceId));
      const dispatched = await dispatchPreviewStart(ctx, toTarget(ws));
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  stopPreview: defineAction({
    description:
      "Stops the workspace's local preview server via a dispatched agent (pidfile/port based) and records the outcome.",
    request: z.object({ workspaceId: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(
      ctx,
      args,
    ): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.workspaces)
        .where(eq(schema.workspaces.id, args.workspaceId))
        .limit(1);
      const ws = rows[0];
      if (!ws) throw new Error("Workspace tidak ditemukan.");
      if (ws.previewState !== "jalan") {
        throw new Error("Server preview workspace ini tidak sedang menyala.");
      }
      await db
        .update(schema.workspaces)
        .set({
          previewState: "menghentikan",
          previewNote: "Agen sedang mematikan server preview…",
          updatedAt: new Date(),
        })
        .where(eq(schema.workspaces.id, args.workspaceId));
      const dispatched = await dispatchPreviewStop(ctx, toTarget(ws));
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  savePreviewStatus: defineAction({
    description:
      "Records the preview server status reported by the executing agent: jalan with its localhost URL, mati after a stop, or gagal with the reason.",
    request: z.object({
      workspaceId: z.number().int().positive(),
      state: z.enum(["jalan", "mati", "gagal"]),
      url: z.string().trim().max(300).nullable().default(null),
      note: z.string().trim().min(1).max(2000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.workspaces)
        .set({
          previewState: args.state,
          previewUrl: args.state === "jalan" ? args.url : null,
          previewNote: args.note,
          updatedAt: new Date(),
        })
        .where(eq(schema.workspaces.id, args.workspaceId))
        .returning({
          id: schema.workspaces.id,
          name: schema.workspaces.name,
        });
      const row = updated[0];
      if (!row) throw new Error("savePreviewStatus: workspace not found");
      await logActivity(
        ctx,
        null,
        args.state === "jalan"
          ? `Server preview workspace ${row.name} menyala di ${args.url ?? "alamat lokal"} — ${args.note}`
          : args.state === "mati"
            ? `Server preview workspace ${row.name} dimatikan.`
            : `Server preview workspace ${row.name} bermasalah: ${args.note}`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveRunResult: defineAction({
    description:
      "Records the outcome of an Antigravity run reported by the executing agent: final status plus an Indonesian summary of what changed.",
    request: z.object({
      taskId: z.number().int().positive(),
      outcome: z.enum(["selesai", "gagal"]),
      summary: z.string().trim().min(1).max(8000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const updated = await db
        .update(schema.tasks)
        .set({
          status: args.outcome,
          result: args.summary,
          finishedAt: now,
          updatedAt: now,
        })
        .where(eq(schema.tasks.id, args.taskId))
        .returning({ id: schema.tasks.id });
      if (!updated[0]) throw new Error("saveRunResult: task not found");
      await logActivity(
        ctx,
        args.taskId,
        args.outcome === "selesai"
          ? `Tugas #${args.taskId} selesai — hasil Antigravity sudah tercatat.`
          : `Tugas #${args.taskId} berakhir gagal — alasannya tercatat di kartu tugas.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setTaskStatus: defineAction({
    description:
      "Manually moves a task between antre, selesai, and gagal (for example cancelling a queued task or closing one by hand).",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum(["antre", "selesai", "gagal"]),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const updated = await db
        .update(schema.tasks)
        .set({
          status: args.status,
          finishedAt: args.status === "antre" ? null : now,
          updatedAt: now,
        })
        .where(eq(schema.tasks.id, args.id))
        .returning({ id: schema.tasks.id });
      if (!updated[0]) throw new Error("Tugas tidak ditemukan.");
      const label =
        args.status === "antre"
          ? "dikembalikan ke antrean"
          : args.status === "selesai"
            ? "ditandai selesai secara manual"
            : "ditandai gagal secara manual";
      await logActivity(ctx, args.id, `Tugas #${args.id} ${label}.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteTask: defineAction({
    description: "Deletes one Antigravity task from the board.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const deleted = await db
        .delete(schema.tasks)
        .where(eq(schema.tasks.id, args.id))
        .returning({ id: schema.tasks.id });
      if (!deleted[0]) throw new Error("Tugas tidak ditemukan.");
      await logActivity(ctx, args.id, `Tugas #${args.id} dihapus dari papan.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  ensureInitialAccount: defineAction({
    description:
      "One-time seed: records the user's verified current Antigravity login (akun-anda@contoh.com, Google AI Pro) as the active account when the accounts table is still empty. No-op otherwise.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), inserted: z.boolean() }),
    async handler(
      ctx,
    ): Promise<{ ok: true; inserted: boolean }> {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select({ id: schema.accounts.id })
        .from(schema.accounts)
        .limit(1);
      if (existing[0]) return { ok: true, inserted: false };
      await db.insert(schema.accounts).values({
        email: "akun-anda@contoh.com",
        label: "Akun utama",
        plan: "Google AI Pro",
        model: "gemini-4-neon-high",
        isActive: true,
        statusNote:
          "Login terverifikasi 29 Nov 2026 (agy 1.5.19, pemeriksaan kelayakan lolos).",
      });
      await logActivity(
        ctx,
        null,
        "Akun akun-anda@contoh.com tercatat sebagai akun Antigravity aktif.",
      );
      ctx.invalidateQueries();
      return { ok: true, inserted: true };
    },
  }),

  addAccount: defineAction({
    description:
      "Adds a Google account to the Antigravity account list (email, label, plan). Does not log anything in; use setActiveAccount to switch the CLI login.",
    request: z.object({
      email: z
        .string()
        .trim()
        .min(3, "Email tidak boleh kosong")
        .max(200)
        .email("Format email tidak valid"),
      label: z.string().trim().max(80).default(""),
      plan: z.string().trim().max(80).default(""),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const dup = await db
        .select({ id: schema.accounts.id })
        .from(schema.accounts)
        .where(eq(schema.accounts.email, args.email))
        .limit(1);
      if (dup[0]) throw new Error("Email ini sudah ada di daftar akun.");
      const inserted = await db
        .insert(schema.accounts)
        .values({ email: args.email, label: args.label, plan: args.plan })
        .returning({ id: schema.accounts.id });
      const row = inserted[0];
      if (!row) throw new Error("addAccount: insert returned no rows");
      await logActivity(ctx, null, `Akun ${args.email} ditambahkan ke daftar.`);
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  updateAccount: defineAction({
    description:
      "Updates an account's label, plan, default model, or quota note (all user-editable fields).",
    request: z.object({
      id: z.number().int().positive(),
      label: z.string().trim().max(80),
      plan: z.string().trim().max(80),
      model: z
        .string()
        .refine((v) => MODEL_IDS.includes(v), "Model tidak dikenal")
        .nullable(),
      quotaNote: z.string().trim().max(500).nullable(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.accounts)
        .set({
          label: args.label,
          plan: args.plan,
          model: args.model,
          quotaNote: args.quotaNote,
          updatedAt: new Date(),
        })
        .where(eq(schema.accounts.id, args.id))
        .returning({ id: schema.accounts.id, email: schema.accounts.email });
      const row = updated[0];
      if (!row) throw new Error("Akun tidak ditemukan.");
      await logActivity(ctx, null, `Data akun ${row.email} diperbarui.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteAccount: defineAction({
    description:
      "Removes an account from the list. The currently active account cannot be removed.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.accounts)
        .where(eq(schema.accounts.id, args.id))
        .limit(1);
      const account = rows[0];
      if (!account) throw new Error("Akun tidak ditemukan.");
      if (account.isActive) {
        throw new Error(
          "Akun yang sedang aktif tidak bisa dihapus. Aktifkan akun lain dulu.",
        );
      }
      await db
        .delete(schema.accounts)
        .where(eq(schema.accounts.id, args.id));
      await logActivity(ctx, null, `Akun ${account.email} dihapus dari daftar.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setActiveAccount: defineAction({
    description:
      "Switches the Antigravity CLI login to another account by token swap: dispatches an agent that backs up the live OAuth token to profiles/, installs the target account's saved token from ~/.gemini/antigravity-cli/profiles/<name>.token via ganti-akun.sh, then verifies with agy models. Accounts without a saved token need one interactive sign-in first.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(
      ctx,
      args,
    ): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.accounts)
        .where(eq(schema.accounts.id, args.id))
        .limit(1);
      const target = rows[0];
      if (!target) throw new Error("Akun tidak ditemukan.");
      if (target.isActive) {
        throw new Error("Akun ini sudah menjadi akun aktif.");
      }
      if (target.state !== "idle") {
        throw new Error("Akun ini sedang diproses; tunggu sampai selesai.");
      }
      const busy = await db
        .select({ id: schema.accounts.id })
        .from(schema.accounts)
        .where(eq(schema.accounts.state, "switching"))
        .limit(1);
      if (busy[0]) {
        throw new Error("Ada pergantian akun lain yang sedang berjalan.");
      }
      const activeRows = await db
        .select()
        .from(schema.accounts)
        .where(eq(schema.accounts.isActive, true))
        .limit(1);
      const dispatched = await dispatchAccountSwitch(
        ctx,
        { id: target.id, email: target.email },
        activeRows[0]?.email ?? null,
      );
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  checkAccount: defineAction({
    description:
      "Dispatches an agent to check the currently logged-in Antigravity account: verifies agy models loads and reports any quota info the CLI genuinely exposes.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(
      ctx,
      args,
    ): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.accounts)
        .where(eq(schema.accounts.id, args.id))
        .limit(1);
      const account = rows[0];
      if (!account) throw new Error("Akun tidak ditemukan.");
      if (!account.isActive) {
        throw new Error(
          "Pemeriksaan hanya untuk akun yang sedang aktif/login di CLI.",
        );
      }
      if (account.state !== "idle") {
        throw new Error("Akun ini sedang diproses; tunggu sampai selesai.");
      }
      const dispatched = await dispatchAccountCheck(ctx, {
        id: account.id,
        email: account.email,
      });
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  saveAccountSwitch: defineAction({
    description:
      "Records the outcome of an account switch reported by the executing agent; on success the target account becomes the active one.",
    request: z.object({
      accountId: z.number().int().positive(),
      ok: z.boolean(),
      message: z.string().trim().min(1).max(2000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const rows = await db
        .select()
        .from(schema.accounts)
        .where(eq(schema.accounts.id, args.accountId))
        .limit(1);
      const target = rows[0];
      if (!target) throw new Error("saveAccountSwitch: account not found");
      if (args.ok) {
        await db
          .update(schema.accounts)
          .set({ isActive: false, updatedAt: now })
          .where(eq(schema.accounts.isActive, true));
        await db
          .update(schema.accounts)
          .set({
            isActive: true,
            state: "idle",
            statusNote: args.message,
            lastCheckedAt: now,
            updatedAt: now,
          })
          .where(eq(schema.accounts.id, args.accountId));
        await logActivity(
          ctx,
          null,
          `Login Antigravity sekarang memakai akun ${target.email}.`,
        );
      } else {
        await db
          .update(schema.accounts)
          .set({ state: "idle", statusNote: args.message, updatedAt: now })
          .where(eq(schema.accounts.id, args.accountId));
        await logActivity(
          ctx,
          null,
          `Pergantian login ke ${target.email} belum berhasil: ${args.message}`,
        );
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveAccountCheck: defineAction({
    description:
      "Records an account status check reported by the executing agent: login validity, an optional genuinely-observed quota note, and a short message.",
    request: z.object({
      accountId: z.number().int().positive(),
      loginOk: z.boolean(),
      quotaNote: z.string().trim().max(500).nullable(),
      message: z.string().trim().min(1).max(2000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const updated = await db
        .update(schema.accounts)
        .set({
          state: "idle",
          statusNote: args.message,
          lastCheckedAt: now,
          updatedAt: now,
          ...(args.quotaNote != null ? { quotaNote: args.quotaNote } : {}),
        })
        .where(eq(schema.accounts.id, args.accountId))
        .returning({ id: schema.accounts.id, email: schema.accounts.email });
      const row = updated[0];
      if (!row) throw new Error("saveAccountCheck: account not found");
      await logActivity(
        ctx,
        null,
        args.loginOk
          ? `Pemeriksaan akun ${row.email}: login valid.`
          : `Pemeriksaan akun ${row.email}: login bermasalah — lihat catatan di kartu akun.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  ensureInitialWorkspace: defineAction({
    description:
      "One-time seed: registers the verified ProyekAnda project folder as the default workspace (linked to akun-anda/ProyekAnda) when the workspaces table is still empty, and points pre-workspace tasks at it. No-op otherwise.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), inserted: z.boolean() }),
    async handler(
      ctx,
    ): Promise<{ ok: true; inserted: boolean }> {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select({ id: schema.workspaces.id })
        .from(schema.workspaces)
        .limit(1);
      if (existing[0]) return { ok: true, inserted: false };
      const inserted = await db
        .insert(schema.workspaces)
        .values({
          name: "ProyekAnda",
          dir: PROJECT_DIR,
          description:
            "Proyek utama — aplikasi ProyekAnda (Next.js + TypeScript).",
          githubRepo: "akun-anda/ProyekAnda",
          githubAccount: "akun-anda",
          isDefault: true,
          state: "siap",
          statusNote:
            "Folder terverifikasi ada di mesin ini (29 Nov 2026) dan repo GitHub-nya terhubung lewat akun akun-anda.",
        })
        .returning({ id: schema.workspaces.id });
      const row = inserted[0];
      if (row) {
        await db
          .update(schema.tasks)
          .set({ workspaceId: row.id })
          .where(isNull(schema.tasks.workspaceId));
      }
      await logActivity(
        ctx,
        null,
        "Workspace ProyekAnda tercatat sebagai workspace bawaan.",
      );
      ctx.invalidateQueries();
      return { ok: true, inserted: true };
    },
  }),

  createWorkspace: defineAction({
    description:
      "Creates a new LOCAL-only workspace: registers it and dispatches an agent to create its folder under ~/workspace/projects. Nothing is connected to GitHub.",
    request: z.object({
      name: z
        .string()
        .trim()
        .min(1, "Nama workspace tidak boleh kosong")
        .max(80),
      description: z.string().trim().max(300).default(""),
    }),
    response: z.object({ id: z.number(), dispatched: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const slug =
        args.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") || "workspace-baru";
      let dir = `${PROJECTS_ROOT}/${slug}`;
      const clash = await db
        .select({ id: schema.workspaces.id })
        .from(schema.workspaces)
        .where(eq(schema.workspaces.dir, dir))
        .limit(1);
      if (clash[0]) dir = `${dir}-${Date.now().toString(36)}`;
      const inserted = await db
        .insert(schema.workspaces)
        .values({
          name: args.name,
          dir,
          description: args.description,
          state: "membuat",
        })
        .returning({ id: schema.workspaces.id });
      const row = inserted[0];
      if (!row) throw new Error("createWorkspace: insert returned no rows");
      await logActivity(
        ctx,
        null,
        `Workspace baru "${args.name}" dibuat (lokal saja, tanpa GitHub) — folder ${dir}.`,
      );
      const dispatched = await dispatchWorkspaceCreate(ctx, {
        id: row.id,
        name: args.name,
        dir,
      });
      ctx.invalidateQueries();
      return { id: row.id, dispatched };
    },
  }),

  saveWorkspaceSetup: defineAction({
    description:
      "Records the outcome of a workspace folder creation reported by the executing agent.",
    request: z.object({
      workspaceId: z.number().int().positive(),
      ok: z.boolean(),
      message: z.string().trim().min(1).max(2000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const updated = await db
        .update(schema.workspaces)
        .set({
          state: args.ok ? "siap" : "gagal",
          statusNote: args.message,
          updatedAt: now,
        })
        .where(eq(schema.workspaces.id, args.workspaceId))
        .returning({ id: schema.workspaces.id, name: schema.workspaces.name });
      const row = updated[0];
      if (!row) throw new Error("saveWorkspaceSetup: workspace not found");
      await logActivity(
        ctx,
        null,
        args.ok
          ? `Folder workspace "${row.name}" sudah dibuat dan siap dipakai.`
          : `Folder workspace "${row.name}" gagal dibuat: ${args.message}`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  scanFolders: defineAction({
    description:
      "Dispatches an agent to list the existing CODING project folders (only direct subfolders of ~/workspace/projects that carry a code-project marker such as package.json or .git) so the user can pick one as a workspace. Non-coding folders elsewhere in ~/workspace are never scanned. Registers nothing by itself.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(
      ctx,
    ): Promise<{ ok: true; dispatched: boolean }> {
      const dispatched = await dispatchFolderScan(ctx);
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  saveFolderScan: defineAction({
    description:
      "Stores the coding-project folder list reported by the scanning agent, replacing the previous candidate list. Entries outside ~/workspace/projects are dropped, so non-coding folders can never enter the picker.",
    request: z.object({
      folders: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(200),
            dir: z.string().trim().min(1).max(500),
          }),
        )
        .max(300),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const seen = new Set<string>();
      const unique = args.folders.filter((f) => {
        // Coding-only guard: only folders inside the projects root may
        // become candidates, whatever the scanning agent reported.
        if (!f.dir.startsWith(`${PROJECTS_ROOT}/`)) return false;
        if (seen.has(f.dir)) return false;
        seen.add(f.dir);
        return true;
      });
      await db.delete(schema.folderCandidates);
      if (unique.length > 0) {
        await db
          .insert(schema.folderCandidates)
          .values(unique.map((f) => ({ name: f.name, dir: f.dir })));
      }
      await logActivity(
        ctx,
        null,
        `Pemindaian proyek coding selesai — ${unique.length} folder proyek coding ditemukan dan siap dipilih sebagai workspace.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  registerFolder: defineAction({
    description:
      "Registers an existing folder (picked from the scan candidates) as a workspace. Local-only: no GitHub link is created.",
    request: z.object({ candidateId: z.number().int().positive() }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.folderCandidates)
        .where(eq(schema.folderCandidates.id, args.candidateId))
        .limit(1);
      const candidate = rows[0];
      if (!candidate) throw new Error("Folder tidak ditemukan di hasil pindai.");
      const dup = await db
        .select({ id: schema.workspaces.id })
        .from(schema.workspaces)
        .where(eq(schema.workspaces.dir, candidate.dir))
        .limit(1);
      if (dup[0]) throw new Error("Folder ini sudah terdaftar sebagai workspace.");
      const inserted = await db
        .insert(schema.workspaces)
        .values({
          name: candidate.name,
          dir: candidate.dir,
          state: "siap",
          statusNote: "Folder proyek coding yang sudah ada di mesin ini, dipilih dari hasil pindai proyek coding.",
        })
        .returning({ id: schema.workspaces.id });
      const row = inserted[0];
      if (!row) throw new Error("registerFolder: insert returned no rows");
      await logActivity(
        ctx,
        null,
        `Folder ${candidate.dir} didaftarkan sebagai workspace "${candidate.name}" (lokal saja).`,
      );
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  updateWorkspace: defineAction({
    description:
      "Updates a workspace's name, description, and optional GitHub link (repo owner/name plus the GitHub account whose connection serves it). Clearing the repo makes the workspace local-only again.",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1, "Nama tidak boleh kosong").max(80),
      description: z.string().trim().max(300),
      githubRepo: z
        .string()
        .trim()
        .max(120)
        .regex(/^$|^[^/\s]+\/[^/\s]+$/, "Format repo harus owner/nama")
        .nullable(),
      githubAccount: z.string().trim().max(80).nullable(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const repo =
        args.githubRepo != null && args.githubRepo !== ""
          ? args.githubRepo
          : null;
      const updated = await db
        .update(schema.workspaces)
        .set({
          name: args.name,
          description: args.description,
          githubRepo: repo,
          githubAccount: repo ? args.githubAccount : null,
          updatedAt: new Date(),
        })
        .where(eq(schema.workspaces.id, args.id))
        .returning({ id: schema.workspaces.id, name: schema.workspaces.name });
      const row = updated[0];
      if (!row) throw new Error("Workspace tidak ditemukan.");
      await logActivity(
        ctx,
        null,
        repo
          ? `Workspace "${row.name}" diperbarui dan terhubung ke repo ${repo}.`
          : `Workspace "${row.name}" diperbarui (lokal saja, tanpa GitHub).`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setDefaultWorkspace: defineAction({
    description:
      "Marks one workspace as the default used by the console and by tasks created without an explicit workspace.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.workspaces)
        .where(eq(schema.workspaces.id, args.id))
        .limit(1);
      const target = rows[0];
      if (!target) throw new Error("Workspace tidak ditemukan.");
      const now = new Date();
      await db
        .update(schema.workspaces)
        .set({ isDefault: false, updatedAt: now })
        .where(eq(schema.workspaces.isDefault, true));
      await db
        .update(schema.workspaces)
        .set({ isDefault: true, updatedAt: now })
        .where(eq(schema.workspaces.id, args.id));
      await logActivity(
        ctx,
        null,
        `Workspace "${target.name}" sekarang menjadi workspace bawaan.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteWorkspace: defineAction({
    description:
      "Removes a workspace from the list (its folder on disk is NOT deleted). Blocked while the workspace is the default or has a running task.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.workspaces)
        .where(eq(schema.workspaces.id, args.id))
        .limit(1);
      const workspace = rows[0];
      if (!workspace) throw new Error("Workspace tidak ditemukan.");
      if (workspace.isDefault) {
        throw new Error(
          "Workspace bawaan tidak bisa dihapus. Jadikan workspace lain sebagai bawaan dulu.",
        );
      }
      if (
        workspace.previewState === "jalan" ||
        workspace.previewState === "menyala" ||
        workspace.previewState === "menghentikan"
      ) {
        throw new Error(
          "Server preview workspace ini masih menyala atau sedang diproses — matikan dulu lewat tombol Berhenti di panel preview-nya.",
        );
      }
      const active = await db
        .select({ id: schema.tasks.id, status: schema.tasks.status })
        .from(schema.tasks)
        .where(eq(schema.tasks.workspaceId, args.id));
      if (active.some((t) => t.status === "berjalan")) {
        throw new Error(
          "Masih ada tugas yang sedang berjalan di workspace ini; tunggu sampai selesai dulu.",
        );
      }
      await db
        .update(schema.tasks)
        .set({ workspaceId: null })
        .where(eq(schema.tasks.workspaceId, args.id));
      await db
        .delete(schema.workspaces)
        .where(eq(schema.workspaces.id, args.id));
      await logActivity(
        ctx,
        null,
        `Workspace "${workspace.name}" dihapus dari daftar (foldernya di disk tidak ikut terhapus).`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
