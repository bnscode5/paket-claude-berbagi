import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, setFailureNoticeText } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../server/src/actions";

setFailureNoticeText((_error, message) => `Gagal menyimpan: ${message}`);

const FIELDS = actionFields<typeof Actions>();

type Board = ApiResponse<typeof api, "listBoard">;
type Clip = Board["clips"][number];
type ClipFormat = Clip["format"];
type Analysis = Board["analyses"][number];
type Suggestion = Analysis["suggestions"][number];

const FORMAT_FALLBACK: Array<{ id: ClipFormat; label: string }> = [
  { id: "vertikal", label: "Vertikal 9:16 — Shorts/TikTok" },
  { id: "persegi", label: "Persegi 1:1 — feed" },
  { id: "asli", label: "Rasio asli video" },
];

// Client-side mirror of the server's time parsing, used only for the
// live "durasi potongan" hint — the server re-validates on save.
function parseClock(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  const parts = t.split(":").map((p) => p.trim());
  if (parts.length < 2 || parts.length > 3) return null;
  if (!parts.every((p) => /^\d+$/.test(p))) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.length === 2) {
    const m = nums[0] ?? 0;
    const s = nums[1] ?? 0;
    return s >= 60 ? null : m * 60 + s;
  }
  const h = nums[0] ?? 0;
  const m = nums[1] ?? 0;
  const s = nums[2] ?? 0;
  return m >= 60 || s >= 60 ? null : h * 3600 + m * 60 + s;
}

