// Actions for Ruang Clipper — the dedicated clipping room. The user
// pastes a YouTube link, marks a start–end segment, and picks an output
// format; the room then dispatches a background agent task
// (ctx.agent.spawnTask) that runs the real local tools on this machine —
// yt-dlp (~/.local/bin/yt-dlp, verified 2026.11.23) to fetch the needed
// section and ffmpeg (/usr/bin/ffmpeg, verified 8.1.2) to cut/convert it.
// Every yt-dlp call uses the room's one fetch recipe (see YTDLP_FLAGS
// and FETCH_LADDER below): the TV + web_embedded player-client path
// (player_skip=webpage, no login, opens formats up to 1080p),
// section-only downloads, never a YouTube login or SaveFrom and never
// a whole-video download; a backup cookies file is only the very last
// rung of the fallback ladder.
// following the FFmpeg skills installed for Antigravity
// (ffmpeg-essentials, ffmpeg-skill, platform-export in
// ~/.gemini/config/skills) — and reports the outcome back through
// saveClipResult / saveVideoInfo / saveToolsStatus / savePreviewStatus,
// so results land on the same board. Finished MP4s live under one fixed
// folder (~/workspace/clips/klip-<id>/) and are played/downloaded through
// a local preview server over that folder, the same pattern as the
// sibling Antigravity rooms.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

// The one fixed output folder for every clip made in this room.
const CLIPS_ROOT = "/home/pengguna/workspace/clips";
// Preview server pid/log files live under here.
const PREVIEWS_ROOT = "/home/pengguna/.clipper-previews";
// Tool paths verified on this machine (probed 29 Nov 2026).
const YTDLP_BIN = "/home/pengguna/.local/bin/yt-dlp";

// The room's one fetch recipe for EVERY yt-dlp call (manual clips,
// video info, automatic analysis) — locked in by pengguna 29 Nov 2026
// as the proven recipe: the TV + web_embedded player clients with
// player_skip=webpage pass YouTube's bot check from this server with
// no login and open formats up to 1080p. It replaces the earlier
// Android/iOS mobile-client recipe. NEVER use a YouTube login or
// SaveFrom in this room — SaveFrom was rejected by the owner because
// it downloads the whole video and is not automatic. A backup
// cookies file exists only as the very last fallback rung.
const YTDLP_FLAGS = `--no-check-certificates --extractor-args "youtube:player_client=tv,web_embedded;player_skip=webpage"`;

// Fallback ladder, handed to every dispatched agent: if the primary
// tv,web_embedded recipe is ever bot-checked again, retry with single
// clients in order (android, then ios, then tv), then bring up the
// already-installed bgutil PO-token provider (local server, port
// 4416) and retry with it, and only as the very last resort use the
// backup cookies file stored on this machine. Whatever actually
// happened is reported back honestly on the board.
const FETCH_LADDER = [
  "RESEP AMBIL WAJIB untuk SEMUA perintah yt-dlp di ruangan ini (jangan diubah, jangan ditambah login):",
  `- Selalu sertakan: --no-check-certificates --extractor-args "youtube:player_client=tv,web_embedded;player_skip=webpage"`,
  "- DILARANG login YouTube atau memakai SaveFrom dalam bentuk apa pun. Cookies HANYA boleh dipakai dari berkas cookies cadangan, dan HANYA sebagai anak tangga terakhir di bawah.",
  "- DILARANG mengunduh video utuh dengan alasan apa pun — yang turun hanya bagian/subtitle/audio yang benar-benar dibutuhkan.",
  "- Tangga cadangan bila resep utama (tv,web_embedded) kena cek robot YouTube (pesan seperti \"Sign in to confirm you're not a bot\"): coba klien tunggal satu per satu — player_client=android saja, lalu player_client=ios saja, lalu player_client=tv saja — dengan flag lain tetap sama. Bila ketiganya gagal juga, aktifkan PO-token provider bgutil yang sudah terpasang di mesin ini (server lokal di port 4416; periksa cara menjalankannya dari dokumentasi/folder bgutil di mesin ini), lalu coba lagi memakai provider itu. Bila itu pun gagal, anak tangga TERAKHIR: coba lagi dengan berkas cookies cadangan yang tersimpan di mesin ini (tambahkan --cookies <path berkas cookies cadangan itu>); bila berkasnya tidak ada, lewati anak tangga ini. Catat di laporan jalur mana yang akhirnya berhasil atau gagal — apa adanya, jangan mengarang.",
].join("\n");

const FORMATS = ["vertikal", "persegi", "asli"] as const;
type Format = (typeof FORMATS)[number];

const FORMAT_LABELS: Record<Format, string> = {
  vertikal: "Vertikal 9:16 — Shorts/TikTok",
  persegi: "Persegi 1:1 — feed",
  asli: "Rasio asli video",
};

// Per-format conversion guidance handed to the executing agent.
const FORMAT_GUIDANCE: Record<Format, string> = {
  vertikal:
    "Format VERTIKAL 9:16, resolusi 720x1280: skala agar menutupi penuh lalu potong tengah (scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280) — pola ekspor vertikal dari skill platform-export.",
  persegi:
    "Format PERSEGI 1:1: skala agar menutupi penuh lalu potong tengah ke 1080x1080 (scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080); bila resolusi sumber lebih kecil, pakai 720x720 dengan pola yang sama.",
  asli:
    "Format RASIO ASLI: jangan mengubah rasio/resolusi sumber; tetap encode ulang (H.264 + AAC) supaya potongan akurat tepat di batas detiknya.",
};

// Parses the user's segment text into seconds. Accepts plain seconds
// ("90", "90.5"), mm:ss ("1:30"), and hh:mm:ss ("1:02:03"). Returns null
// for anything else, so createClip can reject it with a clear message.
function parseTimeToSeconds(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) {
    const v = Number(t);
    return Number.isFinite(v) ? v : null;
  }
  const parts = t.split(":").map((p) => p.trim());
  if (parts.length < 2 || parts.length > 3) return null;
  if (!parts.every((p) => /^\d+$/.test(p))) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  if (nums.length === 2) {
    const m = nums[0] ?? 0;
    const s = nums[1] ?? 0;
    if (s >= 60) return null;
    return m * 60 + s;
  }
  const h = nums[0] ?? 0;
  const m = nums[1] ?? 0;
  const s = nums[2] ?? 0;
  if (m >= 60 || s >= 60) return null;
  return h * 3600 + m * 60 + s;
}

