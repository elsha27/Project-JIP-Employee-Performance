import { useMemo, useState } from "react";
import DataTable, { toLocalDate, fmtDate, fmtDateTime, hhmm } from "./SpvDataTable";

/* ---------- kolom Daily Admin ---------- */
const adminColumns = (batchMap) => [
  {
    key: "employee_name",
    label: "Nama karyawan",
    type: "select",
    get: (r) => batchMap[r.no_batch]?.employee_name ?? r.no_batch ?? "",
  },
  {
    key: "report_date",
    label: "Tanggal",
    type: "date",
    single: true,
    get: (r) => r.report_date ?? "",
    render: (r) => fmtDate(r.report_date),
  },
  { key: "clock_in", label: "Jam datang", type: "time", filter: false, get: (r) => hhmm(r.clock_in) },
  { key: "clock_out", label: "Jam pulang", type: "time", filter: false, get: (r) => hhmm(r.clock_out) },
  { key: "spk_number", label: "No. SPK", type: "text", get: (r) => r.spk_number ?? "" },
  { key: "work_order", label: "Work order", type: "text", get: (r) => r.work_order ?? "" },
  { key: "start_joint", label: "Joint awal", type: "number", filter: false, get: (r) => r.start_joint ?? "" },
  { key: "end_joint", label: "Joint akhir", type: "number", filter: false, get: (r) => r.end_joint ?? "" },
  { key: "status_report", label: "Status", type: "select", get: (r) => r.status_report ?? "" },
  { key: "progress", label: "Progress (%)", type: "number", filter: false, get: (r) => r.progress ?? "" },
  { key: "notes_report", label: "Catatan", type: "text", filter: false, get: (r) => r.notes_report ?? "" },
  { key: "other_activities", label: "Kegiatan lain", type: "select", filter: false, get: (r) => r.other_activities ?? "" },
  { key: "notes_other_activities", label: "Ket. kegiatan lain", type: "text", filter: false, get: (r) => r.notes_other_activities ?? "" },
  {
    key: "created_at",
    label: "Dikirim pada",
    type: "date",
    filter: false,
    get: (r) => toLocalDate(r.created_at),
    render: (r) => fmtDateTime(r.created_at),
  },
];

const segmentsText = (segments) =>
  Array.isArray(segments)
    ? segments
        .map(
          (s) =>
            `${s.segmentCode ?? "-"} (${s.status ?? "-"}${
              s.jointCount ? `, ${s.jointCount} joint` : ""
            })`,
        )
        .join("; ")
    : "";