function formatClock(totalSec: number): string {
  const total = Math.max(0, Math.round(totalSec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function formatBytes(bytes: number | null): string | null {
  if (bytes == null) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatusChip({ status }: { status: Clip["status"] }) {
  const map: Record<Clip["status"], { label: string; cls: string }> = {
    berjalan: {
      label: "Sedang dipotong",
      cls: "bg-[var(--accent-2-soft)] text-[var(--accent-2-strong)]",
    },
    antre: {
      label: "Di antrean",
      cls: "bg-[var(--surface-alt)] text-[var(--dim)]",
    },
    selesai: {
      label: "Selesai",
      cls: "bg-[color-mix(in_srgb,var(--success)_15%,transparent)] text-[var(--success)]",
    },
    gagal: {
      label: "Gagal",
      cls: "bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-[var(--danger)]",
    },
  };
  const s = map[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${s.cls}`}
    >
      {s.label}
    </span>
  );
}

function StepHeading({
  n,
  title,
  accent,
}: {
  n: number;
  title: string;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-lg font-black text-white">
        {n}
      </span>
      <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)]">
        {title}{" "}
        <span className="font-[family-name:var(--font-serif)] font-medium italic text-[var(--accent-strong)]">
          {accent}
        </span>
      </h2>
    </div>
  );
}

function ClipCard({
  clip,
  previewUrl,
  onNotice,
}: {
  clip: Clip;
  previewUrl: string | null;
  onNotice: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["clipper-board"] });

  const run = useMutation({
    mutationFn: async () => await api.runClip({ id: clip.id }),
    onSuccess: invalidate,
    onError: (e) => onNotice(e.message),
  });
  const fetchInfo = useMutation({
    mutationFn: async () => await api.fetchVideoInfo({ id: clip.id }),
    onSuccess: invalidate,
    onError: (e) => onNotice(e.message),
  });
  const setStatus = useMutation({
    mutationFn: async (status: "antre" | "gagal") =>
      await api.setClipStatus({ id: clip.id, status }),
    onSuccess: invalidate,
    onError: (e) => onNotice(e.message),
  });
  const del = useMutation({
    mutationFn: async () => await api.deleteClip({ id: clip.id }),
    onSuccess: invalidate,
    onError: (e) => onNotice(e.message),
  });

  const displayTitle =
    clip.title.trim() ||
    clip.video_title ||
    `Klip #${clip.id}`;
  const segLen = clip.end_sec - clip.start_sec;
  const sizeLabel = formatBytes(clip.size_bytes);
  const canPlay =
    clip.status === "selesai" && previewUrl && clip.output_rel_path;

  return (
    <article className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
      <div className="flex flex-col gap-0 sm:flex-row">
        {clip.poster_url ? (
          <img
            src={clip.poster_url}
            alt={`Cuplikan gambar klip ${displayTitle}`}
            className="max-h-56 w-full object-cover sm:max-h-none sm:w-48 sm:shrink-0"
          />
        ) : null}
        <div className="min-w-0 flex-1 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="min-w-0 text-lg font-extrabold leading-snug tracking-tight text-[var(--text)]">
              {displayTitle}
            </h3>
            <StatusChip status={clip.status} />
          </div>

          <p className="mt-1 text-sm text-[var(--dim)]">
            Potongan{" "}
            <span className="font-[family-name:var(--font-mono)] font-semibold text-[var(--text)]">
              {clip.start_text} – {clip.end_text}
            </span>{" "}
            ({formatClock(segLen)}) ·{" "}
            {FORMAT_FALLBACK.find((f) => f.id === clip.format)?.label ??
              clip.format}{" "}
            · dibuat {formatWhen(clip.created_at)}
          </p>

          {clip.note ? (
            <p className="mt-1 text-sm text-[var(--dim)]">
              Catatan: {clip.note}
            </p>
          ) : null}

          {/* Source video info */}
          {clip.info_state === "ada" ? (
            <p className="mt-2 text-sm text-[var(--text)]">
              Video sumber:{" "}
              <span className="font-semibold">{clip.video_title}</span>
              {clip.video_uploader ? (
                <span className="text-[var(--dim)]">
                  {" "}
                  · {clip.video_uploader}
                </span>
              ) : null}
              {clip.video_duration_sec != null ? (
                <span className="text-[var(--dim)]">
                  {" "}
                  · durasi total {formatClock(clip.video_duration_sec)}
                </span>
              ) : null}
            </p>
          ) : clip.info_state === "mengambil" ? (
            <p className="mt-2 text-sm text-[var(--dim)]">
              Sedang mengambil info video sumber…
            </p>
          ) : clip.info_state === "gagal" ? (
            <p className="mt-2 text-sm text-[var(--danger)]">
              Info video gagal diambil
              {clip.info_note ? `: ${clip.info_note}` : "."}
            </p>
          ) : null}

          <p className="mt-1 text-sm">
            <a
              href={clip.url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[var(--accent-2-strong)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-2"
            >
              Buka video sumber di YouTube
            </a>
          </p>

          {clip.status === "berjalan" ? (
            <div
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--surface-alt)]"
              role="progressbar"
              aria-label="Klip sedang dipotong"
            >
              <div className="progress-bar-indeterminate h-full w-1/3 rounded-full bg-[var(--accent-2)]" />
            </div>
          ) : null}

          {clip.result ? (
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text)]">
              {clip.result}
            </p>
          ) : null}

          {clip.status === "selesai" ? (
            <p className="mt-2 text-sm text-[var(--dim)]">
              Hasil:{" "}
              {clip.duration_sec != null
                ? `${formatClock(clip.duration_sec)}`
                : "—"}
              {clip.width && clip.height
                ? ` · ${clip.width}×${clip.height}`
                : ""}
              {sizeLabel ? ` · ${sizeLabel}` : ""}
              {clip.output_path ? (
                <>
                  {" "}
                  · berkas:{" "}
                  <span className="font-[family-name:var(--font-mono)] text-xs">
                    {clip.output_path}
                  </span>
                </>
              ) : null}
            </p>
          ) : null}

          {canPlay ? (
            <video
              className="mt-3 w-full rounded-xl bg-black"
              controls
              preload="none"
              poster={clip.poster_url ?? undefined}
              src={`${previewUrl}/${clip.output_rel_path}`}
              aria-label={`Putar klip ${displayTitle}`}
            />
          ) : clip.status === "selesai" ? (
            <p className="mt-3 text-sm text-[var(--dim)]">
              Untuk memutar atau mengunduh klipnya di sini, nyalakan dulu
              server pratinjau di panel perkakas di atas.
            </p>
          ) : null}

          {/* Actions */}
          <div className="mt-4 flex flex-wrap gap-2">
            {clip.status !== "berjalan" ? (
              <button
                type="button"
                onClick={() => run.mutate()}
                disabled={run.isPending}
                className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {clip.status === "antre"
                  ? "Potong sekarang"
                  : "Potong ulang"}
              </button>
            ) : null}
            {clip.info_state === "belum" || clip.info_state === "gagal" ? (
              <button
                type="button"
                onClick={() => fetchInfo.mutate()}
                disabled={fetchInfo.isPending}
                className="rounded-full bg-[var(--accent-2-soft)] px-4 py-2 text-sm font-bold text-[var(--accent-2-strong)] disabled:opacity-50"
              >
                Ambil info video
              </button>
            ) : null}
            {clip.status === "antre" ? (
              <button
                type="button"
                onClick={() => setStatus.mutate("gagal")}
                disabled={setStatus.isPending}
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--dim)] disabled:opacity-50"
              >
                Batalkan
              </button>
            ) : null}
            {clip.status === "gagal" ? (
              <button
                type="button"
                onClick={() => setStatus.mutate("antre")}
                disabled={setStatus.isPending}
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--dim)] disabled:opacity-50"
              >
                Kembalikan ke antrean
              </button>
            ) : null}
            {confirmDelete ? (
              <>
                <button
                  type="button"
                  onClick={() => del.mutate()}
                  disabled={del.isPending}
                  className="rounded-full bg-[var(--danger)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                >
                  Ya, hapus catatan ini
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--dim)]"
                >
                  Tidak jadi
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--dim)]"
              >
                Hapus
              </button>
            )}
          </div>
          {confirmDelete ? (
            <p className="mt-2 text-xs text-[var(--dim)]">
              Yang dihapus hanya catatan klip ini di papan. Berkas MP4-nya
              tetap tersimpan di folder klip di komputermu.
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function AnalysisStatusChip({ status }: { status: Analysis["status"] }) {
  const map: Record<Analysis["status"], { label: string; cls: string }> = {
    menganalisis: {
      label: "Sedang dianalisis",
      cls: "bg-[var(--accent-2-soft)] text-[var(--accent-2-strong)]",
    },
    menunggu: {
      label: "Menunggu giliran",
      cls: "bg-[var(--surface-alt)] text-[var(--dim)]",
    },
    menunggu_persetujuan: {
      label: "Menunggu persetujuanmu",
      cls: "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
    },
    selesai: {
      label: "Selesai",
      cls: "bg-[color-mix(in_srgb,var(--success)_15%,transparent)] text-[var(--success)]",
    },
    gagal: {
      label: "Gagal",
      cls: "bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-[var(--danger)]",
    },
  };
  const s = map[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${s.cls}`}
    >
      {s.label}
    </span>
  );
}

function SuggestionRow({
  suggestion,
  onNotice,
}: {
  suggestion: Suggestion;
  onNotice: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["clipper-board"] });
  const approve = useMutation({
    mutationFn: async () => await api.approveSuggestion({ id: suggestion.id }),
    onSuccess: invalidate,
    onError: (e) => onNotice(e.message),
  });
  const reject = useMutation({
    mutationFn: async () => await api.rejectSuggestion({ id: suggestion.id }),
    onSuccess: invalidate,
    onError: (e) => onNotice(e.message),
  });
  const len = suggestion.end_sec - suggestion.start_sec;
  return (
    <li className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-bold leading-snug text-[var(--text)]">
          {suggestion.title}
        </p>
        {suggestion.score != null ? (
          <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--accent)] px-2.5 py-1 text-xs font-black text-white">
            Skor {suggestion.score}
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Potongan{" "}
        <span className="font-[family-name:var(--font-mono)] font-semibold text-[var(--text)]">
          {suggestion.start_text} – {suggestion.end_text}
        </span>{" "}
        ({formatClock(len)})
      </p>
      {suggestion.reason ? (
        <p className="mt-1 text-sm leading-relaxed text-[var(--text)]">
          {suggestion.reason}
        </p>
      ) : null}
      {suggestion.status === "menunggu" ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => approve.mutate()}
            disabled={approve.isPending || reject.isPending}
            className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          >
            Setujui &amp; potong
          </button>
          <button
            type="button"
            onClick={() => reject.mutate()}
            disabled={approve.isPending || reject.isPending}
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--dim)] disabled:opacity-50"
          >
            Tolak
          </button>
        </div>
      ) : suggestion.status === "dibuat" ? (
        <p className="mt-2 text-sm font-semibold text-[var(--success)]">
          Sudah disetujui — klipnya ada di papan hasil di bawah
          {suggestion.clip_id != null ? ` (klip #${suggestion.clip_id})` : ""}.
        </p>
      ) : suggestion.status === "ditolak" ? (
        <p className="mt-2 text-sm font-semibold text-[var(--dim)]">
          Ditolak — bagian ini tidak dipotong.
        </p>
      ) : (
        <p className="mt-2 text-sm font-semibold text-[var(--dim)]">
          Sedang dibuatkan klip…
        </p>
      )}
    </li>
  );
}

function AnalysisCard({
  analysis,
  onNotice,
}: {
  analysis: Analysis;
  onNotice: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["clipper-board"] });
  const approveAll = useMutation({
    mutationFn: async () =>
      await api.approveAllSuggestions({ analysisId: analysis.id }),
    onSuccess: invalidate,
    onError: (e) => onNotice(e.message),
  });
  const rerun = useMutation({
    mutationFn: async () => await api.runAnalysis({ id: analysis.id }),
    onSuccess: invalidate,
    onError: (e) => onNotice(e.message),
  });
  const del = useMutation({
    mutationFn: async () => await api.deleteAnalysis({ id: analysis.id }),
    onSuccess: invalidate,
    onError: (e) => onNotice(e.message),
  });
  const pendingCount = analysis.suggestions.filter(
    (s) => s.status === "menunggu",
  ).length;
  const displayTitle =
    analysis.video_title || `Analisis #${analysis.id}`;
  return (
    <article className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 text-lg font-extrabold leading-snug tracking-tight text-[var(--text)]">
          {displayTitle}
        </h3>
        <AnalysisStatusChip status={analysis.status} />
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">
        {analysis.video_uploader ? <>{analysis.video_uploader} · </> : null}
        {analysis.video_duration_sec != null ? (
          <>durasi total {formatClock(analysis.video_duration_sec)} · </>
        ) : null}
        diminta maks. {analysis.max_clips} usulan ·{" "}
        {FORMAT_FALLBACK.find((f) => f.id === analysis.format)?.label ??
          analysis.format}{" "}
        · dibuat {formatWhen(analysis.created_at)}
      </p>
      {analysis.note ? (
        <p className="mt-1 text-sm text-[var(--dim)]">
          Yang dicari: {analysis.note}
        </p>
      ) : null}
      <p className="mt-1 text-sm">
        <a
          href={analysis.url}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-[var(--accent-2-strong)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-2"
        >
          Buka video sumber di YouTube
        </a>
      </p>

      {analysis.status === "menganalisis" ? (
        <>
          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--surface-alt)]"
            role="progressbar"
            aria-label="Video sedang dianalisis"
          >
            <div className="progress-bar-indeterminate h-full w-1/3 rounded-full bg-[var(--accent-2)]" />
          </div>
          <p className="mt-2 text-sm text-[var(--dim)]">
            AI sedang membaca transkrip video ini dan memilih bagian yang
            paling menarik. Ini bisa makan waktu beberapa menit untuk video
            panjang.
          </p>
        </>
      ) : null}

      {analysis.transcript_source ? (
        <p className="mt-2 text-sm text-[var(--dim)]">
          Transkrip dari: {analysis.transcript_source}
        </p>
      ) : null}
      {analysis.summary ? (
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text)]">
          {analysis.summary}
        </p>
      ) : null}

      {analysis.suggestions.length > 0 ? (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-extrabold uppercase tracking-wide text-[var(--dim)]">
              Usulan bagian menarik ({analysis.suggestions.length})
            </h4>
            {pendingCount > 1 ? (
              <button
                type="button"
                onClick={() => approveAll.mutate()}
                disabled={approveAll.isPending}
                className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                Setujui semua ({pendingCount})
              </button>
            ) : null}
          </div>
          <ul className="mt-3 space-y-3">
            {analysis.suggestions.map((s) => (
              <SuggestionRow key={s.id} suggestion={s} onNotice={onNotice} />
            ))}
          </ul>
        </>
      ) : analysis.status === "menunggu_persetujuan" ? (
        <p className="mt-3 text-sm text-[var(--dim)]">
          Analisis selesai, tetapi AI tidak menemukan bagian yang cukup
          menarik untuk dijadikan klip dari video ini.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {analysis.status === "gagal" ||
        analysis.status === "menunggu_persetujuan" ||
        analysis.status === "selesai" ? (
          <button
            type="button"
            onClick={() => rerun.mutate()}
            disabled={rerun.isPending}
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--dim)] disabled:opacity-50"
          >
            Analisis ulang
          </button>
        ) : null}
        {confirmDelete ? (
          <>
            <button
              type="button"
              onClick={() => del.mutate()}
              disabled={del.isPending}
              className="rounded-full bg-[var(--danger)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              Ya, hapus analisis ini
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--dim)]"
            >
              Tidak jadi
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--dim)]"
          >
            Hapus
          </button>
        )}
      </div>
      {confirmDelete ? (
        <p className="mt-2 text-xs text-[var(--dim)]">
          Analisis dan semua usulannya dihapus dari papan. Klip yang sudah
          terlanjur dibuat dari usulan yang disetujui tidak ikut terhapus.
        </p>
      ) : null}
    </article>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);

  const board = useQuery({
    queryKey: ["clipper-board"],
    queryFn: () => api.listBoard({ activityLimit: 30 }),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return 15000;
      const busy =
        data.clips.some(
          (c) => c.status === "berjalan" || c.info_state === "mengambil",
        ) ||
        data.analyses.some(
          (a) => a.status === "menganalisis" || a.status === "menunggu",
        ) ||
        data.settings.tools_state === "memeriksa" ||
        data.settings.preview_state === "menyala" ||
        data.settings.preview_state === "menghentikan";
      return busy ? 4000 : 15000;
    },
  });

  // Form state (in-flight input only; saved data renders from the query).
  const [url, setUrl] = useState("");
  const [clipTitle, setClipTitle] = useState("");
  const [note, setNote] = useState("");
  const [startText, setStartText] = useState("");
  const [endText, setEndText] = useState("");
  const [format, setFormat] = useState<ClipFormat>("vertikal");
  const [formError, setFormError] = useState<string | null>(null);

  // Console mode: manual segment picking, or automatic AI highlights.
  const [mode, setMode] = useState<"manual" | "otomatis">("manual");
  const [autoUrl, setAutoUrl] = useState("");
  const [autoNote, setAutoNote] = useState("");
  const [autoCount, setAutoCount] = useState(5);
  const [autoFormat, setAutoFormat] = useState<ClipFormat>("vertikal");
  const [autoError, setAutoError] = useState<string | null>(null);

  const createAnalysis = useMutation({
    mutationFn: async () =>
      await api.createAnalysis({
        url: autoUrl.trim(),
        note: autoNote.trim(),
        maxClips: autoCount,
        format: autoFormat,
      }),
    onSuccess: () => {
      setAutoError(null);
      setAutoUrl("");
      setAutoNote("");
      queryClient.invalidateQueries({ queryKey: ["clipper-board"] });
    },
    onError: (e) => setAutoError(e.message),
  });

  function submitAnalysis() {
    setAutoError(null);
    if (!autoUrl.trim()) {
      setAutoError("Tempel dulu tautan YouTube-nya.");
      return;
    }
    createAnalysis.mutate();
  }

  const create = useMutation({
    mutationFn: async (runNow: boolean) =>
      await api.createClip({
        url: url.trim(),
        title: clipTitle.trim(),
        note: note.trim(),
        startText: startText.trim(),
        endText: endText.trim(),
        format,
        runNow,
      }),
    onSuccess: () => {
      setFormError(null);
      setUrl("");
      setClipTitle("");
      setNote("");
      setStartText("");
      setEndText("");
      queryClient.invalidateQueries({ queryKey: ["clipper-board"] });
    },
    onError: (e) => setFormError(e.message),
  });

  const checkTools = useMutation({
    mutationFn: async () => await api.checkTools({}),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["clipper-board"] }),
    onError: (e) => setNotice(e.message),
  });
  const startPreview = useMutation({
    mutationFn: async () => await api.startPreview({}),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["clipper-board"] }),
    onError: (e) => setNotice(e.message),
  });
  const stopPreview = useMutation({
    mutationFn: async () => await api.stopPreview({}),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["clipper-board"] }),
    onError: (e) => setNotice(e.message),
  });

  const segStart = parseClock(startText);
  const segEnd = parseClock(endText);
  const segHint = useMemo(() => {
    if (segStart == null || segEnd == null) return null;
    if (segEnd <= segStart) return "Waktu selesai harus sesudah waktu mulai.";
    return `Durasi potongan: ${formatClock(segEnd - segStart)}`;
  }, [segStart, segEnd]);

  function submit(runNow: boolean) {
    setFormError(null);
    if (!url.trim()) {
      setFormError("Tempel dulu tautan YouTube-nya di langkah 1.");
      return;
    }
    if (segStart == null) {
      setFormError(
        "Waktu mulai belum terbaca. Tulis seperti 1:30 (menit:detik) atau 90 (detik).",
      );
      return;
    }
    if (segEnd == null) {
      setFormError(
        "Waktu selesai belum terbaca. Tulis seperti 2:15 (menit:detik) atau 135 (detik).",
      );
      return;
    }
    if (segEnd <= segStart) {
      setFormError("Waktu selesai harus sesudah waktu mulai.");
      return;
    }
    create.mutate(runNow);
  }

  const data = board.data;
  const settings = data?.settings;
  const formats = data?.formats ?? FORMAT_FALLBACK;
  const running = data?.clips.filter((c) => c.status === "berjalan") ?? [];
  const queued = data?.clips.filter((c) => c.status === "antre") ?? [];
  const history =
    data?.clips.filter(
      (c) => c.status === "selesai" || c.status === "gagal",
    ) ?? [];
  const previewUrl =
    settings?.preview_state === "jalan" ? settings.preview_url : null;

  return (
    <div className="dot-bg min-h-screen bg-[var(--bg)] font-[family-name:var(--font-sans)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-6">
        {/* Status strip: toolchain + preview server */}
        <section
          aria-label="Keadaan perkakas klip"
          className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] sm:p-5"
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <span className="font-extrabold tracking-tight text-[var(--text)]">
              Perkakas klip
            </span>
            {settings ? (
              <>
                <span className="text-[var(--dim)]">
                  Pengunduh (yt-dlp):{" "}
                  <span className="font-semibold text-[var(--text)]">
                    {settings.ytdlp_version ?? "belum diperiksa"}
                  </span>
                </span>
                <span className="text-[var(--dim)]">
                  Pemotong (ffmpeg):{" "}
                  <span className="font-semibold text-[var(--text)]">
                    {settings.ffmpeg_version ?? "belum diperiksa"}
                  </span>
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${
                    settings.tools_state === "siap"
                      ? "bg-[color-mix(in_srgb,var(--success)_15%,transparent)] text-[var(--success)]"
                      : settings.tools_state === "memeriksa"
                        ? "bg-[var(--accent-2-soft)] text-[var(--accent-2-strong)]"
                        : settings.tools_state === "bermasalah"
                          ? "bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-[var(--danger)]"
                          : "bg-[var(--surface-alt)] text-[var(--dim)]"
                  }`}
                >
                  {settings.tools_state === "siap"
                    ? "Semua siap"
                    : settings.tools_state === "memeriksa"
                      ? "Sedang diperiksa…"
                      : settings.tools_state === "bermasalah"
                        ? "Ada masalah"
                        : "Belum diperiksa"}
                </span>
              </>
            ) : (
              <span className="text-[var(--dim)]">Memuat…</span>
            )}
            <button
              type="button"
              onClick={() => checkTools.mutate()}
              disabled={checkTools.isPending || settings?.tools_state === "memeriksa"}
              className="ml-auto rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--text)] disabled:opacity-50"
            >
              Periksa alat
            </button>
          </div>
          {settings?.skills_note ? (
            <p className="mt-2 text-sm text-[var(--dim)]">
              Skill FFmpeg: {settings.skills_note}
            </p>
          ) : null}
          {settings?.tools_note ? (
            <p className="mt-1 text-sm text-[var(--dim)]">
              {settings.tools_note}
              {settings.tools_checked_at
                ? ` (diperiksa ${formatWhen(settings.tools_checked_at)})`
                : ""}
            </p>
          ) : null}
          <p className="mt-2 text-sm text-[var(--dim)]">
            Cara ambil:{" "}
            <span className="font-semibold text-[var(--text)]">
              jalur TV + web_embedded (sampai 1080p) + unduh per
              bagian
            </span>{" "}
            (tanpa unduh utuh, tanpa login)
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--border)] pt-3 text-sm">
            <span className="text-[var(--dim)]">
              Server pratinjau:{" "}
              <span className="font-semibold text-[var(--text)]">
                {settings?.preview_state === "jalan"
                  ? `menyala di ${settings.preview_url ?? ""}`
                  : settings?.preview_state === "menyala"
                    ? "sedang dinyalakan…"
                    : settings?.preview_state === "menghentikan"
                      ? "sedang dimatikan…"
                      : settings?.preview_state === "gagal"
                        ? "bermasalah"
                        : "mati"}
              </span>
            </span>
            {settings?.preview_state === "jalan" ? (
              <button
                type="button"
                onClick={() => stopPreview.mutate()}
                disabled={stopPreview.isPending}
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--text)] disabled:opacity-50"
              >
                Matikan server pratinjau
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startPreview.mutate()}
                disabled={
                  startPreview.isPending ||
                  settings?.preview_state === "menyala" ||
                  settings?.preview_state === "menghentikan"
                }
                className="rounded-full bg-[var(--accent-2-soft)] px-4 py-2 text-sm font-bold text-[var(--accent-2-strong)] disabled:opacity-50"
              >
                Nyalakan server pratinjau
              </button>
            )}
            {settings?.preview_note ? (
              <span className="text-[var(--dim)]">{settings.preview_note}</span>
            ) : null}
          </div>
        </section>

        {notice ? (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] px-4 py-3 text-sm font-semibold text-[var(--danger)]"
          >
            {notice}{" "}
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="ml-2 underline"
            >
              Tutup
            </button>
          </p>
        ) : null}

        {/* Console: steps 1 + 2 */}
        <section className="mt-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] sm:p-6">
          <div
            className="mb-6 flex rounded-full bg-[var(--surface-alt)] p-1"
            role="group"
            aria-label="Pilih cara membuat klip"
          >
            <button
              type="button"
              aria-pressed={mode === "manual"}
              onClick={() => setMode("manual")}
              className={`flex-1 rounded-full px-4 py-2.5 text-sm font-extrabold ${
                mode === "manual"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--dim)]"
              }`}
            >
              Potong manual
            </button>
            <button
              type="button"
              aria-pressed={mode === "otomatis"}
              onClick={() => setMode("otomatis")}
              className={`flex-1 rounded-full px-4 py-2.5 text-sm font-extrabold ${
                mode === "otomatis"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--dim)]"
              }`}
            >
              Otomatis — AI pilih bagian menarik
            </button>
          </div>

          {mode === "manual" ? (
            <>
          <StepHeading n={1} title="Tempel tautan" accent="YouTube-nya" />
          <div className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="clip-url"
                className="text-sm font-bold text-[var(--text)]"
              >
                Tautan video YouTube
              </label>
              <input
                id="clip-url"
                {...FIELDS.createClip.url}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=…"
                inputMode="url"
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--dim)]"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="clip-title"
                  className="text-sm font-bold text-[var(--text)]"
                >
                  Judul klip <span className="font-medium text-[var(--dim)]">(boleh kosong)</span>
                </label>
                <input
                  id="clip-title"
                  {...FIELDS.createClip.title}
                  value={clipTitle}
                  onChange={(e) => setClipTitle(e.target.value)}
                  placeholder="Mis. Bagian penjelasan rumus"
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--dim)]"
                />
              </div>
              <div>
                <label
                  htmlFor="clip-note"
                  className="text-sm font-bold text-[var(--text)]"
                >
                  Catatan <span className="font-medium text-[var(--dim)]">(boleh kosong)</span>
                </label>
                <input
                  id="clip-note"
                  {...FIELDS.createClip.note}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Mis. Untuk Shorts besok pagi"
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--dim)]"
                />
              </div>
            </div>
          </div>

          <div className="mt-8">
            <StepHeading n={2} title="Tentukan" accent="potongannya" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="clip-start"
                  className="text-sm font-bold text-[var(--text)]"
                >
                  Mulai pada
                </label>
                <input
                  id="clip-start"
                  {...FIELDS.createClip.startText}
                  value={startText}
                  onChange={(e) => setStartText(e.target.value)}
                  placeholder="1:30"
                  inputMode="text"
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 font-[family-name:var(--font-mono)] text-base text-[var(--text)] placeholder:text-[var(--dim)]"
                />
                <p className="mt-1 text-xs text-[var(--dim)]">
                  Tulis menit:detik (1:30) atau detik saja (90).
                </p>
              </div>
              <div>
                <label
                  htmlFor="clip-end"
                  className="text-sm font-bold text-[var(--text)]"
                >
                  Selesai pada
                </label>
                <input
                  id="clip-end"
                  {...FIELDS.createClip.endText}
                  value={endText}
                  onChange={(e) => setEndText(e.target.value)}
                  placeholder="2:15"
                  inputMode="text"
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 font-[family-name:var(--font-mono)] text-base text-[var(--text)] placeholder:text-[var(--dim)]"
                />
                {segHint ? (
                  <p className="mt-1 text-xs font-semibold text-[var(--accent-2-strong)]">
                    {segHint}
                  </p>
                ) : null}
              </div>
            </div>

            <fieldset className="mt-4">
              <legend className="text-sm font-bold text-[var(--text)]">
                Bentuk hasil klip
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {formats.map((f) => {
                  const id = f.id as ClipFormat;
                  const active = format === id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFormat(id)}
                      className={`rounded-full px-4 py-2 text-sm font-bold ${
                        active
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--surface-alt)] text-[var(--dim)]"
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {formError ? (
              <p
                role="alert"
                className="mt-4 rounded-xl bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] px-4 py-3 text-sm font-semibold text-[var(--danger)]"
              >
                {formError}
              </p>
            ) : null}

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => submit(true)}
                disabled={create.isPending}
                className="flex-1 rounded-full bg-[var(--accent)] px-6 py-3 text-base font-extrabold text-white disabled:opacity-50"
              >
                Potong sekarang
              </button>
              <button
                type="button"
                onClick={() => submit(false)}
                disabled={create.isPending}
                className="flex-1 rounded-full border-2 border-[var(--accent)] px-6 py-3 text-base font-extrabold text-[var(--accent-strong)] disabled:opacity-50"
              >
                Simpan di antrean
              </button>
            </div>
            <p className="mt-3 text-sm text-[var(--dim)]">
              Klip dipotong di komputer ini: bagian videonya diunduh dengan
              yt-dlp, lalu dipotong dan dibentuk dengan ffmpeg. Hasilnya
              tersimpan di folder{" "}
              <span className="font-[family-name:var(--font-mono)] text-xs">
                {settings?.clips_root ?? "~/workspace/clips"}
              </span>
              .
            </p>
          </div>
            </>
          ) : (
            <>
              <StepHeading n={1} title="Tempel tautan" accent="YouTube-nya" />
              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="auto-url"
                    className="text-sm font-bold text-[var(--text)]"
                  >
                    Tautan video YouTube
                  </label>
                  <input
                    id="auto-url"
                    {...FIELDS.createAnalysis.url}
                    value={autoUrl}
                    onChange={(e) => setAutoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=…"
                    inputMode="url"
                    className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--dim)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="auto-note"
                    className="text-sm font-bold text-[var(--text)]"
                  >
                    Bagian seperti apa yang dicari{" "}
                    <span className="font-medium text-[var(--dim)]">
                      (boleh kosong)
                    </span>
                  </label>
                  <input
                    id="auto-note"
                    {...FIELDS.createAnalysis.note}
                    value={autoNote}
                    onChange={(e) => setAutoNote(e.target.value)}
                    placeholder="Mis. Bagian yang lucu dan penjelasan rumusnya"
                    className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--dim)]"
                  />
                </div>
              </div>

              <div className="mt-8">
                <StepHeading n={2} title="AI yang" accent="memilih" />
                <fieldset className="mt-4">
                  <legend className="text-sm font-bold text-[var(--text)]">
                    Berapa banyak usulan klip
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[3, 5, 8].map((n) => {
                      const active = autoCount === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setAutoCount(n)}
                          className={`rounded-full px-4 py-2 text-sm font-bold ${
                            active
                              ? "bg-[var(--accent)] text-white"
                              : "bg-[var(--surface-alt)] text-[var(--dim)]"
                          }`}
                        >
                          {n} usulan
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset className="mt-4">
                  <legend className="text-sm font-bold text-[var(--text)]">
                    Bentuk hasil klip (bila usulan disetujui)
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {formats.map((f) => {
                      const id = f.id as ClipFormat;
                      const active = autoFormat === id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setAutoFormat(id)}
                          className={`rounded-full px-4 py-2 text-sm font-bold ${
                            active
                              ? "bg-[var(--accent)] text-white"
                              : "bg-[var(--surface-alt)] text-[var(--dim)]"
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {autoError ? (
                  <p
                    role="alert"
                    className="mt-4 rounded-xl bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] px-4 py-3 text-sm font-semibold text-[var(--danger)]"
                  >
                    {autoError}
                  </p>
                ) : null}

                <button
                  type="button"
                  onClick={submitAnalysis}
                  disabled={createAnalysis.isPending}
                  className="mt-5 w-full rounded-full bg-[var(--accent)] px-6 py-3 text-base font-extrabold text-white disabled:opacity-50"
                >
                  Analisis video ini
                </button>
                <p className="mt-3 text-sm text-[var(--dim)]">
                  AI akan membaca transkrip video ini (dari subtitle YouTube,
                  atau ditranskrip dengan Whisper bila tidak ada subtitle),
                  lalu mengusulkan bagian-bagian paling menarik lengkap
                  dengan alasannya. Belum ada yang dipotong — setiap usulan
                  menunggu persetujuanmu dulu di langkah 3.
                </p>
              </div>
            </>
          )}
        </section>

        {/* Step 3: results board */}
        <section className="mt-8">
          <StepHeading n={3} title="Lihat" accent="hasilnya" />

          {board.isPending ? (
            <p className="mt-4 text-sm text-[var(--dim)]">Memuat papan klip…</p>
          ) : board.isError ? (
            <p className="mt-4 text-sm text-[var(--danger)]">
              Papan klip gagal dimuat.{" "}
              <button
                type="button"
                onClick={() => board.refetch()}
                className="font-bold underline"
              >
                Coba lagi
              </button>
            </p>
          ) : (
            <>
              {data && data.analyses.length > 0 ? (
                <div className="mt-4 space-y-4">
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-[var(--dim)]">
                    Analisis otomatis &amp; usulan AI
                  </h3>
                  {data.analyses.map((a) => (
                    <AnalysisCard
                      key={a.id}
                      analysis={a}
                      onNotice={setNotice}
                    />
                  ))}
                </div>
              ) : null}

              {running.length > 0 ? (
                <div className="mt-4 space-y-4">
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-[var(--dim)]">
                    Sedang dipotong
                  </h3>
                  {running.map((c) => (
                    <ClipCard
                      key={c.id}
                      clip={c}
                      previewUrl={previewUrl}
                      onNotice={setNotice}
                    />
                  ))}
                </div>
              ) : null}

              {queued.length > 0 ? (
                <div className="mt-6 space-y-4">
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-[var(--dim)]">
                    Menunggu giliran
                  </h3>
                  {queued.map((c) => (
                    <ClipCard
                      key={c.id}
                      clip={c}
                      previewUrl={previewUrl}
                      onNotice={setNotice}
                    />
                  ))}
                </div>
              ) : null}

              {history.length > 0 ? (
                <div className="mt-6 space-y-4">
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-[var(--dim)]">
                    Riwayat klip
                  </h3>
                  {history.map((c) => (
                    <ClipCard
                      key={c.id}
                      clip={c}
                      previewUrl={previewUrl}
                      onNotice={setNotice}
                    />
                  ))}
                </div>
              ) : null}

              {data && data.clips.length === 0 && data.analyses.length === 0 ? (
                <div className="mt-4 rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center">
                  <p className="text-base font-bold text-[var(--text)]">
                    Belum ada klip.
                  </p>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    Tempel tautan YouTube di langkah 1, tentukan potongannya
                    di langkah 2, lalu tekan{" "}
                    <span className="font-semibold text-[var(--text)]">
                      Potong sekarang
                    </span>
                    . Klip pertamamu akan muncul di sini.
                  </p>
                </div>
              ) : null}
            </>
          )}
        </section>

        {/* Activity log */}
        {data && data.activity.length > 0 ? (
          <details className="mt-8 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] sm:p-5">
            <summary className="cursor-pointer text-base font-extrabold tracking-tight text-[var(--text)]">
              Catatan aktivitas
            </summary>
            <ul className="mt-3 space-y-2">
              {data.activity.map((a) => (
                <li key={a.id} className="text-sm text-[var(--dim)]">
                  <span className="font-semibold text-[var(--text)]">
                    {formatWhen(a.created_at)}
                  </span>{" "}
                  — {a.message}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </main>
    </div>
  );
}