// mm:ss (or h:mm:ss) rendering of a seconds value, for messages/UI copy
// built on the server.
function formatClock(totalSec: number): string {
  const total = Math.max(0, Math.round(totalSec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function isYouTubeUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.toLowerCase();
    return (
      host === "youtube.com" ||
      host === "www.youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtu.be"
    );
  } catch {
    return false;
  }
}

function decodeBase64(b64: string): Uint8Array {
  return new Uint8Array(Buffer.from(b64, "base64"));
}

async function logActivity(ctx: Ctx, clipId: number | null, message: string) {
  const db = ctx.db<typeof schema>();
  await db.insert(schema.activity).values({ clipId, message });
}

type SettingsRow = typeof schema.settings.$inferSelect;

// The room's single settings row (id = 1), created on first use.
async function getSettings(ctx: Ctx): Promise<SettingsRow> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.id, 1))
    .limit(1);
  if (rows[0]) return rows[0];
  await db
    .insert(schema.settings)
    .values({ id: 1 })
    .onConflictDoNothing();
  const again = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.id, 1))
    .limit(1);
  if (again[0]) return again[0];
  const now = new Date();
  return {
    id: 1,
    toolsState: "belum",
    toolsNote: null,
    ytdlpVersion: null,
    ffmpegVersion: null,
    skillsNote: null,
    toolsCheckedAt: null,
    previewState: "mati",
    previewUrl: null,
    previewNote: null,
    updatedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Dispatch helpers — each hands one job to a background agent and records
// the outcome of the dispatch itself, so the board never shows a phantom
// "berjalan" for a task that never started.
// ---------------------------------------------------------------------------

async function dispatchClipRun(
  ctx: Ctx,
  clip: {
    id: number;
    url: string;
    startText: string;
    endText: string;
    startSec: number;
    endSec: number;
    format: Format;
  },
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const workDir = `${CLIPS_ROOT}/klip-${clip.id}`;
  const relPath = `klip-${clip.id}/klip.mp4`;
  const segLen = clip.endSec - clip.startSec;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Clipper milik pengguna.",
    "",
    "Tugasmu: buat SATU klip video dari video YouTube berikut memakai yt-dlp dan ffmpeg yang sudah terpasang di mesin ini. Kerjakan sendiri sampai tuntas (atau sampai jelas mustahil), lalu laporkan hasilnya.",
    "",
    "Data klip:",
    `- URL YouTube: ${clip.url}`,
    `- Potongan: detik ${clip.startSec} sampai ${clip.endSec} (ditulis pengguna: ${clip.startText} – ${clip.endText}; durasi potongan sekitar ${formatClock(segLen)})`,
    `- Format keluaran: ${FORMAT_GUIDANCE[clip.format]}`,
    `- Folder kerja: ${workDir}`,
    `- Berkas akhir WAJIB: ${workDir}/klip.mp4 (path relatif terhadap ${CLIPS_ROOT}: "${relPath}")`,
    "",
    "Perkakas (sudah terverifikasi di mesin ini):",
    `- yt-dlp: ${YTDLP_BIN} (versi 2026.11.23)`,
    "- ffmpeg & ffprobe: /usr/bin/ffmpeg (versi 8.1.2)",
    "- Pola perintah FFmpeg (potong, crop vertikal, ekspor Shorts/TikTok) ada di skill ffmpeg-essentials, ffmpeg-skill, dan platform-export di ~/.gemini/config/skills — baca SKILL.md-nya bila perlu pola filter yang tepat.",
    "",
    FETCH_LADDER,
    "",
    "Langkah kerja:",
    `1. Buat folder kerja: mkdir -p ${workDir}.`,
    `2. Unduh HANYA bagian yang dibutuhkan dengan yt-dlp memakai --download-sections "*${formatClock(clip.startSec)}-${formatClock(clip.endSec)}" dan --force-keyframes-at-cuts, format "bv*[height<=720]+ba/b[height<=720]", persis seperti ini: ${YTDLP_BIN} ${YTDLP_FLAGS} --download-sections "*${formatClock(clip.startSec)}-${formatClock(clip.endSec)}" --force-keyframes-at-cuts -f "bv*[height<=720]+ba/b[height<=720]" --merge-output-format mp4 -o "${workDir}/sumber.%(ext)s" "<URL di atas>". Yang turun hanya potongan itu — JANGAN PERNAH mengunduh video utuhnya, juga bukan sebagai jalan pintas bila langkah ini gagal. Bila unduhan bagian ini gagal (termasuk kena cek robot), jalankan tangga cadangan di atas (klien tunggal android → ios → tv → PO-token bgutil → terakhir berkas cookies cadangan) dengan perintah unduh-bagian yang sama; bila semua jalur gagal, laporkan outcome "gagal" dengan pesan error aslinya.`,
    "3. Ubah berkas unduhan menjadi klip.mp4 di folder kerja mengikuti format keluaran di atas: encode video H.264 (libx264, preset medium, crf 20) dan audio AAC, tambahkan -movflags +faststart. Bila jalur unduh-section dipakai, berkas unduhan SUDAH berupa potongannya — jangan memotong dua kali.",
    "4. Verifikasi hasil akhir sendiri: jalankan ffprobe pada klip.mp4 dan baca durasi, width, height, dan ukuran berkasnya. Durasi hasil harus dekat dengan durasi potongan yang diminta (toleransi beberapa detik).",
    "5. Buat gambar poster dari klip.mp4: pakai ffmpeg mengambil satu frame di sekitar 25% durasi (atau detik ke-1 bila durasinya pendek), skala lebar 640px, format JPEG kualitas sedang (mis. -q:v 5) ke berkas sementara, lalu encode ke base64 (perintah `base64 -w0`). Jaga ukuran base64-nya di bawah sekitar 900 ribu karakter; turunkan kualitas/skala bila lebih besar.",
    `6. Laporkan hasil akhir lewat action saveClipResult dengan clipId=${clip.id}: outcome "selesai" bila klip.mp4 benar-benar jadi dan terverifikasi ffprobe, "gagal" bila tidak bisa dibuat. Isi summary dalam Bahasa Indonesia (maksimal sekitar 200 kata): video sumbernya apa, potongan dan formatnya, durasi hasil, dan hal penting yang perlu pengguna tahu (termasuk pesan error asli yt-dlp/ffmpeg bila gagal — jangan mengarang alasan). Untuk outcome "selesai", sertakan juga outputPath "${workDir}/klip.mp4", outputRelPath "${relPath}", durationSec, sizeBytes, width, height dari ffprobe, dan posterBase64 dari langkah 5.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveClipResult",
    dedupeKey: `clipper-clip-${clip.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await db
      .update(schema.clips)
      .set({
        status: "berjalan",
        agentTaskId: res.taskId,
        result: null,
        finishedAt: null,
        updatedAt: now,
      })
      .where(eq(schema.clips.id, clip.id));
    await logActivity(
      ctx,
      clip.id,
      `Klip #${clip.id} (${clip.startText} – ${clip.endText}, ${FORMAT_LABELS[clip.format]}) diteruskan ke agen — yt-dlp + ffmpeg mulai bekerja.`,
    );
    return true;
  }
  await db
    .update(schema.clips)
    .set({
      status: "gagal",
      result: `Klip tidak berhasil diteruskan ke agen: ${res.error}`,
      finishedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.clips.id, clip.id));
  await logActivity(
    ctx,
    clip.id,
    `Klip #${clip.id} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

async function dispatchVideoInfo(
  ctx: Ctx,
  clip: { id: number; url: string },
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Clipper milik pengguna.",
    "",
    `Tugasmu: ambil info video YouTube berikut dengan yt-dlp — HANYA info, jangan mengunduh videonya.`,
    "",
    `URL: ${clip.url}`,
    "",
    FETCH_LADDER,
    "",
    "Langkah kerja:",
    `1. Jalankan: ${YTDLP_BIN} ${YTDLP_FLAGS} --dump-single-json --no-download --no-playlist "${clip.url}" — perintah ini hanya membaca info, tidak mengunduh apa pun. Bila kena cek robot, jalankan tangga cadangan di atas (klien tunggal android → ios → tv → PO-token bgutil → terakhir berkas cookies cadangan) dengan perintah yang sama.`,
    "2. Dari JSON hasilnya ambil: title (judul video), uploader atau channel (nama pengunggah), duration (durasi total dalam detik).",
    `3. Laporkan lewat action saveVideoInfo dengan clipId=${clip.id}: outcome "ada" beserta videoTitle, uploader, durationSec bila berhasil; outcome "gagal" beserta note berisi cuplikan pesan error asli yt-dlp bila gagal (mis. video privat, dibatasi wilayah, atau YouTube menolak). Jangan mengarang judul/durasi.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveVideoInfo",
    dedupeKey: `clipper-info-${clip.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(
      ctx,
      clip.id,
      `Info video untuk klip #${clip.id} sedang diambil dengan yt-dlp.`,
    );
    return true;
  }
  await db
    .update(schema.clips)
    .set({
      infoState: "gagal",
      infoNote: `Pengambilan info tidak berhasil diteruskan ke agen: ${res.error}`,
      updatedAt: now,
    })
    .where(eq(schema.clips.id, clip.id));
  await logActivity(
    ctx,
    clip.id,
    `Pengambilan info klip #${clip.id} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

async function dispatchAnalysis(
  ctx: Ctx,
  analysis: {
    id: number;
    url: string;
    maxClips: number;
    format: Format;
    note: string;
  },
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const workDir = `${CLIPS_ROOT}/analisis-${analysis.id}`;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Clipper milik pengguna — mode OTOMATIS.",
    "",
    "Tugasmu: tonton/gali isi satu video YouTube, baca transkripnya, lalu PILIH bagian-bagian paling menarik yang layak jadi klip pendek. Kamu TIDAK memotong video apa pun — kamu hanya mengusulkan potongan; pengguna yang memutuskan mana yang dipotong.",
    "",
    "Data permintaan:",
    `- URL YouTube: ${analysis.url}`,
    `- Jumlah usulan yang diminta: MAKSIMAL ${analysis.maxClips} potongan`,
    `- Format klip bila disetujui nanti: ${FORMAT_LABELS[analysis.format]} (sekadar konteks; tidak perlu kamu pakai sekarang)`,
    analysis.note
      ? `- Catatan dari pengguna tentang yang dicari: "${analysis.note}" — jadikan ini panduan utama memilih bagian.`
      : "- Catatan dari pengguna: (tidak ada — pilih bagian yang paling menarik secara umum)",
    `- Folder kerja: ${workDir}`,
    "",
    "Perkakas (sudah terverifikasi di mesin ini):",
    `- yt-dlp: ${YTDLP_BIN} (versi 2026.11.23)`,
    "- ffmpeg & ffprobe: /usr/bin/ffmpeg (versi 8.1.2)",
    "- Whisper: periksa dulu ketersediaannya (`which whisper`, `which whisper-cpp`, atau modul python 'import whisper' / faster-whisper). Pakai HANYA bila benar-benar ada.",
    "",
    FETCH_LADDER,
    "",
    "Langkah kerja:",
    `1. Buat folder kerja: mkdir -p ${workDir}.`,
    `2. Ambil info video: ${YTDLP_BIN} ${YTDLP_FLAGS} --dump-single-json --no-download --no-playlist "${analysis.url}" — catat title, uploader/channel, dan duration (detik). Bila perintah ini gagal (video privat/dibatasi/YouTube menolak, termasuk kena cek robot setelah tangga cadangan dicoba), langsung laporkan outcome "gagal" lewat saveAnalysisResult dengan summary berisi cuplikan pesan error aslinya. Jangan mengarang.`,
    `3. Ambil transkrip — jalur PERTAMA dan UTAMA dari subtitle YouTube SAJA, TANPA mengunduh video: ${YTDLP_BIN} ${YTDLP_FLAGS} --skip-download --no-playlist --write-subs --write-auto-subs --sub-langs "id.*,id,en.*" --sub-format "vtt/srt/best" -o "${workDir}/subs.%(ext)s" "${analysis.url}". Urutan bahasa: "id.*" dulu, lalu "id", baru Inggris bila tidak ada Bahasa Indonesia sama sekali. Buka berkas subtitle yang terunduh (utamakan Bahasa Indonesia bila ada), bersihkan cap waktu dan baris duplikat dari subtitle otomatis, dan susun teksnya beserta penanda waktunya (kamu perlu tahu setiap kalimat diucapkan di detik ke berapa).`,
    `4. Jalur CADANGAN bila tidak ada subtitle sama sekali: Whisper — tetapi HANYA atas audio POTONGAN yang dipilih, BUKAN audio/video utuh. Caranya: bagi durasi video menjadi beberapa jendela contoh yang merata (mis. potongan 60–90 detik di awal, tengah, dan beberapa titik lain; total jendela contoh maksimal sekitar 10 menit), unduh audio tiap jendela SATU-SATU memakai resep ambil + --download-sections, contoh: ${YTDLP_BIN} ${YTDLP_FLAGS} --download-sections "*<mulai>-<selesai>" -x --audio-format mp3 -o "${workDir}/audio-%(section_start)s.%(ext)s" "${analysis.url}", lalu transkripsikan tiap potongan dengan Whisper bila tersedia di mesin ini (bahasa: ikuti bahasa video; pakai model terkecil yang wajar supaya cepat) dan beri penanda waktu sesuai posisi jendelanya. Usulan klip hanya boleh berasal dari jendela yang benar-benar tertranskrip — sebutkan di summary bahwa transkrip berasal dari potongan contoh, bukan seluruh video. Bila Whisper TIDAK tersedia juga, laporkan outcome "gagal" dengan summary yang jujur: video ini tidak punya subtitle dan Whisper tidak tersedia di mesin ini, jadi transkrip tidak bisa dibuat. JANGAN mengarang isi video, dan JANGAN mengunduh audio/video utuh dengan alasan apa pun.`,
    "5. Baca transkripnya secara utuh dan pilih bagian paling menarik: momen paling lucu/mengejutkan, penjelasan paling padat dan berdiri sendiri, pertanyaan-jawaban penting, atau puncak cerita. Syarat setiap usulan: durasi 20–90 detik, mulai dan selesai di batas kalimat yang wajar (jangan memotong di tengah kalimat), tidak tumpang tindih antar-usulan, dan urutkan dari yang PALING menarik. Beri setiap usulan: title (judul klip yang menarik, Bahasa Indonesia), reason (alasan singkat Bahasa Indonesia kenapa bagian ini menarik dan layak jadi klip), startSec dan endSec (detik, angka), dan score (0–100, seberapa menarik menurutmu). Jumlah usulan MAKSIMAL sesuai permintaan di atas; lebih sedikit tidak apa-apa bila memang hanya segitu yang layak.",
    `6. Laporkan lewat action saveAnalysisResult dengan analysisId=${analysis.id}: outcome "selesai" beserta videoTitle, uploader, durationSec dari langkah 2, transcriptSource (tulis persis jalur yang berhasil: "Subtitle YouTube (otomatis/manual, bahasa …)" atau "Transkrip Whisper dari audio potongan contoh"), summary (ringkasan Bahasa Indonesia tentang isi video dan gambaran usulannya, maksimal sekitar 150 kata), dan suggestions berisi usulan-usulanmu. Untuk outcome "gagal", cukup isi summary dengan alasan sebenarnya.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveAnalysisResult",
    dedupeKey: `clipper-analysis-${analysis.id}-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await db
      .update(schema.autoAnalyses)
      .set({
        status: "menganalisis",
        agentTaskId: res.taskId,
        summary: null,
        finishedAt: null,
        updatedAt: now,
      })
      .where(eq(schema.autoAnalyses.id, analysis.id));
    await logActivity(
      ctx,
      null,
      `Analisis otomatis #${analysis.id} dimulai — agen membaca transkrip video dan memilih bagian menarik (maksimal ${analysis.maxClips} usulan).`,
    );
    return true;
  }
  await db
    .update(schema.autoAnalyses)
    .set({
      status: "gagal",
      summary: `Analisis tidak berhasil diteruskan ke agen: ${res.error}`,
      finishedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.autoAnalyses.id, analysis.id));
  await logActivity(
    ctx,
    null,
    `Analisis otomatis #${analysis.id} gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// After suggestions are decided, an analysis whose suggestions are all
// decided (none left menunggu/disetujui) becomes selesai.
async function refreshAnalysisCompletion(ctx: Ctx, analysisId: number) {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.autoAnalyses)
    .where(eq(schema.autoAnalyses.id, analysisId))
    .limit(1);
  const analysis = rows[0];
  if (!analysis || analysis.status !== "menunggu_persetujuan") return;
  const all = await db
    .select()
    .from(schema.clipSuggestions)
    .where(eq(schema.clipSuggestions.analysisId, analysisId));
  const undecided = all.some(
    (s) => s.status === "menunggu" || s.status === "disetujui",
  );
  if (!undecided) {
    await db
      .update(schema.autoAnalyses)
      .set({ status: "selesai", finishedAt: new Date(), updatedAt: new Date() })
      .where(eq(schema.autoAnalyses.id, analysisId));
  }
}

// Approves one suggestion: creates a normal clip job from its exact
// segment and the analysis's URL/format, then dispatches it through
// the existing clip pipeline. Returns the new clip id.
async function approveSuggestionInternal(
  ctx: Ctx,
  suggestionId: number,
): Promise<{ clipId: number; dispatched: boolean }> {
  const db = ctx.db<typeof schema>();
  const sRows = await db
    .select()
    .from(schema.clipSuggestions)
    .where(eq(schema.clipSuggestions.id, suggestionId))
    .limit(1);
  const suggestion = sRows[0];
  if (!suggestion) throw new Error("Usulan tidak ditemukan.");
  if (suggestion.status === "dibuat" && suggestion.clipId != null) {
    return { clipId: suggestion.clipId, dispatched: false };
  }
  if (suggestion.status !== "menunggu" && suggestion.status !== "disetujui") {
    throw new Error("Usulan ini sudah diputuskan dan tidak bisa disetujui lagi.");
  }
  const aRows = await db
    .select()
    .from(schema.autoAnalyses)
    .where(eq(schema.autoAnalyses.id, suggestion.analysisId))
    .limit(1);
  const analysis = aRows[0];
  if (!analysis) throw new Error("Analisis asal usulan ini tidak ditemukan.");
  const now = new Date();
  await db
    .update(schema.clipSuggestions)
    .set({ status: "disetujui", updatedAt: now })
    .where(eq(schema.clipSuggestions.id, suggestion.id));
  const startText = formatClock(suggestion.startSec);
  const endText = formatClock(suggestion.endSec);
  const inserted = await db
    .insert(schema.clips)
    .values({
      url: analysis.url,
      title: suggestion.title,
      note: `Usulan otomatis #${suggestion.id} dari analisis #${analysis.id}${suggestion.score != null ? ` (skor ${suggestion.score}/100)` : ""}: ${suggestion.reason}`,
      startText,
      endText,
      startSec: suggestion.startSec,
      endSec: suggestion.endSec,
      format: analysis.format,
      status: "antre",
    })
    .returning({ id: schema.clips.id });
  const clipRow = inserted[0];
  if (!clipRow) throw new Error("approveSuggestion: clip insert returned no rows");
  await db
    .update(schema.clipSuggestions)
    .set({ status: "dibuat", clipId: clipRow.id, updatedAt: new Date() })
    .where(eq(schema.clipSuggestions.id, suggestion.id));
  await logActivity(
    ctx,
    clipRow.id,
    `Usulan otomatis #${suggestion.id} ("${suggestion.title}", ${startText} – ${endText}) disetujui — menjadi klip #${clipRow.id} dan langsung dipotong.`,
  );
  const dispatched = await dispatchClipRun(ctx, {
    id: clipRow.id,
    url: analysis.url,
    startText,
    endText,
    startSec: suggestion.startSec,
    endSec: suggestion.endSec,
    format: analysis.format,
  });
  await refreshAnalysisCompletion(ctx, analysis.id);
  return { clipId: clipRow.id, dispatched };
}

