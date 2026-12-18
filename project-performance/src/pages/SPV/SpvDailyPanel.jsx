import { useMemo, useState } from "react";
// Sesuaikan path ini dengan lokasi FieldDailyReportImport di project Anda
import FieldDailyReportImport from "../Field/FieldDailyReportImport";
import DataTable, {
  toLocalDate,
  fmtDate,
  fmtDateTime,
  hhmm,
} from "./SpvDataTable";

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
  {
    key: "clock_in",
    label: "Jam datang",
    type: "time",
    filter: false,
    get: (r) => hhmm(r.clock_in),
  },
  {
    key: "clock_out",
    label: "Jam pulang",
    type: "time",
    filter: false,
    get: (r) => hhmm(r.clock_out),
  },
  {
    key: "spk_number",
    label: "No. SPK",
    type: "text",
    get: (r) => r.spk_number ?? "",
  },
  {
    key: "work_order",
    label: "Work order",
    type: "text",
    get: (r) => r.work_order ?? "",
  },
  {
    key: "start_joint",
    label: "Joint awal",
    type: "number",
    filter: false,
    get: (r) => r.start_joint ?? "",
  },
  {
    key: "end_joint",
    label: "Joint akhir",
    type: "number",
    filter: false,
    get: (r) => r.end_joint ?? "",
  },
  {
    key: "status_report",
    label: "Status",
    type: "select",
    get: (r) => r.status_report ?? "",
  },
  {
    key: "progress",
    label: "Progress (%)",
    type: "number",
    filter: false,
    get: (r) => r.progress ?? "",
  },
  {
    key: "notes_report",
    label: "Catatan",
    type: "text",
    filter: false,
    get: (r) => r.notes_report ?? "",
  },
  {
    key: "other_activities",
    label: "Kegiatan lain",
    type: "select",
    filter: false,
    get: (r) => r.other_activities ?? "",
  },
  {
    key: "notes_other_activities",
    label: "Ket. kegiatan lain",
    type: "text",
    filter: false,
    get: (r) => r.notes_other_activities ?? "",
  },
  {
    key: "created_at",
    label: "Dikirim pada",
    type: "date",
    filter: false,
    get: (r) => toLocalDate(r.created_at),
    render: (r) => fmtDateTime(r.created_at),
  },
];

const fieldColumns = (batchMap, segmentMap) => [
  {
    key: "report_date",
    label: "Tanggal",
    type: "date",
    single: true,
    get: (r) => r.report_date ?? "",
    render: (r) => fmtDate(r.report_date),
  },
  {
    key: "crew_code",
    label: "Kode crew",
    type: "text",
    get: (r) => r.crew_code ?? "",
  },
  {
    key: "crew_names",
    label: "Anggota crew",
    type: "text",
    get: (r) =>
      Array.isArray(r.crew_names)
        ? r.crew_names.join(", ")
        : (r.crew_names ?? ""),
  },
  {
    key: "batch_pmcow",
    label: "Nama PMCOW",
    type: "select",
    get: (r) =>
      batchMap[r.batch_pmcow]?.employee_name ?? r.batch_pmcow ?? "",
  },
  {
    key: "permit_no",
    label: "No. permit",
    type: "text",
    get: (r) => r.permit_no ?? "",
  },
  {
    key: "spk_no",
    label: "No. SPK",
    type: "text",
    get: (r) => r.spk_no ?? "",
  },
  {
    key: "work_order",
    label: "Work order",
    type: "text",
    get: (r) => r.work_order ?? "",
  },
  {
    key: "area",
    label: "Area",
    type: "text",
    get: (r) => (r.area ?? "").trim(),
  },
  {
    key: "segments",
    label: "Nomor Segment",
    type: "text",
    get: (r) => {
      const list = segmentMap[String(r.work_order ?? "").trim()] ?? [];

      if (list.length === 0) return "-";

      return list
        .map((s) => `Segment ${s.no_segment} - ${s.segment_desc ?? "-"}`)
        .join("; ");
    },
  },
  {
    key: "work_type",
    label: "Jenis kerja",
    type: "select",
    get: (r) => r.work_type ?? "",
  },
  {
    key: "work_start",
    label: "Mulai",
    type: "time",
    filter: false,
    get: (r) => hhmm(r.work_start),
  },
  {
    key: "work_end",
    label: "Selesai",
    type: "time",
    filter: false,
    get: (r) => hhmm(r.work_end),
  },
  {
    key: "overtime",
    label: "Lembur",
    type: "select",
    options: ["Ya", "Tidak"],
    get: (r) => (r.overtime ? "Ya" : "Tidak"),
  },
  {
    key: "job",
    label: "Jumlah Job",
    type: "number",
    get: (r) => r.job ?? 0,
  },
  {
    key: "total_joints",
    label: "Total Joint",
    type: "number",
    get: (r) => r.total_joints ?? 0,
  },
  {
    key: "total_length",
    label: "Total Panjang",
    type: "number",
    get: (r) => (r.total_length == null ? "" : Number(r.total_length)),
  },
  {
    key: "notes",
    label: "Catatan",
    type: "text",
    filter: false,
    get: (r) => r.notes ?? "",
  },
  {
    key: "status",
    label: "Status",
    type: "select",
    get: (r) => r.status ?? "",
  },
  {
    key: "created_at",
    label: "Dikirim pada",
    type: "date",
    filter: false,
    get: (r) => toLocalDate(r.created_at),
    render: (r) => fmtDateTime(r.created_at),
  },
];

