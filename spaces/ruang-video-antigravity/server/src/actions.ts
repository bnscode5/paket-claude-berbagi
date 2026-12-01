// Actions for Ruang Video Antigravity — the dedicated video room driven
// by the same Antigravity CLI (`agy`) as Ruang Antigravity, but aimed
// only at video work: the user writes a video instruction, and either
// queues it or dispatches it. Dispatching hands the instruction to a
// background agent task (ctx.agent.spawnTask) that runs the `agy` CLI
// inside the chosen local video-project folder, has it write animation
// code (HyperFrames / Remotion / Manim), renders an MP4 on this machine,
// and reports the outcome back through saveRunResult, so the result and
// its preview land on the same board.
//
// Video workspaces are LOCAL ONLY: nothing in this room connects a
// video project to GitHub, and generative video is never used (it is
// not available for this account/region) — every video here is
// code-drawn animation rendered locally.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

// New video workspaces are created under here; the folder scan looks
// here, at ~/workspace/video (where the user's existing video projects
// live), and at ~/workspace/projects (home of the vidio-uji-coba test
// folder) for folders that already exist.
const VIDEO_PROJECTS_ROOT = "/home/pengguna/workspace/video-projects";
const VIDEO_ROOT = "/home/pengguna/workspace/video";
const PROJECTS_ROOT = "/home/pengguna/workspace/projects";
// The Manim environment verified on this machine (manim 0.22.1).
const MANIM_VENV = "/home/pengguna/workspace/video/venv";
// Preview server pid/log files live under here (separate from the
// coding room's, so the two rooms' servers never collide).
const PREVIEWS_ROOT = "/home/pengguna/.antigravity-video-previews";

// Verified environment facts about the Antigravity CLI on this machine
// (probed 29 Nov 2026): binary at ~/.local/bin/agy, version 1.5.19.
const CLI_INFO = {
  version: "1.5.19",
  binary: "~/.local/bin/agy",
  verified_note: "Terverifikasi di mesin ini, 29 Nov 2026",
} as const;

// Models exactly as listed by `agy models` on this machine (probed
// 2026-11-29). Ids are passed to the CLI via --model. Identical to the
// list in Ruang Antigravity — same CLI, same models.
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

const PIPELINES = ["hyperframes", "remotion", "manim", "bebas"] as const;
type Pipeline = (typeof PIPELINES)[number];

const PIPELINE_LABELS: Record<Pipeline, string> = {
  hyperframes: "HyperFrames",
  remotion: "Remotion",
  manim: "Manim",
  bebas: "Bebas (agen memilih)",
};

// Per-pipeline working guidance handed to the executing agent, so the
// `agy` run inside the project folder follows the pipeline the user
// picked on the console.
const PIPELINE_GUIDANCE: Record<Pipeline, string> = {
  hyperframes:
    "Pipeline HyperFrames: komposisi animasi ditulis sebagai HTML/CSS/JavaScript (GSAP untuk gerakannya), lalu dirender frame demi frame memakai browser headless dan frame-framenya digabung menjadi MP4 dengan ffmpeg. Periksa dulu pola proyek video yang sudah terbukti di mesin ini (proyek-proyek di ~/workspace/video memakai pola index.html + frames/ + output/) dan perkakas yang tersedia di folder workspace; ikuti pola yang benar-benar jalan di mesin ini.",
  remotion:
    "Pipeline Remotion: komposisi video ditulis sebagai komponen React di folder proyek (bila belum ada proyek Remotion di folder itu, scaffold dengan perkakas Remotion/create-video dan install dependensinya), lalu render MP4-nya dengan perintah render Remotion ke folder output/.",
  manim:
    `Pipeline Manim: tulis scene Python Manim dan render memakai environment yang sudah terpasang dan terverifikasi di mesin ini: ${MANIM_VENV} (di dalamnya ada manim; jalankan lewat ${MANIM_VENV}/bin/manim atau aktifkan venv-nya). Salin MP4 hasil render terakhir ke folder output/ workspace.`,
  bebas:
    "Pipeline bebas: pilih jalur yang paling cocok untuk instruksi ini di antara HyperFrames, Remotion, dan Manim (atau perkakas lokal lain yang sudah terbukti di mesin ini), dan sebutkan pilihanmu serta alasannya dalam laporan akhir.",
};

// Frame formats the console offers. Dimensions follow what has
// actually been produced and verified on this machine (the ×8
// staircase video shipped at 720x1280; anything2explainer works at
// 1280x720).
const FORMATS = ["vertikal", "horizontal", "persegi"] as const;
type Format = (typeof FORMATS)[number];

const FORMAT_LABELS: Record<Format, string> = {
  vertikal: "Vertikal 9:16",
  horizontal: "Horizontal 16:9",
  persegi: "Persegi 1:1",
};

const FORMAT_GUIDANCE: Record<Format, string> = {
  vertikal:
    "Format VERTIKAL 9:16, resolusi 720x1280 (yang sudah terbukti di mesin ini) — untuk reel/Shorts/TikTok.",
  horizontal:
    "Format HORIZONTAL 16:9, resolusi 1280x720 — untuk YouTube dan pemutaran di kelas.",
  persegi: "Format PERSEGI 1:1, resolusi 1080x1080 — untuk feed media sosial.",
};

// Visual style presets. The editorial-cream preset encodes the
// reference style the user picked from the Threads post by @hmdn_sy
// and approved on the finished ×8 staircase video (29 Nov 2026) — it
// is explicitly NOT a neon style; the user corrected that twice.
const STYLE_PRESETS = [
  "editorial-krem",
  "claymation",
  "flat-2d",
  "poster-lirik",
  "promo-ui",
  "stickman",
  "bebas",
] as const;
type StylePreset = (typeof STYLE_PRESETS)[number];

const STYLE_LABELS: Record<StylePreset, string> = {
  "editorial-krem": "Editorial Krem (@hmdn_sy)",
  claymation: "Tokoh Claymation",
  "flat-2d": "Flat 2D Explainer",
  "poster-lirik": "Poster Lirik",
  "promo-ui": "Promo UI (Cadence)",
  stickman: "Stickman",
  bebas: "Bebas (agen memilih)",
};

const STYLE_GUIDANCE: Record<StylePreset, string> = {
  "editorial-krem":
    "Gaya EDITORIAL KREM (referensi Threads @hmdn_sy, sudah disetujui pengguna dari video jadi): latar krem bertitik halus, kartu putih membulat, aksen oranye-merah + biru muda, pil header di tiap adegan (mis. 'FAKTA UNIK MATEMATIKA'), kata hero besar dengan bayangan hitam tegas, aksen serif miring bergaris bawah, dan banner kontras hitam bila perlu. JANGAN memakai gaya neon atau latar gelap menyala — pengguna sudah menolaknya.",
  claymation:
    "Gaya CLAYMATION TOKOH: satu tokoh tanah liat yang konsisten (gambar tokoh dibuat dulu dengan generator gambar agy, latar transparan bila bisa), lalu tokoh dianimasikan sebagai gambar datar dari kode (geser, putar, skala, lompat kecil) mengikuti adegan — BUKAN video generatif. Jaga tokoh yang sama persis di semua adegan.",
  "flat-2d":
    "Gaya FLAT 2D EXPLAINER mengikuti skill flat2d_explainer yang terpasang di agy (model yang dinilai GOOD oleh pengguna): bentuk datar bersih, palet terbatas, teks besar terbaca, satu gagasan per adegan.",
  "poster-lirik":
    "Gaya POSTER LIRIK mengikuti skill tipografi_lirik_poster yang terpasang di agy: tipografi poster editorial, pengulangan kata bertumpuk (repetition stacking), kata hero berpasangan, header adegan per bait, dan tumpukan dua kata — perangkat yang terbukti di video 'BOOM CLAP'.",
  "promo-ui":
    "Gaya PROMO UI mengikuti skill promo_cadence yang terpasang di agy: opener ala SaaS/UI 2D datar, urutan fitur yang jelas, dan penutup ajakan — pola promo ProyekAnda v2 yang disetujui pengguna.",
  stickman:
    "Gaya STICKMAN mengikuti skill directing-stickman-videos yang terpasang di agy (Code Engine saja): untuk fakta unik pakai gaya B6 Meme Story atau B2 Colorful Hand-Drawn, vertikal 9:16.",
  bebas:
    "Gaya bebas: pilih gaya visual yang paling cocok untuk instruksi ini dan sebutkan pilihanmu dalam laporan.",
};

