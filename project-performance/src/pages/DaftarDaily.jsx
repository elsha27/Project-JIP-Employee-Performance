import { Fragment, useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../components/header";
import Footer from "../components/footer";
import { supabase } from "../lib/supabase";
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

// Jenis kerja khusus pada daily lapangan.
const isAttendanceRow = (r) =>
  String(r?.work_type ?? "").trim().toLowerCase() === "kehadiran";

// Jumlah job: kosong untuk laporan kehadiran.
const jobOf = (r) => {
  if (isAttendanceRow(r)) return "";
  return r.job ?? 0;
};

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
// DAILY ADMIN & DRAFTER (satu pengiriman daily = satu baris, detail di dropdown)
// =====================================================

// label segment: "no_segment. segment_desc"
const segmentLabelOf = (item, segmentMap) => {
  const list = segmentMap[normalizeWorkOrder(item.work_order)] ?? [];
  const seg =
    list.find((x) => String(x.spk_number) === String(item.spk_number)) ?? list[0];
  if (!seg) return String(item.work_order ?? "-");
  return `${seg.no_segment}. ${seg.segment_desc ?? "-"}`;
};

// Admin dan Drafter memakai tabel daily_report_office yang sama (dibedakan report_role)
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
      if (r.created_at && (!g.created_at || r.created_at > g.created_at)) {
        g.created_at = r.created_at;
      }
      if (r.work_order != null || r.spk_number != null) g.items.push(r);
      if (r.notes_other_activities) g.others.push(r.notes_other_activities);
    });

  return [...groups.values()].sort(
    (a, b) =>
      String(b.report_date).localeCompare(String(a.report_date)) ||
      String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")),
  );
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

