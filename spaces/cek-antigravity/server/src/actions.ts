// Actions for Cek Antigravity.
//
// The panel's data comes from the user's own Antigravity CLI on this
// machine. Action code cannot run shell commands, so `refreshCheck` calls
// the privileged host handler `readAntigravityStatus` (server/src/
// privileged.ts), which runs `agy -p "/usage"`, reads the active profile
// name and skill folder count, and returns the parsed meters. Each refresh
// appends one snapshot row to `checks`; the client only ever reads stored
// snapshots, so every figure carries the moment it was actually checked.

import {
defineAction,
z,
type ActionsModule,
type Ctx,
type PrivilegedResponse,
} from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import { Contracts } from "@space/privileged";
import * as schema from "./schema";

const sourceEnum = z.enum(["tombol", "jadwal", "awal"]);
const statusEnum = z.enum(["ok", "gagal"]);

const checkView = z.object({
  id: z.number(),
  checkedAt: z.string(),
  source: sourceEnum,
  status: statusEnum,
  error: z.string().nullable(),
  account: z.string().nullable(),
  model: z.string().nullable(),
  skillCount: z.number().nullable(),
  geminiWeeklyRemaining: z.number().nullable(),
  geminiWeeklyResetAt: z.string().nullable(),
  geminiFiveHourRemaining: z.number().nullable(),
  geminiFiveHourResetAt: z.string().nullable(),
  altWeeklyRemaining: z.number().nullable(),
  altWeeklyResetAt: z.string().nullable(),
  altFiveHourRemaining: z.number().nullable(),
  altFiveHourResetAt: z.string().nullable(),
});

type CheckRow = typeof schema.checks.$inferSelect;
type CheckView = z.infer<typeof checkView>;

function toView(row: CheckRow): CheckView {
  return {
    id: row.id,
    checkedAt: row.checkedAt.toISOString(),
    source: row.source,
    status: row.status,
    error: row.error,
    account: row.account,
    model: row.model,
    skillCount: row.skillCount,
    geminiWeeklyRemaining: row.geminiWeeklyRemaining,
    geminiWeeklyResetAt: row.geminiWeeklyResetAt,
    geminiFiveHourRemaining: row.geminiFiveHourRemaining,
    geminiFiveHourResetAt: row.geminiFiveHourResetAt,
    altWeeklyRemaining: row.altWeeklyRemaining,
    altWeeklyResetAt: row.altWeeklyResetAt,
    altFiveHourRemaining: row.altFiveHourRemaining,
    altFiveHourResetAt: row.altFiveHourResetAt,
  };
}

const snapshotFields = {
  error: z.string().nullish(),
  account: z.string().nullish(),
  model: z.string().nullish(),
  skillCount: z.number().int().min(0).nullish(),
  geminiWeeklyRemaining: z.number().int().min(0).max(100).nullish(),
  geminiWeeklyResetAt: z.string().nullish(),
  geminiFiveHourRemaining: z.number().int().min(0).max(100).nullish(),
  geminiFiveHourResetAt: z.string().nullish(),
  altWeeklyRemaining: z.number().int().min(0).max(100).nullish(),
  altWeeklyResetAt: z.string().nullish(),
  altFiveHourRemaining: z.number().int().min(0).max(100).nullish(),
  altFiveHourResetAt: z.string().nullish(),
};

interface SnapshotInput {
  source: z.infer<typeof sourceEnum>;
  status: z.infer<typeof statusEnum>;
  error?: string | null;
  account?: string | null;
  model?: string | null;
  skillCount?: number | null;
  geminiWeeklyRemaining?: number | null;
  geminiWeeklyResetAt?: string | null;
  geminiFiveHourRemaining?: number | null;
  geminiFiveHourResetAt?: string | null;
  altWeeklyRemaining?: number | null;
  altWeeklyResetAt?: string | null;
  altFiveHourRemaining?: number | null;
  altFiveHourResetAt?: string | null;
}

async function insertSnapshot(
  ctx: Ctx,
  input: SnapshotInput,
): Promise<{ id: number }> {
  const db = ctx.db<typeof schema>();
  const result = await db
    .insert(schema.checks)
    .values({
      source: input.source,
      status: input.status,
      error: input.error ?? null,
      account: input.account ?? null,
      model: input.model ?? null,
      skillCount: input.skillCount ?? null,
      geminiWeeklyRemaining: input.geminiWeeklyRemaining ?? null,
      geminiWeeklyResetAt: input.geminiWeeklyResetAt ?? null,
      geminiFiveHourRemaining: input.geminiFiveHourRemaining ?? null,
      geminiFiveHourResetAt: input.geminiFiveHourResetAt ?? null,
      altWeeklyRemaining: input.altWeeklyRemaining ?? null,
      altWeeklyResetAt: input.altWeeklyResetAt ?? null,
      altFiveHourRemaining: input.altFiveHourRemaining ?? null,
      altFiveHourResetAt: input.altFiveHourResetAt ?? null,
    })
    .returning({ id: schema.checks.id });
  const inserted = result[0];
  if (!inserted) throw new Error("saveCheck: insert tidak menghasilkan baris");
  ctx.invalidateQueries();
  return { id: inserted.id };
}

async function setMeta(ctx: Ctx, key: string, value: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  const now = new Date();
  await db
    .insert(schema.meta)
    .values({ key, value, updatedAt: now })
    .onConflictDoUpdate({
      target: schema.meta.key,
      set: { value, updatedAt: now },
    });
}

