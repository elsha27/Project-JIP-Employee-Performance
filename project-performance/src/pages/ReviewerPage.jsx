import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../components/header";
import Footer from "../components/footer";
import { supabase } from "../lib/supabase";
import "../../public/assets/css/main.css";

const PAGE_SIZE = 1000;

const STAGE_FILTERS = [
  { value: "", label: "Semua progres" },
  { value: "ready", label: "Siap" },
  { value: "drafter", label: "Drafter" },
  { value: "finish_field", label: "Finish Lapangan" },
  { value: "continue", label: "Continue" },
];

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

async function fetchAllRows(table, columns) {
  const rows = [];

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .range(rows.length, rows.length + PAGE_SIZE - 1);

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

function progressOf(stages = {}) {
  const drafter = statusKey(stages.drafter?.status);
  const adminIsFinished = statusKey(stages.admin?.status) === "finish";
  const drafterReportedAfterAdmin =
    stages.drafter &&
    stages.admin &&
    stages.drafter.stamp >= stages.admin.stamp;

  if (adminIsFinished && !drafterReportedAfterAdmin) {
    return {
      key: "drafter",
      label: "Drafter",
      icon: "bi-pencil-square",
      title: "Admin Finish; segment dilanjutkan ke Drafter.",
    };
  }

  if (drafter === "finish") {
    return {
      key: "ready",
      label: "Siap",
      icon: "bi-check-circle-fill",
      title: "Laporan terbaru Drafter berstatus Finish.",
    };
  }
  if (drafter === "continue") {
    return {
      key: "continue",
      label: "",
      icon: "bi-hourglass-split",
      title: "Drafter Continue.",
    };
  }

  if (statusKey(stages.admin?.status) === "continue") {
    return {
      key: "continue",
      label: "",
      icon: "bi-hourglass-split",
      title: "Admin Continue.",
    };
  }
  if (statusKey(stages.field?.status) === "continue") {
    return {
      key: "continue",
      label: "",
      icon: "bi-hourglass-split",
      title: "Lapangan Continue.",
    };
  }
  if (statusKey(stages.field?.status) === "finish") {
    return {
      key: "finish_field",
      label: "Finish Lapangan",
      icon: "bi-check-circle-fill",
      title: "Lapangan Finish; menunggu proses Admin.",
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
      ? "bi-hourglass-split"
      : "bi-info-circle";
  const label = isFinish ? `Finish ${stageName}` : stage.status || "Dilaporkan";
  const title = `${label} · ${formatDate(stage.reportDate)}`;

  return (
    <span
      className={`reviewer-stage reviewer-stage-${key || "reported"}`}
      title={title}
      aria-label={title}
    >
      <i className={`bi ${icon}`} aria-hidden="true" />
      {isFinish && <strong>{label}</strong>}
    </span>
  );
}

function SearchSelect({ options, value, onChange }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const listId = "reviewer-spk-options";
  const filteredOptions = options
    .filter((option) =>
      option.label.toLocaleLowerCase("id").includes(query.trim().toLocaleLowerCase("id")),
    )
    .slice(0, 50);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [open]);

  const choose = (option) => {
    setQuery(option.value ? option.label : "");
    onChange(option.value);
    setOpen(false);
  };

  return (
    <div className="reviewer-search-select" ref={rootRef}>
      <div className="reviewer-search-select-control">
        <input
          type="search"
          role="combobox"
          aria-label="Cari dan pilih SPK"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          value={query}
          placeholder="Ketik nomor SPK untuk mencari..."
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            onChange("");
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
            if (event.key === "ArrowDown") setOpen(true);
            if (event.key === "Enter" && open && filteredOptions[0]) {
              event.preventDefault();
              choose(filteredOptions[0]);
            }
          }}
        />
        {value ? (
          <button
            type="button"
            aria-label="Hapus pilihan SPK"
            onClick={() => {
              setQuery("");
              onChange("");
              setOpen(false);
            }}
          >
            <i className="bi bi-x-lg" />
          </button>
        ) : (
          <button
            type="button"
            aria-label="Tampilkan daftar SPK"
            aria-expanded={open}
            onClick={() => setOpen((isOpen) => !isOpen)}
          >
            <i className={`bi ${open ? "bi-chevron-up" : "bi-chevron-down"}`} />
          </button>
        )}
      </div>
      {open && (
        <div
          className="reviewer-search-select-options"
          id={listId}
          role="listbox"
        >
          <button
            type="button"
            role="option"
            aria-selected={!value}
            onClick={() => choose({ value: "", label: "Semua SPK" })}
          >
            Semua SPK
          </button>
          {filteredOptions.map((option) => (
            <button
              type="button"
              role="option"
              aria-selected={value === option.value}
              key={option.value}
              onClick={() => choose(option)}
            >
              {option.label}
            </button>
          ))}
          {filteredOptions.length === 0 && (
            <span className="reviewer-search-select-empty">
              SPK tidak ditemukan.
            </span>
          )}
        </div>
      )}
    </div>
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
  const [search, setSearch] = useState("");
  const [selectedSpk, setSelectedSpk] = useState("");
  const [progressFilter, setProgressFilter] = useState("");

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const [spkRows, segmentRows, fieldRows, officeRows, employeeRows] =
          await Promise.all([
            fetchAllRows("spk", "spk_number, open_spk, close_spk"),
            fetchAllRows(
              "segments",
              "spk_number, work_order, no_segment, segment_desc, location",
            ),
            fetchAllRows(
              "field_daily_reports",
              "spk_no, work_order, report_date, created_at, status",
            ),
            fetchAllRows(
              "daily_report_office",
              "spk_number, work_order, report_date, created_at, status_report, report_role, no_batch",
            ),
            fetchAllRows(
              "employees",
              "no_batch, employee_position",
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

  const summary = useMemo(() => {
    const ready = segmentRows.filter(
      (segment) => segment.progress.key === "ready",
    ).length;
    const worked = segmentRows.filter(
      (segment) => segment.progress.key !== "not_started",
    ).length;
    return { ready, worked };
  }, [segmentRows]);

  const summaryBySpk = useMemo(() => {
    const counts = new Map();
    segmentRows.forEach((segment) => {
      const key = normalizeIdentifier(segment.spk_number);
      const count = counts.get(key) ?? { total: 0, ready: 0 };
      count.total += 1;
      if (segment.progress.key === "ready") count.ready += 1;
      counts.set(key, count);
    });
    return counts;
  }, [segmentRows]);

  const spkOptions = useMemo(
    () =>
      spkRecords.map((spk) => ({
        value: normalizeIdentifier(spk.spk_number),
        label: `SPK ${spk.spk_number} · ${formatDate(spk.open_spk)} – ${formatDate(spk.close_spk)}`,
      })),
    [spkRecords],
  );

  const groupedSpks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    const candidates = segmentRows.filter(
      (segment) =>
        !progressFilter || segment.progress.key === progressFilter,
    );

    return [...spkRecords]
      .sort((a, b) =>
        String(a.spk_number ?? "").localeCompare(
          String(b.spk_number ?? ""),
          "id",
          { numeric: true },
        ),
      )
      .map((spk) => {
        const spkKey = normalizeIdentifier(spk.spk_number);
        const rows = candidates
          .filter(
            (segment) => normalizeIdentifier(segment.spk_number) === spkKey,
          )
          .filter(
            (segment) =>
              !query ||
              [
                segment.work_order,
                segment.no_segment,
                segment.segment_desc,
                segment.location,
              ].some((value) =>
                String(value ?? "").toLocaleLowerCase("id").includes(query),
              ),
          )
          .sort(
            (a, b) =>
              (Number(a.no_segment) || 0) - (Number(b.no_segment) || 0) ||
              (Number(a.work_order) || 0) - (Number(b.work_order) || 0),
          );

        return { spk, rows };
      })
      .filter(({ spk, rows }) => {
        if (
          selectedSpk &&
          normalizeIdentifier(spk.spk_number) !== selectedSpk
        ) {
          return false;
        }
        return (!query && !progressFilter) || rows.length > 0;
      });
  }, [spkRecords, segmentRows, search, progressFilter, selectedSpk]);

  const progressClass = (key) => `reviewer-progress reviewer-progress-${key}`;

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

          {loading && segmentRows.length === 0 ? (
            <div className="sp-card sp-loading">Memuat progress SPK...</div>
          ) : (
            <>
              <div className="reviewer-summary">
                <div className="sp-card">
                  <span>Total SPK</span>
                  <strong>{spkRecords.length}</strong>
                </div>
                <div className="sp-card">
                  <span>Total segment</span>
                  <strong>{segmentRows.length}</strong>
                </div>
                <div className="sp-card">
                  <span>Segment dikerjakan</span>
                  <strong>{summary.worked}</strong>
                </div>
                <div className="sp-card">
                  <span>Segment siap</span>
                  <strong>{summary.ready}</strong>
                </div>
              </div>

              <div className="sp-card reviewer-filters">
                <label>
                  Pilih SPK
                  <SearchSelect
                    options={spkOptions}
                    value={selectedSpk}
                    onChange={setSelectedSpk}
                  />
                </label>
                <label>
                  Cari segment
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Work order, deskripsi, lokasi..."
                  />
                </label>
                <label>
                  Progres
                  <select
                    value={progressFilter}
                    onChange={(event) =>
                      setProgressFilter(event.target.value)
                    }
                  >
                    {STAGE_FILTERS.map((filter) => (
                      <option key={filter.value} value={filter.value}>
                        {filter.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="reviewer-spk-list">
                {groupedSpks.length === 0 ? (
                  <div className="sp-card sp-empty">
                    Tidak ada SPK atau segment yang cocok.
                  </div>
                ) : (
                  groupedSpks.map(({ spk, rows }) => {
                    const counts =
                      summaryBySpk.get(
                        normalizeIdentifier(spk.spk_number),
                      ) ?? { total: 0, ready: 0 };

                    return (
                      <details
                        className="sp-card reviewer-spk-card"
                        key={normalizeIdentifier(spk.spk_number)}
                      >
                        <summary className="reviewer-spk-head">
                          <span className="reviewer-spk-title">
                            <strong>SPK {spk.spk_number}</strong>
                            <small>
                              Open: {formatDate(spk.open_spk)}
                              <span aria-hidden="true"> · </span>
                              Close: {formatDate(spk.close_spk)}
                            </small>
                          </span>
                          <strong>
                            {counts.ready} siap / {counts.total} segment
                          </strong>
                          <i
                            className="bi bi-chevron-down reviewer-spk-chevron"
                            aria-hidden="true"
                          />
                        </summary>

                        {rows.length === 0 ? (
                          <p className="reviewer-no-segments">
                            {counts.total === 0
                              ? "Belum ada segment pada SPK ini."
                              : "Tidak ada segment yang cocok dengan filter."}
                          </p>
                        ) : (
                          <div className="sp-table-scroll">
                            <table className="sp-table reviewer-table">
                              <thead>
                                <tr>
                                  <th>No. segment</th>
                                  <th>Work order</th>
                                  <th>Deskripsi</th>
                                  <th>Lokasi</th>
                                  <th>Progress</th>
                                  <th>Lapangan</th>
                                  <th>Admin</th>
                                  <th>Drafter</th>
                                </tr>
                              </thead>
                              <tbody>
                                {rows.map((segment) => (
                                  <tr
                                    key={segmentKey(
                                      spk.spk_number,
                                      segment.work_order,
                                    )}
                                  >
                                    <td>{segment.no_segment ?? "-"}</td>
                                    <td>{segment.work_order ?? "-"}</td>
                                    <td>{segment.segment_desc || "-"}</td>
                                    <td>{segment.location || "-"}</td>
                                    <td>
                                      <span
                                        className={progressClass(
                                          segment.progress.key,
                                        )}
                                        title={segment.progress.title}
                                        aria-label={segment.progress.title}
                                      >
                                        {segment.progress.icon && (
                                          <i
                                            className={`bi ${segment.progress.icon}`}
                                            aria-hidden="true"
                                          />
                                        )}
                                        {segment.progress.label && (
                                          <span>{segment.progress.label}</span>
                                        )}
                                      </span>
                                    </td>
                                    <td>
                                      {stageCell(segment.stages.field, "Lapangan")}
                                    </td>
                                    <td>
                                      {stageCell(segment.stages.admin, "Admin")}
                                    </td>
                                    <td>
                                      {stageCell(segment.stages.drafter, "Drafter")}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </details>
                    );
                  })
                )}
              </div>

              <p className="reviewer-legend">
                Admin Finish mengalihkan status ringkas ke <strong>Drafter</strong>;
                Drafter Finish berarti <strong>Siap</strong>. Status Continue
                ditampilkan dengan ikon jam pasir.
              </p>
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
        .reviewer-progress-ready {
          background: #e8f6ee;
          color: #14663a;
        }
        .reviewer-progress-drafter {
          background: #eaf1ff;
          color: #1d4ed8;
        }
        .reviewer-progress-continue {
          padding: 4px 6px;
          background: #fff4df;
          color: #b45309;
        }
        .reviewer-progress-finish_field {
          background: #e8f6ee;
          color: #14663a;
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
