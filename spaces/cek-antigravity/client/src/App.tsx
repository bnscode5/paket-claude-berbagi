import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";
import {
formatCheckWIB,
formatRelative,
formatResetWIB,
sourceLabel,
} from "./format";

type Status = ApiResponse<typeof api, "getStatus">;
type Check = Status["history"][number];

function MeterBar({
  pct,
  color,
  height = "h-3",
}: {
  pct: number | null;
  color: string;
  height?: string;
}) {
  return (
    <div
      className={`${height} w-full overflow-hidden rounded-full bg-[var(--track)]`}
      role="img"
      aria-label={pct == null ? "Belum ada data" : `Sisa ${pct} persen`}
    >
      {pct != null && (
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      )}
    </div>
  );
}

function MeterRow({
  label,
  pct,
  resetAt,
  color,
}: {
  label: string;
  pct: number | null;
  resetAt: string | null;
  color: string;
}) {
  const reset = formatResetWIB(resetAt);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-[var(--dim)]">{label}</p>
        <p className="font-display text-2xl leading-none text-[var(--text)]">
          {pct == null ? "—" : `${pct}%`}
        </p>
      </div>
      <div className="mt-2">
        <MeterBar pct={pct} color={color} />
      </div>
      <p className="mt-1.5 text-xs text-[var(--dim)]">
        {pct == null
          ? "Belum ada angka"
          : reset
            ? `Reset ${reset}`
            : "Belum ada jadwal reset — meteran belum tersentuh"}
      </p>
    </div>
  );
}