const renderDailyDetail = (group, segmentMap) => {
  const dash = (v) => (v === "" || v == null ? "-" : v);

  return (
    <div className="dl-detail">
      {group.items.length === 0 ? (
        <div className="dl-detail-empty">Tidak ada pekerjaan SPK pada daily ini.</div>
      ) : (
        <table className="dl-detail-table">
          <thead>
            <tr>
              {["No. SPK", "Segment", "Joint awal", "Joint akhir", "Status", "Progress (%)", "Catatan"].map(
                (h) => (
                  <th key={h}>{h}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {group.items.map((item, idx) => {
              const spots = Array.isArray(item.spot_names) ? item.spot_names : [];
              return (
                <tr key={item.daily_admin_id ?? idx}>
                  <td>{dash(item.spk_number)}</td>
                  <td>
                    {segmentLabelOf(item, segmentMap)}
                    {spots.length > 0 && (
                      <div className="dl-spots">
                        {spots.map((name, k) => (
                          <div key={k}>
                            Spot {k + 1}: {name}
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                  <td>{dash(item.start_joint)}</td>
                  <td>{dash(item.end_joint)}</td>
                  <td>{dash(item.status_report)}</td>
                  <td>{dash(item.progress)}</td>
                  <td className="dl-notes">{dash(item.notes_report)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {group.others.length > 0 && (
        <div className="dl-detail-others">
          <strong>Kegiatan lain:</strong> {group.others.join("; ")}
        </div>
      )}
    </div>
  );
};

// Supabase hanya memberi 1000 baris per request, jadi data dibaca per halaman sampai habis.
// buildQuery harus mengembalikan query BARU tiap dipanggil dan punya .order() yang tetap.
const fetchAllPages = async (buildQuery) => {
  const pageSize = 1000;
  const all = [];

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) return { data: null, error };
    all.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }

  return { data: all, error: null };
};

// =====================================================
// DAILY LAPANGAN (satu baris per PMCOW per tanggal, detail di dropdown)
// =====================================================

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
    : segmentLabelOf(
        { work_order: r.work_order, spk_number: r.spk_no },
        segmentMap,
      );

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
    <div className="dl-detail">
      <table className="dl-detail-table">
        <thead>
          <tr>
            {["No. SPK", "Segment", "Joint awal", "Joint akhir", "Status", "Catatan"].map(
              (h) => (
                <th key={h}>{h}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {group.items.map((r, idx) => (
            <tr
              key={r.id ?? idx}
              className={isAttendanceRow(r) ? "dl-row-attendance" : undefined}
            >
              <td>{dash(r.spk_no)}</td>
              <td>{fieldSegmentLabel(r, segmentMap)}</td>
              <td>{dash(r.start_joint)}</td>
              <td>{dash(r.end_joint)}</td>
              <td>{dash(r.status)}</td>
              <td className="dl-notes">{dash(r.notes)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {(crewCodes.length > 0 || crewNames.length > 0) && (
        <div className="dl-detail-others">
          <strong>Crew:</strong> {crewCodes.join(", ") || "-"}
          {crewNames.length > 0 && <> — {crewNames.join(", ")}</>}
        </div>
      )}
    </div>
  );
};

// =====================================================
// KOMPONEN DATA TABLE
// =====================================================

function DataTable({
  columns,
  rows,
  emptyText,
  rowKey,
  renderDetail,
  searchGet,
  searchPlaceholder = "Cari...",
}) {
  const [filters, setFilters] = useState({});
  const [sort, setSort] = useState({
    key: null,
    dir: "asc",
  });
  const [page, setPage] = useState(1);
  const [openRows, setOpenRows] = useState({});
  const [search, setSearch] = useState("");
  const extraCols = renderDetail ? 2 : 1; // kolom No (+ kolom buka detail)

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
    const needle = search.trim().toLowerCase();
    let data = rows.filter(
      (r) =>
        columns.every((c) => matches(c, r, filters[c.key])) &&
        (!searchGet || !needle || searchGet(r).toLowerCase().includes(needle)),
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
  }, [rows, columns, filters, sort, search, searchGet]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const pageRows = filtered.slice(
    (current - 1) * PAGE_SIZE,
    current * PAGE_SIZE,
  );

  const hasFilter =
    Object.values(filters).some((f) => !isEmptyFilter(f)) || search !== "";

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
        <div className="dl-toolbar-left">
          <span>
            {filtered.length} dari {rows.length} data
          </span>

          {searchGet && (
            <input
              type="text"
              className="dl-search"
              placeholder={searchPlaceholder}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          )}
        </div>

        {hasFilter && (
          <button
            type="button"
            className="df-btn-outline"
            onClick={() => {
              setFilters({});
              setSearch("");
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
              {renderDetail && <th className="dl-no" />}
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
              {renderDetail && <th />}
              {columns.map((c) => (
                <th key={c.key}>{renderFilter(c)}</th>
              ))}
            </tr>
          </thead>

          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + extraCols} className="dl-empty">
                  {rows.length === 0
                    ? emptyText
                    : "Tidak ada data yang cocok dengan filter."}
                </td>
              </tr>
            ) : (
              pageRows.map((r, idx) => {
                const key = rowKey ? rowKey(r) : (r.daily_admin_id ?? r.id ?? idx);
                const isOpen = !!openRows[key];

                return (
                  <Fragment key={key}>
                    <tr className={isAttendanceRow(r) ? "dl-row-attendance" : undefined}>
                      <td className="dl-no">
                        {(current - 1) * PAGE_SIZE + idx + 1}
                      </td>

                      {renderDetail && (
                        <td className="dl-no">
                          <button
                            type="button"
                            className="dl-expand"
                            aria-label={isOpen ? "Tutup detail" : "Buka detail"}
                            onClick={() =>
                              setOpenRows((o) => ({ ...o, [key]: !o[key] }))
                            }
                          >
                            {isOpen ? "▾" : "▸"}
                          </button>
                        </td>
                      )}

                      {columns.map((c) => {
                        const v = c.render ? c.render(r) : c.get(r);

                        return (
                          <td
                            key={c.key}
                            className={c.key === "notes" ? "dl-notes" : undefined}
                          >
                            {v === "" || v == null ? "-" : v}
                          </td>
                        );
                      })}
                    </tr>

                    {renderDetail && isOpen && (
                      <tr className="dl-detail-row">
                        <td colSpan={columns.length + extraCols}>{renderDetail(r)}</td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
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

  // ===================================================
  // AMBIL DATA SUPABASE
  // ===================================================

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [adm, fld, emp, seg] = await Promise.all([
        fetchAllPages(() =>
          supabase
            .from("daily_report_office")
            .select("*")
            .order("report_date", { ascending: false })
            .order("created_at", { ascending: false })
            .order("daily_admin_id", { ascending: false }),
        ),

        fetchAllPages(() =>
          supabase
            .from("field_daily_reports")
            .select("*")
            .order("report_date", { ascending: false })
            .order("created_at", { ascending: false })
            .order("id", { ascending: false }),
        ),

        fetchAllPages(() =>
          supabase
            .from("employees")
            .select("no_batch, employee_name, user_id")
            .order("no_batch"),
        ),

        fetchAllPages(() =>
          supabase
            .from("segments")
            .select("work_order, spk_number, no_segment, segment_desc")
            .order("no_segment", { ascending: true })
            .order("work_order", { ascending: true })
            .order("spk_number", { ascending: true }),
        ),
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
        setTab(pos === "pmcow" ? "lapangan" : pos === "drafter" ? "drafter" : "admin");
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
        spk_number: segment.spk_number,
        no_segment: segment.no_segment,
        segment_desc: segment.segment_desc,
      });
    });

    Object.keys(map).forEach((key) => {
      map[key].sort((a, b) => Number(a.no_segment) - Number(b.no_segment));
    });

    return map;
  }, [segments]);

  // ===================================================
  // GROUPING & KOLOM
  // ===================================================

  const adminGroups = useMemo(() => groupDailyRows(adminRows, "ADMIN"), [adminRows]);
  const drafterGroups = useMemo(
    () => groupDailyRows(adminRows, "DRAFTER"),
    [adminRows],
  );
  const fieldGroups = useMemo(() => groupFieldRows(fieldRows), [fieldRows]);

  const dailyCols = useMemo(
    () => dailyColumns(batchMap),
    [batchMap],
  );

  const fieldCols = useMemo(
    () => fieldGroupColumns(batchMap),
    [batchMap],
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
            {/* TOMBOL INPUT DAILY DAN LOGOUT */}

            <div className="dl-top">
              <div className="dl-top-actions">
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
                  className={tab === id ? "dl-tab active" : "dl-tab"}
                  onClick={() => setTab(id)}
                >
                  {label}
                  <span className="dl-count">{count}</span>
                </button>
              ))}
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
            ) : tab === "admin" ? (
              <DataTable
                key="admin"
                columns={dailyCols}
                rows={adminGroups}
                rowKey={(r) => r.key}
                renderDetail={(r) => renderDailyDetail(r, segmentMap)}
                searchGet={(r) => dailySearchText(r, segmentMap)}
                searchPlaceholder="Cari No. SPK / segment..."
                emptyText="Belum ada daily admin yang diinput."
              />
            ) : tab === "drafter" ? (
              <DataTable
                key="drafter"
                columns={dailyCols}
                rows={drafterGroups}
                rowKey={(r) => r.key}
                renderDetail={(r) => renderDailyDetail(r, segmentMap)}
                searchGet={(r) => dailySearchText(r, segmentMap)}
                searchPlaceholder="Cari No. SPK / segment..."
                emptyText="Belum ada daily drafter yang diinput."
              />
            ) : (
              <DataTable
                key="lapangan"
                columns={fieldCols}
                rows={fieldGroups}
                rowKey={(r) => r.key}
                renderDetail={(r) => renderFieldDetail(r, segmentMap)}
                searchGet={(r) => fieldSearchText(r, segmentMap)}
                searchPlaceholder="Cari No. SPK / segment / crew..."
                emptyText="Belum ada daily lapangan yang diinput."
              />
            )}
          </section>
        </div>
      </main>

      <Footer />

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

        .dl-toolbar-left {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }

        .dl-search {
          min-width: 260px;
          padding: 5px 10px;
          border: 1px solid #cfd5de;
          border-radius: 6px;
          font-size: 13px;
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

        .dl-table td.dl-notes {
          white-space: normal;
          min-width: 220px;
          max-width: 320px;
        }

        .dl-row-attendance td {
          background: #fffbeb;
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

        .dl-expand {
          background: none;
          border: 0;
          cursor: pointer;
          font-size: 14px;
          color: #43506a;
        }

        .dl-detail-row td {
          background: #f8fafc;
          white-space: normal;
        }

        .dl-detail {
          display: grid;
          gap: 10px;
          padding: 4px 0;
          overflow-x: auto;
        }

        .dl-detail-empty {
          color: #64748b;
        }

        .dl-detail-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }

        .dl-detail-table th,
        .dl-detail-table td {
          padding: 6px 8px;
          border-bottom: 1px solid #e5e9f0;
          text-align: left;
          vertical-align: top;
          white-space: normal;
        }

        .dl-detail-table thead th {
          background: #eef2f7;
        }

        .dl-spots {
          margin-top: 4px;
          color: #475569;
        }

        .dl-loading {
          padding: 24px 0;
          text-align: center;
          color: #5b6573;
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