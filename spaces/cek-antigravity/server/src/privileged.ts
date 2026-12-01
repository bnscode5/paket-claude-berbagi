// Privileged host handlers for Cek Antigravity.
//
// These run on the host (not in the action sandbox): they invoke the user's
// own Antigravity CLI (`agy`) and read its local state files so the panel
// can show the real quota figures. The OAuth token file is never read — the
// account shown comes from the active profile name, which is just the
// account email. Action code imports only the contract descriptors from
// `@space/privileged` and calls them through `ctx.executePrivileged`.

import {
definePrivilegedContracts,
definePrivilegedHandlers,
z,
} from "@hatch/space-sdk";
import { execFile } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

export const Contracts = definePrivilegedContracts({
  readAntigravityStatus: {
    request: z.object({}),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      account: z.string().nullable(),
      model: z.string().nullable(),
      skillCount: z.number().int().min(0).nullable(),
      geminiWeekly: z.object({
        remainingPercent: z.number().int().min(0).max(100).nullable(),
        resetAt: z.string().nullable(),
      }),
      geminiFiveHour: z.object({
        remainingPercent: z.number().int().min(0).max(100).nullable(),
        resetAt: z.string().nullable(),
      }),
      altWeekly: z.object({
        remainingPercent: z.number().int().min(0).max(100).nullable(),
        resetAt: z.string().nullable(),
      }),
      altFiveHour: z.object({
        remainingPercent: z.number().int().min(0).max(100).nullable(),
        resetAt: z.string().nullable(),
      }),
    }),
    timeoutMs: 150000,
  },
});

type Meter = { remainingPercent: number | null; resetAt: string | null };
const emptyMeter = (): Meter => ({ remainingPercent: null, resetAt: null });

function runAgyUsage(): Promise<string> {
  const home = homedir();
  const agyPath = join(home, ".local", "bin", "agy");
  return new Promise((resolve, reject) => {
    execFile(
      agyPath,
      ["-p", "/usage", "--print-timeout", "120s"],
      {
        cwd: home,
        timeout: 140_000,
        maxBuffer: 4 * 1024 * 1024,
        env: { ...process.env, HOME: home },
      },
      (err, stdout, stderr) => {
        if (err) {
          const detail =
            (typeof stderr === "string" && stderr.trim().slice(-400)) ||
            err.message;
          reject(new Error(`agy /usage gagal: ${detail}`));
          return;
        }
        resolve(typeof stdout === "string" ? stdout : String(stdout));
      },
    );
  });
}

/** Parse the tab-separated `/usage` table into the four meters. */
function parseUsage(output: string): {
  geminiWeekly: Meter;
  geminiFiveHour: Meter;
  altWeekly: Meter;
  altFiveHour: Meter;
} {
  const meters = {
    geminiWeekly: emptyMeter(),
    geminiFiveHour: emptyMeter(),
    altWeekly: emptyMeter(),
    altFiveHour: emptyMeter(),
  };
  let seen = 0;
  for (const line of output.split("\n")) {
    const parts = line.split("\t").map((p) => p.trim());
    if (parts.length < 4) continue;
    const [meterName, kind, pctRaw, resetRaw] = parts as [
      string,
      string,
      string,
      string,
    ];
    const pctMatch = /(\d{1,3})\s*%/.exec(pctRaw);
    if (!pctMatch) continue;
    const pct = Number.parseInt(pctMatch[1] ?? "", 10);
    if (!Number.isFinite(pct)) continue;
    // The CLI prints 1970-01-01 for a meter with no reset scheduled yet.
    const resetAt =
      resetRaw.startsWith("1970-") || resetRaw === "" ? null : resetRaw;
    const meter: Meter = {
      remainingPercent: Math.max(0, Math.min(100, pct)),
      resetAt,
    };
    const isGemini = meterName.toLowerCase().startsWith("gemini");
    const isWeekly = kind.toLowerCase().includes("weekly");
    if (isGemini && isWeekly) meters.geminiWeekly = meter;
    else if (isGemini) meters.geminiFiveHour = meter;
    else if (isWeekly) meters.altWeekly = meter;
    else meters.altFiveHour = meter;
    seen += 1;
  }
  if (seen === 0) {
    throw new Error("Keluaran agy /usage tidak memuat baris kuota apa pun.");
  }
  return meters;
}

async function readAccount(): Promise<string | null> {
  try {
    const raw = await readFile(
      join(homedir(), ".gemini", "antigravity-cli", "profiles", "aktif.txt"),
      "utf8",
    );
    const name = raw.trim();
    return name.includes("@") ? name : null;
  } catch {
    return null;
  }
}

async function readSkillCount(): Promise<number | null> {
  const dir = join(homedir(), ".gemini", "config", "skills");
  try {
    const entries = await readdir(dir);
    let count = 0;
    for (const entry of entries) {
      try {
        const s = await stat(join(dir, entry));
        if (s.isDirectory()) count += 1;
      } catch {
        // Broken symlink or vanished entry: not an installed skill folder.
      }
    }
    return count;
  } catch {
    return null;
  }
}

/** The model the CLI sessions are actually running, from the newest CLI log. */
async function readActiveModel(): Promise<string | null> {
  const logDir = join(homedir(), ".gemini", "antigravity-cli", "log");
  try {
    const files = await readdir(logDir);
    const withStats: { name: string; mtime: number }[] = [];
    for (const name of files) {
      try {
        const s = await stat(join(logDir, name));
        if (s.isFile()) withStats.push({ name, mtime: s.mtimeMs });
      } catch {
        // ignore unreadable entries
      }
    }
    withStats.sort((a, b) => b.mtime - a.mtime);
    const pattern =
      /(Gemini|Claude|GPT)[^\n"']{0,40}?\((?:High|Medium|Low|XHigh)\)/g;
    // Walk newest logs first; the first log that names a model wins, and
    // within it the most frequently named model is the one in use.
    for (const file of withStats.slice(0, 5)) {
      const text = await readFile(join(logDir, file.name), "utf8");
      const tail = text.slice(-2_000_000);
      const counts = new Map<string, number>();
      for (const match of tail.matchAll(pattern)) {
        const name = (match[0] ?? "").trim();
        if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
      }
      let best: string | null = null;
      let bestCount = 0;
      for (const [name, count] of counts) {
        if (count > bestCount) {
          best = name;
          bestCount = count;
        }
      }
      if (best) return best;
    }
    return null;
  } catch {
    return null;
  }
}

export const Handlers = definePrivilegedHandlers(Contracts, {
  async readAntigravityStatus() {
    const [account, skillCount, model] = await Promise.all([
      readAccount(),
      readSkillCount(),
      readActiveModel(),
    ]);
    try {
      const output = await runAgyUsage();
      const meters = parseUsage(output);
      return {
        ok: true,
        error: null,
        account,
        model,
        skillCount,
        ...meters,
      };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : String(e),
        account,
        model,
        skillCount,
        geminiWeekly: emptyMeter(),
        geminiFiveHour: emptyMeter(),
        altWeekly: emptyMeter(),
        altFiveHour: emptyMeter(),
      };
    }
  },
});
