# Data Plan

## Context provenance
- `Bisa enggak misalkan kita buat ruang baru tapi khusus Clipper.` (verbatim build request — a new room dedicated to clip work)
- `Kamu pasang di anti gravity nanti tujuannya buat membuat klip klip dari YouTube.` (prior user statement — the FFmpeg skills were installed in Antigravity specifically so clips can be made from YouTube videos; this room is the console for exactly that work)
- `Sudah beres, pengguna. Skill FFmpeg-nya sudah terpasang di Antigravity, lengkap dengan alat untuk ambil video dari YouTube, jadi rantai buat klip sekarang lengkap. Ada resep untuk potong, gabung, ubah ukuran, kompres, sampai ekspor ke format vertikal untuk Shorts atau TikTok, dan semuanya sudah aku cek bersih dan bisa dibaca agy. Alat unduhnya juga sudah ada, jadi tinggal kirim tautan YouTube dan bagian mana yang mau jadi klip, nanti kita coba.` (assistant report the user built on — the download → cut → vertical-export chain exists and is verified; the room wires it into a UI)
- `Pilih A — Krem Langkah Jelas` (prior user choice for the sibling Antigravity rooms — the same cream editorial family and clear 3-step flow is applied here so all his rooms feel like one family)
- Sibling rooms Ruang Antigravity and Ruang Video Antigravity (built 29 Nov 2026) establish the proven pattern this room follows: the UI dispatches a background agent (ctx.agent.spawnTask) that runs the real local tools on this machine and reports the outcome back through a save-result action; finished media is previewed from a local preview server over the output folder, with an ffmpeg-extracted poster frame stored as a blob.

## Tested sources
### Local clip toolchain on this machine (yt-dlp + ffmpeg + FFmpeg skills)
**Used by**: checkTools (status panel), fetchVideoInfo, runClip (dispatched background agents run these binaries and report back)
**Test command**: `which ffmpeg; ffmpeg -version | head -1; ls ~/.local/bin/ | grep -E 'yt|agy'; ~/.local/bin/yt-dlp --version; ls ~/.gemini/config/skills/`
**Sample output**: ffmpeg 8.1.2 at /usr/bin/ffmpeg; yt-dlp 2026.11.23 and agy in ~/.local/bin; skills folder contains ffmpeg-essentials, ffmpeg-skill, platform-export (plus hyperframes, remotion-*, manim-animator, etc.)
**Processing**: The room never reimplements clipping. A clip job stores the user's YouTube URL plus start/end seconds and a format preset; runClip dispatches an agent that downloads just the needed section with yt-dlp (--download-sections where practical), cuts/converts with ffmpeg following the installed skills' recipes (vertical 9:16 crop/pad for Shorts/TikTok, 1:1 square, or original ratio), extracts a poster JPEG, reads ffprobe metadata, and reports everything back through saveClipResult. Output MP4s live in one fixed folder, ~/workspace/clips/<job-id>/, created on first use (verified: the folder does not exist yet, so the first dispatched job creates it).

## Agent-task sources
### YouTube video info (title, duration, channel) for a pasted URL
**Delivered by**: fetchVideoInfo -> saveVideoInfo
**Checked with**: yt-dlp verified installed and versioned above; the dispatched agent runs `yt-dlp --dump-single-json --no-download <url>` and reports only the fields it actually read (title, duration, uploader). If YouTube refuses, the job form still works — the user types the segment times by hand and the info panel shows the failure honestly.
### Tool status (yt-dlp / ffmpeg versions, skills present, clips folder)
**Delivered by**: checkTools -> saveToolsStatus
**Checked with**: the probe commands above returned real versions in this session; the in-app check re-runs the same commands via a dispatched agent so the panel stays truthful.

