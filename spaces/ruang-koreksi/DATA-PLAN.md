# Data Plan

## Context provenance
- `Coba kamu buatkan ui supaya kedepanya lebih mudah jadi jelas, di buat riang khusus atau space kalau bisa jadi pengoreksianya mudah gimana?` (verbatim build request; the artifact is a dedicated, cheerful correction room — Ruang Koreksi — that makes the whole grading flow clear in one place)
- `Pilgan 2 poin essay 3 point` + `Normalisasi ke 100` (prior user statements; ORIGINAL scoring scheme — superseded by the two revisions below)
- `Prnsekoranya bisa diatur ? Itu yang saya kasih contoh bahasa indonesia, nanti punya saya matematika` (edit request: scoring must be visibly adjustable per exam; Bahasa Indonesia is only an example, user's own subject is Matematika). Implemented: a dedicated "Penskoran" panel per exam (PG weight, essay max, normalization target, adjustable KKM — new `kkm` column, migration 0003, default 75), presets in the panel and in the new-exam form, live formula preview.
- Preset Matematika from pengguna (his own subject's standard scheme): 30 PG × 2 = 60 + 5 esai × 8 = 40, total exactly 100, NO normalization. Stored only as a scoring preset ("Matematika (30 PG / 5 Esai)") in the new-exam form and the scoring panel — no Matematika exam/key was created, since the real exam doesn't exist yet. Essay 8 points per number is broken down per step/rubric in the editable essay-guide text (placeholder template in the settings).
- REVISI skema Bahasa from pengguna (replaces the old scheme): Bahasa 35 PG × 2 = 70 + 5 esai × 6 = 30, total exactly 100, NO normalization — same pattern as Matematika. Applied to BOTH recorded Bahasa exams (MTs Kelas VII, MA Kelas XII) via migration 0004 (`essay_max` 3 → 6 where subject = 'Bahasa Indonesia') and to the seed. The sample sheet's essay scores, graded on the old 0–3 scale (0,1,1,1,0 = 3), were rescaled proportionally to the 0–6 scale (0,2,2,2,0 = 6) in the same migration, so its final score changes from 27,1 to PG 20 + esai 6 = 26,0; its notes were rewritten to record the rescale and the new scheme.
- `1C 2A 3B 4D 5D 6D 7D 8D 9C 10D 11D 12A 13B 14A 15B 16B 17B 18B 19A 20D 21A 22B 23C 24C 25A 26D 27C 28B 29B 30D 31D 32B 33D 34C 35B` (answer key for SAS B. Indonesia Kelas 7 MTs, derived by the assistant from the official exam PDF and accepted in the parent conversation; also saved on disk, see Tested sources)
- `1C 2D 3B 4A 5E 6C 7B 8A 9D 10C 11E 12B 13A 14D 15C 16A 17E 18B 19D 20C 21A 22D 23B 24E 25C 26A 27D 28E 29B 30C 31A 32D 33E 34B 35C` (answer key for SAS B. Indonesia Kelas XII MA, same provenance)
- Scanned sample sheet result (contoh): satu lembar sampel uji scan dipakai sebagai seed hasil contoh; nama siswa pada sampel sengaja tidak dicantumkan dan statusnya belum terkonfirmasi.
- Essay rubric summaries for both exams come from the parent conversation's `Kunci Esai (pedoman penilaian)` sections and are stored as editable per-exam guide text.
- MTs template calibrated & tested (35/35 match, ~0,27 dtk/lembar); MA template not yet calibrated (from `workspace/omr/README.md`) — shown as an honest status badge on the MA exam, not hidden.

## Tested sources
### workspace/omr/kunci/*.json (user's own OMR key files on disk)
**Used by**: seedInitialData (post-submit, once) to create the two real exams; afterwards all data lives in ctx.db and is user-editable
**Test command**: `muse.read ~/workspace/omr/kunci/mts-bindo-kelas7-sas-ganjil-2026.json` and `muse.read ~/workspace/omr/kunci/ma-bindo-kelas12-sas-ganjil-2026.json`, plus `muse.read ~/workspace/omr/README.md`
**Sample output**: MTs file: `jawaban` array of 35 letters (A–D), `bobot_pg: 2`, `bobot_esai_per_soal: 3`, `jumlah_esai: 5`, `normalisasi_ke: 100`, `ujian: SAS Ganjil 2026/2027 - Bahasa Indonesia Kelas VII (MTs Contoh)`. MA file: same shape, 35 letters (A–E), `ujian: ... Kelas XII (MA Contoh)`.
**Processing**: keys copied verbatim into the exams table at seed time; no re-derivation. The MTs file's `catatan_kunci` (ambiguous questions No. 15, 29, 35 needing teacher verification) is surfaced on that exam's detail view.

## Long-term data behavior
- **Refresh policy**: none — all data is user-entered grading records in ctx.db; no external feed. No cron schedule.
- **Growth**: exams (few per semester) and results (one row per student sheet per exam); unbounded but small.
- **Ordering**: exams newest first; results by class then name; recap sorted by final score descending with name tiebreak.
- **Time semantics**: created_at stored as UTC instant, rendered viewer-local (Asia/Jakarta for the user).

## Rejected approaches
- **Tried**: running the actual OMR image scan inside the artifact
  **Why rejected**: the proven OMR pipeline is a local Python/OpenCV script keyed to calibrated photo coordinates; the artifact's job per the request is the clear, easy correction workspace around it (keys, entering scan results, essay scoring, recap). Scan-result entry accepts the exact compact string format the chat workflow already produces (`1B 2C ... 19B+D`), plus a tap-grid, so nothing from the existing flow is lost.
- **Tried**: seeding a full class of results
  **Why rejected**: only one real scanned sheet exists; inventing 34 classmates would fabricate student records. Only the real sample sheet is seeded, with its unconfirmed name flagged.

Imagery not needed: this is a grading workspace (keys, answer grids, scores, recap tables); it has no visual subjects, and the design carries itself with typography, color, and the answer-grid motif.
