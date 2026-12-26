import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../components/header";
import Footer from "../components/footer";
import { supabase } from "../lib/supabase";
import "../../public/assets/css/main.css";
import {
  DailyTables,
  DailyTableStyles,
  DataTable,
} from "./DailyTables";

// jumlah daily per peran: satu karyawan + satu tanggal = satu daily
const countDailyGroups = (rows, role) =>
  new Set(
    rows
      .filter((r) => String(r.report_role ?? "ADMIN").toUpperCase() === role)
      .map((r) => `${r.no_batch}|${String(r.report_date ?? "").slice(0, 10)}`),
  ).size;

const PAGE_SIZE = 1000;

const normalizeIdentifier = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (/^\d+(\.0+)?$/.test(text)) {
    return text.replace(/\.0+$/, "").replace(/^0+(?=\d)/, "");
  }
  return text;
};

const segmentKey = (spk, workOrder) =>
  `${normalizeIdentifier(spk)}|${normalizeIdentifier(workOrder)}`;

const statusKey = (value) => String(value ?? "").trim().toLowerCase();

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const SPK_STATUSES = ["ON GOING", "CLOSE"];

const normalizeStatus = (value) =>
  String(value ?? "").trim().toUpperCase().replace(/\s+/g, " ");

const isFinishedSegment = (segment) => normalizeStatus(segment.status) === "FINISH";
const isClosedSpk = (spk) => normalizeStatus(spk.status) === "CLOSE";

const TABS = [
  { id: "spk", label: "Daftar SPK" },
  { id: "admin", label: "Daily Admin" },
  { id: "drafter", label: "Daily Drafter" },
  { id: "lapangan", label: "Daily Lapangan" },
];