const styles = {
  head: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  importButton: {
    background: "#198754",
    color: "#fff",
    border: 0,
    borderRadius: 8,
    padding: "10px 16px",
    fontWeight: 600,
    cursor: "pointer",
  },
  backdrop: {
    position: "fixed",
    inset: 0,
    zIndex: 9999,
    background: "rgba(15,23,42,0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modal: {
    width: "100%",
    maxWidth: 850,
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#fff",
    borderRadius: 14,
  },
};

export default function SpvDailyPanel({
  adminRows = [],
  fieldRows = [],
  employees = [],
  segments = [],
}) {
  const [tab, setTab] = useState("admin");
  const [modalImport, setModalImport] = useState(false);
  const [adaDataBaru, setAdaDataBaru] = useState(false);

  const isAdmin = tab === "admin";

  const tutupModal = () => {
    setModalImport(false);
    // Muat ulang hanya jika ada import, setelah hasilnya sempat dibaca
    if (adaDataBaru) window.location.reload();
  };

  const batchMap = useMemo(
    () => Object.fromEntries(employees.map((e) => [e.no_batch, e])),
    [employees],
  );

  // Menghubungkan segment dengan work_order
  const segmentMap = useMemo(() => {
    return segments.reduce((acc, segment) => {
      const key = String(segment.work_order ?? "").trim();

      if (!acc[key]) {
        acc[key] = [];
      }

      acc[key].push(segment);

      return acc;
    }, {});
  }, [segments]);

  const adminCols = useMemo(() => adminColumns(batchMap), [batchMap]);

  const fieldCols = useMemo(
    () => fieldColumns(batchMap, segmentMap),
    [batchMap, segmentMap],
  );

return (
  <>
    <div className="sp-page-head" style={styles.head}>
      <div>
        <h1 className="sp-title">Daftar Daily</h1>
        <p className="sp-sub">
          Daily admin dan daily lapangan yang sudah diinput
        </p>
      </div>

      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
        {/* Tombol Download Template */}
        <a
          href="/templates/Import_Daily_Lapangan_Okt_Nov_2026.xlsx"
          download="Template_Daily_Report.xlsx"
          style={{
            ...styles.importButton,
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            backgroundColor: "#198754",
            padding: "7px 12px",
            fontSize: "12px",
            borderRadius: "6px",
          }}
        >
          <i className="bi bi-download"></i>
          Download Template
        </a>

        {/* Tombol Import Excel Daily */}
        <button
          type="button"
          style={{
            ...styles.importButton,
            padding: "7px 12px",
            fontSize: "12px",
            borderRadius: "6px",
            gap: "6px",
          }}
          onClick={() => setModalImport(true)}
        >
          <i className="bi bi-file-earmark-excel"></i>
          Import Excel Daily
        </button>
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

      {modalImport && (
        <div style={styles.backdrop}>
          <div style={styles.modal} role="dialog" aria-modal="true">
            <FieldDailyReportImport
              onClose={tutupModal}
              onImported={() => setAdaDataBaru(true)}
            />
          </div>
        </div>
      )}
    </>
  );
}