async function dispatchToolsCheck(ctx: Ctx): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Clipper milik pengguna.",
    "",
    "Tugasmu: periksa perkakas klip di mesin ini dan laporkan keadaan sebenarnya. Jangan memasang atau mengubah apa pun selain membuat folder keluaran bila belum ada.",
    "",
    "Langkah kerja:",
    `1. Jalankan \`${YTDLP_BIN} --version\` — catat nomor versinya (contoh bentuknya: 2026.11.23).`,
    "2. Jalankan `ffmpeg -version` — catat nomor versinya dari baris pertama (contoh bentuknya: 8.1.2).",
    "3. Periksa folder ~/.gemini/config/skills: apakah folder ffmpeg-essentials, ffmpeg-skill, dan platform-export ada di sana. Catat mana yang ada dan mana yang hilang.",
    `4. Pastikan folder keluaran ${CLIPS_ROOT} ada: buat dengan \`mkdir -p ${CLIPS_ROOT}\` bila belum ada.`,
    `5. Laporkan lewat action saveToolsStatus: outcome "siap" bila yt-dlp dan ffmpeg menjawab dengan versinya DAN ketiga skill di atas ada; outcome "bermasalah" bila ada yang hilang/tidak menjawab. Isi ytdlpVersion dan ffmpegVersion dengan nomor versi yang benar-benar terbaca (kosongkan bila tidak terbaca), skillsNote dengan ringkasan skill yang ditemukan/hilang, dan note dengan ringkasan singkat Bahasa Indonesia tentang keadaan perkakasnya.`,
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "saveToolsStatus",
    dedupeKey: `clipper-tools-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(ctx, null, "Pemeriksaan perkakas klip dimulai.");
    return true;
  }
  await db
    .update(schema.settings)
    .set({
      toolsState: "bermasalah",
      toolsNote: `Pemeriksaan tidak berhasil diteruskan ke agen: ${res.error}`,
      updatedAt: now,
    })
    .where(eq(schema.settings.id, 1));
  await logActivity(
    ctx,
    null,
    `Pemeriksaan perkakas gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