### Automatic highlight analysis (added 29 Nov 2026)
**Requested by**: `Oke kita kembangkan untuk Clipper-nya ya bisa enggak misalkan otomatis clip jadi nanti AI-nya untuk anti gravitasi gravity-nya itu lihat dulu videonya terus mana yang perlu di clip mana yang bagian menariknya seperti itu.` + `Ya boleh.` (user approved adding the automatic mode; the parent agent's GitHub research found the mature pattern: yt-dlp metadata → transcript (subtitles or Whisper) → LLM/agent picks timestamped highlights with reasons → human approves → existing ffmpeg vertical-export pipeline cuts)
**Used by**: createAnalysis -> saveAnalysisResult (analysis + suggestion cards), approveSuggestion / approveAllSuggestions (creates normal clip jobs through the existing dispatchClipRun pipeline), rejectSuggestion
**Processing**: An `auto_analyses` row stores the URL, requested suggestion count (max 10), format preset, status (menunggu/menganalisis/menunggu_persetujuan/selesai/gagal), source video info, transcript source, and the agent's summary. The dispatched agent fetches metadata with `yt-dlp --dump-single-json`, gets the transcript from YouTube subtitles first (`--write-subs --write-auto-subs`, id/en), and falls back to downloading the audio and transcribing with Whisper only if Whisper is actually installed; if neither path works it reports outcome "gagal" honestly — no invented highlights. Each `clip_suggestions` row holds title, reason, start/end seconds, a 0–100 score, and its own status (menunggu/disetujui/ditolak/dibuat). Nothing is cut until the user approves a suggestion; approval creates a regular `clips` row from the exact segment and dispatches the existing clip pipeline.

### YouTube fetch recipe — TV + web_embedded player-client path (adopted 29 Nov 2026, replaces the Android/iOS recipe below)
**Requested by**: `Ya, kunci jadi skill tetap sekarang — jadikan resep unduh YouTube yang terbukti berhasil (player_client=tv,web_embedded dengan player_skip=webpage, membuka format sampai 1080p tanpa login) sebagai resep UTAMA/bawaan Ruang Clipper, menggantikan resep klien mobile yang sekarang tersimpan sebagai bawaan.` (pengguna, verbatim edit request — the recipe that actually broke through to 1080p becomes the room's primary/default recipe)
**The recipe** (in `server/src/actions.ts` as `YTDLP_FLAGS` + `FETCH_LADDER`, embedded in every dispatched agent prompt — clip run, video info, automatic analysis):
- Every yt-dlp command carries `--no-check-certificates` and `--extractor-args "youtube:player_client=tv,web_embedded;player_skip=webpage"` — no login, formats up to 1080p. The Deno `--js-runtimes` flag from the old recipe is gone (the new path does not need it), so the tools check no longer requires Deno.
- Automatic analysis stays subtitle-first (`--skip-download --write-subs --write-auto-subs`, languages "id.*" then "id", English after) — no video download. Whisper stays as the fallback but only over audio of sampled sections fetched with `--download-sections`, never the whole audio/video; suggestions may only come from sections actually transcribed.
- Clip cutting downloads ONLY the approved time section: `--download-sections "*MM:SS-MM:SS"` with the DASH format selector `bv*[height<=720]+ba/b[height<=720]`. Downloading the whole video is forbidden for any reason.
- Fallback ladder if tv,web_embedded is bot-checked again: single clients in order (android, then ios, then tv), then the already-installed bgutil PO-token provider (local server, port 4416), and only as the very last rung the backup cookies file stored on this machine; the agent reports what actually happened on the board.
- The status panel shows the recipe in one line: "Cara ambil: jalur TV + web_embedded (sampai 1080p) + unduh per bagian (tanpa unduh utuh, tanpa login)".
- SaveFrom stays explicitly rejected by the owner (downloads the whole video, not automatic); a YouTube login stays banned.

### YouTube fetch recipe — Android/iOS player-client path (adopted 29 Nov 2026, SUPERSEDED same day by the TV + web_embedded recipe above)
**Requested by**: `Oke setuju dan kita uji coba.` (pengguna approved the assistant's proposal to make this the room's default fetch method for ALL YouTube fetches, manual and automatic, replacing the old way)
**Verified live 29 Nov 2026** (by the parent agent's tests on this machine): the Android/iOS player-client path passes YouTube's bot check from this server with no login and no cookies — a 15-second section came down at 742 KiB and a 10-second one at 1.1 MB from a GadgetIn video. SaveFrom was explicitly rejected by the owner (downloads the whole video, not automatic); cookies and YouTube login are banned in this room.
**The recipe** (in `server/src/actions.ts` as `YTDLP_FLAGS` + `FETCH_LADDER`, embedded in every dispatched agent prompt — clip run, video info, automatic analysis):
- Every yt-dlp command carries `--extractor-args "youtube:player_client=android,ios"`, `--js-runtimes "deno:$HOME/.local/bin/deno"`, and `--no-check-certificates`.
- Automatic analysis fetches subtitles only (`--skip-download --write-subs --write-auto-subs`, languages "id.*" then "id", English after) — no video download. Whisper stays as the fallback but only over audio of sampled sections fetched with `--download-sections`, never the whole audio/video; suggestions may only come from sections actually transcribed.
- Clip cutting downloads ONLY the approved time section: `--download-sections "*MM:SS-MM:SS"` with format `bv*[height<=720]+ba/b[height<=720]`. Downloading the whole video is forbidden for any reason (the old full-download fallback was removed).
- Fallback ladder if android,ios is bot-checked again: single clients in order (android, then ios, then tv), then the already-installed bgutil PO-token provider (local server, port 4416); the agent reports what actually happened on the board.
- The status panel shows the recipe in one line: "Cara ambil: jalur Android/iOS + unduh per bagian (tanpa unduh utuh, tanpa login)". The tools check also verifies Deno answers, since the recipe depends on it.

## Long-term data behavior
- **Refresh policy**: No scheduled refresh. Tool status and video info change only when the user presses the check/fetch buttons; clip jobs change only through user actions and agent report-backs.
- **Growth**: One row per clip job the user creates (plus an append-only activity log). Nothing is seeded; the board starts empty and fills only with user's own clip jobs. Deleting a job removes its row (the agent is not asked to delete files unless the user deletes from the result card's delete flow, which only removes the record — file cleanup is stated plainly in the UI copy if offered; default: record-only delete, no invented file operations).
- **Ordering**: Jobs newest first; within the board, grouped Sedang diproses / Riwayat klip.
- **Time semantics**: Segment start/end are stored as seconds (real numbers) plus the user's original mm:ss text; job timestamps are creation instants rendered viewer-local (Asia/Jakarta).

## Rejected approaches
- **Tried**: Running ffmpeg/yt-dlp directly inside a server action
  **Why rejected**: Server actions have no shell-exec channel in this runtime; the sibling rooms' proven pattern is a dispatched background agent that runs the local tools and reports back through a save action. Clipping follows the same pattern for consistency and reliability.
- **Tried**: Storing finished MP4s as blobs via base64 report-back
  **Why rejected**: Even short vertical clips run to several MB; the sibling video room's pattern — files stay in the output folder, poster frame as a blob, playback/download through a local preview server over that folder — is the established, working route and is reused here (one preview toggle for the single clips folder).