function TrendChart({ checks }: { checks: Check[] }) {
  // Oldest → newest successful checks, Gemini weekly remaining.
  const points = [...checks]
    .filter((c) => c.status === "ok" && c.geminiWeeklyRemaining != null)
    .reverse()
    .slice(-24);
  if (points.length < 2) return null;
  return (
    <section
      aria-label="Tren sisa kuota mingguan Gemini"
      className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
    >
      <h2 className="text-sm font-medium text-[var(--text)]">
        Tren sisa mingguan Gemini
      </h2>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Satu batang per cek berhasil, dari yang terlama ke terbaru.
      </p>
      <div className="mt-4 flex h-20 items-end gap-1" aria-hidden="true">
        {points.map((c) => (
          <div
            key={c.id}
            className="min-w-1 flex-1 rounded-t-sm bg-[var(--accent)] opacity-80"
            style={{ height: `${Math.max(4, c.geminiWeeklyRemaining ?? 0)}%` }}
            title={`${c.geminiWeeklyRemaining}% — ${formatCheckWIB(c.checkedAt)}`}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-[var(--dim)]">
        <span>{formatCheckWIB(points[0]?.checkedAt ?? "")}</span>
        <span>{formatCheckWIB(points[points.length - 1]?.checkedAt ?? "")}</span>
      </div>
    </section>
  );
}

function HistoryList({ history }: { history: Check[] }) {
  if (history.length === 0) return null;
  // Delta of Gemini weekly remaining vs the previous successful check.
  const deltaFor = (check: Check): number | null => {
    if (check.status !== "ok" || check.geminiWeeklyRemaining == null)
      return null;
    const older = history.find(
      (c) =>
        c.id < check.id &&
        c.status === "ok" &&
        c.geminiWeeklyRemaining != null,
    );
    if (!older || older.geminiWeeklyRemaining == null) return null;
    return check.geminiWeeklyRemaining - older.geminiWeeklyRemaining;
  };
  return (
    <section
      aria-label="Riwayat cek"
      className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
    >
      <h2 className="text-sm font-medium text-[var(--text)]">Riwayat cek</h2>
      <ul className="mt-3 divide-y divide-[var(--border)]">
        {history.map((c) => {
          const delta = deltaFor(c);
          return (
            <li key={c.id} className="py-2.5 first:pt-1 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm text-[var(--text)]">
                  {formatCheckWIB(c.checkedAt)}
                </p>
                <p className="shrink-0 text-xs text-[var(--dim)]">
                  {sourceLabel(c.source)}
                </p>
              </div>
              {c.status === "ok" ? (
                <p className="mt-0.5 text-sm text-[var(--dim)]">
                  Gemini mingguan{" "}
                  <span className="text-[var(--text)]">
                    {c.geminiWeeklyRemaining ?? "—"}%
                  </span>
                  {delta != null && delta !== 0 && (
                    <span
                      className={
                        delta > 0
                          ? "text-[var(--good)]"
                          : "text-[var(--accent-ink)]"
                      }
                    >
                      {" "}
                      ({delta > 0 ? "+" : "−"}
                      {Math.abs(delta)} poin dari cek sebelumnya)
                    </span>
                  )}
                  {" · "}5 jam {c.geminiFiveHourRemaining ?? "—"}%
                  {" · "}Claude/GPT {c.altWeeklyRemaining ?? "—"}%
                </p>
              ) : (
                <p className="mt-0.5 text-sm text-[var(--bad)]">
                  Cek gagal{c.error ? `: ${c.error}` : ""}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);

  const status = useQuery({
    queryKey: ["status"],
    queryFn: () => api.getStatus({ historyLimit: 30 }),
    refetchInterval: (query) =>
      query.state.data?.refresh.state === "running" ? 4000 : 30_000,
  });

  const refresh = useMutation({
    mutationFn: async () => await api.refreshCheck({ source: "tombol" }),
    onSuccess: (data) => {
      setNotice(data.ok === false || !data.started ? data.message : null);
      void queryClient.invalidateQueries({ queryKey: ["status"] });
    },
    onError: (error) => {
      setNotice(
        error instanceof Error
          ? `Perbarui gagal: ${error.message}`
          : "Perbarui gagal; coba lagi sebentar.",
      );
    },
  });

  const data = status.data;
  const running = data?.refresh.state === "running" || refresh.isPending;
  const history = data?.history ?? [];
  const latest = data?.latest ?? null;
  const latestOk = history.find((c) => c.status === "ok") ?? null;
  const geminiReset = formatResetWIB(latestOk?.geminiWeeklyResetAt ?? null);

  return (
    <div className="dotted-paper min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-3xl px-4 pt-5 pb-10">
        {/* Hero: the Gemini weekly meter */}
        <section
          aria-label="Kuota mingguan Gemini"
          className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium tracking-wide text-[var(--accent-ink)] uppercase">
                Model Gemini · kuota mingguan
              </p>
              <p className="font-display mt-2 text-6xl leading-none">
                {latestOk?.geminiWeeklyRemaining != null
                  ? `${latestOk.geminiWeeklyRemaining}%`
                  : "—"}
              </p>
              <p className="mt-2 text-sm text-[var(--dim)]">
                {latestOk?.geminiWeeklyRemaining != null
                  ? `sisa minggu ini · terpakai ${100 - latestOk.geminiWeeklyRemaining}%`
                  : "Belum ada hasil cek"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => refresh.mutate()}
              disabled={running}
              className="min-h-11 rounded-full bg-[var(--accent)] px-5 text-sm font-medium text-white disabled:opacity-60"
            >
              {running ? "Sedang mengecek…" : "Perbarui sekarang"}
            </button>
          </div>
          <div className="mt-4">
            <MeterBar
              pct={latestOk?.geminiWeeklyRemaining ?? null}
              color="var(--accent)"
              height="h-4"
            />
          </div>
          <p className="mt-3 text-sm text-[var(--dim)]">
            {geminiReset
              ? `Batas mingguan berganti ${geminiReset}.`
              : "Jadwal reset mingguan belum terbaca."}
          </p>
          {latestOk && (
            <p className="mt-1 text-xs text-[var(--dim)]">
              Angka dari cek {formatRelative(latestOk.checkedAt)} ·{" "}
              {formatCheckWIB(latestOk.checkedAt)}
            </p>
          )}
          {notice && (
            <p role="status" className="mt-3 text-sm text-[var(--bad)]">
              {notice}
            </p>
          )}
          {data?.refresh.state === "failed" && data.refresh.error && (
            <p className="mt-2 text-sm text-[var(--bad)]">
              Cek terakhir gagal: {data.refresh.error}
            </p>
          )}
        </section>

        {status.isPending && (
          <p className="mt-6 text-sm text-[var(--dim)]">Memuat panel…</p>
        )}
        {status.error && (
          <p className="mt-6 text-sm text-[var(--bad)]">
            Panel gagal dimuat.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => void status.refetch()}
            >
              Coba lagi
            </button>
          </p>
        )}
        {data && !latestOk && !status.isPending && (
          <section className="mt-5 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-display text-xl">Belum ada hasil cek</h2>
            <p className="mt-2 text-sm text-[var(--dim)]">
              {latest?.status === "gagal"
                ? `Cek pertama belum berhasil${latest.error ? `: ${latest.error}` : ""}. `
                : ""}
              Tekan “Perbarui sekarang” di atas — panel akan menjalankan CLI
              Antigravity di mesin ini dan menampilkan angka kuota
              sebenarnya.
            </p>
          </section>
        )}

        {latestOk && (
          <>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <section
                aria-label="Kuota Gemini lima jam"
                className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <h2 className="font-display text-lg italic">
                  Jendela 5 jam — Gemini
                </h2>
                <div className="mt-3">
                  <MeterRow
                    label="Sisa jendela berjalan"
                    pct={latestOk.geminiFiveHourRemaining}
                    resetAt={latestOk.geminiFiveHourResetAt}
                    color="var(--accent)"
                  />
                </div>
                <p className="mt-3 text-xs text-[var(--dim)]">
                  Kuota terisi ulang tiap 5 jam selama batas mingguan belum
                  tercapai.
                </p>
              </section>

              <section
                aria-label="Kuota Claude dan GPT"
                className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <h2 className="font-display text-lg italic">
                  Model Claude &amp; GPT
                </h2>
                <div className="mt-3 space-y-4">
                  <MeterRow
                    label="Sisa mingguan"
                    pct={latestOk.altWeeklyRemaining}
                    resetAt={latestOk.altWeeklyResetAt}
                    color="var(--accent2)"
                  />
                  <MeterRow
                    label="Sisa 5 jam"
                    pct={latestOk.altFiveHourRemaining}
                    resetAt={latestOk.altFiveHourResetAt}
                    color="var(--accent2)"
                  />
                </div>
              </section>
            </div>

            <section
              aria-label="Status Antigravity"
              className="mt-5 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <h2 className="text-sm font-medium">Status Antigravity</h2>
              <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[var(--dim)]">Akun aktif</dt>
                  <dd className="text-sm break-all">
                    {latestOk.account ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--dim)]">Model terpakai</dt>
                  <dd className="text-sm">{latestOk.model ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--dim)]">
                    Skill terpasang di Antigravity
                  </dt>
                  <dd className="text-sm">
                    {latestOk.skillCount != null
                      ? `${latestOk.skillCount} skill`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--dim)]">
                    Cek terakhir berhasil
                  </dt>
                  <dd className="text-sm">
                    {formatCheckWIB(latestOk.checkedAt)} (
                    {sourceLabel(latestOk.source)})
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-[var(--dim)]">
                Cek berkala berjalan otomatis tiap 3 jam; angka di panel ini
                selalu disertai waktu ceknya.
              </p>
            </section>

            <div className="mt-5 space-y-5">
              <TrendChart checks={history} />
              <HistoryList history={history} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
