import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import type { Roster, Student } from "./lib";

const FIELDS = actionFields<typeof Actions>();

function StudentRow({ student }: { student: Student }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(student.name);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ["rosters"] });
  const update = useMutation({
    mutationFn: async () =>
      await api.updateStudent({ id: student.id, name: name.trim() }),
    onSuccess: () => {
      setEditing(false);
      invalidate();
    },
  });
  const del = useMutation({
    mutationFn: async () => await api.deleteStudent({ id: student.id }),
    onSuccess: invalidate,
  });

  if (editing) {
    return (
      <li className="flex flex-wrap items-center gap-2 py-1.5">
        <input
          {...FIELDS.updateStudent.name}
          aria-label="Nama siswa"
          className="min-w-44 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[var(--text)]"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          type="button"
          className="rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[var(--accent-ink)] disabled:opacity-50"
          disabled={update.isPending || !name.trim()}
          onClick={() => update.mutate()}
        >
          Simpan
        </button>
        <button
          type="button"
          className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--text)]"
          onClick={() => setEditing(false)}
        >
          Batal
        </button>
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center gap-2 py-1.5">
      <span className="flex-1 text-[var(--text)]">{student.name}</span>
      <button
        type="button"
        className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--text)]"
        onClick={() => setEditing(true)}
      >
        Ubah ejaan
      </button>
      {confirmDelete ? (
        <>
          <button
            type="button"
            className="rounded-full bg-[var(--red)] px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
            disabled={del.isPending}
            onClick={() => del.mutate()}
          >
            Ya, hapus
          </button>
          <button
            type="button"
            className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--text)]"
            onClick={() => setConfirmDelete(false)}
          >
            Batal
          </button>
        </>
      ) : (
        <button
          type="button"
          className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--red)]"
          onClick={() => setConfirmDelete(true)}
        >
          Hapus
        </button>
      )}
    </li>
  );
}

