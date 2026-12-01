import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// One Antigravity work order created by the user in this room.
// Status flow: antre (queued) -> berjalan (dispatched to the agent, which
// runs the `agy` CLI in the project folder) -> selesai | gagal, with the
// outcome written back by the background agent through saveRunResult.
export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  instruction: text("instruction").notNull(),
  status: text("status", {
    enum: ["antre", "berjalan", "selesai", "gagal"],
  })
    .notNull()
    .default("antre"),
  // Summary of the run as reported back by the executing agent (or the
  // failure reason when a dispatch could not start).
  result: text("result"),
  // Plan-mode (mode rencana dulu): when the user asks for a plan first, a
  // planning agent writes the plan text here and planState walks
  // menyusun -> menunggu (awaiting the user's approval) -> disetujui.
  // "langsung" means the task runs directly with no plan step.
  plan: text("plan"),
  planState: text("plan_state", {
    enum: ["langsung", "menyusun", "menunggu", "disetujui"],
  })
    .notNull()
    .default("langsung"),
  // Checkpoint (folder snapshot) taken automatically right before this
  // task executed — checkpoints.id, or null when none was taken.
  checkpointId: integer("checkpoint_id"),
  // Handle of the background agent task dispatched for this row, if any.
  agentTaskId: text("agent_task_id"),
  // Workspace this task runs in (workspaces.id). Null on rows created
  // before workspaces existed; those are backfilled to the default
  // workspace by ensureInitialWorkspace.
  workspaceId: integer("workspace_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

// Google accounts the user can use with Antigravity. The artifact stores
// only public facts per account (email, label, plan, chosen default model,
// last reported quota note). Credentials never enter the database: the agy
// CLI keeps a single credential on this machine, and switching accounts is
// done by a dispatched agent that backs up / restores the per-account
// credential folder on the VM filesystem.
// state: idle | switching | checking — set while an agent handles a switch
// or an info check for this account, cleared by the report-back action.
export const accounts = sqliteTable("accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull(),
  label: text("label").notNull().default(""),
  plan: text("plan").notNull().default(""),
  // Default model id for this account (from `agy models`), or null to use
  // the CLI's own default.
  model: text("model"),
  // Last reported remaining-quota info (free text; the CLI exposes no
  // quota command, so this is whatever a check actually found, or a note
  // the user typed by hand).
  quotaNote: text("quota_note"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
  state: text("state", { enum: ["idle", "switching", "checking"] })
    .notNull()
    .default("idle"),
  statusNote: text("status_note"),
  lastCheckedAt: integer("last_checked_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// A working folder the user can aim Antigravity tasks at. Workspaces are
// LOCAL folders first: a workspace is only connected to GitHub when
// githubRepo (and the account that owns the connection) is set — creating
// or picking a workspace never connects anything by itself.
// state: membuat (a dispatched agent is creating the folder on disk) |
// siap (folder exists, tasks can run here) | gagal (folder creation
// failed; statusNote says why).
export const workspaces = sqliteTable("workspaces", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  // Absolute path of the working folder on this machine.
  dir: text("dir").notNull(),
  description: text("description").notNull().default(""),
  // "owner/name" of the linked GitHub repo, or null for a local-only
  // workspace that must never be pushed/pulled.
  githubRepo: text("github_repo"),
  // GitHub login whose connection serves that repo (e.g. akun-anda).
  githubAccount: text("github_account"),
  isDefault: integer("is_default", { mode: "boolean" })
    .notNull()
    .default(false),
  state: text("state", { enum: ["membuat", "siap", "gagal"] })
    .notNull()
    .default("siap"),
  statusNote: text("status_note"),
  // Local preview server for this workspace, driven from the room:
  // mati (off) -> menyala (agent starting it) -> jalan (running,
  // previewUrl set) -> menghentikan (agent stopping it) -> mati, or
  // gagal when a start/stop attempt failed (previewNote says why).
  previewState: text("preview_state", {
    enum: ["mati", "menyala", "jalan", "menghentikan", "gagal"],
  })
    .notNull()
    .default("mati"),
  previewUrl: text("preview_url"),
  previewNote: text("preview_note"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// A snapshot of a workspace folder, taken automatically right before a
// task executes in that workspace (taskId set) so a bad run can be rolled
// back with the "Kembalikan" button. The snapshot bytes live on disk at
// `dir` (under ~/.antigravity-backups); this row is the registry entry.
// state: membuat (agent copying) -> siap (ready to restore) | gagal;
// memulihkan while a restore is in flight, then back to siap.
export const checkpoints = sqliteTable("checkpoints", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  workspaceId: integer("workspace_id").notNull(),
  // The task this snapshot protects, or null for a manual snapshot.
  taskId: integer("task_id"),
  label: text("label").notNull().default(""),
  // Absolute path of the snapshot copy on this machine.
  dir: text("dir").notNull(),
  state: text("state", {
    enum: ["membuat", "siap", "gagal", "memulihkan"],
  })
    .notNull()
    .default("membuat"),
  note: text("note"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Coding-project folders that already exist on this machine, found by the
// last folder scan (a dispatched agent lists only the direct subfolders
// of ~/workspace/projects that carry a code-project marker, and reports
// back through saveFolderScan). This room is coding-only: the user's
// other folders (videos, books, documents at the top level of
// ~/workspace) are never scanned or offered. The user picks from these to
// register an existing folder as a workspace; scanning alone registers
// nothing. The table is replaced wholesale on each scan.
export const folderCandidates = sqliteTable("folder_candidates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  dir: text("dir").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Append-only activity feed for the room: task created, dispatched,
// result received, manual status changes, deletions.
export const activity = sqliteTable("activity", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  taskId: integer("task_id"),
  message: text("message").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