// What the executing agent must tell agy about its own toolbox: on
// 29 Nov 2026 the full video skill sets were installed globally for
// agy on this machine (verified: 42 skills in ~/.gemini/config/skills),
// so agy can read and follow them — the room's earlier prompts never
// mentioned them.
const SKILLS_CONTEXT =
  "Perkakas agy di mesin ini (sudah terpasang global di ~/.gemini/config/skills dan boleh dibaca agy): set skill HyperFrames dari heygen-com/hyperframes (termasuk hyperframes, hyperframes-cli, media-use), set skill Remotion dari remotion-dev/skills, skill manim-animator, DAN skill model produksi milik pengguna: flat2d_explainer, tipografi_lirik_poster, promo_cadence, anything2explainer, directing-stickman-videos, muse_video_director, studio_materi_ajar. Perintahkan agy membaca skill yang relevan dengan tugas ini SEBELUM mulai menulis kode, dan mengikuti resep produksinya.";

const NARRATION_ON_GUIDANCE =
  "NARASI SUARA: video ini memakai narasi lisan Bahasa Indonesia dengan suara 'Considerate Bell'. agy tidak punya TTS bawaan, tetapi bisa memanggil program TTS asisten lewat shell — perintah persisnya tercatat di skill produksi yang terpasang (anything2explainer, flat2d_explainer, muse_video_director, promo_cadence, studio_materi_ajar, directing-stickman-videos); perintahkan agy membaca skill terkait untuk perintah itu. Naskah narasi ditulis per adegan, audio disinkronkan dengan adegannya, dan teks di layar/subtitle mengikuti narasi. Catatan teknis: keluaran TTS berupa WAV bertanda ID3 — strip tanda itu sebelum masuk ffmpeg.";

const NARRATION_OFF_GUIDANCE =
  "TANPA NARASI: video ini tanpa suara narator — teks di layar harus cukup jelas membawa isinya sendiri (musik latar instrumental pelan boleh bila tersedia lokal, tanpa lirik).";

// Hard lesson from the ×8 staircase render (29 Nov 2026): agy's
// headless Puppeteer render died mid-way (frame 173 of 1293, "Target
// closed") and had to be re-run manually to completion.
const RENDER_RELIABILITY_GUIDANCE =
  "KEANDALAN RENDER: render headless (Puppeteer) bisa MATI di tengah jalan (pernah terjadi: 'Target closed' di frame 173 dari 1293). Pantau progres rendernya; bila proses render mati sebelum MP4 final terbentuk, JALANKAN ULANG rendernya sampai tuntas — jangan menyerah pada kegagalan pertama dan jangan melaporkan selesai sebelum MP4 final lolos verifikasi ffprobe.";

// Lessons from the 29 Nov 2026 A/B test the user judged (agy's version
// won): digit-by-digit number reveals, varied easing, looser tempo.
const CRAFT_GUIDANCE =
  "Catatan craft yang sudah terbukti lebih baik (uji A/B 29 Nov 2026, versi agy yang menang): angka penting ditampilkan digit demi digit (stagger), kekuatan easing masuk divariasikan (back.out tidak seragam), elemen boleh masuk dengan rotasi ringan, dan tempo dibuat longgar — jangan menumpuk semua gerakan rapat-rapat.";

// One-tap starting points on the console, each distilled from a
// production model or finished example that is verified in the user's
// records (29 Nov 2026). Picking one only pre-fills the console form —
// instruction draft, pipeline, format, style, narration — the user
// edits before anything is created. Nothing here is a task row.
type Template = {
  id: string;
  name: string;
  tagline: string;
  pipeline: Pipeline;
  format: Format;
  stylePreset: StylePreset;
  narration: boolean;
  instructionDraft: string;
};

const TEMPLATES: Template[] = [
  {
    id: "fakta-editorial",
    name: "Fakta Unik — Editorial Krem",
    tagline:
      "Terbukti: Tangga ×8 (123456789×8+9=987654321) — 43 dtk, 720×1280, narasi Considerate Bell.",
    pipeline: "hyperframes",
    format: "vertikal",
    stylePreset: "editorial-krem",
    narration: true,
    instructionDraft:
      "Buat video fakta unik matematika: [TULIS FAKTANYA DI SINI]. Tampilkan langkah-langkahnya satu per satu dalam kartu putih membulat yang menumpuk seperti anak tangga, angka klimaks muncul digit demi digit. Sertakan tokoh profesor kucing tanah liat di adegan pembuka. Durasi ±40 detik.",
  },
  {
    id: "explainer-remotion",
    name: "Explainer Bernarasi — Remotion",
    tagline:
      "Model anything2explainer yang terpasang di agy: frame digambar dari kode, narasi + subtitle + bilah progres bab.",
    pipeline: "remotion",
    format: "horizontal",
    stylePreset: "flat-2d",
    narration: true,
    instructionDraft:
      "Buat video explainer bernarasi tentang [TOPIK]. Ikuti skill anything2explainer: semua frame digambar dari kode, narasi Bahasa Indonesia, subtitle mengikuti narasi, dan bilah progres bab di bawah. Durasi ±[X] menit.",
  },
  {
    id: "lirik-poster",
    name: "Video Lirik — Poster Editorial",
    tagline:
      "Terbukti: 'BOOM CLAP' dinilai lebih baik; modelnya juga dipakai di 'Negoro Angin'.",
    pipeline: "hyperframes",
    format: "vertikal",
    stylePreset: "poster-lirik",
    narration: false,
    instructionDraft:
      "Buat video lirik gaya poster editorial untuk lagu [JUDUL LAGU]. Liriknya: [TEMPEL LIRIK DI SINI]. Berkas audio lagu: [NAMA/PATH BERKAS, bila ada]. Ikuti model tipografi_lirik_poster: pengulangan kata bertumpuk, kata hero berpasangan, header adegan per bait.",
  },
  {
    id: "promo-cadence",
    name: "Promo Produk — Gaya Cadence",
    tagline:
      "Terbukti: Promo ProyekAnda v2 disetujui 'Mantap'; iklan SPMB sekolah 62 dtk dinilai 'Sudah bagus'.",
    pipeline: "hyperframes",
    format: "vertikal",
    stylePreset: "promo-ui",
    narration: true,
    instructionDraft:
      "Buat video promo untuk [PRODUK/APLIKASI]. Ikuti model promo_cadence: opener UI 2D datar, urutan fitur utama satu per satu, lalu penutup berisi ajakan. Narasi Bahasa Indonesia. Durasi ±[X] detik.",
  },
  {
    id: "tokoh-claymation",
    name: "Tokoh Claymation Bercerita",
    tagline:
      "Terbukti: uji A/B angka 12345679 dengan profesor kucing tanah liat — versi agy dinilai lebih baik.",
    pipeline: "hyperframes",
    format: "vertikal",
    stylePreset: "claymation",
    narration: true,
    instructionDraft:
      "Buat video dengan tokoh [DESKRIPSI TOKOH, mis. profesor kucing] bergaya claymation: gambar tokoh dibuat dulu, lalu dianimasikan sebagai gambar datar (geser/putar/skala) mengikuti adegan. Ceritanya: [TULIS CERITA/FAKTANYA]. Narasi Bahasa Indonesia. Durasi ±[X] detik.",
  },
  {
    id: "stickman-fakta",
    name: "Stickman — Fakta & Cerita",
    tagline:
      "Skill directing-stickman-videos (Code Engine) terpasang di agy; render lokal terbukti end-to-end.",
    pipeline: "bebas",
    format: "vertikal",
    stylePreset: "stickman",
    narration: true,
    instructionDraft:
      "Buat video stickman tentang [TOPIK/CERITA]. Ikuti skill directing-stickman-videos gaya B6 Meme Story (untuk fakta unik) atau B2 Colorful Hand-Drawn (untuk cerita), vertikal 9:16, narasi Bahasa Indonesia.",
  },
  {
    id: "manim-matematika",
    name: "Matematika — Manim",
    tagline:
      "Manim 0.22.1 terpasang di ~/workspace/video/venv — pas untuk rumus dan pembuktian langkah demi langkah.",
    pipeline: "manim",
    format: "horizontal",
    stylePreset: "bebas",
    narration: true,
    instructionDraft:
      "Buat video penjelasan matematika Manim tentang [TOPIK]: tampilkan rumus langkah demi langkah dengan animasi, satu contoh soal yang dikerjakan sampai selesai, dan kesimpulan di akhir. Narasi Bahasa Indonesia.",
  },
];

