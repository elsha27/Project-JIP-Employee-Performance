import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
// Sesuaikan path ini dengan lokasi supabase di project Anda
import { supabase } from "../../lib/supabase";
// Sesuaikan path ini dengan lokasi FieldDailyReportImport di project Anda
import FieldDailyReportImport from "../Field/FieldDailyReportImport";
import DataTable, {
  toLocalDate,
  fmtDate,
  fmtDateTime,
  hhmm,
} from "./SpvDataTable";

/* Baca SEMUA baris (Supabase hanya memberi 1000 baris per request, jadi dibaca per halaman).
   buildQuery harus mengembalikan query BARU tiap dipanggil dan memakai .order() pada kolom tetap. */
const fetchAllRows = async (buildQuery) => {
  const pageSize = 1000;
  const all = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) throw error;
    all.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return all;
};

/* Satu pengiriman daily (karyawan + peran + tanggal) menjadi satu baris;
   rincian SPK / segment / joint / spot ada di dropdown detail. */
const groupDailyRows = (rows, role) => {
  const groups = new Map();
  rows
    .filter((r) => String(r.report_role ?? "ADMIN").toUpperCase() === role)
    .forEach((r) => {
      const key = `${r.no_batch}|${String(r.report_date ?? "").slice(0, 10)}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          no_batch: r.no_batch,
          report_date: r.report_date,
          clock_in: r.clock_in,
          clock_out: r.clock_out,
          created_at: r.created_at,
          items: [],
          others: [],
        });
      }
      const g = groups.get(key);
      if (r.created_at && (!g.created_at || r.created_at > g.created_at)) g.created_at = r.created_at;
      if (r.work_order != null || r.spk_number != null) g.items.push(r);
      if (r.notes_other_activities) g.others.push(r.notes_other_activities);
    });
  return [...groups.values()].sort(
    (a, b) =>
      String(b.report_date).localeCompare(String(a.report_date)) ||
      String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")),
  );
};

// label segment: "no_segment. segment_desc"
const segmentLabelOf = (item, segmentMap) => {
  const list = segmentMap[String(item.work_order ?? "").trim()] ?? [];
  const seg = list.find((x) => String(x.spk_number) === String(item.spk_number)) ?? list[0];
  if (!seg) return String(item.work_order ?? "-");
  return `${seg.no_segment}. ${seg.segment_desc ?? "-"}`;
};

// teks pencarian No. SPK + segment (semua segment pada daily itu)
const dailySearchText = (group, segmentMap) =>
  [
    ...group.items.map((x) => x.spk_number),
    ...group.items.map((x) => segmentLabelOf(x, segmentMap)),
  ]
    .filter((v) => v != null && v !== "")
    .join(" | ");

const dailyColumns = (batchMap) => [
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
    key: "created_at",
    label: "Dikirim pada",
    type: "date",
    filter: false,
    get: (r) => toLocalDate(r.created_at),
    render: (r) => fmtDateTime(r.created_at),
  },
];

const detailStyles = {
  wrap: { padding: "8px 4px", display: "grid", gap: 10 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  cell: { padding: "6px 8px", borderBottom: "1px solid #e5e9f0", textAlign: "left", verticalAlign: "top" },
  spots: { marginTop: 4, color: "#475569" },
};

const renderDailyDetail = (group, segmentMap) => {
  const segmentLabel = (item) => segmentLabelOf(item, segmentMap);
  const dash = (v) => (v === "" || v == null ? "-" : v);

  return (
    <div style={detailStyles.wrap}>
      {group.items.length === 0 ? (
        <div style={{ color: "#64748b" }}>Tidak ada pekerjaan SPK pada daily ini.</div>
      ) : (
        <table style={detailStyles.table}>
          <thead>
            <tr>
              {["No. SPK", "Segment", "Joint awal", "Joint akhir", "Status", "Progress (%)", "Catatan"].map((h) => (
                <th key={h} style={detailStyles.cell}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {group.items.map((item, idx) => {
              const spots = Array.isArray(item.spot_names) ? item.spot_names : [];
              return (
                <tr key={item.daily_admin_id ?? idx}>
                  <td style={detailStyles.cell}>{dash(item.spk_number)}</td>
                  <td style={detailStyles.cell}>
                    {segmentLabel(item)}
                    {spots.length > 0 && (
                      <div style={detailStyles.spots}>
                        {spots.map((name, k) => (
                          <div key={k}>
                            Spot {k + 1}: {name}
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                  <td style={detailStyles.cell}>{dash(item.start_joint)}</td>
                  <td style={detailStyles.cell}>{dash(item.end_joint)}</td>
                  <td style={detailStyles.cell}>{dash(item.status_report)}</td>
                  <td style={detailStyles.cell}>{dash(item.progress)}</td>
                  <td style={detailStyles.cell}>{dash(item.notes_report)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {group.others.length > 0 && (
        <div>
          <strong>Kegiatan lain:</strong> {group.others.join("; ")}
        </div>
      )}
    </div>
  );
};

// Jenis kerja khusus pada daily lapangan.
const isAttendanceRow = (r) =>
  String(r?.work_type ?? "").trim().toLowerCase() === "kehadiran";

/* Satu pengiriman daily lapangan (PMCOW + tanggal) menjadi satu baris;
   rincian SPK / segment / joint ada di dropdown detail. */
const groupFieldRows = (rows) => {
  const groups = new Map();

  rows.forEach((r) => {
    const date = String(r.report_date ?? "").slice(0, 10);
    const key = `${r.batch_pmcow ?? ""}|${date}`;

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        batch_pmcow: r.batch_pmcow,
        report_date: r.report_date,
        clock_in: "",
        clock_out: "",
        created_at: r.created_at,
        items: [],
      });
    }

    const g = groups.get(key);
    if (r.created_at && (!g.created_at || r.created_at > g.created_at)) {
      g.created_at = r.created_at;
    }

    // Jam datang = mulai paling awal, jam pulang = selesai paling akhir
    const s = hhmm(r.work_start);
    const e = hhmm(r.work_end);
    if (s && (!g.clock_in || s < g.clock_in)) g.clock_in = s;
    if (e && (!g.clock_out || e > g.clock_out)) g.clock_out = e;

    g.items.push(r);
  });

  return [...groups.values()].sort(
    (a, b) =>
      String(b.report_date).localeCompare(String(a.report_date)) ||
      String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")),
  );
};

// label segment: "no_segment. segment_desc"
const fieldSegmentLabel = (r, segmentMap) =>
  isAttendanceRow(r)
    ? "Kehadiran"
    : segmentLabelOf({ work_order: r.work_order, spk_number: r.spk_no }, segmentMap);

// pencarian: No. SPK, work order, segment, kode crew, anggota crew
const fieldSearchText = (group, segmentMap) =>
  group.items
    .flatMap((x) => [
      x.spk_no,
      x.work_order,
      fieldSegmentLabel(x, segmentMap),
      x.crew_code,
      Array.isArray(x.crew_names) ? x.crew_names.join(" ") : x.crew_names,
    ])
    .filter((v) => v != null && v !== "")
    .join(" | ");

const fieldGroupColumns = (batchMap) => [
  {
    key: "employee_name",
    label: "Nama karyawan",
    type: "select",
    get: (r) => batchMap[r.batch_pmcow]?.employee_name ?? r.batch_pmcow ?? "",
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
    get: (r) => r.clock_in,
  },
  {
    key: "clock_out",
    label: "Jam pulang",
    type: "time",
    filter: false,
    get: (r) => r.clock_out,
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

const renderFieldDetail = (group, segmentMap) => {
  const dash = (v) => (v === "" || v == null ? "-" : v);

  const crewCodes = [
    ...new Set(group.items.map((x) => x.crew_code).filter(Boolean)),
  ];
  const crewNames = [
    ...new Set(
      group.items.flatMap((x) =>
        Array.isArray(x.crew_names) ? x.crew_names : x.crew_names ? [x.crew_names] : [],
      ),
    ),
  ];

  return (
    <div style={detailStyles.wrap}>
      <table style={detailStyles.table}>
        <thead>
          <tr>
            {["No. SPK", "Segment", "Joint awal", "Joint akhir", "Status", "Catatan"].map((h) => (
              <th key={h} style={detailStyles.cell}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {group.items.map((r, idx) => (
            <tr
              key={r.id ?? idx}
              style={isAttendanceRow(r) ? { background: "#fffbeb" } : undefined}
            >
              <td style={detailStyles.cell}>{dash(r.spk_no)}</td>
              <td style={detailStyles.cell}>{fieldSegmentLabel(r, segmentMap)}</td>
              <td style={detailStyles.cell}>{dash(r.start_joint)}</td>
              <td style={detailStyles.cell}>{dash(r.end_joint)}</td>
              <td style={detailStyles.cell}>{dash(r.status)}</td>
              <td style={detailStyles.cell}>{dash(r.notes)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {(crewCodes.length > 0 || crewNames.length > 0) && (
        <div>
          <strong>Crew:</strong> {crewCodes.join(", ") || "-"}
          {crewNames.length > 0 && <> — {crewNames.join(", ")}</>}
        </div>
      )}
    </div>
  );
};

const dailyExportRows = (groups, tab, batchMap, segmentMap) =>
  groups.flatMap((group) => {
    const employeeKey = tab === "lapangan" ? group.batch_pmcow : group.no_batch;
    const base = {
      Tanggal: group.report_date ?? "",
      "Nama karyawan": batchMap[employeeKey]?.employee_name ?? employeeKey ?? "",
      "No. Batch": employeeKey ?? "",
      "Jam datang": group.clock_in ?? "",
      "Jam pulang": group.clock_out ?? "",
      "Dikirim pada": group.created_at ?? "",
    };

    if (tab === "lapangan") {
      return (group.items.length ? group.items : [{}]).map((item) => ({
        ...base,
        "Jenis pekerjaan": item.work_type ?? "",
        "No. SPK": item.spk_no ?? "",
        "Work Order": item.work_order ?? "",
        Segment: item.work_type ? fieldSegmentLabel(item, segmentMap) : "",
        "Joint awal": item.start_joint ?? "",
        "Joint akhir": item.end_joint ?? "",
        Status: item.status ?? "",
        Job: isAttendanceRow(item) ? "" : item.job ?? 0,
        "Jam mulai": hhmm(item.work_start),
        "Jam selesai": hhmm(item.work_end),
        "Kode crew": item.crew_code ?? "",
        Crew: Array.isArray(item.crew_names)
          ? item.crew_names.join(", ")
          : item.crew_names ?? "",
        Catatan: item.notes ?? "",
      }));
    }

    return (group.items.length ? group.items : [{}]).map((item) => ({
      ...base,
      "No. SPK": item.spk_number ?? "",
      "Work Order": item.work_order ?? "",
      Segment:
        item.work_order != null || item.spk_number != null
          ? segmentLabelOf(item, segmentMap)
          : "",
      "Joint awal": item.start_joint ?? "",
      "Joint akhir": item.end_joint ?? "",
      Status: item.status_report ?? "",
      "Progress (%)": item.progress ?? "",
      Spot: Array.isArray(item.spot_names) ? item.spot_names.join(", ") : "",
      Catatan: item.notes_report ?? "",
      "Kegiatan lain": group.others.join("; "),
    }));
  });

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
  const [dailyRows, setDailyRows] = useState([]);
  const [allFieldRows, setAllFieldRows] = useState(null);
  const [allSegments, setAllSegments] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [modalImport, setModalImport] = useState(false);
  const [adaDataBaru, setAdaDataBaru] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState("all");
  const [downloadError, setDownloadError] = useState("");
  const [downloading, setDownloading] = useState(false);

  const isLapangan = tab === "lapangan";

  // baca SEMUA daily (kantor, lapangan) dan segment per halaman, bukan hanya 1000 baris pertama
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [office, field, segs] = await Promise.all([
          fetchAllRows(() => supabase.from("daily_report_office").select("*").order("daily_admin_id")),
          fetchAllRows(() => supabase.from("field_daily_reports").select("*").order("id")),
          fetchAllRows(() =>
            supabase
              .from("segments")
              .select("work_order, spk_number, no_segment, segment_desc")
              .order("work_order"),
          ),
        ]);
        if (cancelled) return;
        setDailyRows(office);
        setAllFieldRows(field);
        setAllSegments(segs);
      } catch (err) {
        console.error("Gagal membaca daftar daily:", err);
        if (!cancelled) setLoadError(err?.message || "Gagal membaca data daily.");
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
  const segmentSource = allSegments ?? segments;
  const segmentMap = useMemo(() => {
    return segmentSource.reduce((acc, segment) => {
      const key = String(segment.work_order ?? "").trim();

      if (!acc[key]) {
        acc[key] = [];
      }

      acc[key].push(segment);

      return acc;
    }, {});
  }, [segmentSource]);

  const fieldSource = allFieldRows ?? fieldRows;
  // sebelum pembacaan penuh selesai, pakai data dari parent (adminRows)
  const officeSource = dailyRows.length > 0 || allFieldRows ? dailyRows : adminRows;
  const adminGroups = useMemo(() => groupDailyRows(officeSource, "ADMIN"), [officeSource]);
  const drafterGroups = useMemo(() => groupDailyRows(officeSource, "DRAFTER"), [officeSource]);

  const dailyCols = useMemo(() => dailyColumns(batchMap), [batchMap]);

  const fieldGroups = useMemo(() => groupFieldRows(fieldSource), [fieldSource]);

  const fieldCols = useMemo(() => fieldGroupColumns(batchMap), [batchMap]);
  const activeGroups =
    tab === "admin"
      ? adminGroups
      : tab === "drafter"
        ? drafterGroups
        : fieldGroups;
  const availableMonths = useMemo(
    () =>
      [
        ...new Set(
          activeGroups
            .map((group) => String(group.report_date ?? "").slice(0, 7))
            .filter(Boolean),
        ),
      ].sort().reverse(),
    [activeGroups],
  );
  const monthFilteredGroups = useMemo(
    () =>
      selectedMonth === "all"
        ? activeGroups
        : activeGroups.filter(
            (group) => String(group.report_date ?? "").slice(0, 7) === selectedMonth,
          ),
    [activeGroups, selectedMonth],
  );

  const handleDownload = () => {
    setDownloading(true);
    setDownloadError("");
    try {
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(
          dailyExportRows(monthFilteredGroups, tab, batchMap, segmentMap),
        ),
        tab === "lapangan"
          ? "Daily Lapangan"
          : tab === "drafter"
            ? "Daily Drafter"
            : "Daily Admin",
      );
      XLSX.writeFile(
        workbook,
        `daily_${tab}_${selectedMonth === "all" ? "semua_bulan" : selectedMonth}.xlsx`,
      );
    } catch (err) {
      console.error("Gagal mengunduh daily:", err);
      setDownloadError(err?.message || "Gagal membuat file Excel daily.");
    } finally {
      setDownloading(false);
    }
  };

return (
  <>
    <div className="sp-page-head" style={styles.head}>
      <div>
        <h1 className="sp-title">Daftar Daily</h1>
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
          {[
            ["admin", "Daily Admin", adminGroups.length],
            ["drafter", "Daily Drafter", drafterGroups.length],
            ["lapangan", "Daily Lapangan", fieldGroups.length],
          ].map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? "sp-tab active" : "sp-tab"}
              onClick={() => {
                setTab(id);
                setSelectedMonth("all");
                setDownloadError("");
              }}
            >
              {label} <span className="sp-count">{count}</span>
            </button>
          ))}
        </div>

        {loadError && <div className="sp-empty">{loadError}</div>}
        {downloadError && (
          <div className="sp-alert sp-alert-error" role="alert">
            {downloadError}
          </div>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
            margin: "14px 0",
          }}
        >
          <label htmlFor="spv-daily-export-month">Filter bulan:</label>
          <select
            id="spv-daily-export-month"
            value={selectedMonth}
            onChange={(event) => setSelectedMonth(event.target.value)}
            style={{
              padding: "6px 10px",
              border: "1px solid #cfd5de",
              borderRadius: 6,
              fontSize: 13,
            }}
          >
            <option value="all">Semua bulan</option>
            {availableMonths.map((month) => (
              <option key={month} value={month}>
                {new Date(`${month}-01T12:00:00`).toLocaleDateString("id-ID", {
                  month: "long",
                  year: "numeric",
                })}
              </option>
            ))}
          </select>
          <button
            type="button"
            style={{
              ...styles.importButton,
              backgroundColor: "#0d6efd",
              padding: "7px 12px",
              fontSize: "12px",
            }}
            aria-label={
              loadingData || downloading
                ? "Menyiapkan unduhan daily"
                : `Unduh daily ${
                    selectedMonth === "all" ? "semua bulan" : selectedMonth
                  }`
            }
            title={`Unduh daily ${
              selectedMonth === "all" ? "semua bulan" : selectedMonth
            }`}
            onClick={handleDownload}
            disabled={
              loadingData ||
              Boolean(loadError) ||
              downloading ||
              monthFilteredGroups.length === 0
            }
          >
            <i
              className={`bi ${
                loadingData || downloading ? "bi-hourglass-split" : "bi-download"
              }`}
              aria-hidden="true"
            ></i>
          </button>
        </div>

        {tab === "admin" && (
          <DataTable
            key="admin"
            columns={dailyCols}
            rows={monthFilteredGroups}
            rowKey={(r) => r.key}
            renderDetail={(r) => renderDailyDetail(r, segmentMap)}
            searchGet={(r) => dailySearchText(r, segmentMap)}
            searchPlaceholder="Cari No. SPK / segment..."
            emptyText="Belum ada daily admin yang diinput."
          />
        )}
        {tab === "drafter" && (
          <DataTable
            key="drafter"
            columns={dailyCols}
            rows={monthFilteredGroups}
            rowKey={(r) => r.key}
            renderDetail={(r) => renderDailyDetail(r, segmentMap)}
            searchGet={(r) => dailySearchText(r, segmentMap)}
            searchPlaceholder="Cari No. SPK / segment..."
            emptyText="Belum ada daily drafter yang diinput."
          />
        )}
        {isLapangan && (
          <DataTable
            key="lapangan"
            columns={fieldCols}
            rows={monthFilteredGroups}
            rowKey={(r) => r.key}
            renderDetail={(r) => renderFieldDetail(r, segmentMap)}
            searchGet={(r) => fieldSearchText(r, segmentMap)}
            searchPlaceholder="Cari No. SPK / segment / crew..."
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