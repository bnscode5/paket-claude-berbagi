# Data Plan

## Context provenance
- `Bagaimana kalau kamu buatkan ruang atau space khusus cek antigravity? Apakah bisa? Buat sekarang` (verbatim build request; the panel's scope comes from the assistant proposal the user accepted with 'Buat sekarang')
- Accepted proposal contents: panel shows both quota meters (Gemini and Claude/GPT) with weekly % + 5-hour % and reset times in WIB, active account and model, installed skill count, history of previous checks, a 'Perbarui sekarang' button, periodic automatic checks, and a last-checked timestamp on every figure.
- `Antigravity CLI (29 Nov 2026): agy v1.5.19 at ~/.local/bin/agy; OAuth login akun-anda@contoh.com (Google AI Pro)` (standing memory; account + plan grounding for the panel's account row)
- `Sisa mingguan Gemini 83%, berganti Minggu 6 Des ±05.16 WIB; jendela 5 jam 100%` (parent agent's live CLI check in the parent conversation, 30 Nov 2026; used only as a cross-check that the probe below returns the same figures — the artifact reads live values itself, it does not hard-code these)

## Tested sources
### Antigravity CLI `agy` on this VM (user's own installation/account)
**Used by**: `refreshCheck` action (spawns an agent task on this VM that runs the commands and saves the parsed snapshot via `saveCheck`); the same action serves the manual 'Perbarui sekarang' button and the 3-hour scheduled refresh.
**Test command**: `~/.local/bin/agy -p "/usage" --print-timeout 90s`
**Sample output** (tab-separated, verified live during planning):
```
Gemini Models	Weekly Limit Remaining	83%	2026-12-05T22:15:55Z
Gemini Models	Five Hour Limit Remaining	100%	2026-11-30T06:36:45Z
Claude and GPT models	Weekly Limit Remaining	100%	1970-01-01T00:00:00Z
Claude and GPT models	Five Hour Limit Remaining	100%	1970-01-01T00:00:00Z
```
Weekly reset 2026-12-05T22:15:55Z = Sun 6 Dec 05:15 WIB, matching the parent agent's reading. Epoch-1970 reset means 'no reset scheduled / meter untouched' and is stored as null.
**Processing**: parse the 4 rows by meter name + limit kind; store percentages as integers and reset instants as ISO strings; the client renders reset times in Asia/Jakarta.

### Local Antigravity state files (read-only, no credential values)
**Used by**: the same spawned check task, enriching each snapshot.
**Test commands**:
- Account: `cat ~/.gemini/antigravity-cli/profiles/aktif.txt` → `akun-anda@contoh.com` (active profile name; the OAuth token file itself is never read for values — only its `id_token_email` key name was confirmed to exist, no secret is copied into the artifact)
- Skills: `ls ~/.gemini/config/skills/ | wc -l` → `58`
- Model in use: latest file in `~/.gemini/antigravity-cli/log/` contains `Gemini 4 Neon (High)` (3 mentions); cross-checked with `agy models` listing 27 models with `gemini-4-neon-high` first.
**Processing**: the check task greps the newest CLI log for the `Gemini/Claude/GPT … (…)` model display name, counts skill folders, and reads the active profile name; all three ride along in the snapshot row.

## Long-term data behavior
- **Refresh policy**: manual button + silent scheduled refresh every 3 hours (per the build's refresh triggers), each spawning an agent task that runs the real CLI and appends one snapshot row. Every figure on the page carries the snapshot's check timestamp; if a check fails, the previous snapshot stays visible and the failure is recorded, never replaced by invented numbers.
- **Growth**: one row per check (~8/day at the 3-hour cadence plus manual checks); history view shows the most recent 40.
- **Ordering**: snapshots newest first; history deltas computed against the previous snapshot.
- **Time semantics**: check instants stored as epoch ms (creation instants, rendered viewer-local); quota reset instants stored as the exact ISO instant the CLI returns and rendered in Asia/Jakarta (WIB), the user's timezone.

## Rejected approaches
- **Tried**: reading quota/model state directly from `~/.gemini` files (settings.json, config.json, jetski_state.pbtxt, conversation metadata)
  **Why rejected**: none of them contain quota figures, and no file cleanly stores the active model; the `/usage` print-mode command is the CLI's own authoritative surface and returned exact, current values.
- **Tried**: running the CLI directly inside a server action
  **Why rejected**: actions have no shell access; local-machine reads go through `ctx.agent.spawnTask`, whose agent runs the commands and returns the snapshot through the `saveCheck` action.

Imagery not needed: this is a numeric status panel for the user's own tooling; it has no photographic subjects, and its visual identity comes from typography, meter bars, and the trend chart.
