import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  calculateFieldPerformance,
  fetchFieldDailyDetail,
} from "../../lib/PerformanceField";
import {
  dayNameOf,
  formatDate,
  statusToneOf,
} from "../../lib/officePerformanceShared";

/* ---------------- FORMAT ---------------- */

const PAGE_SIZE = 10;
const EMPTY_MAP = {};

// Nilai di database tetap (mis. "PMCoW"), hanya label tampilan yang diganti.
// Tambahkan baris lain di sini kalau ada role yang ingin diganti namanya.
const POSITION_LABELS = {
  pmcow: "Teknisi",
};

const displayPosition = (position) => {
  const raw = String(position ?? "").trim();

  if (!raw || raw === "-") return "-";

  return POSITION_LABELS[raw.toLowerCase()] ?? raw;
};

const fmtPeriod = (period) => {
  if (!period) return "-";

  const month = String(period).slice(0, 7);

  return new Date(`${month}-01T12:00:00`).toLocaleDateString(
    "id-ID",
    {
      month: "long",
      year: "numeric",
    },
  );
};

const num = (value, digits = 2) =>
  Number(value ?? 0).toLocaleString("id-ID", {
    maximumFractionDigits: digits,
  });

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/* ---------------- PAGINATION ---------------- */

function Pager({ page, count, onChange }) {
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  if (count <= PAGE_SIZE) return null;

  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, count);

  return (
    <div className="sp-perf-pager">
      <span>
        Menampilkan {from}–{to} dari {count}
      </span>

      <div>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(1)}
        >
          «
        </button>

        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          ‹
        </button>

        <strong>
          {page} / {pages}
        </strong>

        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          ›
        </button>

        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onChange(pages)}
        >
          »
        </button>
      </div>
    </div>
  );
}

/* ---------------- DETAIL SATU ORANG (BULANAN) ---------------- */