/* ---------- kolom Daily Lapangan ---------- */
const fieldColumns = (userMap, onAction, actioningId) => [
  {
    key: "report_date",
    label: "Tanggal",
    type: "date",
    get: (r) => r.report_date ?? "",
    render: (r) => fmtDate(r.report_date),
  },
  { key: "crew_code", label: "Kode crew", type: "text", get: (r) => r.crew_code ?? "" },
  { key: "crew_lead_name", label: "Ketua crew", type: "text", get: (r) => r.crew_lead_name ?? "" },
  { key: "crew_names", label: "Anggota crew", type: "text", get: (r) => (r.crew_names ?? []).join(", ") },
  { key: "pmcow", label: "PMCOW", type: "text", get: (r) => r.pmcow ?? "" },
  { key: "permit_no", label: "No. permit", type: "text", get: (r) => r.permit_no ?? "" },
  { key: "spk_no", label: "No. SPK", type: "text", get: (r) => r.spk_no ?? "" },
  { key: "work_order", label: "Work order", type: "text", get: (r) => r.work_order ?? "" },
  { key: "area", label: "Area", type: "text", get: (r) => (r.area ?? "").trim() },
  { key: "work_type", label: "Jenis kerja", type: "select", get: (r) => r.work_type ?? "" },
  { key: "work_start", label: "Mulai", type: "time", get: (r) => hhmm(r.work_start) },
  { key: "work_end", label: "Selesai", type: "time", get: (r) => hhmm(r.work_end) },
  {
    key: "overtime",
    label: "Lembur",
    type: "select",
    options: ["Ya", "Tidak"],
    get: (r) => (r.overtime ? "Ya" : "Tidak"),
  },
  { key: "segments", label: "Segment", type: "text", get: (r) => segmentsText(r.segments) },
  { key: "total_joints", label: "Total joint", type: "number", get: (r) => r.total_joints ?? "" },
  {
    key: "total_length",
    label: "Total panjang",
    type: "number",
    get: (r) => (r.total_length == null ? "" : Number(r.total_length)),
  },
  { key: "notes", label: "Catatan", type: "text", get: (r) => r.notes ?? "" },
  { key: "status", label: "Status", type: "select", get: (r) => r.status ?? "" },
  {
    key: "verified_by",
    label: "Diverifikasi oleh",
    type: "select",
    get: (r) => (r.verified_by ? userMap[r.verified_by]?.employee_name ?? r.verified_by : ""),
  },
  {
    key: "verified_at",
    label: "Waktu verifikasi",
    type: "date",
    get: (r) => toLocalDate(r.verified_at),
    render: (r) => fmtDateTime(r.verified_at),
  },
  {
    key: "created_at",
    label: "Dikirim pada",
    type: "date",
    get: (r) => toLocalDate(r.created_at),
    render: (r) => fmtDateTime(r.created_at),
  },
  // Kolom aksi verifikasi (logika dari dashboard lama)
  ...(onAction
    ? [
        {
          key: "aksi",
          label: "Aksi",
          type: "text",
          filter: false,
          sortable: false,
          get: () => "",
          render: (r) => {
            const busy = actioningId === r.id;
            return (
              <div className="sp-actions">
                <button
                  type="button"
                  className="sp-btn sp-btn-success sp-btn-sm"
                  disabled={busy || r.status === "Terverifikasi"}
                  onClick={() => onAction(r, "approve")}
                >
                  Verifikasi
                </button>
                <button
                  type="button"
                  className="sp-btn sp-btn-outline-danger sp-btn-sm"
                  disabled={busy || r.status === "Ditolak"}
                  onClick={() => onAction(r, "reject")}
                >
                  Tolak
                </button>
              </div>
            );
          },
        },
      ]
    : []),
];

export default function SpvDailyPanel({
  adminRows,
  fieldRows,
  employees,
  onAction,
  actioningId,
}) {
  const [tab, setTab] = useState("admin");
  const isAdmin = tab === "admin";

  const batchMap = useMemo(
    () => Object.fromEntries(employees.map((e) => [e.no_batch, e])),
    [employees],
  );
  const userMap = useMemo(
    () => Object.fromEntries(employees.filter((e) => e.user_id).map((e) => [e.user_id, e])),
    [employees],
  );

  const adminCols = useMemo(() => adminColumns(batchMap), [batchMap]);
  const fieldCols = useMemo(
    () => fieldColumns(userMap, onAction, actioningId),
    [userMap, onAction, actioningId],
  );

  return (
    <>
      <div className="sp-page-head">
        <div>
          <h1 className="sp-title">Daftar Daily</h1>
          <p className="sp-sub">Daily admin dan daily lapangan yang sudah diinput</p>
        </div>
      </div>

      <div className="sp-card">
        <div className="sp-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={isAdmin}
            className={isAdmin ? "sp-tab active" : "sp-tab"}
            onClick={() => setTab("admin")}
          >
            Daily Admin <span className="sp-count">{adminRows.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isAdmin}
            className={!isAdmin ? "sp-tab active" : "sp-tab"}
            onClick={() => setTab("lapangan")}
          >
            Daily Lapangan <span className="sp-count">{fieldRows.length}</span>
          </button>
        </div>

        {isAdmin ? (
          <DataTable
            key="admin"
            columns={adminCols}
            rows={adminRows}
            rowKey={(r) => r.daily_admin_id}
            emptyText="Belum ada daily admin yang diinput."
          />
        ) : (
          <DataTable
            key="lapangan"
            columns={fieldCols}
            rows={fieldRows}
            rowKey={(r) => r.id}
            emptyText="Belum ada daily lapangan yang diinput."
          />
        )}
      </div>
    </>
  );
}