async function dispatchPreviewStart(ctx: Ctx): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const pidFile = `${PREVIEWS_ROOT}/clips.pid`;
  const logFile = `${PREVIEWS_ROOT}/clips.log`;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Clipper milik pengguna.",
    "",
    `Tugasmu: nyalakan server pratinjau lokal untuk folder klip ${CLIPS_ROOT} di mesin ini, supaya pengguna bisa memutar dan mengunduh MP4 hasil klip dari kartu hasilnya. Servernya cukup server statis yang menyajikan isi folder itu apa adanya (berkas klip-<id>/klip.mp4 harus bisa diakses lewat URL).`,
    "",
    "Langkah kerja:",
    `1. Pastikan folder ${CLIPS_ROOT} ada (buat dengan mkdir -p bila belum ada).`,
    `2. Pilih port bebas mulai dari 3300 (periksa dengan \`ss -ltn\` atau percobaan curl) dan nyalakan server statisnya di latar belakang dari folder ${CLIPS_ROOT}, contoh pola: \`mkdir -p ${PREVIEWS_ROOT} && cd ${CLIPS_ROOT} && nohup python3 -m http.server <port> --bind 127.0.0.1 > ${logFile} 2>&1 & echo $! > ${pidFile}\`. Simpan PID prosesnya persis ke ${pidFile} dan log-nya ke ${logFile}.`,
    "3. Tunggu sampai server benar-benar merespons: coba `curl -s -o /dev/null -w \"%{http_code}\"` ke http://localhost:<port>/ beberapa kali selama maksimal ~30 detik. Kode 2xx/3xx berarti hidup.",
    `4. Laporkan lewat action savePreviewStatus: state "jalan" + url "http://localhost:<port>" bila server merespons; state "gagal" bila tidak bisa menyala. Isi note dalam Bahasa Indonesia, singkat: port-nya, dan bila gagal, cuplikan akhir log yang menjelaskan sebabnya.`,
    "5. Server ini SENGAJA dibiarkan menyala setelah kamu selesai — jangan dimatikan. Jangan mengubah berkas klip apa pun.",
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "savePreviewStatus",
    dedupeKey: `clipper-preview-start-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(ctx, null, "Server pratinjau folder klip sedang dinyalakan.");
    return true;
  }
  await db
    .update(schema.settings)
    .set({
      previewState: "gagal",
      previewUrl: null,
      previewNote: `Server pratinjau tidak berhasil diteruskan ke agen: ${res.error}`,
      updatedAt: now,
    })
    .where(eq(schema.settings.id, 1));
  await logActivity(
    ctx,
    null,
    `Server pratinjau gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