function RosterCard({ roster }: { roster: Roster }) {
  const queryClient = useQueryClient();
  const [importText, setImportText] = useState("");
  const [importMsg, setImportMsg] = useState("");
  const [newName, setNewName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ["rosters"] });

  const imp = useMutation({
    mutationFn: async () =>
      await api.importStudents({ rosterId: roster.id, text: importText }),
    onSuccess: (res) => {
      setImportMsg(
        `Masuk ${res.added} nama baru${res.skipped ? `, ${res.skipped} dilewati (sudah ada/kosong)` : ""}.`,
      );
      setImportText("");
      invalidate();
    },
    onError: (e) => setImportMsg(e.message),
  });
  const add = useMutation({
    mutationFn: async () =>
      await api.addStudent({ rosterId: roster.id, name: newName.trim() }),
    onSuccess: () => {
      setNewName("");
      invalidate();
    },
  });
  const delRoster = useMutation({
    mutationFn: async () => await api.deleteRoster({ id: roster.id }),
    onSuccess: invalidate,
  });

  return (
    <section
      aria-label={`Daftar siswa kelas ${roster.className}`}
      className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-xl font-bold text-[var(--text)]">
          Kelas {roster.className}
        </h3>
        <span className="rounded-full bg-[color-mix(in_srgb,var(--blue)_16%,transparent)] px-2.5 py-0.5 text-xs font-medium text-[var(--text)]">
          {roster.jenjang}
        </span>
        <span className="text-sm text-[var(--dim)]">
          {roster.students.length} siswa
        </span>
        <span className="ml-auto">
          {confirmDelete ? (
            <>
              <button
                type="button"
                className="rounded-full bg-[var(--red)] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                disabled={delRoster.isPending}
                onClick={() => delRoster.mutate()}
              >
                Ya, hapus daftar ini
              </button>{" "}
              <button
                type="button"
                className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--text)]"
                onClick={() => setConfirmDelete(false)}
              >
                Batal
              </button>
            </>
          ) : (
            <button
              type="button"
              className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--red)]"
              onClick={() => setConfirmDelete(true)}
            >
              Hapus daftar
            </button>
          )}
        </span>
      </div>

      {roster.students.length > 0 ? (
        <ul className="mt-2 divide-y divide-[var(--border)]">
          {roster.students.map((s) => (
            <StudentRow key={s.id} student={s} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-lg bg-[var(--surface-alt)] px-3 py-3 text-sm text-[var(--dim)]">
          Daftar ini masih kosong. Tempel nama-nama siswa dari roster kelas di
          ProyekAnda lewat kotak impor di bawah — cukup sekali, setelah itu
          tersimpan di sini sebagai rujukan ejaan.
        </p>
      )}

      <div className="mt-4 grid gap-2">
        <label className="grid gap-1 text-sm text-[var(--dim)]">
          Impor nama (satu nama per baris, dari ProyekAnda)
          <textarea
            {...FIELDS.importStudents.text}
            aria-label={`Impor nama kelas ${roster.className}`}
            rows={4}
            placeholder={"Maulana Rizki Ramadhan\nAqil Maulana\nMuhammad Aufa Shidqi\n…"}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="rounded-full bg-[var(--blue)] px-4 py-2 font-medium text-white disabled:opacity-50"
            disabled={imp.isPending || !importText.trim()}
            onClick={() => {
              setImportMsg("");
              imp.mutate();
            }}
          >
            {imp.isPending ? "Mengimpor…" : "Impor nama"}
          </button>
          {importMsg && (
            <span className="text-sm text-[var(--text)]">{importMsg}</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            {...FIELDS.addStudent.name}
            aria-label="Tambah satu nama siswa"
            placeholder="Tambah satu nama…"
            className="min-w-44 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button
            type="button"
            className="rounded-full border border-[var(--border)] px-4 py-2 text-[var(--text)] disabled:opacity-50"
            disabled={add.isPending || !newName.trim()}
            onClick={() => add.mutate()}
          >
            Tambah
          </button>
        </div>
      </div>
    </section>
  );
}

export function RosterView() {
  const queryClient = useQueryClient();
  const [className, setClassName] = useState("");
  const [jenjang, setJenjang] = useState<"MTs" | "MA">("MTs");
  const [error, setError] = useState("");
  const rostersQuery = useQuery({
    queryKey: ["rosters"],
    queryFn: () => api.listRosters({}),
  });
  const create = useMutation({
    mutationFn: async () =>
      await api.createRoster({ className: className.trim(), jenjang }),
    onSuccess: () => {
      setClassName("");
      void queryClient.invalidateQueries({ queryKey: ["rosters"] });
    },
    onError: (e) => setError(e.message),
  });

  return (
    <div className="grid gap-4">
      <div className="rounded-[var(--radius)] border border-[color-mix(in_srgb,var(--amber)_45%,transparent)] bg-[color-mix(in_srgb,var(--amber)_12%,var(--surface))] p-4">
        <h3 className="font-display text-lg font-semibold text-[var(--text)]">
          Pengingat pencocokan nama
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-[var(--text)]">
          Nama siswa dibaca asisten dari <em>tulisan tangan</em> di lembar jawab —
          dan tulisan tangan sering terlalu tipis atau samar (di lembar sampel
          pertama, nama tidak terbaca pasti). Karena itu setiap hasil koreksi
          masuk dengan status <strong>menunggu konfirmasi</strong>: daftar nama
          hasil bacaan per batch ditampilkan dulu kepadamu untuk
          dikonfirmasi/dikoreksi, baru nilainya final. Daftar di halaman ini
          adalah <strong>rujukan ejaan</strong> dari roster ProyekAnda untuk
          membantu pencocokan itu — berguna, tapi bukan syarat mutlak.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">
          Untuk bacaan berikutnya: ingatkan siswa menulis nama dengan{" "}
          <strong>jelas dan ditekan</strong> (pensil tebal/pena), supaya nama
          terbaca pasti sejak awal.
        </p>
      </div>

      <section
        aria-label="Buat daftar kelas baru"
        className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
      >
        <h3 className="font-display text-lg font-semibold text-[var(--text)]">
          Daftar kelas baru
        </h3>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Nama kelas / rombel
            <input
              {...FIELDS.createRoster.className}
              placeholder="cth. 7A"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm text-[var(--dim)]">
            Jenjang
            <select
              aria-label="Jenjang daftar kelas"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-[var(--text)]"
              value={jenjang}
              onChange={(e) => setJenjang(e.target.value as "MTs" | "MA")}
            >
              <option value="MTs">MTs</option>
              <option value="MA">MA</option>
            </select>
          </label>
          <button
            type="button"
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--accent-ink)] disabled:opacity-50"
            disabled={create.isPending || !className.trim()}
            onClick={() => {
              setError("");
              create.mutate();
            }}
          >
            {create.isPending ? "Membuat…" : "Buat daftar"}
          </button>
          {error && (
            <span role="alert" className="text-sm text-[var(--red)]">
              {error}
            </span>
          )}
        </div>
      </section>

      {rostersQuery.isPending && (
        <p className="py-6 text-center text-[var(--dim)]">Memuat daftar siswa…</p>
      )}
      {rostersQuery.error && (
        <p className="py-6 text-center text-[var(--red)]">
          Gagal memuat daftar siswa.
        </p>
      )}
      {rostersQuery.data?.rosters.map((r) => (
        <RosterCard key={r.id} roster={r} />
      ))}
    </div>
  );
}
