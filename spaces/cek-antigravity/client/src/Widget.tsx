// Widget: a glanceable view of the Antigravity quota — the Gemini weekly
// meter as the focal point, with the other meters and the check time added
// as the box grows. Data comes from the same getStatus action as the app.
// Medium (360×168) is wide and short, so it uses a two-column layout to
// keep everything inside the box.

import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { formatCheckWIB, formatRelative } from "./format";
import { widgetId, widgetSize } from "./spaceTarget";

function MiniBar({ pct, color }: { pct: number | null; color: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--track)]">
      {pct != null && (
        <div
          className="h-full rounded-full"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      )}
    </div>
  );
}

function MiniMeter({
  label,
  pct,
  color,
}: {
  label: string;
  pct: number | null;
  color: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-[var(--dim)]">{label}</span>
        <span>{pct ?? "—"}%</span>
      </div>
      <div className="mt-1">
        <MiniBar pct={pct} color={color} />
      </div>
    </div>
  );
}

export function Widget() {
  const status = useQuery({
    queryKey: ["status"],
    queryFn: () => api.getStatus({ historyLimit: 10 }),
  });
  const latestOk =
    status.data?.history.find((c) => c.status === "ok") ?? null;
  const size = widgetSize ?? "small";
  const medium = size === "medium";
  const large = size === "large";

  const head = (
    <>
      <p className="text-[11px] font-medium tracking-wide text-[var(--accent-ink)] uppercase">
        Gemini · mingguan
      </p>
      {status.isPending ? (
        <p className="mt-1 text-sm text-[var(--dim)]">Memuat…</p>
      ) : latestOk ? (
        <>
          <p
            className={`font-display mt-0.5 leading-none ${
              medium ? "text-4xl" : "text-5xl"
            }`}
          >
            {latestOk.geminiWeeklyRemaining ?? "—"}
            <span className="text-2xl">%</span>
          </p>
          <div className="mt-2">
            <MiniBar
              pct={latestOk.geminiWeeklyRemaining}
              color="var(--accent)"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--dim)]">
            Dicek {formatRelative(latestOk.checkedAt)} ·{" "}
            {formatCheckWIB(latestOk.checkedAt)}
          </p>
        </>
      ) : (
        <p className="mt-1 text-sm text-[var(--dim)]">
          Belum ada hasil cek kuota.
        </p>
      )}
    </>
  );

  const meters = latestOk ? (
    <div className="space-y-2">
      <MiniMeter
        label="Gemini 5 jam"
        pct={latestOk.geminiFiveHourRemaining}
        color="var(--accent)"
      />
      <MiniMeter
        label="Claude/GPT mingguan"
        pct={latestOk.altWeeklyRemaining}
        color="var(--accent2)"
      />
      {large && (
        <MiniMeter
          label="Claude/GPT 5 jam"
          pct={latestOk.altFiveHourRemaining}
          color="var(--accent2)"
        />
      )}
    </div>
  ) : null;

  if (medium) {
    return (
      <div
        className="flex h-screen w-screen items-center gap-4 overflow-hidden p-3 text-[var(--text)]"
        data-widget={widgetId ?? "default"}
        data-widget-size={size}
      >
        <div className="w-[46%] shrink-0">{head}</div>
        <div className="min-w-0 flex-1">{meters}</div>
      </div>
    );
  }

  return (
    <div
      className="flex h-screen w-screen flex-col justify-center overflow-hidden p-3 text-[var(--text)]"
      data-widget={widgetId ?? "default"}
      data-widget-size={size}
    >
      {head}
      {large && meters && <div className="mt-3">{meters}</div>}
      {large && latestOk?.model && (
        <p className="mt-3 text-xs text-[var(--dim)]">
          {latestOk.model}
          {latestOk.skillCount != null
            ? ` · ${latestOk.skillCount} skill`
            : ""}
        </p>
      )}
    </div>
  );
}