async function getMeta(ctx: Ctx, key: string): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.meta)
    .where(eq(schema.meta.key, key))
    .limit(1);
  return rows[0]?.value ?? null;
}

const getStatusResponse = z.object({
  latest: checkView.nullable(),
  history: z.array(checkView),
  refresh: z.object({
    state: z.enum(["idle", "running", "done", "failed"]),
    startedAt: z.string().nullable(),
    finishedAt: z.string().nullable(),
    error: z.string().nullable(),
  }),
});

type StatusResult = PrivilegedResponse<
  (typeof Contracts)["readAntigravityStatus"]
>;

const refreshResponse = z.object({
  started: z.boolean(),
  ok: z.boolean().nullable(),
  message: z.string(),
});

export const Actions = {
  getStatus: defineAction({
    description:
      "Mengembalikan snapshot kuota Antigravity terakhir, riwayat cek, dan status proses refresh untuk panel Cek Antigravity.",
    request: z.object({
      historyLimit: z.number().int().positive().max(60).default(30),
    }),
    response: getStatusResponse,
    async handler(
      ctx,
      args,
    ): Promise<z.infer<typeof getStatusResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.checks)
        .orderBy(desc(schema.checks.id))
        .limit(args.historyLimit);
      const history = rows.map(toView);
      const [state, startedAt, finishedAt, refreshError] = await Promise.all([
        getMeta(ctx, "refresh_state"),
        getMeta(ctx, "refresh_started_at"),
        getMeta(ctx, "refresh_finished_at"),
        getMeta(ctx, "refresh_error"),
      ]);
      const refreshState =
        state === "running" || state === "done" || state === "failed"
          ? state
          : "idle";
      return {
        latest: history[0] ?? null,
        history,
        refresh: {
          state: refreshState,
          startedAt,
          finishedAt,
          error: refreshError,
        },
      };
    },
  }),

  refreshCheck: defineAction({
    description:
      "Menjalankan satu cek kuota Antigravity sungguhan lewat CLI agy di mesin ini dan menyimpan hasilnya sebagai snapshot baru.",
    request: z.object({ source: sourceEnum.default("tombol") }),
    response: refreshResponse,
    privileged: [Contracts.readAntigravityStatus],
    async handler(ctx, args): Promise<z.infer<typeof refreshResponse>> {
      const state = await getMeta(ctx, "refresh_state");
      const startedAtRaw = await getMeta(ctx, "refresh_started_at");
      if (state === "running" && startedAtRaw) {
        const startedMs = Number.parseInt(startedAtRaw, 10);
        if (
          Number.isFinite(startedMs) &&
          Date.now() - startedMs < 4 * 60_000
        ) {
          return {
            started: false,
            ok: null,
            message: "Cek sebelumnya masih berjalan; tunggu sebentar lagi.",
          };
        }
      }

      await setMeta(ctx, "refresh_state", "running");
      await setMeta(ctx, "refresh_started_at", String(Date.now()));
      await setMeta(ctx, "refresh_error", "");

      let failure: string | null = null;
      let result: StatusResult | null = null;
      try {
        result = await ctx.executePrivileged(
          Contracts.readAntigravityStatus,
          {},
        );
      } catch (e) {
        failure = e instanceof Error ? e.message : String(e);
      }

      if (result && result.ok) {
        await insertSnapshot(ctx, {
          source: args.source,
          status: "ok",
          error: null,
          account: result.account,
          model: result.model,
          skillCount: result.skillCount,
          geminiWeeklyRemaining: result.geminiWeekly.remainingPercent,
          geminiWeeklyResetAt: result.geminiWeekly.resetAt,
          geminiFiveHourRemaining: result.geminiFiveHour.remainingPercent,
          geminiFiveHourResetAt: result.geminiFiveHour.resetAt,
          altWeeklyRemaining: result.altWeekly.remainingPercent,
          altWeeklyResetAt: result.altWeekly.resetAt,
          altFiveHourRemaining: result.altFiveHour.remainingPercent,
          altFiveHourResetAt: result.altFiveHour.resetAt,
        });
        await setMeta(ctx, "refresh_state", "done");
        await setMeta(ctx, "refresh_finished_at", String(Date.now()));
        ctx.invalidateQueries();
        return {
          started: true,
          ok: true,
          message: "Cek selesai; angka kuota sudah diperbarui.",
        };
      }

      const errorText =
        failure ?? result?.error ?? "Cek kuota gagal tanpa pesan error.";
      await insertSnapshot(ctx, {
        source: args.source,
        status: "gagal",
        error: errorText,
        account: result?.account ?? null,
        model: result?.model ?? null,
        skillCount: result?.skillCount ?? null,
      });
      await setMeta(ctx, "refresh_state", "failed");
      await setMeta(ctx, "refresh_finished_at", String(Date.now()));
      await setMeta(ctx, "refresh_error", errorText);
      ctx.invalidateQueries();
      return {
        started: true,
        ok: false,
        message: `Cek gagal: ${errorText}`,
      };
    },
  }),

  saveCheck: defineAction({
    description:
      "Menyimpan satu snapshot hasil cek kuota Antigravity ke riwayat panel.",
    request: z.object({
      source: sourceEnum,
      status: statusEnum,
      ...snapshotFields,
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      return insertSnapshot(ctx, args);
    },
  }),
} satisfies ActionsModule;