async function dispatchPreviewStop(ctx: Ctx): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const pidFile = `${PREVIEWS_ROOT}/clips.pid`;
  const message = [
    "Kamu adalah agen eksekutor untuk Ruang Clipper milik pengguna.",
    "",
    `Tugasmu: matikan server pratinjau lokal folder klip ${CLIPS_ROOT} yang sedang menyala di mesin ini.`,
    "",
    "Langkah kerja:",
    `1. Baca PID dari ${pidFile} dan hentikan proses itu (\`kill <pid>\`). Bila berkas PID tidak ada, cari proses \`python3 -m http.server\` yang menyajikan folder ${CLIPS_ROOT} (mis. lewat \`ss -ltnp\` atau \`ps aux | grep http.server\`) dan hentikan proses yang cocok.`,
    "2. Pastikan port-nya sudah tidak merespons (curl ke alamat servernya harus gagal/kosong).",
    `3. Laporkan lewat action savePreviewStatus: state "mati" bila server sudah berhenti; state "gagal" beserta alasannya bila tidak bisa dimatikan. Isi note dalam Bahasa Indonesia, singkat.`,
    "Jangan menghapus atau mengubah berkas klip apa pun.",
  ].join("\n");

  const res = await ctx.agent.spawnTask(message, {
    expectsAction: "savePreviewStatus",
    dedupeKey: `clipper-preview-stop-${Date.now()}`,
  });
  const now = new Date();
  if (res.ok) {
    await logActivity(ctx, null, "Server pratinjau folder klip sedang dimatikan.");
    return true;
  }
  await db
    .update(schema.settings)
    .set({
      previewState: "gagal",
      previewNote: `Pematikan server tidak berhasil diteruskan ke agen: ${res.error}`,
      updatedAt: now,
    })
    .where(eq(schema.settings.id, 1));
  await logActivity(
    ctx,
    null,
    `Pematikan server pratinjau gagal diteruskan ke agen: ${res.error}`,
  );
  return false;
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

