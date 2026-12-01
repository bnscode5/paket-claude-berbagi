import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// One video render order created by the user in this room.
// Status flow: antre (queued) -> berjalan (dispatched to a background
// agent, which drives the `agy` CLI inside the chosen video workspace
// folder, has it write animation code — HyperFrames / Remotion / Manim —
// and renders an MP4 locally) -> selesai | gagal, with the outcome and
// the render's output metadata written back through saveRunResult.
export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  instruction: text("instruction").notNull(),
  // Which local code-animation pipeline the user picked for this render.
  pipeline: text("pipeline", {
    enum: ["hyperframes", "remotion", "manim", "bebas"],
  })
    .notNull()
    .default("bebas"),
  // Production recipe chosen on the console (added in the restructure):
  // whether the video gets a spoken narration track (Considerate Bell
  // via the assistant's TTS, driven through the production skills installed in
  // agy), the frame format, and the visual style preset (editorial
  // cream reference style, claymation character, flat 2D, lyric poster,
  // promo UI, stickman, or free choice).
  narration: integer("narration", { mode: "boolean" })
    .notNull()
    .default(true),
  format: text("format", {
    enum: ["vertikal", "horizontal", "persegi"],
  })
    .notNull()
    .default("vertikal"),
  stylePreset: text("style_preset").notNull().default("bebas"),
  status: text("status", {
    enum: ["antre", "berjalan", "selesai", "gagal"],
  })
    .notNull()
    .default("antre"),
  // Summary of the run as reported back by the executing agent (or the
  // failure reason when a dispatch could not start).
  result: text("result"),
  // Plan mode (storyboard dulu): when the user asks for a plan first, a
  // planning agent writes the storyboard/plan text here and planState
  // walks menyusun -> menunggu (awaiting approval) -> disetujui.
  // "langsung" means the render runs directly with no plan step.
  plan: text("plan"),
  planState: text("plan_state", {
    enum: ["langsung", "menyusun", "menunggu", "disetujui"],
  })
    .notNull()
    .default("langsung"),
  // Render output, filled by saveRunResult when the render produced an
  // MP4: absolute path on this machine, path relative to the workspace
  // folder (used to build the preview URL), and ffprobe metadata.
  outputPath: text("output_path"),
  outputRelPath: text("output_rel_path"),
  durationSec: real("duration_sec"),
  sizeBytes: integer("size_bytes"),
  width: integer("width"),
  height: integer("height"),
  // Blob key of the poster frame (ffmpeg-extracted JPEG) for this render,
  // stored via ctx.blobs; null when no poster was reported.
  posterBlobKey: text("poster_blob_key"),
  // Handle of the background agent task dispatched for this row, if any.
  agentTaskId: text("agent_task_id"),
  // Video workspace this render runs in (workspaces.id).
  workspaceId: integer("workspace_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

// Google accounts the user can use with Antigravity — the same registry
// concept as Ruang Antigravity, because both rooms drive the same `agy`
// CLI on this machine. Only public facts are stored per account (email,
// label, plan, chosen default model, last reported quota note).
// Credentials never enter the database: the CLI keeps a single live
// OAuth token on this machine, and switching accounts is done by a
// dispatched agent that swaps the per-account token copies on disk.
// state: idle | switching | checking — set while an agent handles a
// switch or an info check for this account, cleared by the report-back.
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

// A local folder holding one video project — the folder Antigravity
// works in for renders. Video workspaces are LOCAL ONLY by design:
// there is deliberately no GitHub field here, so nothing in this room
// can connect a video project to GitHub.
// state: membuat (a dispatched agent is creating the folder on disk) |
// siap (folder exists, renders can run here) | gagal (folder creation
// failed; statusNote says why).
export const workspaces = sqliteTable("workspaces", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  // Absolute path of the project folder on this machine.
  dir: text("dir").notNull(),
  description: text("description").notNull().default(""),
  isDefault: integer("is_default", { mode: "boolean" })
    .notNull()
    .default(false),
  state: text("state", { enum: ["membuat", "siap", "gagal"] })
    .notNull()
    .default("siap"),
  statusNote: text("status_note"),
  // Local preview server for this workspace's folder (so finished MP4s
  // under output/ can be played from the preview panel):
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

// Folders that already exist on this machine, found by the last folder
// scan (a dispatched agent lists ~/workspace/video, ~/workspace/projects
// and ~/workspace/video-projects and reports back through
// saveFolderScan). The user picks from these to register an existing
// folder as a video workspace; scanning alone registers nothing. The
// table is replaced wholesale on each scan.
export const folderCandidates = sqliteTable("folder_candidates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  dir: text("dir").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Append-only activity feed for the room: render created, dispatched,
// result received, workspace/account changes.
export const activity = sqliteTable("activity", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  taskId: integer("task_id"),
  message: text("message").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