const taskShape = z.object({
  id: z.number(),
  instruction: z.string(),
  pipeline: z.enum(PIPELINES),
  narration: z.boolean(),
  format: z.enum(FORMATS),
  style_preset: z.string(),
  status: z.enum(["antre", "berjalan", "selesai", "gagal"]),
  result: z.string().nullable(),
  plan: z.string().nullable(),
  plan_state: z.enum(["langsung", "menyusun", "menunggu", "disetujui"]),
  workspace_id: z.number().nullable(),
  workspace_name: z.string().nullable(),
  output_path: z.string().nullable(),
  output_rel_path: z.string().nullable(),
  duration_sec: z.number().nullable(),
  size_bytes: z.number().nullable(),
  width: z.number().nullable(),
  height: z.number().nullable(),
  poster_url: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  finished_at: z.string().nullable(),
});

const workspaceShape = z.object({
  id: z.number(),
  name: z.string(),
  dir: z.string(),
  description: z.string(),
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

const okResponse = z.object({ ok: z.literal(true) });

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
  posterUrl: string | null,
): z.infer<typeof taskShape> {
  return {
    id: row.id,
    instruction: row.instruction,
    pipeline: row.pipeline,
    narration: row.narration,
    format: row.format,
    style_preset: row.stylePreset,
    status: row.status,
    result: row.result,
    plan: row.plan,
    plan_state: row.planState,
    workspace_id: row.workspaceId,
    workspace_name: workspaceName,
    output_path: row.outputPath,
    output_rel_path: row.outputRelPath,
    duration_sec: row.durationSec,
    size_bytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    poster_url: posterUrl,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    finished_at: row.finishedAt ? row.finishedAt.toISOString() : null,
  };
}

type WorkspaceRow = typeof schema.workspaces.$inferSelect;

function toWorkspaceShape(row: WorkspaceRow): z.infer<typeof workspaceShape> {
  return {
    id: row.id,
    name: row.name,
    dir: row.dir,
    description: row.description,
    is_default: row.isDefault,
    state: row.state,
    status_note: row.statusNote,
    preview_state: row.previewState,
    preview_url: row.previewUrl,
    preview_note: row.previewNote,
    created_at: row.createdAt.toISOString(),
  };
}

// The workspace a render dispatch runs in.
type WorkspaceTarget = {
  id: number | null;
  name: string;
  dir: string;
};

function toTarget(row: WorkspaceRow): WorkspaceTarget {
  return { id: row.id, name: row.name, dir: row.dir };
}

const FALLBACK_TARGET: WorkspaceTarget = {
  id: null,
  name: "Vidio Uji Coba",
  dir: "/home/pengguna/workspace/projects/vidio-uji-coba",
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
  const anyRows = await db
    .select()
    .from(schema.workspaces)
    .orderBy(desc(schema.workspaces.id))
    .limit(1);
  if (anyRows[0]) return toTarget(anyRows[0]);
  return FALLBACK_TARGET;
}

async function logActivity(ctx: Ctx, taskId: number | null, message: string) {
  const db = ctx.db<typeof schema>();
  await db.insert(schema.activity).values({ taskId, message });
}

// Shared login/model lines for dispatch prompts, read from the active
// account row (the same registry concept as Ruang Antigravity — both
// rooms drive the one `agy` login on this machine).
async function activeAccountLines(ctx: Ctx): Promise<{
  loginLine: string;
  modelLine: string;
}> {
  const db = ctx.db<typeof schema>();
  const activeRows = await db
    .select()
    .from(schema.accounts)
    .where(eq(schema.accounts.isActive, true))
    .limit(1);
  const activeAccount = activeRows[0];
  return {
    loginLine: activeAccount
      ? `sudah login sebagai ${activeAccount.email}`
      : "sudah login (akun aktif belum tercatat di papan akun)",
    modelLine:
      activeAccount?.model != null
        ? ` Model bawaan akun aktif adalah "${activeAccount.model}": tambahkan flag --model ${activeAccount.model} pada setiap pemanggilan agy untuk tugas ini.`
        : "",
  };
}

// Hands one queued render task to a background agent that runs the
// Antigravity CLI in the video workspace folder and reports back via
// saveRunResult. Returns true when the dispatch was accepted; on
// failure the task is marked gagal with the reason, so the board never
// shows a phantom "berjalan".
async function dispatchRender(
  ctx: Ctx,
  task: {
    id: number;
    instruction: string;
    pipeline: Pipeline;
    narration: boolean;
    format: Format;
    stylePreset: string;
    plan?: string | null;
  },
  target: WorkspaceTarget,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const { loginLine, modelLine } = await activeAccountLines(ctx);
  const styleGuidance =
    STYLE_GUIDANCE[task.stylePreset as StylePreset] ?? STYLE_GUIDANCE.bebas;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Video Antigravity milik pengguna.",
    "",
    `Tugasmu: buat video sesuai instruksi berikut memakai Antigravity CLI (binary \`agy\`, terpasang di ~/.local/bin/agy, ${loginLine}) di dalam folder proyek video "${target.name}" (${target.dir}).${modelLine}`,
    "",
    "Instruksi pengguna:",
    '"""',
    task.instruction,
    '"""',
    ...(task.plan
      ? [
          "",
          "Storyboard/rencana yang SUDAH DISETUJUI pengguna untuk video ini — ikuti rencana ini adegan demi adegan; menyimpanglah hanya bila ada halangan teknis nyata, dan sebutkan penyimpangannya dalam laporan:",
          '"""',
          task.plan,
          '"""',
        ]
      : []),
    "",
    `Jalur render: ${PIPELINE_GUIDANCE[task.pipeline]}`,
    "",
    "Resep produksi yang dipilih pengguna di konsol:",
    `- ${FORMAT_GUIDANCE[task.format]}`,
    `- ${styleGuidance}`,
    `- ${task.narration ? NARRATION_ON_GUIDANCE : NARRATION_OFF_GUIDANCE}`,
    "",
    SKILLS_CONTEXT,
    "",
    CRAFT_GUIDANCE,
    "",
    RENDER_RELIABILITY_GUIDANCE,
    "",
    "Aturan keras:",
    "- Video di ruangan ini SELALU animasi yang digambar dengan kode dan dirender lokal. JANGAN memakai generator video AI (Veo/Flow/media generatif) — layanan itu tidak tersedia untuk akun/wilayah ini.",
    "- Workspace ini LOKAL SAJA: jangan menyentuh GitHub dalam bentuk apa pun (tidak ada push/pull/repo) untuk tugas ini.",
    "",
    "Cara kerja:",
    `1. Bekerja dari folder ${target.dir}. Jalankan agy secara non-interaktif (mode print; periksa \`agy --help\` bila perlu untuk format flag-nya) dengan prompt yang meneruskan instruksi pengguna di atas secara utuh, konteks pipeline di atas, dan perintah eksplisit bahwa hasil akhir WAJIB berupa berkas MP4 di folder ${target.dir}/output/. Biarkan agy menulis kode animasinya dan me-render sampai selesai; bantu/perbaiki bila render pertama gagal (baca pesan errornya, sesuaikan kode atau perintah rendernya, coba lagi) sampai MP4 benar-benar jadi atau memang mustahil.`,
    `2. Verifikasi hasil akhir sendiri: pastikan berkas MP4 final ada di ${target.dir}/output/ dan bisa diputar — jalankan ffprobe untuk membaca durasi, resolusi (width x height), dan ukuran berkasnya. Bila ada beberapa MP4, pilih yang merupakan hasil final sesuai instruksi (bukan berkas antara/frame).`,
    `3. Buat gambar poster dari MP4 final itu: pakai ffmpeg mengambil satu frame di sekitar 25% durasi (atau detik ke-1 bila durasinya pendek), skala lebar 640px, format JPEG kualitas sedang (mis. -q:v 5) ke berkas sementara, lalu encode ke base64 (perintah \`base64 -w0\`). Jaga ukuran base64-nya di bawah sekitar 900 ribu karakter; turunkan kualitas/skala bila lebih besar.`,
    `4. Laporkan hasil akhir lewat action saveRunResult dengan taskId=${task.id}: outcome "selesai" bila MP4 final benar-benar jadi dan terverifikasi ffprobe, "gagal" bila tidak bisa dibuat. Isi summary dalam Bahasa Indonesia (maksimal sekitar 200 kata): pipeline yang dipakai, video apa yang dibuat (adegan/gaya/durasi), dan hal penting yang perlu pengguna tahu (termasuk pesan error bila ada). Untuk outcome "selesai", sertakan juga outputPath (path absolut MP4 final), outputRelPath (path relatif terhadap folder workspace, mis. "output/nama.mp4"), durationSec, sizeBytes, width, height dari ffprobe, dan posterBase64 dari langkah 3.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveRunResult",
    dedupeKey: `antigravity-video-task-${task.id}-${Date.now()}`,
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
      `Render #${task.id} diteruskan ke agen — Antigravity mulai bekerja di proyek ${target.name} (${PIPELINE_LABELS[task.pipeline]}).`,
    );
    return true;
  }

  await db
    .update(schema.tasks)
    .set({
      status: "gagal",
      result: `Render tidak berhasil diteruskan ke agen: ${res.error}`,
      finishedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.tasks.id, task.id));
  await logActivity(
    ctx,
    task.id,
    `Render #${task.id} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that composes a storyboard/plan for a render
// without executing anything: it inspects the workspace folder, asks
// agy (in a plan-only prompt) how it would carry out the instruction,
// and reports the plan back through saveTaskPlan. The render only runs
// after the user approves the plan (approvePlan).
async function dispatchPlanComposer(
  ctx: Ctx,
  task: {
    id: number;
    instruction: string;
    pipeline: Pipeline;
    narration: boolean;
    format: Format;
    stylePreset: string;
  },
  target: WorkspaceTarget,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const message = [
    "Kamu adalah agen perencana untuk Ruang Video Antigravity milik pengguna.",
    "",
    `Tugasmu: susun STORYBOARD/RENCANA VIDEO untuk instruksi berikut di dalam folder proyek video "${target.name}" (${target.dir}) — TANPA mengubah satu berkas pun dan TANPA me-render apa pun. Ini mode rencana dulu: pengguna akan membaca, menyetujui, atau mengoreksi rencanamu sebelum render apa pun dimulai.`,
    "",
    "Instruksi pengguna:",
    '"""',
    task.instruction,
    '"""',
    "",
    `Jalur render yang dipilih pengguna: ${PIPELINE_GUIDANCE[task.pipeline]}`,
    "",
    "Resep produksi yang dipilih pengguna di konsol (rencana harus mengikutinya):",
    `- ${FORMAT_GUIDANCE[task.format]}`,
    `- ${STYLE_GUIDANCE[task.stylePreset as StylePreset] ?? STYLE_GUIDANCE.bebas}`,
    `- ${task.narration ? NARRATION_ON_GUIDANCE : NARRATION_OFF_GUIDANCE}`,
    "",
    SKILLS_CONTEXT,
    "",
    "Langkah kerja:",
    `1. Jelajahi folder ${target.dir} secukupnya untuk memahami isi proyeknya (berkas yang sudah ada, pola proyeknya) — hanya membaca, jangan menulis/mengubah apa pun.`,
    `2. Jalankan Antigravity CLI (\`agy\` di ~/.local/bin/agy, mode print non-interaktif) dari folder ${target.dir} dengan prompt yang meminta storyboard + rencana produksi untuk instruksi di atas mengikuti jalur pipeline tersebut, dan secara eksplisit melarang agy mengubah berkas atau me-render apa pun pada tahap ini.`,
    "3. Gabungkan temuanmu sendiri dan jawaban agy menjadi SATU rencana yang konkret dalam Bahasa Indonesia: daftar adegan (scene) urut beserta isi visual dan gerakannya, perkiraan durasi tiap adegan dan total, gaya visual dan palet warna, teks/tipografi yang muncul, naskah narasi per adegan bila video ini bernarasi, musik/suara latar bila direncanakan, langkah produksi dan render, serta berkas yang akan dibuat. Maksimal sekitar 400 kata, format teks biasa (boleh memakai penomoran dan baris baru, tanpa tabel).",
    `4. Laporkan rencana itu lewat action saveTaskPlan dengan taskId=${task.id} dan plan=rencana lengkapnya. JANGAN memanggil saveRunResult — render ini belum dieksekusi sama sekali.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveTaskPlan",
    dedupeKey: `antigravity-video-plan-${task.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(
      ctx,
      task.id,
      `Render #${task.id}: agen sedang menyusun storyboard dulu di proyek ${target.name} — belum ada yang dirender.`,
    );
    return true;
  }
  await db
    .update(schema.tasks)
    .set({
      planState: "langsung",
      result: `Penyusunan storyboard gagal diteruskan ke agen: ${res.error}. Render dikembalikan ke mode langsung — kamu bisa menjalankannya dari kartu tugas.`,
      updatedAt: now,
    })
    .where(eq(schema.tasks.id, task.id));
  await logActivity(
    ctx,
    task.id,
    `Render #${task.id}: penyusunan storyboard gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that starts a static preview server for the
// workspace folder in the background on this machine (so the MP4s under
// output/ can be played from the preview panel) and reports the URL
// through savePreviewStatus. The server is left running until
// stopPreview.
async function dispatchPreviewStart(
  ctx: Ctx,
  target: WorkspaceTarget,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  if (target.id == null) return false;
  const pidFile = `${PREVIEWS_ROOT}/ws-${target.id}.pid`;
  const logFile = `${PREVIEWS_ROOT}/ws-${target.id}.log`;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Video Antigravity milik pengguna.",
    "",
    `Tugasmu: nyalakan server pratinjau lokal untuk folder proyek video "${target.name}" (${target.dir}) di mesin ini, supaya pengguna bisa memutar MP4 hasil render di panel pratinjau. Servernya cukup server statis yang menyajikan isi folder itu apa adanya (berkas di output/ harus bisa diakses lewat URL).`,
    "",
    "Langkah kerja:",
    `1. Pastikan folder ${target.dir} ada. Bila tidak ada, laporkan kegagalan — jangan membuat folder baru.`,
    `2. Pilih port bebas mulai dari 3200 (periksa dengan \`ss -ltn\` atau percobaan curl) dan nyalakan server statisnya di latar belakang dari folder ${target.dir}, contoh pola: \`mkdir -p ${PREVIEWS_ROOT} && cd ${target.dir} && nohup python3 -m http.server <port> --bind 127.0.0.1 > ${logFile} 2>&1 & echo $! > ${pidFile}\`. Simpan PID prosesnya persis ke ${pidFile} dan log-nya ke ${logFile}.`,
    "3. Tunggu sampai server benar-benar merespons: coba `curl -s -o /dev/null -w \"%{http_code}\"` ke http://localhost:<port>/ beberapa kali selama maksimal ~30 detik. Kode 2xx/3xx berarti hidup.",
    `4. Laporkan lewat action savePreviewStatus dengan workspaceId=${target.id}: state "jalan" + url "http://localhost:<port>" bila server merespons; state "gagal" bila tidak bisa menyala. Isi note dalam Bahasa Indonesia, singkat: port-nya, dan bila gagal, cuplikan akhir log yang menjelaskan sebabnya.`,
    "5. Server ini SENGAJA dibiarkan menyala setelah kamu selesai — jangan dimatikan. Jangan mengubah berkas proyek apa pun.",
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "savePreviewStatus",
    dedupeKey: `antigravity-video-preview-start-${target.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(
      ctx,
      null,
      `Server pratinjau proyek ${target.name} sedang dinyalakan.`,
    );
    return true;
  }
  await db
    .update(schema.workspaces)
    .set({
      previewState: "gagal",
      previewUrl: null,
      previewNote: `Penyalakan pratinjau gagal diteruskan ke agen: ${res.error}`,
      updatedAt: now,
    })
    .where(eq(schema.workspaces.id, target.id));
  await logActivity(
    ctx,
    null,
    `Server pratinjau proyek ${target.name} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that stops the workspace's preview server (via
// the pidfile written at start, falling back to killing whatever
// listens on the recorded port) and reports through savePreviewStatus.
async function dispatchPreviewStop(
  ctx: Ctx,
  target: WorkspaceTarget,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  if (target.id == null) return false;
  const pidFile = `${PREVIEWS_ROOT}/ws-${target.id}.pid`;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Video Antigravity milik pengguna.",
    "",
    `Tugasmu: matikan server pratinjau lokal proyek video "${target.name}" yang sedang berjalan untuk folder ${target.dir}.`,
    "",
    "Langkah kerja:",
    `1. Baca PID dari ${pidFile} dan hentikan proses itu beserta anak-anak prosesnya (mis. \`pkill -P <pid>\` lalu \`kill <pid>\`; beri waktu beberapa detik, lalu \`kill -9\` bila masih hidup). Bila pidfile tidak ada atau prosesnya sudah mati, cari proses yang mendengarkan port pratinjau proyek ini (dari catatan url di panel, atau \`ss -ltnp\`) dan hentikan proses itu.`,
    `2. Verifikasi port-nya sudah bebas (curl ke url-nya harus gagal tersambung) dan hapus berkas ${pidFile}.`,
    `3. Laporkan lewat action savePreviewStatus dengan workspaceId=${target.id}: state "mati" bila server sudah berhenti; state "gagal" bila tidak bisa dihentikan. Isi note dalam Bahasa Indonesia, singkat. Jangan mengubah berkas proyek apa pun.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "savePreviewStatus",
    dedupeKey: `antigravity-video-preview-stop-${target.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(
      ctx,
      null,
      `Server pratinjau proyek ${target.name} sedang dimatikan.`,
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
    `Perintah berhenti pratinjau proyek ${target.name} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that physically switches the agy CLI login to the
// target account using the token-swap setup verified on this machine
// and approved by the user in chat (29 Nov 2026): agy keeps ONE live
// OAuth token at ~/.gemini/antigravity-cli/antigravity-oauth-token, and
// every account that has completed one interactive Google sign-in has a
// saved copy at ~/.gemini/antigravity-cli/profiles/<email-local-part>
// .token (akun-anda.token is already saved and verified). Switching
// copies the target's saved token over the live one — helper script
// ~/workspace/antigravity/ganti-akun.sh <name> does exactly that — and
// verifies with `agy models`, so no new verification code is needed
// unless Google revokes the session. Token contents never enter the
// artifact DB or any report. If the target account has no saved token
// yet, the agent leaves the live login untouched and reports that the
// user must complete that one first interactive sign-in. This is the
// same mechanism as Ruang Antigravity — both rooms share the one CLI.
async function dispatchAccountSwitch(
  ctx: Ctx,
  target: { id: number; email: string },
  currentEmail: string | null,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const targetName = target.email.split("@")[0] ?? target.email;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Video Antigravity milik pengguna.",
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
    dedupeKey: `antigravity-video-switch-${target.id}-${Date.now()}`,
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

// Dispatches an agent that checks what the CLI can actually report
// about the currently logged-in account: whether `agy models` loads,
// which model ids exist, and any remaining-quota info that is genuinely
// visible (the CLI has no quota command, so usually there is none — the
// agent must say so rather than guess).
async function dispatchAccountCheck(
  ctx: Ctx,
  account: { id: number; email: string },
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Video Antigravity milik pengguna.",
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
    dedupeKey: `antigravity-video-check-${account.id}-${Date.now()}`,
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

// Dispatches an agent that physically creates a new video workspace
// folder on disk (mkdir -p under ~/workspace/video-projects) and
// reports back through saveWorkspaceSetup. Creating the folder never
// connects anything to GitHub — video workspaces are local-only.
async function dispatchWorkspaceCreate(
  ctx: Ctx,
  workspace: { id: number; name: string; dir: string },
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Video Antigravity milik pengguna.",
    "",
    `Tugasmu: buat folder proyek video baru bernama "${workspace.name}" di ${workspace.dir}.`,
    "",
    "Langkah kerja:",
    `1. Jalankan \`mkdir -p ${workspace.dir}\` untuk membuat foldernya (buat juga folder induk ${VIDEO_PROJECTS_ROOT} bila belum ada).`,
    `2. Verifikasi foldernya benar-benar ada dan bisa ditulis: jalankan \`ls -ld ${workspace.dir}\` dan pastikan tidak ada error.`,
    "3. JANGAN membuat repo git, JANGAN menghubungkan ke GitHub, dan jangan mengisi folder dengan berkas contoh apa pun — proyek video baru ini lokal saja dan sengaja kosong.",
    `4. Laporkan hasil akhir lewat action saveWorkspaceSetup dengan workspaceId=${workspace.id}: ok=true bila foldernya ada dan bisa dipakai, ok=false bila gagal. Isi message dalam Bahasa Indonesia, singkat: apa yang terjadi dan, bila gagal, alasannya.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveWorkspaceSetup",
    dedupeKey: `antigravity-video-ws-create-${workspace.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(
      ctx,
      null,
      `Pembuatan folder proyek "${workspace.name}" dimulai — agen sedang membuat ${workspace.dir}.`,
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
    `Pembuatan folder proyek "${workspace.name}" gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// Dispatches an agent that lists the folders that already exist on this
// machine (~/workspace/video, ~/workspace/projects and
// ~/workspace/video-projects) and reports them back through
// saveFolderScan, so the user can pick one to register as a video
// workspace. The scan itself registers nothing.
async function dispatchFolderScan(ctx: Ctx): Promise<boolean> {
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Video Antigravity milik pengguna.",
    "",
    "Tugasmu: daftarkan folder-folder yang SUDAH ADA di mesin ini supaya pengguna bisa memilih salah satunya sebagai workspace proyek video.",
    "",
    "Langkah kerja:",
    `1. Daftarkan semua subfolder langsung (satu tingkat) di dalam ${VIDEO_ROOT} — di situlah proyek-proyek video yang sudah ada tinggal. Lewati folder \`venv\` (itu environment Python Manim, bukan proyek) dan folder \`node_modules\` di mana pun.`,
    `2. Daftarkan juga semua subfolder langsung (satu tingkat) di dalam ${PROJECTS_ROOT} dan di dalam ${VIDEO_PROJECTS_ROOT} (bila folder terakhir belum ada, lewati saja).`,
    "3. Lewati folder tersembunyi (nama diawali titik) dan folder sistem ts-spaces. Hanya folder, bukan berkas.",
    `4. Laporkan daftarnya lewat action saveFolderScan: untuk setiap folder kirim { name: nama foldernya saja, dir: path absolut lengkap }. Urutkan berdasarkan nama. Bila sebuah folder tidak bisa dibaca, lewati saja tanpa mengarang.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveFolderScan",
    dedupeKey: `antigravity-video-ws-scan-${Date.now()}`,
  });
  if (res.ok) {
    await logActivity(
      ctx,
      null,
      "Pemindaian folder proyek video dimulai — agen sedang mendaftar folder yang sudah ada di mesin ini.",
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

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64.replace(/\s+/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export const Actions = {
  listBoard: defineAction({
    description:
      "Lists the video room's render board (running, queued, history), video workspaces, folder candidates, Antigravity accounts, model options, CLI facts, and the recent activity log.",
    request: z.object({
      activityLimit: z.number().int().positive().max(100).default(30),
    }),
    response: z.object({
      tasks: z.array(taskShape),
      accounts: z.array(accountShape),
      workspaces: z.array(workspaceShape),
      candidates: z.array(candidateShape),
      models: z.array(z.object({ id: z.string(), label: z.string() })),
      pipelines: z.array(z.object({ id: z.string(), label: z.string() })),
      formats: z.array(z.object({ id: z.string(), label: z.string() })),
      styles: z.array(z.object({ id: z.string(), label: z.string() })),
      templates: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          tagline: z.string(),
          pipeline: z.enum(PIPELINES),
          format: z.enum(FORMATS),
          style_preset: z.string(),
          narration: z.boolean(),
          instruction_draft: z.string(),
        }),
      ),
      cli: z.object({
        version: z.string(),
        binary: z.string(),
        verified_note: z.string(),
      }),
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
      const posterUrlByTaskId = new Map<number, string | null>();
      for (const row of sorted) {
        if (row.posterBlobKey) {
          try {
            posterUrlByTaskId.set(
              row.id,
              await ctx.blobs.getUrl(row.posterBlobKey),
            );
          } catch {
            posterUrlByTaskId.set(row.id, null);
          }
        }
      }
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
            posterUrlByTaskId.get(row.id) ?? null,
          ),
        ),
        accounts: accountRows.map(toAccountShape),
        workspaces: workspaceRows.map(toWorkspaceShape),
        candidates: candidateRows
          .filter((c) => !registeredDirs.has(c.dir))
          .map((c) => ({ id: c.id, name: c.name, dir: c.dir })),
        models: MODEL_OPTIONS,
        pipelines: PIPELINES.map((p) => ({ id: p, label: PIPELINE_LABELS[p] })),
        formats: FORMATS.map((f) => ({ id: f, label: FORMAT_LABELS[f] })),
        styles: STYLE_PRESETS.map((s) => ({ id: s, label: STYLE_LABELS[s] })),
        templates: TEMPLATES.map((t) => ({
          id: t.id,
          name: t.name,
          tagline: t.tagline,
          pipeline: t.pipeline,
          format: t.format,
          style_preset: t.stylePreset,
          narration: t.narration,
          instruction_draft: t.instructionDraft,
        })),
        cli: {
          version: CLI_INFO.version,
          binary: CLI_INFO.binary,
          verified_note: CLI_INFO.verified_note,
        },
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
      "Creates a video render task from the user's instruction plus the production recipe picked on the console (pipeline, narration on/off, frame format, visual style preset) in the chosen video workspace (or the default workspace when none is given). With planMode, a planning agent composes a storyboard first and nothing renders until the user approves it. With runNow (direct mode) the render is dispatched immediately.",
    request: z.object({
      instruction: z
        .string()
        .trim()
        .min(1, "Instruksi tidak boleh kosong")
        .max(4000),
      pipeline: z.enum(PIPELINES).default("bebas"),
      narration: z.boolean().default(true),
      format: z.enum(FORMATS).default("vertikal"),
      stylePreset: z.enum(STYLE_PRESETS).default("bebas"),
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
            `Proyek "${target.name}" belum siap dipakai (foldernya masih dibuat atau gagal dibuat). Pilih proyek lain atau tunggu sampai siap.`,
          );
        }
      }
      const inserted = await db
        .insert(schema.tasks)
        .values({
          instruction: args.instruction,
          pipeline: args.pipeline,
          narration: args.narration,
          format: args.format,
          stylePreset: args.stylePreset,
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
          ? `Render #${row.id} dibuat untuk proyek ${target.name} (${PIPELINE_LABELS[args.pipeline]}) dalam mode storyboard dulu — belum ada yang dirender.`
          : `Render #${row.id} dibuat untuk proyek ${target.name} (${PIPELINE_LABELS[args.pipeline]}) dan masuk antrean.`,
      );
      let dispatched = false;
      if (args.planMode) {
        dispatched = await dispatchPlanComposer(
          ctx,
          {
            id: row.id,
            instruction: args.instruction,
            pipeline: args.pipeline,
            narration: args.narration,
            format: args.format,
            stylePreset: args.stylePreset,
          },
          target,
        );
      } else if (args.runNow) {
        dispatched = await dispatchRender(
          ctx,
          {
            id: row.id,
            instruction: args.instruction,
            pipeline: args.pipeline,
            narration: args.narration,
            format: args.format,
            stylePreset: args.stylePreset,
          },
          target,
        );
      }
      ctx.invalidateQueries();
      return { id: row.id, dispatched };
    },
  }),

  runTask: defineAction({
    description:
      "Dispatches one queued or failed render task to the background agent, which runs the agy CLI in the task's video workspace folder and renders the MP4 locally.",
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
      if (!task) throw new Error("Render tidak ditemukan.");
      if (task.status === "berjalan") {
        throw new Error("Render ini sudah sedang berjalan.");
      }
      if (task.status === "selesai") {
        throw new Error("Render ini sudah selesai; buat tugas baru untuk menjalankan lagi.");
      }
      if (task.planState === "menyusun") {
        throw new Error(
          "Storyboard render ini masih disusun agen — tunggu sampai rencananya muncul di kartu tugas.",
        );
      }
      if (task.planState === "menunggu") {
        throw new Error(
          "Render ini menunggu persetujuan storyboard — setujui atau koreksi dulu rencananya di kartu tugas.",
        );
      }
      const target = await resolveWorkspace(ctx, task.workspaceId);
      const dispatched = await dispatchRender(
        ctx,
        {
          id: task.id,
          instruction: task.instruction,
          pipeline: task.pipeline,
          narration: task.narration,
          format: task.format,
          stylePreset: task.stylePreset,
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
      "Records the storyboard/plan composed by the planning agent for a plan-mode render; the task then waits for the user's approval before anything renders.",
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
        `Render #${args.taskId}: storyboard selesai disusun dan menunggu persetujuanmu — belum ada yang dirender.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  approvePlan: defineAction({
    description:
      "Approves a plan-mode render's storyboard (optionally with the user's corrected plan text) and dispatches the render following the approved plan.",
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
      if (!task) throw new Error("Render tidak ditemukan.");
      if (task.planState !== "menunggu") {
        throw new Error("Render ini tidak sedang menunggu persetujuan storyboard.");
      }
      if (task.status !== "antre") {
        throw new Error("Render ini sudah tidak berada di antrean.");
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
          ? `Render #${args.id}: storyboard dikoreksi lalu disetujui — render dijalankan mengikuti storyboard hasil koreksi.`
          : `Render #${args.id}: storyboard disetujui — render dijalankan mengikuti storyboard itu.`,
      );
      const target = await resolveWorkspace(ctx, task.workspaceId);
      const dispatched = await dispatchRender(
        ctx,
        {
          id: task.id,
          instruction: task.instruction,
          pipeline: task.pipeline,
          narration: task.narration,
          format: task.format,
          stylePreset: task.stylePreset,
          plan: finalPlan,
        },
        target,
      );
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  rejectPlan: defineAction({
    description:
      "Rejects a plan-mode render's storyboard and returns the task to direct mode (plan text kept on the card for reference); the task stays queued and can be run directly or deleted.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.tasks)
        .set({ planState: "langsung", updatedAt: new Date() })
        .where(eq(schema.tasks.id, args.id))
        .returning({ id: schema.tasks.id });
      if (!updated[0]) throw new Error("Render tidak ditemukan.");
      await logActivity(
        ctx,
        args.id,
        `Render #${args.id}: storyboard ditolak — tugas kembali ke mode langsung dan tetap di antrean.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveRunResult: defineAction({
    description:
      "Records the outcome of a video render reported by the executing agent: final status, an Indonesian summary, and — on success — the MP4's path plus its ffprobe metadata and an optional base64 JPEG poster frame, which is stored as a blob for the preview panel.",
    request: z.object({
      taskId: z.number().int().positive(),
      outcome: z.enum(["selesai", "gagal"]),
      summary: z.string().trim().min(1).max(8000),
      outputPath: z.string().trim().max(600).nullable().default(null),
      outputRelPath: z.string().trim().max(600).nullable().default(null),
      durationSec: z.number().nonnegative().nullable().default(null),
      sizeBytes: z.number().int().nonnegative().nullable().default(null),
      width: z.number().int().positive().nullable().default(null),
      height: z.number().int().positive().nullable().default(null),
      posterBase64: z.string().max(1_400_000).nullable().default(null),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      let posterBlobKey: string | null = null;
      if (args.posterBase64) {
        try {
          const bytes = decodeBase64(args.posterBase64);
          if (bytes.length > 0) {
            posterBlobKey = `poster-task-${args.taskId}.jpg`;
            await ctx.blobs.put(posterBlobKey, bytes, {
              contentType: "image/jpeg",
            });
          }
        } catch {
          // A broken poster must never fail the render report itself.
          posterBlobKey = null;
        }
      }
      const updated = await db
        .update(schema.tasks)
        .set({
          status: args.outcome,
          result: args.summary,
          finishedAt: now,
          updatedAt: now,
          ...(args.outcome === "selesai"
            ? {
                outputPath: args.outputPath,
                outputRelPath: args.outputRelPath,
                durationSec: args.durationSec,
                sizeBytes: args.sizeBytes,
                width: args.width,
                height: args.height,
                ...(posterBlobKey ? { posterBlobKey } : {}),
              }
            : {}),
        })
        .where(eq(schema.tasks.id, args.taskId))
        .returning({ id: schema.tasks.id });
      if (!updated[0]) throw new Error("saveRunResult: task not found");
      await logActivity(
        ctx,
        args.taskId,
        args.outcome === "selesai"
          ? `Render #${args.taskId} selesai — MP4-nya sudah tercatat dan siap diputar di panel pratinjau.`
          : `Render #${args.taskId} berakhir gagal — alasannya tercatat di kartu tugas.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setTaskStatus: defineAction({
    description:
      "Manually moves a render task between antre, selesai, and gagal (for example cancelling a queued render or closing one by hand).",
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
      if (!updated[0]) throw new Error("Render tidak ditemukan.");
      const label =
        args.status === "antre"
          ? "dikembalikan ke antrean"
          : args.status === "selesai"
            ? "ditandai selesai secara manual"
            : "ditandai gagal secara manual";
      await logActivity(ctx, args.id, `Render #${args.id} ${label}.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteTask: defineAction({
    description: "Deletes one render task from the board.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const deleted = await db
        .delete(schema.tasks)
        .where(eq(schema.tasks.id, args.id))
        .returning({ id: schema.tasks.id });
      if (!deleted[0]) throw new Error("Render tidak ditemukan.");
      await logActivity(ctx, args.id, `Render #${args.id} dihapus dari papan.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  ensureInitialData: defineAction({
    description:
      "One-time seed: records the user's verified current Antigravity login (akun-anda@contoh.com, Google AI Pro) as the active account and the existing local vidio-uji-coba folder as the default video workspace, each only when its table is still empty. No-op otherwise.",
    request: z.object({}),
    response: z.object({
      ok: z.literal(true),
      account_inserted: z.boolean(),
      workspace_inserted: z.boolean(),
    }),
    async handler(
      ctx,
    ): Promise<{ ok: true; account_inserted: boolean; workspace_inserted: boolean }> {
      const db = ctx.db<typeof schema>();
      let accountInserted = false;
      const existingAccount = await db
        .select({ id: schema.accounts.id })
        .from(schema.accounts)
        .limit(1);
      if (!existingAccount[0]) {
        await db.insert(schema.accounts).values({
          email: "akun-anda@contoh.com",
          label: "Akun utama",
          plan: "Google AI Pro",
          model: "gemini-4-neon-high",
          isActive: true,
          statusNote:
            "Login terverifikasi 29 Nov 2026 (agy 1.5.19, pemeriksaan kelayakan lolos).",
        });
        accountInserted = true;
        await logActivity(
          ctx,
          null,
          "Akun akun-anda@contoh.com tercatat sebagai akun Antigravity aktif.",
        );
      }
      let workspaceInserted = false;
      const existingWorkspace = await db
        .select({ id: schema.workspaces.id })
        .from(schema.workspaces)
        .limit(1);
      if (!existingWorkspace[0]) {
        await db.insert(schema.workspaces).values({
          name: "Vidio Uji Coba",
          dir: "/home/pengguna/workspace/projects/vidio-uji-coba",
          description:
            "Folder uji video lokal — tempat percobaan video (termasuk claymation dari kode) sebelum proyek video dibuat terpisah.",
          isDefault: true,
          state: "siap",
          statusNote:
            "Folder terverifikasi ada di mesin ini (29 Nov 2026). Lokal saja — tidak terhubung ke GitHub.",
        });
        workspaceInserted = true;
        await logActivity(
          ctx,
          null,
          "Proyek Vidio Uji Coba tercatat sebagai workspace video bawaan.",
        );
      }
      if (accountInserted || workspaceInserted) ctx.invalidateQueries();
      return {
        ok: true,
        account_inserted: accountInserted,
        workspace_inserted: workspaceInserted,
      };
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

  createWorkspace: defineAction({
    description:
      "Creates a new LOCAL-only video workspace: registers it and dispatches an agent to create its folder under ~/workspace/video-projects. Nothing is connected to GitHub.",
    request: z.object({
      name: z
        .string()
        .trim()
        .min(1, "Nama proyek tidak boleh kosong")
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
          .replace(/^-+|-+$/g, "") || "proyek-baru";
      let dir = `${VIDEO_PROJECTS_ROOT}/${slug}`;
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
        `Proyek video baru "${args.name}" dibuat (lokal saja) — folder ${dir}.`,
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
      "Records the outcome of a video workspace folder creation reported by the executing agent.",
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
          ? `Folder proyek "${row.name}" sudah dibuat dan siap dipakai.`
          : `Folder proyek "${row.name}" gagal dibuat: ${args.message}`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  scanFolders: defineAction({
    description:
      "Dispatches an agent to list the folders that already exist on this machine (video projects under ~/workspace/video, ~/workspace/projects, ~/workspace/video-projects) so the user can pick one as a video workspace. Registers nothing by itself.",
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
      "Stores the folder list reported by the scanning agent, replacing the previous candidate list.",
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
        `Pemindaian folder selesai — ${unique.length} folder ditemukan dan siap dipilih sebagai proyek video.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  registerFolder: defineAction({
    description:
      "Registers an existing folder (picked from the scan candidates) as a video workspace. Local-only.",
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
      if (dup[0]) throw new Error("Folder ini sudah terdaftar sebagai proyek video.");
      const inserted = await db
        .insert(schema.workspaces)
        .values({
          name: candidate.name,
          dir: candidate.dir,
          state: "siap",
          statusNote: "Folder yang sudah ada di mesin ini, dipilih dari hasil pindai.",
        })
        .returning({ id: schema.workspaces.id });
      const row = inserted[0];
      if (!row) throw new Error("registerFolder: insert returned no rows");
      await logActivity(
        ctx,
        null,
        `Folder ${candidate.dir} didaftarkan sebagai proyek video "${candidate.name}" (lokal saja).`,
      );
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  updateWorkspace: defineAction({
    description:
      "Updates a video workspace's name and description.",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1, "Nama tidak boleh kosong").max(80),
      description: z.string().trim().max(300),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.workspaces)
        .set({
          name: args.name,
          description: args.description,
          updatedAt: new Date(),
        })
        .where(eq(schema.workspaces.id, args.id))
        .returning({ id: schema.workspaces.id, name: schema.workspaces.name });
      const row = updated[0];
      if (!row) throw new Error("Proyek tidak ditemukan.");
      await logActivity(ctx, null, `Proyek "${row.name}" diperbarui.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setDefaultWorkspace: defineAction({
    description:
      "Marks one video workspace as the default used by the console and by renders created without an explicit workspace.",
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
      if (!target) throw new Error("Proyek tidak ditemukan.");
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
        `Proyek "${target.name}" sekarang menjadi proyek bawaan.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteWorkspace: defineAction({
    description:
      "Removes a video workspace from the list (its folder on disk is NOT deleted). Blocked while the workspace is the default, has a running render, or its preview server is on.",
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
      if (!workspace) throw new Error("Proyek tidak ditemukan.");
      if (workspace.isDefault) {
        throw new Error(
          "Proyek bawaan tidak bisa dihapus. Jadikan proyek lain sebagai bawaan dulu.",
        );
      }
      if (
        workspace.previewState === "jalan" ||
        workspace.previewState === "menyala" ||
        workspace.previewState === "menghentikan"
      ) {
        throw new Error(
          "Server pratinjau proyek ini masih menyala atau sedang diproses — matikan dulu lewat tombol Berhenti di panel pratinjau.",
        );
      }
      const wsTasks = await db
        .select({ id: schema.tasks.id, status: schema.tasks.status })
        .from(schema.tasks)
        .where(eq(schema.tasks.workspaceId, args.id));
      if (wsTasks.some((t) => t.status === "berjalan")) {
        throw new Error(
          "Masih ada render yang sedang berjalan di proyek ini; tunggu sampai selesai dulu.",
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
        `Proyek "${workspace.name}" dihapus dari daftar (foldernya di disk tidak ikut terhapus).`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  startPreview: defineAction({
    description:
      "Starts the video workspace's local preview server: dispatches an agent that serves the project folder statically in the background on this machine and reports its localhost URL, so finished MP4s can be played from the preview panel.",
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
      if (!ws) throw new Error("Proyek tidak ditemukan.");
      if (ws.state !== "siap") {
        throw new Error("Proyek ini belum siap — foldernya belum selesai dibuat.");
      }
      if (ws.previewState === "jalan") {
        throw new Error("Server pratinjau proyek ini sudah menyala.");
      }
      if (ws.previewState === "menyala" || ws.previewState === "menghentikan") {
        throw new Error("Server pratinjau sedang diproses — tunggu sebentar.");
      }
      await db
        .update(schema.workspaces)
        .set({
          previewState: "menyala",
          previewUrl: null,
          previewNote: "Agen sedang menyalakan server pratinjau…",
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
      "Stops the video workspace's local preview server via a dispatched agent (pidfile/port based) and records the outcome.",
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
      if (!ws) throw new Error("Proyek tidak ditemukan.");
      if (ws.previewState !== "jalan") {
        throw new Error("Server pratinjau proyek ini tidak sedang menyala.");
      }
      await db
        .update(schema.workspaces)
        .set({
          previewState: "menghentikan",
          previewNote: "Agen sedang mematikan server pratinjau…",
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
          ? `Server pratinjau proyek ${row.name} menyala di ${args.url ?? "alamat lokal"} — ${args.note}`
          : args.state === "mati"
            ? `Server pratinjau proyek ${row.name} dimatikan.`
            : `Server pratinjau proyek ${row.name} bermasalah: ${args.note}`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
