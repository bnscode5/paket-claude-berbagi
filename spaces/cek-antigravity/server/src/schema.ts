// Drizzle schema for Cek Antigravity.
//
// `checks` holds one snapshot per quota check: the two Antigravity quota
// meters (Gemini, and Claude & GPT models), each with a weekly and a
// five-hour window, plus the account/model/skill context read at the same
// moment. `meta` holds small key/value state (the refresh-in-flight flag).

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const checks = sqliteTable("checks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  checkedAt: integer("checked_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  // "tombol" = manual refresh button, "jadwal" = scheduled refresh,
  // "awal" = the first population right after the artifact ships.
  source: text("source", { enum: ["tombol", "jadwal", "awal"] }).notNull(),
  status: text("status", { enum: ["ok", "gagal"] }).notNull(),
  error: text("error"),
  account: text("account"),
  model: text("model"),
  skillCount: integer("skill_count"),
  geminiWeeklyRemaining: integer("gemini_weekly_remaining"),
  geminiWeeklyResetAt: text("gemini_weekly_reset_at"),
  geminiFiveHourRemaining: integer("gemini_five_hour_remaining"),
  geminiFiveHourResetAt: text("gemini_five_hour_reset_at"),
  altWeeklyRemaining: integer("alt_weekly_remaining"),
  altWeeklyResetAt: text("alt_weekly_reset_at"),
  altFiveHourRemaining: integer("alt_five_hour_remaining"),
  altFiveHourResetAt: text("alt_five_hour_reset_at"),
});

export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