// orderBy wajib (kolom yang tetap) supaya halaman tidak saling tumpang tindih
async function fetchAllRows(table, columns, orderBy = []) {
  const rows = [];

  while (true) {
    let query = supabase.from(table).select(columns);
    orderBy.forEach((column) => {
      query = query.order(column, { ascending: true });
    });
    const { data, error } = await query.range(
      rows.length,
      rows.length + PAGE_SIZE - 1,
    );

    if (error) {
      throw new Error(`Gagal memuat ${table}: ${error.message}`);
    }

    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

function latestByStage(
  rows,
  spkOf,
  workOrderOf,
  statusOf,
  stage,
  target,
  { finishIsFinal = false } = {},
) {
  rows.forEach((row) => {
    const spk = spkOf(row);
    const workOrder = workOrderOf(row);
    if (spk == null || workOrder == null) return;

    const key = segmentKey(spk, workOrder);
    if (key.startsWith("|") || key.endsWith("|")) return;

    const reportDate = String(row.report_date ?? "").slice(0, 10);
    const createdAt = String(row.created_at ?? "");
    const stamp = `${reportDate}|${createdAt}`;
    const stages = target.get(key) ?? {};
    const previous = stages[stage];
    const status = statusOf(row);
    const incomingFinish =
      finishIsFinal && statusKey(status) === "finish";
    const previousFinish =
      finishIsFinal && statusKey(previous?.status) === "finish";

    if (previousFinish && !incomingFinish) return;

    if (
      (incomingFinish && !previousFinish) ||
      !previous ||
      stamp >= previous.stamp
    ) {
      stages[stage] = {
        status,
        reportDate: reportDate || createdAt.slice(0, 10),
        stamp,
      };
      target.set(key, stages);
    }
  });
}

const ONGOING_ICON = "bi-arrow-repeat";

function progressOf(stages = {}) {
  const drafter = statusKey(stages.drafter?.status);
  const adminIsFinished = statusKey(stages.admin?.status) === "finish";
  const drafterReportedAfterAdmin =
    stages.drafter &&
    stages.admin &&
    stages.drafter.stamp >= stages.admin.stamp;

  // Admin Finish -> sedang di Drafter
  if (adminIsFinished && !drafterReportedAfterAdmin) {
    return {
      key: "drafter",
      label: "Drafter",
      icon: ONGOING_ICON,
      title: "Admin Finish; segment sedang di Drafter.",
    };
  }

  // Drafter Finish -> segment selesai
  if (drafter === "finish") {
    return {
      key: "finish",
      label: "Segment finish",
      icon: "",
      title: "Drafter Finish; segment selesai.",
    };
  }

  if (drafter === "continue") {
    return { key: "continue", label: "Continue", icon: "", title: "Drafter Continue." };
  }
  if (statusKey(stages.admin?.status) === "continue") {
    return { key: "continue", label: "Continue", icon: "", title: "Admin Continue." };
  }
  if (statusKey(stages.field?.status) === "continue") {
    return { key: "continue", label: "Continue", icon: "", title: "Lapangan Continue." };
  }

  // Lapangan Finish -> sedang di Admin
  if (statusKey(stages.field?.status) === "finish") {
    return {
      key: "admin",
      label: "Admin",
      icon: ONGOING_ICON,
      title: "Lapangan Finish; segment sedang di Admin.",
    };
  }

  return {
    key: "not_started",
    label: "-",
    icon: "",
    title: "Belum ada status Finish atau Continue.",
  };
}

function stageCell(stage, stageName) {
  if (!stage) return <span className="reviewer-stage-empty">-</span>;
  const key = statusKey(stage.status);
  const isFinish = key === "finish";
  const isContinue = key === "continue";
  const icon = isFinish
    ? "bi-check-circle-fill"
    : isContinue
      ? ""
      : "bi-info-circle";
  const label = isFinish ? `Finish ${stageName}` : isContinue ? "Continue" : stage.status || "Dilaporkan";
  const title = `${label} · ${formatDate(stage.reportDate)}`;

  return (
    <span
      className={`reviewer-stage reviewer-stage-${key || "reported"}`}
      title={title}
      aria-label={title}
    >
      {icon && <i className={`bi ${icon}`} aria-hidden="true" />}
      {(isFinish || isContinue) && <strong>{label}</strong>}
    </span>
  );
}

export default function ReviewerPage() {
  const navigate = useNavigate();
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [spkRecords, setSpkRecords] = useState([]);
  const [segments, setSegments] = useState([]);
  const [fieldReports, setFieldReports] = useState([]);
  const [officeReports, setOfficeReports] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [tab, setTab] = useState("spk");
  const [savingSpk, setSavingSpk] = useState("");

  // reviewer mengubah status SPK: ON GOING atau CLOSE
  const changeSpkStatus = async (spkNumber, nextStatus) => {
    const previous = spkRecords;
    setSavingSpk(String(spkNumber));
    setError("");
    setSpkRecords((records) =>
      records.map((record) =>
        String(record.spk_number) === String(spkNumber)
          ? { ...record, status: nextStatus }
          : record,
      ),
    );

    const { error: updateError } = await supabase
      .from("spk")
      .update({ status: nextStatus })
      .eq("spk_number", spkNumber);

    if (updateError) {
      setSpkRecords(previous);
      setError(`Gagal mengubah status SPK ${spkNumber}: ${updateError.message}`);
    }
    setSavingSpk("");
  };

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const [spkRows, segmentRows, fieldRows, officeRows, employeeRows] =
          await Promise.all([
            fetchAllRows("spk", "spk_number, open_spk, close_spk, status", [
              "spk_number",
            ]),
            fetchAllRows(
              "segments",
              "spk_number, work_order, no_segment, segment_desc, location, status",
              ["spk_number", "work_order"],
            ),
            fetchAllRows("field_daily_reports", "*", ["id"]),
            fetchAllRows("daily_report_office", "*", ["daily_admin_id"]),
            fetchAllRows(
              "employees",
              "no_batch, employee_name, employee_position",
              ["no_batch"],
            ),
          ]);

        if (!active) return;
        setSpkRecords(spkRows);
        setSegments(segmentRows);
        setFieldReports(fieldRows);
        setOfficeReports(officeRows);
        setEmployees(employeeRows);
        setUpdatedAt(new Date().toISOString());
      } catch (loadError) {
        if (active) {
          setError(loadError?.message || "Gagal memuat progress SPK.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const employeeMap = useMemo(
    () =>
      new Map(
        employees.map((employee) => [
          normalizeIdentifier(employee.no_batch),
          employee,
        ]),
      ),
    [employees],
  );

  const segmentRows = useMemo(() => {
    const latest = new Map();
    latestByStage(
      fieldReports,
      (row) => row.spk_no,
      (row) => row.work_order,
      (row) => row.status,
      "field",
      latest,
      { finishIsFinal: true },
    );

    const adminRows = [];
    const drafterRows = [];
    officeReports.forEach((row) => {
      const reportRole = String(row.report_role ?? "").trim().toUpperCase();
      const employee = employeeMap.get(normalizeIdentifier(row.no_batch));
      const employeePosition = String(
        employee?.employee_position ?? "",
      ).trim().toUpperCase();
      const isDrafter =
        reportRole === "DRAFTER" ||
        (reportRole !== "ADMIN" && employeePosition === "DRAFTER");

      (isDrafter ? drafterRows : adminRows).push(row);
    });

    latestByStage(
      adminRows,
      (row) => row.spk_number,
      (row) => row.work_order,
      (row) => row.status_report,
      "admin",
      latest,
    );
    latestByStage(
      drafterRows,
      (row) => row.spk_number,
      (row) => row.work_order,
      (row) => row.status_report,
      "drafter",
      latest,
    );

    return segments.map((segment) => {
      const stages =
        latest.get(segmentKey(segment.spk_number, segment.work_order)) ?? {};
      return {
        ...segment,
        stages,
        progress: progressOf(stages),
      };
    });
  }, [segments, fieldReports, officeReports, employeeMap]);

  // SPK yang di-CLOSE keluar dari total SPK, total segment, segment on going, dan segment finish
  const summary = useMemo(() => {
    const closedKeys = new Set(
      spkRecords
        .filter(isClosedSpk)
        .map((spk) => normalizeIdentifier(spk.spk_number)),
    );
    const activeSegments = segmentRows.filter(
      (segment) => !closedKeys.has(normalizeIdentifier(segment.spk_number)),
    );
    const finished = activeSegments.filter(isFinishedSegment).length;

    return {
      activeSpk: spkRecords.length - closedKeys.size,
      activeSegments: activeSegments.length,
      finished,
      ongoing: activeSegments.length - finished,
      closedSpk: closedKeys.size,
    };
  }, [segmentRows, spkRecords]);

  const dailyCounts = useMemo(
    () => ({
      admin: countDailyGroups(officeReports, "ADMIN"),
      drafter: countDailyGroups(officeReports, "DRAFTER"),
      lapangan: fieldReports.length,
    }),
    [officeReports, fieldReports],
  );

  // baris tabel Daftar SPK (satu SPK = satu baris, segment-nya ada di dropdown detail)
  const spkRows = useMemo(() => {
    const bySpk = new Map();
    segmentRows.forEach((segment) => {
      const key = normalizeIdentifier(segment.spk_number);
      if (!bySpk.has(key)) bySpk.set(key, []);
      bySpk.get(key).push(segment);
    });

    return spkRecords.map((spk) => {
      const key = normalizeIdentifier(spk.spk_number);
      const rows = (bySpk.get(key) ?? []).sort(
        (a, b) =>
          (Number(a.no_segment) || 0) - (Number(b.no_segment) || 0) ||
          (Number(a.work_order) || 0) - (Number(b.work_order) || 0),
      );
      return {
        key,
        spk,
        spk_number: spk.spk_number,
        rows,
        total: rows.length,
        finished: rows.filter(isFinishedSegment).length,
      };
    });
  }, [spkRecords, segmentRows]);

  const spkColumns = useMemo(
    () => [
      {
        key: "spk_number",
        label: "No. SPK",
        type: "text",
        get: (r) => String(r.spk.spk_number ?? ""),
        render: (r) => <strong>{r.spk.spk_number}</strong>,
      },
      {
        key: "open_spk",
        label: "Open",
        type: "text",
        filter: false,
        get: (r) => String(r.spk.open_spk ?? "").slice(0, 10),
        render: (r) => formatDate(r.spk.open_spk),
      },
      {
        key: "close_spk",
        label: "Close",
        type: "text",
        filter: false,
        get: (r) => String(r.spk.close_spk ?? "").slice(0, 10),
        render: (r) => formatDate(r.spk.close_spk),
      },
      {
        key: "segments_total",
        label: "Segment",
        type: "number",
        filter: false,
        get: (r) => r.total,
      },
      {
        key: "segments_finish",
        label: "Segment finish",
        type: "number",
        filter: false,
        get: (r) => r.finished,
        render: (r) => `${r.finished} / ${r.total}`,
      },
      {
        key: "status",
        label: "Status SPK",
        type: "select",
        get: (r) =>
          SPK_STATUSES.includes(normalizeStatus(r.spk.status))
            ? normalizeStatus(r.spk.status)
            : "ON GOING",
        render: (r) => {
          const current = SPK_STATUSES.includes(normalizeStatus(r.spk.status))
            ? normalizeStatus(r.spk.status)
            : "ON GOING";
          return (
            <select
              aria-label={`Status SPK ${r.spk.spk_number}`}
              value={current}
              disabled={savingSpk === String(r.spk.spk_number)}
              onChange={(event) =>
                changeSpkStatus(r.spk.spk_number, event.target.value)
              }
              className={
                current === "CLOSE"
                  ? "reviewer-spk-select reviewer-spk-select-close"
                  : "reviewer-spk-select"
              }
            >
              {SPK_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [savingSpk, spkRecords],
  );

  const progressClass = (key) => `reviewer-progress reviewer-progress-${key}`;

  const renderSpkDetail = (row) =>
    row.rows.length === 0 ? (
      <p className="reviewer-no-segments">Belum ada segment pada SPK ini.</p>
    ) : (
      <div className="sp-table-scroll">
        <table className="sp-table reviewer-table">
          <thead>
            <tr>
              <th>No. segment</th>
              <th>Work order</th>
              <th>Deskripsi</th>
              <th>Lokasi</th>
              <th>Status</th>
              <th>Progress</th>
              <th>Lapangan</th>
              <th>Admin</th>
              <th>Drafter</th>
            </tr>
          </thead>
          <tbody>
            {row.rows.map((segment) => (
              <tr key={segmentKey(row.spk.spk_number, segment.work_order)}>
                <td>{segment.no_segment ?? "-"}</td>
                <td>{segment.work_order ?? "-"}</td>
                <td>{segment.segment_desc || "-"}</td>
                <td>{segment.location || "-"}</td>
                <td>
                  <span
                    className={
                      isFinishedSegment(segment)
                        ? "reviewer-seg-status reviewer-seg-finish"
                        : "reviewer-seg-status"
                    }
                  >
                    {isFinishedSegment(segment) ? "FINISH" : "ON GOING"}
                  </span>
                </td>
                <td>
                  <span
                    className={progressClass(segment.progress.key)}
                    title={segment.progress.title}
                    aria-label={segment.progress.title}
                  >
                    {segment.progress.icon && (
                      <i className={`bi ${segment.progress.icon}`} aria-hidden="true" />
                    )}
                    {segment.progress.label && <span>{segment.progress.label}</span>}
                  </span>
                </td>
                <td>{stageCell(segment.stages.field, "Lapangan")}</td>
                <td>{stageCell(segment.stages.admin, "Admin")}</td>
                <td>{stageCell(segment.stages.drafter, "Drafter")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  const handleLogout = async () => {
    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) {
      setError(`Gagal keluar: ${logoutError.message}`);
      return;
    }
    navigate("/login", { replace: true });
  };

  return (
    <div className="appointment-page df-page sp-page reviewer-page">
      <Header />
      <main className="main">
        <div className="reviewer-shell">
          <div className="sp-page-head">
            <div>
              <h1 className="sp-title">Review Progress SPK</h1>
              <p className="sp-sub">
                Status laporan terbaru per segment
                {updatedAt
                  ? ` · diperbarui ${new Date(updatedAt).toLocaleTimeString(
                      "id-ID",
                      { hour: "2-digit", minute: "2-digit" },
                    )}`
                  : ""}
              </p>
            </div>
            <div className="reviewer-actions">
              <button
                type="button"
                className="sp-btn sp-btn-outline"
                onClick={() => setReloadKey((key) => key + 1)}
                disabled={loading}
              >
                <i className="bi bi-arrow-repeat" />
                {loading ? "Memuat..." : "Refresh"}
              </button>
              <button
                type="button"
                className="sp-btn sp-btn-outline"
                onClick={handleLogout}
              >
                <i className="bi bi-box-arrow-right" />
                Keluar
              </button>
            </div>
          </div>

          {error && (
            <div className="sp-alert sp-alert-error" role="alert">
              {error}
            </div>
          )}

          {!loading && !error && officeReports.length === 0 && (
            <div className="sp-alert sp-alert-error" role="alert">
              Data daily admin/drafter kosong. Jika datanya sebenarnya ada, akun ini
              kemungkinan belum punya izin membaca tabel daily_report_office.
            </div>
          )}

          {loading && segmentRows.length === 0 ? (
            <div className="sp-card sp-loading">Memuat progress SPK...</div>
          ) : (
            <>
              <div className="reviewer-summary">
                <div className="sp-card">
                  <span>Total SPK &amp; segment</span>
                  <strong>
                    {summary.activeSpk} <small>SPK</small> · {summary.activeSegments}{" "}
                    <small>segment</small>
                  </strong>
                </div>
                <div className="sp-card">
                  <span>Segment on going</span>
                  <strong>{summary.ongoing}</strong>
                </div>
                <div className="sp-card">
                  <span>Segment finish</span>
                  <strong>{summary.finished}</strong>
                </div>
                <div className="sp-card">
                  <span>SPK close</span>
                  <strong>{summary.closedSpk}</strong>
                </div>
              </div>

              <div className="sp-card reviewer-tabs-card">
                <div className="sp-tabs" role="tablist">
                  {TABS.map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={tab === id}
                      className={tab === id ? "sp-tab active" : "sp-tab"}
                      onClick={() => setTab(id)}
                    >
                      {label}
                      {id === "spk" ? (
                        <span className="sp-count">{spkRecords.length}</span>
                      ) : (
                        <span className="sp-count">{dailyCounts[id]}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {tab !== "spk" && (
                <div className="sp-card">
                  <DailyTables
                    tab={tab}
                    officeRows={officeReports}
                    fieldRows={fieldReports}
                    employees={employees}
                    segments={segments}
                  />
                </div>
              )}

              {tab === "spk" && (
                <div className="sp-card">
                  <DataTable
                    columns={spkColumns}
                    rows={spkRows}
                    rowKey={(r) => r.key}
                    emptyText="Belum ada SPK."
                    searchGet={(r) =>
                      r.rows
                        .map((segment) =>
                          [
                            segment.work_order,
                            segment.no_segment,
                            segment.segment_desc,
                            segment.location,
                          ].join(" "),
                        )
                        .join(" | ")
                    }
                    searchPlaceholder="Cari segment (work order, deskripsi, lokasi)..."
                    renderDetail={(r) => renderSpkDetail(r)}
                  />
                  <DailyTableStyles />
                  <p className="reviewer-legend">
                    Lapangan Finish berarti segment sedang di <strong>Admin</strong>;
                    Admin Finish berarti sedang di <strong>Drafter</strong>; Drafter
                    Finish berarti <strong>Segment finish</strong>.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
      <style>{`
        .reviewer-page > .main {
          padding-top: 124px;
        }
        .reviewer-shell {
          box-sizing: border-box;
          width: 100%;
          max-width: 1480px;
          margin: 0 auto;
          padding: 18px 24px 48px;
        }
        .reviewer-actions {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }
        .reviewer-summary {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin-bottom: 16px;
        }
        .reviewer-summary .sp-card {
          display: flex;
          flex-direction: column;
          gap: 5px;
          color: #6b7587;
          font-size: 13px;
        }
        .reviewer-summary strong {
          color: #111827;
          font-size: 24px;
        }
        .reviewer-summary strong small {
          color: #6b7587;
          font-size: 12px;
          font-weight: 500;
        }
        .reviewer-tabs-card {
          padding-bottom: 0;
          margin-bottom: 16px;
        }
        .reviewer-spk-select {
          min-height: 32px;
          padding: 4px 8px;
          border: 1px solid #cfd5de;
          border-radius: 7px;
          background: #fff;
          font-size: 12px;
          font-weight: 600;
          color: #14663a;
        }
        .reviewer-spk-select-close {
          background: #fdecec;
          color: #b42318;
        }
        .reviewer-seg-status {
          padding: 3px 8px;
          border-radius: 999px;
          background: #fff4df;
          color: #b45309;
          font-size: 10px;
          font-weight: 700;
          white-space: nowrap;
        }
        .reviewer-seg-finish {
          background: #dbeafe;
          color: #1d4ed8;
        }
        .reviewer-filters {
          display: flex;
          align-items: end;
          gap: 12px;
          margin-bottom: 16px;
        }
        .reviewer-filters label {
          display: grid;
          gap: 5px;
          width: min(100%, 360px);
          color: #4b5568;
          font-size: 12px;
          font-weight: 600;
        }
        .reviewer-filters input,
        .reviewer-filters select {
          min-height: 38px;
          padding: 7px 10px;
          border: 1px solid #cfd5de;
          border-radius: 7px;
          background: #fff;
          color: #111827;
          font-size: 13px;
          font-weight: 400;
        }
        .reviewer-search-select {
          position: relative;
          font-weight: 400;
        }
        .reviewer-search-select-control {
          display: flex;
          align-items: center;
          min-height: 38px;
          border: 1px solid #cfd5de;
          border-radius: 7px;
          background: #fff;
        }
        .reviewer-search-select-control:focus-within {
          border-color: #7aa7f8;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
        }
        .reviewer-search-select-control input {
          width: 100%;
          min-width: 0;
          min-height: 36px;
          border: 0;
          outline: 0;
          box-shadow: none;
        }
        .reviewer-search-select-control input:focus {
          border: 0;
          box-shadow: none;
        }
        .reviewer-search-select-control > button {
          display: grid;
          place-items: center;
          flex: 0 0 36px;
          height: 36px;
          border: 0;
          background: transparent;
          color: #6b7587;
          cursor: pointer;
        }
        .reviewer-search-select-options {
          position: absolute;
          z-index: 20;
          top: calc(100% + 5px);
          right: 0;
          left: 0;
          display: grid;
          max-height: 260px;
          overflow-y: auto;
          padding: 5px;
          border: 1px solid #d9dee5;
          border-radius: 8px;
          background: #fff;
          box-shadow: 0 10px 24px rgba(17, 24, 39, 0.14);
        }
        .reviewer-search-select-options button {
          padding: 9px 10px;
          border: 0;
          border-radius: 5px;
          background: #fff;
          color: #374151;
          font-size: 13px;
          text-align: left;
          cursor: pointer;
        }
        .reviewer-search-select-options button:hover,
        .reviewer-search-select-options button[aria-selected="true"] {
          background: #eef4ff;
          color: #1d4ed8;
        }
        .reviewer-search-select-empty {
          padding: 10px;
          color: #8a94a3;
          font-size: 12px;
        }
        .reviewer-spk-list {
          display: grid;
          gap: 14px;
        }
        .reviewer-spk-card {
          padding: 0;
          overflow: hidden;
        }
        .reviewer-spk-card > summary {
          list-style: none;
          cursor: pointer;
        }
        .reviewer-spk-card > summary::-webkit-details-marker {
          display: none;
        }
        .reviewer-spk-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 14px 16px;
          border-bottom: 1px solid #eef1f5;
        }
        .reviewer-spk-chevron {
          margin-left: auto;
          color: #6b7587;
          transition: transform 160ms ease;
        }
        .reviewer-spk-card[open] .reviewer-spk-chevron {
          transform: rotate(180deg);
        }
        .reviewer-spk-title {
          display: grid;
          gap: 3px;
        }
        .reviewer-spk-title > strong {
          margin: 0;
          color: #111827;
          font-size: 16px;
          font-weight: 700;
        }
        .reviewer-spk-title > small {
          color: #6b7587;
          font-size: 12px;
        }
        .reviewer-spk-head > strong {
          color: #4b5568;
          font-size: 12px;
          white-space: nowrap;
        }
        .reviewer-table {
          border: 0;
        }
        .reviewer-table th,
        .reviewer-table td {
          white-space: nowrap;
        }
        .reviewer-stage {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }
        .reviewer-stage > i {
          font-size: 13px;
        }
        .reviewer-stage-finish > i {
          color: #16a34a;
        }
        .reviewer-stage-continue > i {
          color: #d97706;
        }
        .reviewer-stage strong {
          color: #374151;
          font-size: 11px;
          font-weight: 600;
        }
        .reviewer-stage-empty {
          color: #8a94a3;
          font-size: 11px;
        }
        .reviewer-progress {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 3px 7px;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 700;
          white-space: nowrap;
        }
        .reviewer-progress i {
          font-size: 11px;
        }
        .reviewer-progress-admin,
        .reviewer-progress-drafter {
          background: #fff4df;
          color: #b45309;
        }
        .reviewer-progress-finish {
          background: #dbeafe;
          color: #1d4ed8;
        }
        .reviewer-progress-continue {
          padding: 4px 6px;
          background: #f1f3f6;
          color: #5b6573;
        }
        .reviewer-progress-not_started {
          background: #f1f3f6;
          color: #5b6573;
        }
        .reviewer-no-segments {
          margin: 0;
          padding: 16px;
          color: #8a94a3;
          font-size: 13px;
        }
        .reviewer-legend {
          margin: 14px 2px 0;
          color: #6b7587;
          font-size: 12px;
        }
        @media (max-width: 760px) {
          .reviewer-page > .main {
            padding-top: 124px;
          }
          .reviewer-shell {
            padding: 18px 12px 36px;
          }
          .reviewer-summary {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .reviewer-filters {
            align-items: stretch;
            flex-direction: column;
          }
          .reviewer-filters label {
            width: 100%;
          }
          .reviewer-spk-head {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>
    </div>
  );
}