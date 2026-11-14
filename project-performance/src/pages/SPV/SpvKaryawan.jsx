import { useMemo, useState } from "react";
import DataTable, {  } from "./SpvDataTable";
import TambahKaryawan, { EditKaryawan } from "./TambahKaryawan";

const badgeStyle = (active) => ({
  display: "inline-block",
  padding: "2px 10px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 600,
  background: active ? "#e8f6ee" : "#eef1f5",
  color: active ? "#14663a" : "#6b7587",
});

export default function SpvKaryawan({ employees, onChanged }) {
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null); // baris karyawan yang sedang diedit
  const [flash, setFlash] = useState("");

  // no_batch -> data karyawan (untuk menampilkan nama admin & drafter)
  const byBatch = useMemo(
    () => Object.fromEntries(employees.map((e) => [e.no_batch, e])),
    [employees],
  );
  const nameOf = (batch) => (batch ? byBatch[batch]?.employee_name ?? batch : "");

  const columns = useMemo(
    () => [
      { key: "no_batch", label: "No. batch", type: "text", get: (r) => r.no_batch ?? "" },
      { key: "employee_name", label: "Nama karyawan", type: "text", get: (r) => r.employee_name ?? "" },
      {
        key: "employee_position",
        label: "Posisi",
        type: "select",
        get: (r) => r.employee_position ?? "",
        render: (r) => {
          const pos = r.employee_position ?? "";
          const up = String(pos).toUpperCase();
          if (up === "ADMIN" && r.is_drafter === true) return `${pos} + Drafter`;
          if (up === "DRAFTER" && r.is_admin === true) return `${pos} + Admin`;
          return pos;
        },
      },
      { key: "admin", label: "Admin", type: "select", get: (r) => nameOf(r.admin_batch) },
      { key: "drafter", label: "Drafter", type: "select", get: (r) => nameOf(r.drafter_batch) },
      { key: "email", label: "Email", type: "text", get: (r) => r.email ?? "" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: ["Aktif", "Nonaktif"],
        get: (r) => (r.is_active === false ? "Nonaktif" : "Aktif"),
        render: (r) => {
          const active = r.is_active !== false;
          return <span style={badgeStyle(active)}>{active ? "Aktif" : "Nonaktif"}</span>;
        },
      },
      {
        key: "aksi",
        label: "Aksi",
        type: "text",
        filter: false,
        sortable: false,
        get: () => "",
        render: (r) => (
          <button
            type="button"
            className="sp-btn sp-btn-outline sp-btn-sm"
            onClick={() => setEditing(r)}
          >
            <i className="bi bi-pencil" /> Edit
          </button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [byBatch],
  );

  return (
    <>
      <div className="sp-page-head">
        <div>
          <h1 className="sp-title">Daftar Data Karyawan</h1>
          <p className="sp-sub">Akun karyawan baru dibuat otomatis saat ditambahkan</p>
        </div>
        <div className="sp-head-actions">
          <button type="button" className="sp-btn sp-btn-primary" onClick={() => setShowAdd(true)}>
            <i className="bi bi-person-plus" /> Tambah Karyawan
          </button>
        </div>
      </div>

      {flash && <div className="sp-alert sp-alert-ok">{flash}</div>}

      <div className="sp-card">
        <DataTable
          columns={columns}
          rows={employees}
          rowKey={(r) => r.no_batch}
          emptyText="Belum ada data karyawan."
        />
      </div>

      {/* Modal Tambah Karyawan */}
      {showAdd && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
          <div className="modal-dialog">
            <div className="modal-content border-0 bg-transparent">
              <TambahKaryawan
                employees={employees}
                onSuccess={() => {
                  setFlash("Karyawan baru beserta password berhasil ditambahkan ke database!");
                  setShowAdd(false);
                  onChanged();
                }}
                onCancel={() => setShowAdd(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Karyawan */}
      {editing && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
          <div className="modal-dialog">
            <div className="modal-content border-0 bg-transparent">
              <EditKaryawan
                employee={editing}
                employees={employees}
                onSuccess={() => {
                  setFlash(`Data ${editing.employee_name} berhasil diperbarui.`);
                  setEditing(null);
                  onChanged();
                }}
                onCancel={() => setEditing(null)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}