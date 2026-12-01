import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// One clip job created by the user in this room: a YouTube URL plus the
// segment (start/end) and output format they picked. Status flow:
// antre (queued) -> berjalan (dispatched to a background agent, which
// downloads the section with yt-dlp and cuts/converts it with ffmpeg on
// this machine, following the FFmpeg skills installed for Antigravity)
// -> selesai | gagal, with the outcome and the clip's ffprobe metadata
// written back through saveClipResult.
export const clips = sqliteTable("clips", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // The YouTube URL exactly as the user pasted it.
  url: text("url").notNull(),
  // Optional label the user gives this clip; empty when they rely on the
  // source video's own title (fetched via yt-dlp) instead.
  title: text("title").notNull().default(""),
  note: text("note").notNull().default(""),
  // Facts about the source video, filled by saveVideoInfo after a
  // dispatched agent runs `yt-dlp --dump-single-json`. All nullable:
  // infoState says whether a fetch has happened and how it ended.
  videoTitle: text("video_title"),
  videoUploader: text("video_uploader"),
  videoDurationSec: real("video_duration_sec"),
  infoState: text("info_state", {
    enum: ["belum", "mengambil", "ada", "gagal"],
  })
    .notNull()
    .default("belum"),
  infoNote: text("info_note"),
  // Segment bounds: the user's original text (mm:ss or seconds) plus the
  // parsed seconds the executing agent works with.
  startText: text("start_text").notNull(),
  endText: text("end_text").notNull(),
  startSec: real("start_sec").notNull(),
  endSec: real("end_sec").notNull(),
  // Output format preset: vertikal 9:16 (Shorts/TikTok), persegi 1:1,
  // or asli (keep the source's own ratio).
  format: text("format", { enum: ["vertikal", "persegi", "asli"] })
    .notNull()
    .default("vertikal"),
  status: text("status", {
    enum: ["antre", "berjalan", "selesai", "gagal"],
  })
    .notNull()
    .default("antre"),
  // Summary of the run as reported back by the executing agent (or the
  // failure reason when a dispatch could not start).
  result: text("result"),
  // Clip output, filled by saveClipResult when the cut succeeded:
  // absolute path on this machine, path relative to the clips root
  // folder (used to build the preview/download URL), and ffprobe
  // metadata.
  outputPath: text("output_path"),
  outputRelPath: text("output_rel_path"),
  durationSec: real("duration_sec"),
  sizeBytes: integer("size_bytes"),
  width: integer("width"),
  height: integer("height"),
  // Blob key of the poster frame (ffmpeg-extracted JPEG) for this clip,
  // stored via ctx.blobs; null when no poster was reported.
  posterBlobKey: text("poster_blob_key"),
  // Handle of the background agent task dispatched for this row, if any.
  agentTaskId: text("agent_task_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

// Single-row room state (id = 1): the local toolchain check (yt-dlp and
// ffmpeg versions, FFmpeg skills presence, clips folder) and the local
// preview server that serves the clips folder so finished clips can be
// played/downloaded from the result cards.
// toolsState: belum (never checked) | memeriksa (agent checking) |
// siap (all present) | bermasalah (something missing; toolsNote says).
// previewState: mati -> menyala -> jalan (previewUrl set) ->
// menghentikan -> mati, or gagal (previewNote says why).
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  toolsState: text("tools_state", {
    enum: ["belum", "memeriksa", "siap", "bermasalah"],
  })
    .notNull()
    .default("belum"),
  toolsNote: text("tools_note"),
  ytdlpVersion: text("ytdlp_version"),
  ffmpegVersion: text("ffmpeg_version"),
  skillsNote: text("skills_note"),
  toolsCheckedAt: integer("tools_checked_at", { mode: "timestamp_ms" }),
  previewState: text("preview_state", {
    enum: ["mati", "menyala", "jalan", "menghentikan", "gagal"],
  })
    .notNull()
    .default("mati"),
  previewUrl: text("preview_url"),
  previewNote: text("preview_note"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// One automatic-mode analysis: the user pastes a YouTube URL and asks
// for up to maxClips highlight suggestions. A background agent fetches
// the video's info and transcript (YouTube subtitles via yt-dlp first,
// Whisper transcription of the downloaded audio as the fallback),
// reads it, picks the most interesting segments, and reports back
// through saveAnalysisResult. Status flow: menunggu (created) ->
// menganalisis (agent working) -> menunggu_persetujuan (suggestions
// ready for the user's approval) | gagal; selesai once every
// suggestion has been decided (approved or rejected).
export const autoAnalyses = sqliteTable("auto_analyses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // The YouTube URL exactly as the user pasted it.
  url: text("url").notNull(),
  note: text("note").notNull().default(""),
  // How many highlight suggestions the user asked for (1..10).
  maxClips: integer("max_clips").notNull().default(5),
  // Output format preset applied to clips created from approved
  // suggestions — same presets as manual clips.
  format: text("format", { enum: ["vertikal", "persegi", "asli"] })
    .notNull()
    .default("vertikal"),
  status: text("status", {
    enum: [
      "menunggu",
      "menganalisis",
      "menunggu_persetujuan",
      "selesai",
      "gagal",
    ],
  })
    .notNull()
    .default("menunggu"),
  // Source video facts as read by the analyzing agent (yt-dlp).
  videoTitle: text("video_title"),
  videoUploader: text("video_uploader"),
  videoDurationSec: real("video_duration_sec"),
  // How the transcript was obtained, as reported by the agent
  // (e.g. "subtitle YouTube", "transkrip Whisper", or the failure).
  transcriptSource: text("transcript_source"),
  // The agent's overall Indonesian summary of the video and its picks,
  // or the failure reason when status is gagal.
  summary: text("summary"),
  agentTaskId: text("agent_task_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

// One highlight segment proposed by an analysis. Status flow:
// menunggu (awaiting the user's decision) -> disetujui (approved; a
// clip job is being created) -> dibuat (clip job exists, clipId set),
// or ditolak (rejected by the user; never cut).
export const clipSuggestions = sqliteTable("clip_suggestions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  analysisId: integer("analysis_id").notNull(),
  title: text("title").notNull(),
  // Why the agent thinks this segment is interesting (Indonesian).
  reason: text("reason").notNull().default(""),
  startText: text("start_text").notNull(),
  endText: text("end_text").notNull(),
  startSec: real("start_sec").notNull(),
  endSec: real("end_sec").notNull(),
  // Agent's interestingness score, 0-100; null when not reported.
  score: integer("score"),
  status: text("status", {
    enum: ["menunggu", "disetujui", "ditolak", "dibuat"],
  })
    .notNull()
    .default("menunggu"),
  // The clip job created when this suggestion was approved.
  clipId: integer("clip_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Append-only activity feed for the room: clip created, dispatched,
// result received, tool checks, preview server changes.
export const activity = sqliteTable("activity", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clipId: integer("clip_id"),
  message: text("message").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