function MonthDetail({ r, workingDays }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    fetchFieldDailyDetail(r.person_batch, r.period)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err) => {
        if (!active) return;

        setDetail(null);
        setError(
          err?.message || "Gagal memuat rincian harian.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [r.person_batch, r.period]);

  const days = detail?.days ?? [];
  const penalties = detail?.penalties ?? [];
  const totalPenalty =
    detail?.totals?.penalty_points ??
    (Number(r.obstacle_deduction) || 0);

  // Peringatan bila hasil rincian harian tidak sama dengan angka di tabel
  const mismatch =
    detail &&
    Math.abs(
      (detail.totals?.net_points ?? 0) -
        (Number(r.total_points) || 0),
    ) > 0.05;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {error && (
        <div className="sp-alert sp-alert-error">{error}</div>
      )}

      {mismatch && (
        <div className="sp-perf-note">
          Total dari rincian harian (
          {num(detail.totals.net_points)}) berbeda dari poin di
          tabel ({num(r.total_points)}). Cek rumus di SQL view{" "}
          <code>get_field_performance</code>.
        </div>
      )}

      {/* ---------- RINCIAN HARIAN ---------- */}

      <div>
        <div
          style={{
            fontWeight: 600,
            fontSize: 13,
            marginBottom: 6,
          }}
        >
          Rincian poin harian ({days.length} hari input daily)
        </div>

        {loading ? (
          <p className="sp-perf-empty" style={{ padding: 12 }}>
            Memuat rincian harian...
          </p>
        ) : days.length === 0 ? (
          <p className="sp-perf-empty" style={{ padding: 12 }}>
            Belum ada daily yang diinput pada periode ini.
          </p>
        ) : (
          <div className="sp-perf-scroll">
            <table className="sp-perf-table">
              <thead>
                <tr>
                  <th>Tanggal daily</th>
                  <th>Hari</th>
                  <th>Jenis</th>
                  <th>Segment</th>
                  <th>Pekerjaan</th>
                  <th>Saldo terpakai</th>
                  <th>Poin harian</th>
                </tr>
              </thead>

              <tbody>
                {days.map((d) => (
                  <tr key={d.date}>
                    <td>{formatDate(d.date)}</td>

                    <td>{dayNameOf(d.date)}</td>

                    <td>
                      {d.overtime ? (
                        <span className="sp-perf-badge sp-perf-badge-ot">
                          Lembur
                        </span>
                      ) : (
                        <span className="sp-perf-badge">
                          Hari kerja
                        </span>
                      )}
                    </td>

                    <td>{d.segments}</td>

                    <td>
                      {num(d.length)}
                      <div className="sp-muted">
                        {num(d.jobs, 0)} job
                        {d.visual_km > 0
                          ? ` · ${num(d.visual_km, 0)} km visual`
                          : ""}
                        {d.marking_pairs > 0
                          ? ` · ${num(d.marking_pairs, 0)} pairs marking`
                          : ""}
                      </div>
                    </td>

                    <td>{num(d.savings_used)}</td>

                    <td>
                      <strong>{num(d.net_points)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ---------- RINCIAN PENGURANGAN ---------- */}

      {!loading && (
        <div>
          <div
            style={{
              fontWeight: 600,
              fontSize: 13,
              marginBottom: 6,
            }}
          >
            Pengurangan poin {fmtPeriod(r.period)}
            {totalPenalty > 0
              ? ` — total −${num(totalPenalty, 0)}`
              : ""}
          </div>

          {detail?.obstacleError && (
            <div className="sp-perf-note">
              Data kendala lapangan belum bisa dimuat:{" "}
              {detail.obstacleError}
            </div>
          )}

          {penalties.length === 0 ? (
            <p className="sp-perf-empty" style={{ padding: 12 }}>
              Tidak ada pengurangan poin pada bulan ini.
            </p>
          ) : (
            <div className="sp-perf-scroll">
              <table className="sp-perf-table">
                <thead>
                  <tr>
                    <th>Tanggal kerja</th>
                    <th>SPK</th>
                    <th>Segment</th>
                    <th>Dilaporkan admin</th>
                    <th>Catatan revisi admin</th>
                    <th>Pengurangan</th>
                  </tr>
                </thead>

                <tbody>
                  {penalties.map((p) => (
                    <tr
                      key={`${p.spk_number}|${p.work_order}`}
                    >
                      <td>{formatDate(p.date)}</td>
                      <td>{p.spk_number}</td>
                      <td>{p.work_order}</td>
                      <td>{p.admin_batch}</td>
                      <td
                        style={{
                          whiteSpace: "normal",
                          minWidth: 220,
                        }}
                      >
                        {p.note || "-"}
                      </td>
                      <td>
                        <strong>−{num(p.points, 0)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- KOMPONEN ---------------- */

function FieldPerformance({
  employeeMap = EMPTY_MAP,
  onRefreshKey = 0,
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [activeTab, setActiveTab] = useState("monthly");
  const [openBatch, setOpenBatch] = useState(null);
  const [openCumulative, setOpenCumulative] = useState(null);
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  /* ---------------- LOAD DATA ---------------- */

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await calculateFieldPerformance();

      setRows(data ?? []);
    } catch (err) {
      setError(
        err?.message || "Gagal memuat data performa.",
      );

      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, onRefreshKey]);

  /* ---------------- PERIODE ---------------- */

  const periods = useMemo(
    () =>
      [...new Set(
        rows
          .map((r) => r.period)
          .filter(Boolean),
      )]
        .sort()
        .reverse(),
    [rows],
  );

  useEffect(() => {
    if (periods.length === 0) {
      setPeriod("");
      return;
    }

    if (!period || !periods.includes(period)) {
      setPeriod(periods[0]);
    }
  }, [periods, period]);

  /* ---------------- ROLE ---------------- */

  const getPosition = useCallback(
    (r) =>
      employeeMap[String(r.person_batch)]?.position ??
      r.employee_position ??
      "",
    [employeeMap],
  );

  const roles = useMemo(
    () =>
      [
        ...new Set(
          rows
            .map((r) => displayPosition(getPosition(r)))
            .filter((p) => p && p !== "-"),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [rows, getPosition],
  );

  // Jika role terpilih sudah tidak ada di data, kembalikan ke "Semua Role"
  useEffect(() => {
    if (role && !roles.includes(role)) {
      setRole("");
    }
  }, [roles, role]);

  const matchesRole = useCallback(
    (r) =>
      !role || displayPosition(getPosition(r)) === role,
    [role, getPosition],
  );

  /* ---------------- FILTER PENCARIAN ---------------- */

  const matchesSearch = useCallback(
    (r) => {
      const q = search.trim().toLowerCase();

      if (!q) return true;

      const name = String(
        r.employee_name ?? r.person_batch ?? "",
      ).toLowerCase();

      const batch = String(
        r.person_batch ?? "",
      ).toLowerCase();

      return name.includes(q) || batch.includes(q);
    },
    [search],
  );

  /* ---------------- PERFORMANCE BULANAN ---------------- */

  const visible = useMemo(() => {
    return rows
      .filter((r) => r.period === period)
      .filter(matchesRole)
      .filter(matchesSearch)
      .sort(
        (a, b) =>
          Number(b.total_points) -
          Number(a.total_points),
      );
  }, [rows, period, matchesRole, matchesSearch]);

  /* ---------------- PERFORMANCE KUMULATIF ---------------- */

  const cumulativeRows = useMemo(() => {
    const grouped = new Map();

    rows.forEach((r) => {
      const batch = String(
        r.person_batch ?? "",
      ).trim();

      if (!batch) return;

      if (!grouped.has(batch)) {
        grouped.set(batch, {
          person_batch: batch,
          employee_name: r.employee_name,
          employee_position: r.employee_position,
          total_performance: 0,
          total_points: 0,
          total_months: 0,
          total_weekdays_present: 0,
          total_overtime_days: 0,
          total_visual_km: 0,
          total_marking_pairs: 0,
          total_savings_earned: 0,
          total_savings_used: 0,
          savings_balance: 0,
          latest_period: "",
          monthly_details: [],
        });
      }

      const employee = grouped.get(batch);

      employee.total_performance +=
        Number(r.performance_score) || 0;

      employee.total_points +=
        Number(r.total_points) || 0;

      employee.total_months += 1;

      employee.total_weekdays_present +=
        Number(r.weekdays_present) || 0;

      employee.total_overtime_days +=
        Number(r.overtime_days) || 0;

      employee.total_visual_km +=
        Number(r.visual_km) || 0;

      employee.total_marking_pairs +=
        Number(r.marking_pairs) || 0;

      employee.total_savings_earned +=
        Number(r.savings_earned) || 0;

      employee.total_savings_used +=
        Number(r.savings_used) || 0;

      if (r.period >= employee.latest_period) {
        employee.latest_period = r.period;

        employee.savings_balance =
          Number(r.savings_balance) || 0;
      }

      employee.monthly_details.push({
        period: r.period,
        performance_score:
          Number(r.performance_score) || 0,
        attendance_pct:
          Number(r.attendance_pct) || 0,
        points_pct:
          Number(r.points_pct) || 0,
        total_points:
          Number(r.total_points) || 0,
        penalty_points:
          Number(r.obstacle_deduction) || 0,
        visual_km:
          Number(r.visual_km) || 0,
        marking_pairs:
          Number(r.marking_pairs) || 0,
        savings_earned:
          Number(r.savings_earned) || 0,
        savings_used:
          Number(r.savings_used) || 0,
        savings_balance:
          Number(r.savings_balance) || 0,
        weekdays_present:
          Number(r.weekdays_present) || 0,
        working_days_as_of:
          Number(
            r.working_days_as_of ?? r.weekdays,
          ) || 0,
      });
    });

    return Array.from(grouped.values())
      .filter(matchesRole)
      .filter(matchesSearch)
      .map((item) => ({
        ...item,
        total_performance: round2(
          item.total_performance,
        ),
        total_points: round2(item.total_points),
        total_visual_km: round2(
          item.total_visual_km,
        ),
        total_marking_pairs:
          item.total_marking_pairs,
        total_savings_earned: round2(
          item.total_savings_earned,
        ),
        total_savings_used: round2(
          item.total_savings_used,
        ),
        savings_balance: round2(
          item.savings_balance,
        ),
        monthly_details: item.monthly_details.sort(
          (a, b) =>
            a.period.localeCompare(b.period),
        ),
      }))
      .sort((a, b) => {
        if (
          b.total_performance !== a.total_performance
        ) {
          return (
            b.total_performance -
            a.total_performance
          );
        }

        return String(
          a.employee_name ?? "",
        ).localeCompare(
          String(b.employee_name ?? ""),
        );
      })
      .map((item, index) => ({
        ...item,
        rank: index + 1,
      }));
  }, [rows, matchesRole, matchesSearch]);

  /* ---------------- RINGKASAN BULANAN ---------------- */

  // Rata-rata & poin tertinggi mengikuti role yang dipilih,
  // jadi status "Di bawah standar" dibandingkan dengan sesama role.
  const summary = useMemo(() => {
    const all = rows
      .filter((r) => r.period === period)
      .filter(matchesRole);

    if (all.length === 0) {
      return {
        count: 0,
        avg: 0,
        top: null,
      };
    }

    const avg =
      all.reduce(
        (sum, r) =>
          sum + (Number(r.total_points) || 0),
        0,
      ) / all.length;

    const top = [...all].sort(
      (a, b) =>
        Number(b.total_points) -
        Number(a.total_points),
    )[0];

    return {
      count: all.length,
      avg,
      top,
    };
  }, [rows, period, matchesRole]);

  /* ---------------- RINGKASAN KUMULATIF ---------------- */

  const cumulativeSummary = useMemo(() => {
    if (cumulativeRows.length === 0) {
      return {
        count: 0,
        top: null,
        total: 0,
      };
    }

    return {
      count: cumulativeRows.length,
      top: cumulativeRows[0],
      total: cumulativeRows.reduce(
        (sum, item) =>
          sum + item.total_performance,
        0,
      ),
    };
  }, [cumulativeRows]);

  const handleDownload = async (allMonths) => {
    const selectedRows = rows
      .filter((r) => allMonths || r.period === period)
      .filter(matchesRole)
      .filter(matchesSearch);
    if (selectedRows.length === 0) return;

    setExporting(true);
    try {
      const exportData = selectedRows.map((r) => ({
        Periode: r.period,
        "Nama karyawan":
          r.employee_name ??
          employeeMap[String(r.person_batch)]?.name ??
          "Nama tidak tersedia",
        "No. batch": r.person_batch,
        Posisi: displayPosition(getPosition(r)),
        "Total poin": r.total_points,
        Performance: r.performance_score,
        "Saldo tabungan": r.savings_balance,
        "Hari hadir": r.weekdays_present,
        "Hari kerja": r.working_days_as_of ?? r.weekdays,
        "Hari lembur": r.overtime_days,
        "Kehadiran (%)": r.attendance_pct,
        "Poin (%)": r.points_pct,
        "Pengurangan poin": r.obstacle_deduction,
        "Visual (km)": r.visual_km,
        "Marking (pairs)": r.marking_pairs,
        "Tabungan masuk": r.savings_earned,
        "Tabungan terpakai": r.savings_used,
      }));
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(exportData),
        "Performance Lapangan",
      );
      XLSX.writeFile(
        workbook,
        `performance_lapangan_${allMonths ? "semua_bulan" : period}.xlsx`,
      );
    } catch (exportError) {
      setError(
        `Gagal mengunduh performance: ${
          exportError?.message || "Terjadi kesalahan saat membuat Excel."
        }`,
      );
    } finally {
      setExporting(false);
    }
  };

  /* ---------------- PAGINATION ---------------- */

  useEffect(() => {
    setPage(1);
    setOpenBatch(null);
    setOpenCumulative(null);
  }, [period, search, role, activeTab, rows]);

  const pageStart = (page - 1) * PAGE_SIZE;

  const pagedVisible = visible.slice(
    pageStart,
    pageStart + PAGE_SIZE,
  );

  const pagedCumulative = cumulativeRows.slice(
    pageStart,
    pageStart + PAGE_SIZE,
  );

  /* ---------------- RENDER ---------------- */

  return (
    <div className="sp-card sp-perf">
      <div className="sp-perf-head">
        <div>
          <h3>Performa Teknisi &amp; Crew</h3>
        </div>

        <div className="sp-perf-tools">
          <button
            type="button"
            className="df-btn-outline"
            onClick={load}
            disabled={loading}
          >
            {loading ? "Memuat..." : "Muat ulang"}
          </button>
        </div>
      </div>

      {error && (
        <div className="sp-alert sp-alert-error">
          {error}
        </div>
      )}

      <div className="sp-perf-tabs">
        <button
          type="button"
          className={
            activeTab === "monthly" ? "active" : ""
          }
          onClick={() => setActiveTab("monthly")}
        >
          Performance Bulanan
        </button>

        <button
          type="button"
          className={
            activeTab === "cumulative" ? "active" : ""
          }
          onClick={() => setActiveTab("cumulative")}
        >
          Performance Kumulatif
        </button>
      </div>

      <div className="sp-perf-tools sp-perf-filter">
        {activeTab === "monthly" && (
          <select
            value={period}
            onChange={(e) =>
              setPeriod(e.target.value)
            }
            disabled={periods.length === 0}
            aria-label="Periode"
          >
            {periods.length === 0 ? (
              <option value="">
                Belum ada data
              </option>
            ) : (
              periods.map((p) => (
                <option key={p} value={p}>
                  {fmtPeriod(p)}
                </option>
              ))
            )}
          </select>
        )}

        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          aria-label="Role"
        >
          <option value="">Semua Role</option>

          {roles.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Cari nama / batch..."
          value={search}
          onChange={(e) =>
            setSearch(e.target.value)
          }
        />
        {activeTab === "monthly" && (
          <button
            type="button"
            className="df-btn-outline"
            aria-label={
              exporting
                ? "Menyiapkan unduhan performance bulan terpilih"
                : `Unduh performance ${fmtPeriod(period)}`
            }
            title={`Unduh performance ${fmtPeriod(period)}`}
            onClick={() => handleDownload(false)}
            disabled={loading || exporting || !period}
          >
            <i
              className={`bi ${exporting ? "bi-hourglass-split" : "bi-download"}`}
              aria-hidden="true"
            ></i>
          </button>
        )}
        {activeTab === "cumulative" && (
          <button
            type="button"
            className="df-btn-outline"
            aria-label={
              exporting
                ? "Menyiapkan unduhan performance semua bulan"
                : "Unduh performance semua bulan"
            }
            title="Unduh performance semua bulan"
            onClick={() => handleDownload(true)}
            disabled={loading || exporting || rows.length === 0}
          >
            <i
              className={`bi ${exporting ? "bi-hourglass-split" : "bi-download"}`}
              aria-hidden="true"
            ></i>
          </button>
        )}
      </div>

      {loading ? (
        <p className="sp-perf-empty">
          Memuat data...
        </p>
      ) : (
        <>
          {/* ================= PERFORMANCE BULANAN ================= */}

          {activeTab === "monthly" && (
            <>
              <div className="sp-perf-summary">
                <div>
                  <small>Jumlah karyawan</small>
                  <strong>{summary.count}</strong>
                </div>

                <div>
                  <small>Rata-rata poin per orang</small>
                  <strong>{num(summary.avg)}</strong>
                </div>

                <div>
                  <small>Poin tertinggi</small>
                  <strong>
                    {summary.top
                      ? `${
                          summary.top.employee_name ??
                          "Nama tidak tersedia"
                        } (${num(
                          summary.top.total_points,
                        )})`
                      : "-"}
                  </strong>
                </div>
              </div>

              <div className="sp-perf-scroll">
                <table className="sp-perf-table">
                  <thead>
                    <tr>
                      <th />
                      <th>#</th>
                      <th>Nama</th>
                      <th>Posisi</th>
                      <th title="Total poin">Poin</th>
                      <th title="Sisa tabungan job sampai akhir periode">
                        Saldo
                      </th>
                      <th title="Hari kerja hadir">Hadir</th>
                      <th title="Hari lembur">Lembur</th>
                      <th>Kehadiran (%)</th>
                      <th>Poin (%)</th>
                      <th title="Pengurangan poin karena kendala lapangan">
                        Pengurangan
                      </th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {pagedVisible.length === 0 ? (
                      <tr>
                        <td
                          colSpan={12}
                          className="sp-perf-empty"
                        >
                          Tidak ada data performa untuk periode ini.
                        </td>
                      </tr>
                    ) : (
                      pagedVisible.map((r, i) => {
                        const position =
                          displayPosition(getPosition(r));

                        const workingDays =
                          Number(
                            r.working_days_as_of ??
                              r.weekdays,
                          ) || 0;

                        const belowStandard =
                          (Number(r.total_points) || 0) <
                          summary.avg;

                        const statusTone =
                          statusToneOf(belowStandard);

                        const isOpen =
                          openBatch === r.person_batch;

                        const rowKey = `${r.person_batch}-${r.period}`;

                        return (
                          <Fragment key={rowKey}>
                            <tr>
                              <td>
                                <button
                                  type="button"
                                  className="sp-perf-expand"
                                  aria-label={
                                    isOpen
                                      ? "Tutup rincian"
                                      : "Buka rincian"
                                  }
                                  onClick={() =>
                                    setOpenBatch(
                                      isOpen
                                        ? null
                                        : r.person_batch,
                                    )
                                  }
                                >
                                  {isOpen ? "▾" : "▸"}
                                </button>
                              </td>

                              <td>{pageStart + i + 1}</td>

                              <td>
                                <strong>
                                  {r.employee_name ??
                                    "Nama tidak tersedia"}
                                </strong>
                                <div className="sp-muted">
                                  {r.person_batch}
                                </div>
                              </td>

                              <td>{position}</td>

                              <td>{num(r.total_points)}</td>

                              <td>
                                <strong>
                                  {num(r.savings_balance)}
                                </strong>
                              </td>

                              <td>
                                {r.weekdays_present} / {workingDays}
                              </td>

                              <td>{r.overtime_days}</td>

                              <td>
                                {num(r.attendance_pct)}%
                              </td>

                              <td>
                                {num(r.points_pct)}%
                              </td>

                              <td>
                                {Number(r.obstacle_deduction) > 0 ? (
                                  <span className="sp-perf-problem">
                                    −{num(r.obstacle_deduction, 0)}
                                  </span>
                                ) : (
                                  "-"
                                )}
                              </td>

                              <td>
                                <span
                                  className="sp-perf-badge"
                                  style={{
                                    background:
                                      statusTone.background,
                                    color: statusTone.color,
                                  }}
                                >
                                  {belowStandard
                                    ? "Di bawah standar"
                                    : "Sesuai / di atas standar"}
                                </span>
                              </td>
                            </tr>

                            {isOpen && (
                              <tr className="sp-perf-detail-row">
                                <td colSpan={12}>
                                  <MonthDetail
                                    r={r}
                                    workingDays={workingDays}
                                  />
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <Pager
                page={page}
                count={visible.length}
                onChange={setPage}
              />
            </>
          )}

          {/* ================= PERFORMANCE KUMULATIF ================= */}

          {activeTab === "cumulative" && (
            <>
              <div className="sp-perf-summary">
                <div>
                  <small>Jumlah karyawan</small>
                  <strong>
                    {cumulativeSummary.count}
                  </strong>
                </div>

                <div>
                  <small>
                    Total seluruh nilai performa
                  </small>
                  <strong>
                    {num(cumulativeSummary.total)}
                  </strong>
                </div>

                <div>
                  <small>
                    Karyawan terbaik keseluruhan
                  </small>
                  <strong>
                    {cumulativeSummary.top
                      ? `${
                          cumulativeSummary.top.employee_name ??
                          "Nama tidak tersedia"
                        } (${num(
                          cumulativeSummary.top.total_performance,
                        )})`
                      : "-"}
                  </strong>
                </div>
              </div>

              <div className="sp-perf-scroll">
                <table className="sp-perf-table">
                  <thead>
                    <tr>
                      <th />
                      <th>Peringkat</th>
                      <th>Nama Karyawan</th>
                      <th>Posisi</th>
                      <th>Jumlah Bulan</th>
                      <th>Total Poin</th>
                      <th>Total Visual (km)</th>
                      <th>Total Marking (pairs)</th>
                      <th>Saldo Tabungan</th>
                      <th>Total Hari Lembur</th>
                      <th>Total Performance</th>
                    </tr>
                  </thead>

                  <tbody>
                    {pagedCumulative.length === 0 ? (
                      <tr>
                        <td
                          colSpan={11}
                          className="sp-perf-empty"
                        >
                          Belum ada data performance kumulatif.
                        </td>
                      </tr>
                    ) : (
                      pagedCumulative.map((r) => {
                        const position =
                          displayPosition(getPosition(r));

                        const isOpen =
                          openCumulative === r.person_batch;

                        return (
                          <Fragment key={r.person_batch}>
                            <tr>
                              <td>
                                <button
                                  type="button"
                                  className="sp-perf-expand"
                                  aria-label={
                                    isOpen
                                      ? "Tutup rincian bulanan"
                                      : "Buka rincian bulanan"
                                  }
                                  onClick={() =>
                                    setOpenCumulative(
                                      isOpen
                                        ? null
                                        : r.person_batch,
                                    )
                                  }
                                >
                                  {isOpen ? "▾" : "▸"}
                                </button>
                              </td>

                              <td>
                                <strong>
                                  {r.rank === 1
                                    ? "🥇 1"
                                    : r.rank === 2
                                      ? "🥈 2"
                                      : r.rank === 3
                                        ? "🥉 3"
                                        : r.rank}
                                </strong>
                              </td>

                              <td>
                                <strong>
                                  {r.employee_name ??
                                    "Nama tidak tersedia"}
                                </strong>
                                <div className="sp-muted">
                                  {r.person_batch}
                                </div>
                              </td>

                              <td>{position}</td>

                              <td>{r.total_months}</td>

                              <td>{num(r.total_points)}</td>

                              <td>
                                {num(r.total_visual_km)}
                              </td>

                              <td>
                                {num(r.total_marking_pairs)}
                              </td>

                              <td>
                                {num(r.savings_balance)}
                              </td>

                              <td>{r.total_overtime_days}</td>

                              <td>
                                <strong>
                                  {num(r.total_performance)}
                                </strong>
                              </td>
                            </tr>

                            {isOpen && (
                              <tr className="sp-perf-detail-row">
                                <td colSpan={11}>
                                  <div className="sp-perf-scroll">
                                    <table className="sp-perf-table">
                                      <thead>
                                        <tr>
                                          <th>Bulan</th>
                                          <th>Hari Hadir</th>
                                          <th>Kehadiran (%)</th>
                                          <th>Poin (%)</th>
                                          <th>Pengurangan</th>
                                          <th>Total Poin</th>
                                          <th>Visual (km)</th>
                                          <th>Marking (pairs)</th>
                                          <th>Tabungan Masuk</th>
                                          <th>Tabungan Terpakai</th>
                                          <th>Saldo Tabungan</th>
                                          <th>Performance</th>
                                        </tr>
                                      </thead>

                                      <tbody>
                                        {r.monthly_details.map((m) => (
                                          <tr key={m.period}>
                                            <td>{fmtPeriod(m.period)}</td>

                                            <td>
                                              {m.weekdays_present} /{" "}
                                              {m.working_days_as_of}
                                            </td>

                                            <td>
                                              {num(m.attendance_pct)}%
                                            </td>

                                            <td>
                                              {num(m.points_pct)}%
                                            </td>

                                            <td>
                                              {m.penalty_points > 0
                                                ? `−${num(m.penalty_points, 0)}`
                                                : "-"}
                                            </td>

                                            <td>
                                              {num(m.total_points)}
                                            </td>

                                            <td>
                                              {num(m.visual_km)}
                                            </td>

                                            <td>
                                              {num(m.marking_pairs)}
                                            </td>

                                            <td>
                                              {num(m.savings_earned)}
                                            </td>

                                            <td>
                                              {num(m.savings_used)}
                                            </td>

                                            <td>
                                              {num(m.savings_balance)}
                                            </td>

                                            <td>
                                              <strong>
                                                {num(m.performance_score)}
                                              </strong>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <Pager
                page={page}
                count={cumulativeRows.length}
                onChange={setPage}
              />
            </>
          )}
        </>
      )}

      <style>{`
        .sp-perf-head {
          display:flex;
          justify-content:space-between;
          gap:16px;
          flex-wrap:wrap;
          margin-bottom:16px;
        }

        .sp-perf-head h3 {
          margin:0 0 4px;
        }

        .sp-perf-tools {
          display:flex;
          gap:8px;
          align-items:flex-start;
          flex-wrap:wrap;
        }

        .sp-perf-tools select,
        .sp-perf-tools input {
          padding:6px 10px;
          border:1px solid #cfd5de;
          border-radius:6px;
          font-size:13px;
        }

        .sp-perf-tools button:disabled {
          opacity:.6;
          cursor:not-allowed;
        }

        .sp-perf-tabs {
          display:flex;
          gap:8px;
          border-bottom:1px solid #e1e5ee;
          margin-bottom:16px;
        }

        .sp-perf-tabs button {
          border:0;
          background:transparent;
          padding:11px 15px;
          cursor:pointer;
          color:#64748b;
          font-size:13px;
          font-weight:600;
          border-bottom:3px solid transparent;
        }

        .sp-perf-tabs button.active {
          color:#2563eb;
          border-bottom-color:#2563eb;
        }

        .sp-perf-filter {
          margin-bottom:16px;
        }

        .sp-perf-summary {
          display:grid;
          grid-template-columns:repeat(auto-fit, minmax(180px,1fr));
          gap:12px;
          margin-bottom:16px;
        }

        .sp-perf-summary > div {
          border:1px solid #e1e5ee;
          border-radius:10px;
          padding:12px 14px;
        }

        .sp-perf-summary small {
          display:block;
          color:#5b6573;
          font-size:12px;
          margin-bottom:4px;
        }

        .sp-perf-summary strong {
          font-size:18px;
          overflow-wrap:anywhere;
        }

        .sp-perf-note {
          color:#64748b;
          font-size:12px;
          line-height:1.6;
        }

        .sp-muted {
          color:#8a94a3;
          font-size:11px;
        }

        .sp-perf-scroll {
          overflow-x:auto;
          border:1px solid #d9dee5;
          border-radius:8px;
        }

        .sp-perf-table {
          width:100%;
          border-collapse:collapse;
          font-size:13px;
        }

        .sp-perf-table th,
        .sp-perf-table td {
          padding:8px 10px;
          border-bottom:1px solid #e8ebf0;
          text-align:left;
          white-space:nowrap;
        }

        .sp-perf-table thead th {
          background:#f5f7fa;
          font-weight:600;
        }

        .sp-perf-expand {
          border:0;
          background:transparent;
          cursor:pointer;
          font-size:14px;
          color:#475569;
          padding:2px 6px;
        }

        .sp-perf-expand:hover {
          color:#2563eb;
        }

        .sp-perf-table .sp-perf-detail-row > td {
          white-space:normal;
          background:#f8fafc;
          padding:14px;
        }

        .sp-perf-badge {
          display:inline-block;
          padding:2px 8px;
          border-radius:99px;
          font-size:12px;
        }

        .sp-perf-badge-ot {
          background:#fef3c7;
          color:#92400e;
        }

        .sp-perf-problem {
          display:inline-block;
          padding:2px 8px;
          border-radius:99px;
          font-size:12px;
          font-weight:600;
          background:#fee2e2;
          color:#b91c1c;
        }

        .sp-perf-empty {
          text-align:center !important;
          padding:24px !important;
          color:#8a94a3;
        }

        .sp-perf-pager {
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:10px;
          flex-wrap:wrap;
          margin-top:10px;
          font-size:13px;
          color:#5b6573;
        }

        .sp-perf-pager > div {
          display:flex;
          align-items:center;
          gap:6px;
        }

        .sp-perf-pager button {
          border:1px solid #cfd5de;
          background:#fff;
          border-radius:6px;
          padding:4px 10px;
          cursor:pointer;
        }

        .sp-perf-pager button:disabled {
          opacity:.5;
          cursor:not-allowed;
        }

        @media(max-width:600px) {
          .sp-perf-tabs button {
            padding:10px 8px;
            font-size:12px;
          }

          .sp-perf-summary {
            grid-template-columns:1fr;
          }
        }
      `}</style>
    </div>
  );
}

export default FieldPerformance;