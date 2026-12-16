
import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../components/header";
import Footer from "../components/footer";
import { supabase } from "../lib/supabase";
import FieldDailyReportImport from "./Field/FieldDailyReportImport";
import "../../public/assets/css/main.css";

const FORM_BY_POSITION = {
  admin: { path: "/formDailyOffice", label: "+ Input Daily Admin" },
  pmcow: { path: "/formDailyTeknisi", label: "+ Input Daily Lapangan" },
  drafter: { path: "/formDailyOffice", label: "+ Input Daily Drafter" },
};

const normalizePosition = (v) =>
  String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");

const PAGE_SIZE = 10;

const toLocalDate = (ts) =>
  ts ? new Date(ts).toLocaleDateString("en-CA") : "";

const fmtDate = (iso) => {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

const fmtDateTime = (ts) =>
  ts
    ? new Date(ts).toLocaleString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

const hhmm = (t) => (t ? String(t).slice(0, 5) : "");

const normalizeWorkOrder = (value) => String(value ?? "").trim();

// =====================================================
// FUNGSI FILTER
// =====================================================

const isEmptyFilter = (filter) => {
  if (filter == null || filter === "") return true;

  if (typeof filter === "object") {
    return !filter.from && !filter.to;
  }

  return false;
};

const matches = (column, row, filter) => {
  if (column.filter === false || isEmptyFilter(filter)) {
    return true;
  }

  const value = column.get ? column.get(row) : row[column.key];

  if (column.single) {
    return String(value ?? "") === String(filter);
  }

  if (typeof filter === "object") {
    const currentValue =
      column.type === "number" ? Number(value) : String(value ?? "");

    if (filter.from !== "") {
      if (
        column.type === "number"
          ? currentValue < Number(filter.from)
          : currentValue < filter.from
      ) {
        return false;
      }
    }

    if (filter.to !== "") {
      if (
        column.type === "number"
          ? currentValue > Number(filter.to)
          : currentValue > filter.to
      ) {
        return false;
      }
    }

    return true;
  }

  return String(value ?? "")
    .toLowerCase()
    .includes(String(filter).toLowerCase());
};

// =====================================================
// KOLOM DAILY ADMIN
// =====================================================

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

// =====================================================
// KOLOM DAILY LAPANGAN
// =====================================================

const fieldColumns = (batchMap, segmentMap) => [
  {
    key: "report_date",
    label: "Tanggal",
    type: "date",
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
    get: (r) => batchMap[r.batch_pmcow]?.employee_name ?? r.batch_pmcow ?? "",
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
      const key = normalizeWorkOrder(r.work_order);
      const list = segmentMap[key] ?? [];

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

// =====================================================
// KOMPONEN DATA TABLE
// =====================================================

function DataTable({ columns, rows, emptyText }) {
  const [filters, setFilters] = useState({});
  const [sort, setSort] = useState({
    key: null,
    dir: "asc",
  });
  const [page, setPage] = useState(1);

  const selectOptions = useMemo(() => {
    const out = {};

    columns
      .filter((c) => c.type === "select")
      .forEach((c) => {
        out[c.key] = [
          ...new Set(
            rows.map((r) => c.get(r)).filter((v) => v !== "" && v != null),
          ),
        ].sort();
      });

    return out;
  }, [columns, rows]);

  const filtered = useMemo(() => {
    let data = rows.filter((r) =>
      columns.every((c) => matches(c, r, filters[c.key])),
    );

    if (sort.key) {
      const col = columns.find((c) => c.key === sort.key);

      if (col) {
        const mult = sort.dir === "asc" ? 1 : -1;

        data = [...data].sort((a, b) => {
          const va = col.get(a);
          const vb = col.get(b);

          if (va === "" && vb === "") return 0;
          if (va === "") return 1;
          if (vb === "") return -1;

          if (col.type === "number") {
            return (Number(va) - Number(vb)) * mult;
          }

          return (
            String(va).localeCompare(String(vb), "id", {
              numeric: true,
            }) * mult
          );
        });
      }
    }

    return data;
  }, [rows, columns, filters, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const pageRows = filtered.slice(
    (current - 1) * PAGE_SIZE,
    current * PAGE_SIZE,
  );

  const hasFilter = Object.values(filters).some((f) => !isEmptyFilter(f));

  const setText = (key, value) => {
    setFilters((f) => ({
      ...f,
      [key]: value,
    }));

    setPage(1);
  };

  const setRange = (key, part, value) => {
    setFilters((f) => ({
      ...f,
      [key]: {
        from: "",
        to: "",
        ...(f[key] || {}),
        [part]: value,
      },
    }));

    setPage(1);
  };

  const toggleSort = (key) =>
    setSort((s) =>
      s.key !== key
        ? { key, dir: "asc" }
        : s.dir === "asc"
          ? { key, dir: "desc" }
          : { key: null, dir: "asc" },
    );

  const renderFilter = (c) => {
    const f = filters[c.key];

    if (c.filter === false) return null;

    if (c.single) {
      return (
        <input
          type="date"
          value={f ?? ""}
          onChange={(e) => setText(c.key, e.target.value)}
        />
      );
    }

    switch (c.type) {
      case "text":
        return (
          <input
            type="text"
            placeholder="Cari..."
            value={f ?? ""}
            onChange={(e) => setText(c.key, e.target.value)}
          />
        );

      case "select":
        return (
          <select
            value={f ?? ""}
            onChange={(e) => setText(c.key, e.target.value)}
          >
            <option value="">Semua</option>
            {(c.key === "overtime"
              ? ["Ya", "Tidak"]
              : (selectOptions[c.key] ?? [])
            ).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        );

      case "number":
        return (
          <div className="dl-range">
            <input
              type="number"
              placeholder="Min"
              value={f?.from ?? ""}
              onChange={(e) => setRange(c.key, "from", e.target.value)}
            />
            <input
              type="number"
              placeholder="Maks"
              value={f?.to ?? ""}
              onChange={(e) => setRange(c.key, "to", e.target.value)}
            />
          </div>
        );

      case "date":
        return (
          <div className="dl-range">
            <input
              type="date"
              title="Pilih tanggal"
              value={f ?? ""}
              onChange={(e) => setText(c.key, e.target.value)}
            />
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <>
      <div className="dl-toolbar">
        <span>
          {filtered.length} dari {rows.length} data
        </span>

        {hasFilter && (
          <button
            type="button"
            className="df-btn-outline"
            onClick={() => {
              setFilters({});
              setPage(1);
            }}
          >
            Reset filter
          </button>
        )}
      </div>

      <div className="dl-scroll">
        <table className="dl-table">
          <thead>
            <tr>
              <th className="dl-no">No</th>
              {columns.map((c) => (
                <th
                  key={c.key}
                  onClick={() => toggleSort(c.key)}
                  className="dl-sortable"
                >
                  {c.label}
                  <span className="dl-arrow">
                    {sort.key === c.key
                      ? sort.dir === "asc"
                        ? " ▲"
                        : " ▼"
                      : ""}
                  </span>
                </th>
              ))}
            </tr>

            <tr className="dl-filter-row">
              <th />
              {columns.map((c) => (
                <th key={c.key}>{renderFilter(c)}</th>
              ))}
            </tr>
          </thead>

          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="dl-empty">
                  {rows.length === 0
                    ? emptyText
                    : "Tidak ada data yang cocok dengan filter."}
                </td>
              </tr>
            ) : (
              pageRows.map((r, idx) => (
                <tr key={r.daily_admin_id ?? r.id ?? idx}>
                  <td className="dl-no">
                    {(current - 1) * PAGE_SIZE + idx + 1}
                  </td>

                  {columns.map((c) => {
                    const v = c.render ? c.render(r) : c.get(r);

                    return (
                      <td key={c.key}>
                        {v === "" || v == null ? "-" : v}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="dl-pager">
        <button
          type="button"
          className="df-btn-outline"
          disabled={current <= 1}
          onClick={() => setPage(current - 1)}
        >
          ‹ Sebelumnya
        </button>

        <span>
          Halaman {current} / {totalPages}
        </span>

        <button
          type="button"
          className="df-btn-outline"
          disabled={current >= totalPages}
          onClick={() => setPage(current + 1)}
        >
          Berikutnya ›
        </button>
      </div>
    </>
  );
}

// =====================================================
// HALAMAN DAFTAR DAILY
// =====================================================

function DaftarDaily() {
  const navigate = useNavigate();

  const [tab, setTab] = useState("admin");

  const [adminRows, setAdminRows] = useState([]);
  const [fieldRows, setFieldRows] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [segments, setSegments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [position, setPosition] = useState("");

  // STATE MODAL IMPORT
  const [modalImport, setModalImport] = useState(false);

  // ===================================================
  // AMBIL DATA SUPABASE
  // ===================================================

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [adm, fld, emp, seg] = await Promise.all([
        supabase
          .from("daily_report_office")
          .select("*")
          .order("report_date", { ascending: false })
          .order("created_at", { ascending: false }),

        supabase
          .from("field_daily_reports")
          .select("*")
          .order("report_date", { ascending: false })
          .order("created_at", { ascending: false }),

        supabase
          .from("employees")
          .select("no_batch, employee_name, user_id"),

        supabase
          .from("segments")
          .select("work_order, no_segment, segment_desc")
          .order("no_segment", { ascending: true }),
      ]);

      const errs = [
        adm.error && "Daily admin: " + adm.error.message,
        fld.error && "Daily lapangan: " + fld.error.message,
        emp.error && "Karyawan: " + emp.error.message,
        seg.error && "Segment: " + seg.error.message,
      ].filter(Boolean);

      if (errs.length > 0) {
        setError(errs.join(" | "));
      }

      setAdminRows(adm.data ?? []);
      setFieldRows(fld.data ?? []);
      setEmployees(emp.data ?? []);
      setSegments(seg.data ?? []);

      console.log("DATA SEGMENTS:", seg.data);
      console.log("DATA FIELD REPORTS:", fld.data);
    } catch (err) {
      console.error("Gagal memuat daftar daily:", err);
      setError(err.message || "Terjadi kesalahan saat memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ===================================================
  // MENGAMBIL POSISI USER LOGIN
  // ===================================================

  useEffect(() => {
    const loadPosition = async () => {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) return;

        const { data: me, error: meError } = await supabase
          .from("employees")
          .select("employee_position")
          .eq("user_id", user.id)
          .maybeSingle();

        if (meError) throw meError;

        const pos = normalizePosition(me?.employee_position);

        setPosition(pos);
        setTab(pos === "pmcow" ? "lapangan" : "admin");
      } catch (err) {
        console.error("Gagal mengambil posisi user:", err);
      }
    };

    loadPosition();
  }, []);

  // ===================================================
  // MAPPING EMPLOYEE
  // ===================================================

  const batchMap = useMemo(
    () => Object.fromEntries(employees.map((e) => [e.no_batch, e])),
    [employees],
  );

  // ===================================================
  // MAPPING SEGMENT BERDASARKAN WORK ORDER
  // ===================================================

  const segmentMap = useMemo(() => {
    const map = {};

    segments.forEach((segment) => {
      const key = normalizeWorkOrder(segment.work_order);

      if (!key) return;

      if (!map[key]) {
        map[key] = [];
      }

      map[key].push({
        no_segment: segment.no_segment,
        segment_desc: segment.segment_desc,
      });
    });

    Object.keys(map).forEach((key) => {
      map[key].sort((a, b) => Number(a.no_segment) - Number(b.no_segment));
    });

    console.log("SEGMENT MAP:", map);

    return map;
  }, [segments]);

  // ===================================================
  // MEMBUAT KOLOM
  // ===================================================

  const adminCols = useMemo(() => adminColumns(batchMap), [batchMap]);

  const fieldCols = useMemo(
    () => fieldColumns(batchMap, segmentMap),
    [batchMap, segmentMap],
  );

  // ===================================================
  // LOGOUT
  // ===================================================

  const handleLogout = async () => {
    await supabase.auth.signOut();

    navigate("/login", {
      replace: true,
    });
  };

  // ===================================================
  // IMPORT BERHASIL
  // ===================================================

  const handleImportSuccess = async () => {
    await loadData();
    setModalImport(false);
  };

  const isAdmin = tab === "admin";
  const formTarget = FORM_BY_POSITION[position];

  // ===================================================
  // TAMPILAN
  // ===================================================

  return (
    <div className="appointment-page df-page">
      <Header />

      <main className="main">
        <div className="page-title"></div>

        <div className="df-wrap dl-wrap">
          <div className="df-title">
            <h1>Daftar Daily</h1>
          </div>

          <section className="df-card">
            {/* TOMBOL INPUT, IMPORT EXCEL, DAN LOGOUT */}

            <div className="dl-top">
              <div className="dl-top-actions">
                {/* TOMBOL IMPORT EXCEL */}
                <button
                  type="button"
                  className="df-btn-outline"
                  onClick={() => setModalImport(true)}
                >
                  <i className="bi bi-file-earmark-excel"></i>
                  Import Excel Daily
                </button>

                {/* TOMBOL INPUT DAILY */}
                {formTarget && (
                  <button
                    type="button"
                    className="df-btn-primary"
                    onClick={() => navigate(formTarget.path)}
                  >
                    {formTarget.label}
                  </button>
                )}
              </div>

              {/* LOGOUT */}
              <button
                type="button"
                className="df-btn-logout"
                onClick={handleLogout}
              >
                <i className="bi bi-box-arrow-right"></i> Logout
              </button>
            </div>

            {/* TAB DAILY */}

            <div className="dl-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={isAdmin}
                className={isAdmin ? "dl-tab active" : "dl-tab"}
                onClick={() => setTab("admin")}
              >
                Daily Admin
                <span className="dl-count">{adminRows.length}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={!isAdmin}
                className={!isAdmin ? "dl-tab active" : "dl-tab"}
                onClick={() => setTab("lapangan")}
              >
                Daily Lapangan
                <span className="dl-count">{fieldRows.length}</span>
              </button>
            </div>

            {/* PESAN ERROR */}

            {error && (
              <div className="df-alert df-alert-error">
                {error}
              </div>
            )}

            {/* TABEL DAILY */}

            {loading ? (
              <p className="dl-loading">Memuat data...</p>
            ) : isAdmin ? (
              <DataTable
                key="admin"
                columns={adminCols}
                rows={adminRows}
                emptyText="Belum ada daily admin yang diinput."
              />
            ) : (
              <DataTable
                key="lapangan"
                columns={fieldCols}
                rows={fieldRows}
                emptyText="Belum ada daily lapangan yang diinput."
              />
            )}
          </section>
        </div>
      </main>

      <Footer />

      {/* =================================================
          MODAL IMPORT EXCEL DAILY
      ================================================= */}

      {modalImport && (
        <div
          className="dl-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setModalImport(false);
            }
          }}
        >
          <div
            className="dl-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dl-modal-title"
          >
            <div className="dl-modal-header">
              <h3 id="dl-modal-title">
                Import Daily Report Lapangan
              </h3>

              <button
                type="button"
                className="dl-modal-close"
                onClick={() => setModalImport(false)}
                aria-label="Tutup modal"
              >
                ×
              </button>
            </div>

            <div className="dl-modal-body">
              <FieldDailyReportImport
                onClose={() => setModalImport(false)}
                onImported={handleImportSuccess}
              />
            </div>
          </div>
        </div>
      )}

      {/* CSS */}

      <style>{`
        .dl-wrap {
          max-width: 1400px;
        }

        .dl-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 18px;
        }

        .dl-top-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .dl-tabs {
          display: flex;
          gap: 4px;
          border-bottom: 1px solid #d9dee5;
          margin-bottom: 14px;
        }

        .dl-tab {
          background: none;
          border: 0;
          border-bottom: 3px solid transparent;
          padding: 10px 16px;
          font-weight: 600;
          color: #5b6573;
          cursor: pointer;
        }

        .dl-tab.active {
          color: #0d6efd;
          border-bottom-color: #0d6efd;
        }

        .dl-count {
          display: inline-block;
          min-width: 22px;
          padding: 0 6px;
          margin-left: 6px;
          border-radius: 999px;
          background: #eef1f5;
          font-size: 12px;
          line-height: 20px;
          text-align: center;
          color: #43506a;
        }

        .dl-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 8px;
          font-size: 14px;
          color: #5b6573;
        }

        .dl-scroll {
          overflow-x: auto;
          border: 1px solid #d9dee5;
          border-radius: 8px;
        }

        .dl-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }

        .dl-table th,
        .dl-table td {
          padding: 8px 10px;
          border-bottom: 1px solid #e8ebf0;
          text-align: left;
          vertical-align: top;
          white-space: nowrap;
        }

        .dl-table thead th {
          background: #f5f7fa;
          font-weight: 600;
        }

        .dl-sortable {
          cursor: pointer;
          user-select: none;
        }

        .dl-arrow {
          font-size: 10px;
          color: #0d6efd;
        }

        .dl-filter-row th {
          background: #fff;
          padding: 6px;
          font-weight: 400;
        }

        .dl-filter-row input,
        .dl-filter-row select {
          width: 100%;
          min-width: 110px;
          padding: 4px 6px;
          border: 1px solid #cfd5de;
          border-radius: 6px;
          font-size: 12px;
        }

        .dl-range {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .dl-no {
          width: 44px;
          text-align: center !important;
          color: #8a94a3;
        }

        .dl-empty {
          text-align: center !important;
          padding: 28px !important;
          color: #8a94a3;
        }

        .dl-pager {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 16px;
          margin-top: 14px;
          font-size: 14px;
        }

        .dl-loading {
          padding: 24px 0;
          text-align: center;
          color: #5b6573;
        }

        /* MODAL IMPORT */

        .dl-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background: rgba(15, 23, 42, 0.60);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }

        .dl-modal {
          width: 100%;
          max-width: 850px;
          max-height: 90vh;
          overflow-y: auto;
          background: #fff;
          border-radius: 14px;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.20);
          animation: dlModalShow 0.2s ease-out;
        }

        .dl-modal-header {
          position: sticky;
          top: 0;
          z-index: 2;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 22px;
          background: #fff;
          border-bottom: 1px solid #e5e7eb;
        }

        .dl-modal-header h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 600;
          color: #1e293b;
        }

        .dl-modal-close {
          border: none;
          background: transparent;
          font-size: 28px;
          line-height: 1;
          cursor: pointer;
          color: #64748b;
          padding: 0 4px;
        }

        .dl-modal-close:hover {
          color: #dc2626;
        }

        .dl-modal-body {
          padding: 20px;
        }

        @keyframes dlModalShow {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (max-width: 600px) {
          .dl-modal-backdrop {
            padding: 10px;
          }

          .dl-modal {
            max-height: 95vh;
          }

          .dl-modal-body {
            padding: 12px;
          }

          .dl-modal-header {
            padding: 14px 16px;
          }
        }
      `}</style>

      <a
        href="#!"
        id="scroll-top"
        className="scroll-top d-flex align-items-center justify-content-center"
      >
        <i className="bi bi-arrow-up-short"></i>
      </a>
    </div>
  );
}

export default DaftarDaily;