const clipShape = z.object({
  id: z.number(),
  url: z.string(),
  title: z.string(),
  note: z.string(),
  video_title: z.string().nullable(),
  video_uploader: z.string().nullable(),
  video_duration_sec: z.number().nullable(),
  info_state: z.enum(["belum", "mengambil", "ada", "gagal"]),
  info_note: z.string().nullable(),
  start_text: z.string(),
  end_text: z.string(),
  start_sec: z.number(),
  end_sec: z.number(),
  format: z.enum(FORMATS),
  status: z.enum(["antre", "berjalan", "selesai", "gagal"]),
  result: z.string().nullable(),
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

const settingsShape = z.object({
  tools_state: z.enum(["belum", "memeriksa", "siap", "bermasalah"]),
  tools_note: z.string().nullable(),
  ytdlp_version: z.string().nullable(),
  ffmpeg_version: z.string().nullable(),
  skills_note: z.string().nullable(),
  tools_checked_at: z.string().nullable(),
  preview_state: z.enum(["mati", "menyala", "jalan", "menghentikan", "gagal"]),
  preview_url: z.string().nullable(),
  preview_note: z.string().nullable(),
  clips_root: z.string(),
});

const suggestionShape = z.object({
  id: z.number(),
  analysis_id: z.number(),
  title: z.string(),
  reason: z.string(),
  start_text: z.string(),
  end_text: z.string(),
  start_sec: z.number(),
  end_sec: z.number(),
  score: z.number().nullable(),
  status: z.enum(["menunggu", "disetujui", "ditolak", "dibuat"]),
  clip_id: z.number().nullable(),
  created_at: z.string(),
});

const analysisShape = z.object({
  id: z.number(),
  url: z.string(),
  note: z.string(),
  max_clips: z.number(),
  format: z.enum(FORMATS),
  status: z.enum([
    "menunggu",
    "menganalisis",
    "menunggu_persetujuan",
    "selesai",
    "gagal",
  ]),
  video_title: z.string().nullable(),
  video_uploader: z.string().nullable(),
  video_duration_sec: z.number().nullable(),
  transcript_source: z.string().nullable(),
  summary: z.string().nullable(),
  created_at: z.string(),
  finished_at: z.string().nullable(),
  suggestions: z.array(suggestionShape),
});

type SuggestionRow = typeof schema.clipSuggestions.$inferSelect;
type AnalysisRow = typeof schema.autoAnalyses.$inferSelect;

function toSuggestionShape(
  row: SuggestionRow,
): z.infer<typeof suggestionShape> {
  return {
    id: row.id,
    analysis_id: row.analysisId,
    title: row.title,
    reason: row.reason,
    start_text: row.startText,
    end_text: row.endText,
    start_sec: row.startSec,
    end_sec: row.endSec,
    score: row.score,
    status: row.status,
    clip_id: row.clipId,
    created_at: row.createdAt.toISOString(),
  };
}

function toAnalysisShape(
  row: AnalysisRow,
  suggestions: SuggestionRow[],
): z.infer<typeof analysisShape> {
  return {
    id: row.id,
    url: row.url,
    note: row.note,
    max_clips: row.maxClips,
    format: row.format,
    status: row.status,
    video_title: row.videoTitle,
    video_uploader: row.videoUploader,
    video_duration_sec: row.videoDurationSec,
    transcript_source: row.transcriptSource,
    summary: row.summary,
    created_at: row.createdAt.toISOString(),
    finished_at: row.finishedAt ? row.finishedAt.toISOString() : null,
    suggestions: suggestions.map(toSuggestionShape),
  };
}

const okResponse = z.object({ ok: z.literal(true) });

type ClipRow = typeof schema.clips.$inferSelect;

function toClipShape(
  row: ClipRow,
  posterUrl: string | null,
): z.infer<typeof clipShape> {
  return {
    id: row.id,
    url: row.url,
    title: row.title,
    note: row.note,
    video_title: row.videoTitle,
    video_uploader: row.videoUploader,
    video_duration_sec: row.videoDurationSec,
    info_state: row.infoState,
    info_note: row.infoNote,
    start_text: row.startText,
    end_text: row.endText,
    start_sec: row.startSec,
    end_sec: row.endSec,
    format: row.format,
    status: row.status,
    result: row.result,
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

function toSettingsShape(row: SettingsRow): z.infer<typeof settingsShape> {
  return {
    tools_state: row.toolsState,
    tools_note: row.toolsNote,
    ytdlp_version: row.ytdlpVersion,
    ffmpeg_version: row.ffmpegVersion,
    skills_note: row.skillsNote,
    tools_checked_at: row.toolsCheckedAt
      ? row.toolsCheckedAt.toISOString()
      : null,
    preview_state: row.previewState,
    preview_url: row.previewUrl,
    preview_note: row.previewNote,
    clips_root: CLIPS_ROOT,
  };
}

export const Actions = {
  listBoard: defineAction({
    description:
      "Lists the clipper room's board: clip jobs (running, queued, history), automatic analyses with their highlight suggestions, the toolchain/preview settings, the format options, and the recent activity log.",
    request: z.object({
      activityLimit: z.number().int().positive().max(100).default(30),
    }),
    response: z.object({
      clips: z.array(clipShape),
      analyses: z.array(analysisShape),
      settings: settingsShape,
      formats: z.array(z.object({ id: z.string(), label: z.string() })),
      activity: z.array(
        z.object({
          id: z.number(),
          clip_id: z.number().nullable(),
          message: z.string(),
          created_at: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const settingsRow = await getSettings(ctx);
      const rows = await db
        .select()
        .from(schema.clips)
        .orderBy(desc(schema.clips.id));
      const rank: Record<ClipRow["status"], number> = {
        berjalan: 0,
        antre: 1,
        selesai: 2,
        gagal: 3,
      };
      const sorted = [...rows].sort(
        (a, b) => rank[a.status] - rank[b.status] || b.id - a.id,
      );
      const posterUrlByClipId = new Map<number, string | null>();
      for (const row of sorted) {
        if (row.posterBlobKey) {
          try {
            posterUrlByClipId.set(
              row.id,
              await ctx.blobs.getUrl(row.posterBlobKey),
            );
          } catch {
            posterUrlByClipId.set(row.id, null);
          }
        }
      }
      const analysisRows = await db
        .select()
        .from(schema.autoAnalyses)
        .orderBy(desc(schema.autoAnalyses.id));
      const allSuggestions = await db
        .select()
        .from(schema.clipSuggestions)
        .orderBy(desc(schema.clipSuggestions.score));
      const suggestionsByAnalysis = new Map<number, SuggestionRow[]>();
      for (const s of allSuggestions) {
        const list = suggestionsByAnalysis.get(s.analysisId) ?? [];
        list.push(s);
        suggestionsByAnalysis.set(s.analysisId, list);
      }
      const activityRows = await db
        .select()
        .from(schema.activity)
        .orderBy(desc(schema.activity.id))
        .limit(args.activityLimit);
      return {
        clips: sorted.map((row) =>
          toClipShape(row, posterUrlByClipId.get(row.id) ?? null),
        ),
        analyses: analysisRows.map((row) =>
          toAnalysisShape(row, suggestionsByAnalysis.get(row.id) ?? []),
        ),
        settings: toSettingsShape(settingsRow),
        formats: FORMATS.map((f) => ({ id: f, label: FORMAT_LABELS[f] })),
        activity: activityRows.map((row) => ({
          id: row.id,
          clip_id: row.clipId,
          message: row.message,
          created_at: row.createdAt.toISOString(),
        })),
      };
    },
  }),

  createClip: defineAction({
    description:
      "Creates one clip job from a YouTube URL, a start–end segment (mm:ss or seconds), and an output format. With runNow the cut is dispatched to the background agent immediately; otherwise it waits in the queue.",
    request: z.object({
      url: z.string().trim().min(1, "Tautan YouTube tidak boleh kosong").max(1000),
      title: z.string().trim().max(200).default(""),
      note: z.string().trim().max(1000).default(""),
      startText: z.string().trim().min(1, "Waktu mulai tidak boleh kosong").max(20),
      endText: z.string().trim().min(1, "Waktu selesai tidak boleh kosong").max(20),
      format: z.enum(FORMATS).default("vertikal"),
      runNow: z.boolean().default(false),
    }),
    response: z.object({ id: z.number(), dispatched: z.boolean() }),
    async handler(ctx, args) {
      if (!isYouTubeUrl(args.url)) {
        throw new Error(
          "Tautan ini sepertinya bukan tautan YouTube. Tempel tautan video dari youtube.com atau youtu.be.",
        );
      }
      const startSec = parseTimeToSeconds(args.startText);
      if (startSec == null) {
        throw new Error(
          `Waktu mulai "${args.startText}" tidak terbaca. Tulis seperti 1:30 (menit:detik) atau 90 (detik).`,
        );
      }
      const endSec = parseTimeToSeconds(args.endText);
      if (endSec == null) {
        throw new Error(
          `Waktu selesai "${args.endText}" tidak terbaca. Tulis seperti 2:15 (menit:detik) atau 135 (detik).`,
        );
      }
      if (endSec <= startSec) {
        throw new Error(
          "Waktu selesai harus sesudah waktu mulai. Periksa lagi kedua waktunya.",
        );
      }
      if (endSec - startSec > 3600) {
        throw new Error(
          "Potongannya terlalu panjang (maksimal 1 jam). Persempit rentang waktunya.",
        );
      }
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.clips)
        .values({
          url: args.url,
          title: args.title,
          note: args.note,
          startText: args.startText,
          endText: args.endText,
          startSec,
          endSec,
          format: args.format,
          status: "antre",
        })
        .returning({ id: schema.clips.id });
      const row = inserted[0];
      if (!row) throw new Error("createClip: insert returned no rows");
      await logActivity(
        ctx,
        row.id,
        `Klip #${row.id} dibuat (${args.startText} – ${args.endText}, ${FORMAT_LABELS[args.format]}) dan masuk antrean.`,
      );
      let dispatched = false;
      if (args.runNow) {
        dispatched = await dispatchClipRun(ctx, {
          id: row.id,
          url: args.url,
          startText: args.startText,
          endText: args.endText,
          startSec,
          endSec,
          format: args.format,
        });
      }
      ctx.invalidateQueries();
      return { id: row.id, dispatched };
    },
  }),

  runClip: defineAction({
    description:
      "Dispatches one queued, failed, or finished clip job to the background agent, which downloads the section with yt-dlp and cuts/converts it with ffmpeg on this machine.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.clips)
        .where(eq(schema.clips.id, args.id))
        .limit(1);
      const clip = rows[0];
      if (!clip) throw new Error("Klip tidak ditemukan.");
      if (clip.status === "berjalan") {
        throw new Error("Klip ini sedang dipotong — tunggu sampai selesai.");
      }
      const dispatched = await dispatchClipRun(ctx, {
        id: clip.id,
        url: clip.url,
        startText: clip.startText,
        endText: clip.endText,
        startSec: clip.startSec,
        endSec: clip.endSec,
        format: clip.format,
      });
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  saveClipResult: defineAction({
    description:
      "Records the outcome of a clip cut reported by the executing agent: final status, an Indonesian summary, and — on success — the MP4's path plus its ffprobe metadata and an optional base64 JPEG poster frame, which is stored as a blob for the result card.",
    request: z.object({
      clipId: z.number().int().positive(),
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
            posterBlobKey = `poster-clip-${args.clipId}.jpg`;
            await ctx.blobs.put(posterBlobKey, bytes, {
              contentType: "image/jpeg",
            });
          }
        } catch {
          // A broken poster must never fail the clip report itself.
          posterBlobKey = null;
        }
      }
      const updated = await db
        .update(schema.clips)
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
        .where(eq(schema.clips.id, args.clipId))
        .returning({ id: schema.clips.id });
      if (!updated[0]) throw new Error("saveClipResult: clip not found");
      await logActivity(
        ctx,
        args.clipId,
        args.outcome === "selesai"
          ? `Klip #${args.clipId} selesai dipotong — MP4-nya sudah tercatat dan siap diputar/diunduh.`
          : `Klip #${args.clipId} berakhir gagal — alasannya tercatat di kartu klip.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  fetchVideoInfo: defineAction({
    description:
      "Dispatches an agent that reads the source video's title, uploader, and total duration with yt-dlp (no download) and records them on the clip card.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.clips)
        .where(eq(schema.clips.id, args.id))
        .limit(1);
      const clip = rows[0];
      if (!clip) throw new Error("Klip tidak ditemukan.");
      if (clip.infoState === "mengambil") {
        throw new Error("Info video ini sedang diambil — tunggu sebentar.");
      }
      await db
        .update(schema.clips)
        .set({ infoState: "mengambil", infoNote: null, updatedAt: new Date() })
        .where(eq(schema.clips.id, clip.id));
      const dispatched = await dispatchVideoInfo(ctx, {
        id: clip.id,
        url: clip.url,
      });
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  saveVideoInfo: defineAction({
    description:
      "Records the source-video info reported by the executing agent (title, uploader, total duration from yt-dlp), or the failure note when YouTube/yt-dlp refused.",
    request: z.object({
      clipId: z.number().int().positive(),
      outcome: z.enum(["ada", "gagal"]),
      videoTitle: z.string().trim().max(500).nullable().default(null),
      uploader: z.string().trim().max(300).nullable().default(null),
      durationSec: z.number().nonnegative().nullable().default(null),
      note: z.string().trim().max(2000).nullable().default(null),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.clips)
        .set({
          infoState: args.outcome,
          infoNote: args.note,
          ...(args.outcome === "ada"
            ? {
                videoTitle: args.videoTitle,
                videoUploader: args.uploader,
                videoDurationSec: args.durationSec,
              }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(schema.clips.id, args.clipId))
        .returning({ id: schema.clips.id });
      if (!updated[0]) throw new Error("saveVideoInfo: clip not found");
      await logActivity(
        ctx,
        args.clipId,
        args.outcome === "ada"
          ? `Info video klip #${args.clipId} terbaca: "${args.videoTitle ?? "(tanpa judul)"}".`
          : `Info video klip #${args.clipId} gagal diambil: ${args.note ?? "tidak ada keterangan"}.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  checkTools: defineAction({
    description:
      "Dispatches an agent that verifies the clipping toolchain on this machine (yt-dlp and ffmpeg versions, the FFmpeg skills folders, the clips output folder) and records the real status.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(ctx): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const current = await getSettings(ctx);
      if (current.toolsState === "memeriksa") {
        throw new Error("Pemeriksaan perkakas sedang berjalan — tunggu sebentar.");
      }
      await db
        .update(schema.settings)
        .set({ toolsState: "memeriksa", updatedAt: new Date() })
        .where(eq(schema.settings.id, 1));
      const dispatched = await dispatchToolsCheck(ctx);
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  saveToolsStatus: defineAction({
    description:
      "Records the toolchain status reported by the checking agent: yt-dlp/ffmpeg versions actually read on this machine, which FFmpeg skills are present, and a short Indonesian note.",
    request: z.object({
      outcome: z.enum(["siap", "bermasalah"]),
      ytdlpVersion: z.string().trim().max(100).nullable().default(null),
      ffmpegVersion: z.string().trim().max(100).nullable().default(null),
      skillsNote: z.string().trim().max(2000).nullable().default(null),
      note: z.string().trim().min(1).max(2000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      await getSettings(ctx);
      await db
        .update(schema.settings)
        .set({
          toolsState: args.outcome,
          toolsNote: args.note,
          ytdlpVersion: args.ytdlpVersion,
          ffmpegVersion: args.ffmpegVersion,
          skillsNote: args.skillsNote,
          toolsCheckedAt: now,
          updatedAt: now,
        })
        .where(eq(schema.settings.id, 1));
      await logActivity(
        ctx,
        null,
        args.outcome === "siap"
          ? `Pemeriksaan perkakas: semua siap — ${args.note}`
          : `Pemeriksaan perkakas: ada masalah — ${args.note}`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  startPreview: defineAction({
    description:
      "Starts the local preview server for the clips folder: dispatches an agent that serves ~/workspace/clips statically in the background on this machine and reports its localhost URL, so finished clips can be played and downloaded from their cards.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(ctx): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const current = await getSettings(ctx);
      if (current.previewState === "jalan") {
        throw new Error("Server pratinjau sudah menyala.");
      }
      if (
        current.previewState === "menyala" ||
        current.previewState === "menghentikan"
      ) {
        throw new Error("Server pratinjau sedang diproses — tunggu sebentar.");
      }
      await db
        .update(schema.settings)
        .set({
          previewState: "menyala",
          previewUrl: null,
          previewNote: "Agen sedang menyalakan server pratinjau…",
          updatedAt: new Date(),
        })
        .where(eq(schema.settings.id, 1));
      const dispatched = await dispatchPreviewStart(ctx);
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  stopPreview: defineAction({
    description:
      "Stops the clips folder's local preview server via a dispatched agent (pidfile/port based) and records the outcome.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(ctx): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const current = await getSettings(ctx);
      if (current.previewState !== "jalan") {
        throw new Error("Server pratinjau tidak sedang menyala.");
      }
      await db
        .update(schema.settings)
        .set({
          previewState: "menghentikan",
          previewNote: "Agen sedang mematikan server pratinjau…",
          updatedAt: new Date(),
        })
        .where(eq(schema.settings.id, 1));
      const dispatched = await dispatchPreviewStop(ctx);
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  savePreviewStatus: defineAction({
    description:
      "Records the preview server status reported by the executing agent: jalan with its localhost URL, mati after a stop, or gagal with the reason.",
    request: z.object({
      state: z.enum(["jalan", "mati", "gagal"]),
      url: z.string().trim().max(300).nullable().default(null),
      note: z.string().trim().min(1).max(2000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await getSettings(ctx);
      await db
        .update(schema.settings)
        .set({
          previewState: args.state,
          previewUrl: args.state === "jalan" ? args.url : null,
          previewNote: args.note,
          updatedAt: new Date(),
        })
        .where(eq(schema.settings.id, 1));
      await logActivity(
        ctx,
        null,
        args.state === "jalan"
          ? `Server pratinjau folder klip menyala di ${args.url ?? "alamat lokal"} — ${args.note}`
          : args.state === "mati"
            ? "Server pratinjau folder klip dimatikan."
            : `Server pratinjau folder klip bermasalah: ${args.note}`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setClipStatus: defineAction({
    description:
      "Manually moves a clip job back to the queue or marks it failed (for example closing a job by hand). The clip file on disk is not touched.",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum(["antre", "gagal"]),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const updated = await db
        .update(schema.clips)
        .set({
          status: args.status,
          finishedAt: args.status === "antre" ? null : now,
          updatedAt: now,
        })
        .where(eq(schema.clips.id, args.id))
        .returning({ id: schema.clips.id });
      if (!updated[0]) throw new Error("Klip tidak ditemukan.");
      await logActivity(
        ctx,
        args.id,
        args.status === "antre"
          ? `Klip #${args.id} dikembalikan ke antrean secara manual.`
          : `Klip #${args.id} ditandai gagal secara manual.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteClip: defineAction({
    description:
      "Deletes one clip job record from the board. Only the record is removed; the MP4 file in the clips folder is left on disk.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const deleted = await db
        .delete(schema.clips)
        .where(eq(schema.clips.id, args.id))
        .returning({ id: schema.clips.id });
      if (!deleted[0]) throw new Error("Klip tidak ditemukan.");
      await logActivity(
        ctx,
        args.id,
        `Klip #${args.id} dihapus dari papan (berkas MP4-nya tetap di folder klip).`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  createAnalysis: defineAction({
    description:
      "Starts an automatic highlight analysis of one YouTube video: creates the analysis row and dispatches an agent that reads the video's transcript (YouTube subtitles via yt-dlp, Whisper fallback) and proposes up to maxClips interesting segments for approval. Nothing is cut until a suggestion is approved.",
    request: z.object({
      url: z.string().trim().min(1, "Tautan YouTube tidak boleh kosong").max(1000),
      note: z.string().trim().max(1000).default(""),
      maxClips: z.number().int().min(1).max(10).default(5),
      format: z.enum(FORMATS).default("vertikal"),
    }),
    response: z.object({ id: z.number(), dispatched: z.boolean() }),
    async handler(ctx, args) {
      if (!isYouTubeUrl(args.url)) {
        throw new Error(
          "Tautan ini sepertinya bukan tautan YouTube. Tempel tautan video dari youtube.com atau youtu.be.",
        );
      }
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.autoAnalyses)
        .values({
          url: args.url,
          note: args.note,
          maxClips: args.maxClips,
          format: args.format,
          status: "menunggu",
        })
        .returning({ id: schema.autoAnalyses.id });
      const row = inserted[0];
      if (!row) throw new Error("createAnalysis: insert returned no rows");
      await logActivity(
        ctx,
        null,
        `Analisis otomatis #${row.id} dibuat untuk satu video YouTube (maksimal ${args.maxClips} usulan, ${FORMAT_LABELS[args.format]}).`,
      );
      const dispatched = await dispatchAnalysis(ctx, {
        id: row.id,
        url: args.url,
        maxClips: args.maxClips,
        format: args.format,
        note: args.note,
      });
      ctx.invalidateQueries();
      return { id: row.id, dispatched };
    },
  }),

  runAnalysis: defineAction({
    description:
      "Re-dispatches the transcript analysis for an existing automatic analysis (retry after a failure, or re-run to get fresh suggestions). Old undecided suggestions are discarded; decided ones are kept.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true), dispatched: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; dispatched: boolean }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.autoAnalyses)
        .where(eq(schema.autoAnalyses.id, args.id))
        .limit(1);
      const analysis = rows[0];
      if (!analysis) throw new Error("Analisis tidak ditemukan.");
      if (analysis.status === "menganalisis") {
        throw new Error("Analisis ini sedang berjalan — tunggu sampai selesai.");
      }
      // Fresh run: drop suggestions that were never decided.
      const existing = await db
        .select()
        .from(schema.clipSuggestions)
        .where(eq(schema.clipSuggestions.analysisId, analysis.id));
      for (const s of existing) {
        if (s.status === "menunggu" || s.status === "disetujui") {
          await db
            .delete(schema.clipSuggestions)
            .where(eq(schema.clipSuggestions.id, s.id));
        }
      }
      const dispatched = await dispatchAnalysis(ctx, {
        id: analysis.id,
        url: analysis.url,
        maxClips: analysis.maxClips,
        format: analysis.format,
        note: analysis.note,
      });
      ctx.invalidateQueries();
      return { ok: true, dispatched };
    },
  }),

  saveAnalysisResult: defineAction({
    description:
      "Records the outcome of an automatic highlight analysis reported by the executing agent: the source video's info, how the transcript was obtained, an Indonesian summary, and the proposed highlight segments (title, reason, start/end seconds, score). On success the analysis waits for the user's approval of each suggestion; nothing is cut by this action.",
    request: z.object({
      analysisId: z.number().int().positive(),
      outcome: z.enum(["selesai", "gagal"]),
      videoTitle: z.string().trim().max(500).nullable().default(null),
      uploader: z.string().trim().max(300).nullable().default(null),
      durationSec: z.number().nonnegative().nullable().default(null),
      transcriptSource: z.string().trim().max(300).nullable().default(null),
      summary: z.string().trim().min(1).max(8000),
      suggestions: z
        .array(
          z.object({
            title: z.string().trim().min(1).max(300),
            reason: z.string().trim().max(2000).default(""),
            startSec: z.number().nonnegative(),
            endSec: z.number().positive(),
            score: z.number().int().min(0).max(100).nullable().default(null),
          }),
        )
        .max(10)
        .default([]),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.autoAnalyses)
        .where(eq(schema.autoAnalyses.id, args.analysisId))
        .limit(1);
      const analysis = rows[0];
      if (!analysis) throw new Error("saveAnalysisResult: analysis not found");
      const now = new Date();
      if (args.outcome === "gagal") {
        await db
          .update(schema.autoAnalyses)
          .set({
            status: "gagal",
            summary: args.summary,
            transcriptSource: args.transcriptSource,
            finishedAt: now,
            updatedAt: now,
          })
          .where(eq(schema.autoAnalyses.id, args.analysisId));
        await logActivity(
          ctx,
          null,
          `Analisis otomatis #${args.analysisId} gagal: ${args.summary.slice(0, 200)}`,
        );
        ctx.invalidateQueries();
        return { ok: true };
      }
      const durationLimit = args.durationSec ?? analysis.videoDurationSec;
      const valid = args.suggestions.filter((s) => {
        if (s.endSec <= s.startSec) return false;
        const len = s.endSec - s.startSec;
        if (len < 5 || len > 600) return false;
        if (durationLimit != null && s.startSec >= durationLimit) return false;
        return true;
      });
      // Replace any undecided suggestions from an earlier run.
      const existing = await db
        .select()
        .from(schema.clipSuggestions)
        .where(eq(schema.clipSuggestions.analysisId, args.analysisId));
      for (const s of existing) {
        if (s.status === "menunggu" || s.status === "disetujui") {
          await db
            .delete(schema.clipSuggestions)
            .where(eq(schema.clipSuggestions.id, s.id));
        }
      }
      for (const s of valid) {
        await db.insert(schema.clipSuggestions).values({
          analysisId: args.analysisId,
          title: s.title,
          reason: s.reason,
          startText: formatClock(s.startSec),
          endText: formatClock(s.endSec),
          startSec: s.startSec,
          endSec:
            durationLimit != null
              ? Math.min(s.endSec, durationLimit)
              : s.endSec,
          score: s.score,
          status: "menunggu",
        });
      }
      await db
        .update(schema.autoAnalyses)
        .set({
          status: "menunggu_persetujuan",
          videoTitle: args.videoTitle,
          videoUploader: args.uploader,
          videoDurationSec: args.durationSec,
          transcriptSource: args.transcriptSource,
          summary: args.summary,
          finishedAt: now,
          updatedAt: now,
        })
        .where(eq(schema.autoAnalyses.id, args.analysisId));
      await logActivity(
        ctx,
        null,
        `Analisis otomatis #${args.analysisId} selesai: ${valid.length} usulan bagian menarik menunggu persetujuan${args.videoTitle ? ` untuk "${args.videoTitle}"` : ""}.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  approveSuggestion: defineAction({
    description:
      "Approves one AI highlight suggestion: creates a normal clip job from its exact start/end and the analysis's format, and dispatches it through the existing yt-dlp + ffmpeg clip pipeline.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      ok: z.literal(true),
      clipId: z.number(),
      dispatched: z.boolean(),
    }),
    async handler(
      ctx,
      args,
    ): Promise<{ ok: true; clipId: number; dispatched: boolean }> {
      const result = await approveSuggestionInternal(ctx, args.id);
      ctx.invalidateQueries();
      return { ok: true, clipId: result.clipId, dispatched: result.dispatched };
    },
  }),

  rejectSuggestion: defineAction({
    description:
      "Rejects one AI highlight suggestion so it is never cut. The suggestion stays on the analysis card marked as rejected.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.clipSuggestions)
        .where(eq(schema.clipSuggestions.id, args.id))
        .limit(1);
      const suggestion = rows[0];
      if (!suggestion) throw new Error("Usulan tidak ditemukan.");
      if (suggestion.status !== "menunggu") {
        throw new Error("Usulan ini sudah diputuskan.");
      }
      await db
        .update(schema.clipSuggestions)
        .set({ status: "ditolak", updatedAt: new Date() })
        .where(eq(schema.clipSuggestions.id, args.id));
      await logActivity(
        ctx,
        null,
        `Usulan otomatis #${args.id} ("${suggestion.title}") ditolak — tidak akan dipotong.`,
      );
      await refreshAnalysisCompletion(ctx, suggestion.analysisId);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  approveAllSuggestions: defineAction({
    description:
      "Approves every still-undecided highlight suggestion of one analysis: each becomes a clip job dispatched through the existing clip pipeline.",
    request: z.object({ analysisId: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true), approved: z.number() }),
    async handler(
      ctx,
      args,
    ): Promise<{ ok: true; approved: number }> {
      const db = ctx.db<typeof schema>();
      const pending = await db
        .select()
        .from(schema.clipSuggestions)
        .where(eq(schema.clipSuggestions.analysisId, args.analysisId));
      let approved = 0;
      for (const s of pending) {
        if (s.status === "menunggu") {
          await approveSuggestionInternal(ctx, s.id);
          approved += 1;
        }
      }
      if (approved === 0) {
        throw new Error("Tidak ada usulan yang menunggu persetujuan.");
      }
      await logActivity(
        ctx,
        null,
        `Semua usulan analisis #${args.analysisId} disetujui: ${approved} klip dibuat dan dipotong.`,
      );
      ctx.invalidateQueries();
      return { ok: true, approved };
    },
  }),

  deleteAnalysis: defineAction({
    description:
      "Deletes one automatic analysis and all of its suggestions from the board. Clip jobs already created from approved suggestions are not touched.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const suggestions = await db
        .select()
        .from(schema.clipSuggestions)
        .where(eq(schema.clipSuggestions.analysisId, args.id));
      for (const s of suggestions) {
        await db
          .delete(schema.clipSuggestions)
          .where(eq(schema.clipSuggestions.id, s.id));
      }
      const deleted = await db
        .delete(schema.autoAnalyses)
        .where(eq(schema.autoAnalyses.id, args.id))
        .returning({ id: schema.autoAnalyses.id });
      if (!deleted[0]) throw new Error("Analisis tidak ditemukan.");
      await logActivity(
        ctx,
        null,
        `Analisis otomatis #${args.id} dihapus dari papan beserta usulannya.`,
      );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
