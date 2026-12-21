import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "../../lib/supabase";
import { recalculateAllDrafterPerformanceFromScratch } from "../../lib/drafterPerformanceCalculation";
import {
  OFFICE_PERFORMANCE_STYLES,
  // OVERTIME_ATTENDANCE_BONUS,
  WEIGHT_ATTENDANCE,
  WEIGHT_VOLUME,
  dayNameOf,
  fetchAllPages,
  formatDate,
  formatDateTime,
  formatNumber,
  monthLabelOf,
  roundTwoDecimals,
  roundUpWhole,
  statusToneOf,
} from "../../lib/officePerformanceShared";

/* =====================================================================
   KARTU PERFORMANCE DRAFTER (berdiri sendiri, membaca drafter_performance_records)
   Poin bulanan = length x 70% + skor kehadiran x 30%.
   Standar = rata-rata joint per hari dan segment per hari seluruh drafter pada bulan itu.
   ===================================================================== */

const PERFORMANCE_TABLE = "drafter_performance_records";
const PAGE_TITLE_DEFAULT = "Performance Drafter";
const ROLE_LABEL = "drafter";
const UNIT_LABEL = "length"; // satuan volume kerja
const UNIT_DECIMALS = 2;

const percentWeight = (weight) => formatNumber(weight * 100, 0);

/* ---------------- DETAIL SATU ORANG (BULANAN) ---------------- */

function PerformanceDetail({ record, history }) {
  const dailies = Array.isArray(record.details) ? record.details : [];
  const attendanceOnly = record.attendance_only === true;
  // const overtimeDays = Number(record.overtime_days_worked) || 0;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {attendanceOnly ? (
        <div className="sp-perf-note">
          Tidak ada daily di peran ini pada bulan ini, jadi hanya kehadiran yang ditampilkan dan bulan ini tidak
          masuk standar maupun kumulatif.
        </div>
      ) : null}

      <div>
        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
          Rincian poin harian ({dailies.length} hari input daily)
        </div>

        {!attendanceOnly && (
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
            {[
              {
                label: `${UNIT_LABEL.charAt(0).toUpperCase() + UNIT_LABEL.slice(1)} per hari`,
                value: record.units_per_day,
                standard: record.standard_units_per_day,
              },
              {
                label: "Segment per hari",
                value: record.segments_per_day,
                standard: record.standard_segments_per_day,
              },
            ].map((box) => (
              <div
                key={box.label}
                style={{
                  minWidth: 170,
                  padding: "10px 14px",
                  border: "1px solid #dbe2ec",
                  borderRadius: 10,
                  background: "#fff",
                }}
              >
                <div style={{ fontSize: 12, color: "#64748b" }}>{box.label}</div>
                <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>{formatNumber(box.value, 0)}</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>standar {formatNumber(box.standard, 0)}</div>
              </div>
            ))}
          </div>
        )}
        {dailies.length === 0 ? (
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
                  <th>{UNIT_LABEL.charAt(0).toUpperCase() + UNIT_LABEL.slice(1)} dikerjakan</th>
                  <th>Penalti</th>
                  <th>Poin harian</th>
                </tr>
              </thead>
              <tbody>
                {dailies.map((daily) => {
                  return (
                    <Fragment key={daily.date}>
                      <tr>
                        <td>{formatDate(daily.date)}</td>
                        <td>{dayNameOf(daily.date)}</td>
                        <td>
                          {daily.overtime ? (
                            <span className="sp-perf-badge sp-perf-badge-ot">Lembur</span>
                          ) : daily.cross_role ? (
                            <span className="sp-perf-badge">Peran lain (absensi saja)</span>
                          ) : (
                            <span className="sp-perf-badge">Hari kerja</span>
                          )}
                        </td>
                        <td>{daily.segments}</td>
                        <td>
                          {formatNumber(daily.units, UNIT_DECIMALS === 0 ? 0 : 2)}
                          {Array.isArray(daily.works) && daily.works.some((work) => work.marking_sleeve && !work.late) && (
                            <span className="sp-perf-badge" style={{ marginLeft: 6 }}>Marking sleeve</span>
                          )}
                        </td>
                        <td>{Number(daily.penalty_points) > 0 ? `−${formatNumber(daily.penalty_points, 0)} (${daily.late_segments} segment lewat close)` : "-"}</td>
                        <td>
                          <strong>{formatNumber(daily.total_points, 2)}</strong>
                        </td>
                      </tr>

                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {history.length > 1 && (
        <div>
          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>Riwayat perhitungan bulan ini</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {history.slice(0, 8).map((item) => {
              const tone = statusToneOf(item.below_standard);
              return (
                <span
                  key={item.id}
                  title={formatDateTime(item.calculated_at)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 8,
                    fontSize: 12,
                    background: tone.background,
                    color: tone.color,
                  }}
                >
                  {formatDate(item.trigger_report_date)} · <strong>{formatNumber(item.monthly_total_points, 2)}</strong> poin
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- KOMPONEN UTAMA ---------------- */

export default function DrafterPerformance({ employeeMap = {}, onRefreshKey, title = PAGE_TITLE_DEFAULT }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("monthly");
  const [openBatch, setOpenBatch] = useState(null);
  const [openCumulative, setOpenCumulative] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [recalculating, setRecalculating] = useState(false);
  const [recalcMessage, setRecalcMessage] = useState("");
  const [exporting, setExporting] = useState(false);

  const handleRecalculateAll = async () => {
    const confirmed = window.confirm(
      `Hitung ulang SEMUA performance ${ROLE_LABEL} dari data daily? Snapshot lama akan diganti dengan hasil terbaru.`,
    );
    if (!confirmed) return;
    setRecalculating(true);
    setRecalcMessage("");
    try {
      const result = await recalculateAllDrafterPerformanceFromScratch();
      setRecalcMessage(`Selesai: ${result.months} bulan, ${result.records} data performance dibuat ulang.`);
      setReloadKey((key) => key + 1);
    } catch (recalcError) {
      setError(`Hitung ulang gagal: ${recalcError.message}`);
    }
    setRecalculating(false);
  };

  /* ---------------- DATA ---------------- */

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const rows = await fetchAllPages(() =>
          supabase
            .from(PERFORMANCE_TABLE)
            .select("*")
            .order("calculated_at", { ascending: false })
            .order("id", { ascending: false }),
        );
        if (!active) return;
        setError("");
        setRecords(rows);
      } catch (fetchError) {
        if (!active) return;
        setError(`Performance ${ROLE_LABEL}: ${fetchError.message}`);
        setRecords([]);
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [onRefreshKey, reloadKey]);

  const nameOf = useCallback((batch) => employeeMap[String(batch)]?.name ?? batch, [employeeMap]);

  // snapshot TERBARU per orang per bulan (data sudah urut calculated_at menurun)
  const latestRecords = useMemo(() => {
    const seen = new Set();
    const output = [];
    records.forEach((record) => {
      const key = `${record.no_batch}|${record.period_month}`;
      if (seen.has(key)) return;
      seen.add(key);
      output.push(record);
    });
    return output;
  }, [records]);

  /* ---------------- PERIODE DAN PENCARIAN ---------------- */

  const periods = useMemo(
    () => [...new Set(latestRecords.map((record) => record.period_month))].sort().reverse(),
    [latestRecords],
  );
  const currentPeriod = period && periods.includes(period) ? period : periods[0] ?? "";

  const matchesSearch = useCallback(
    (batch) => {
      const query = search.trim().toLowerCase();
      if (!query) return true;
      return (
        String(nameOf(batch) ?? "").toLowerCase().includes(query) ||
        String(batch ?? "").toLowerCase().includes(query)
      );
    },
    [search, nameOf],
  );

  /* ---------------- PERFORMANCE BULANAN ---------------- */

  const monthRecords = useMemo(
    () => latestRecords.filter((record) => record.period_month === currentPeriod),
    [latestRecords, currentPeriod],
  );

  const visible = useMemo(
    () =>
      monthRecords
        .filter((record) => matchesSearch(record.no_batch))
        .sort((a, b) => {
          // yang punya daily di peran ini di atas, lalu urut total poin
          if (a.attendance_only !== b.attendance_only) return a.attendance_only ? 1 : -1;
          return Number(b.monthly_total_points) - Number(a.monthly_total_points);
        }),
    [monthRecords, matchesSearch],
  );

  const summary = useMemo(() => {
    const scored = monthRecords.filter((record) => !record.attendance_only);
    const standardReference = scored[0] ?? null;
    return {
      count: scored.length,
      belowStandardCount: scored.filter((record) => record.below_standard === true).length,
      standardReference,
    };
  }, [monthRecords]);

  /* ---------------- PERFORMANCE KUMULATIF ---------------- */

  const cumulativeRows = useMemo(() => {
    const grouped = new Map();

    latestRecords.forEach((record) => {
      const batch = String(record.no_batch ?? "").trim();
      if (!batch || record.attendance_only) return;

      if (!grouped.has(batch)) {
        grouped.set(batch, {
          no_batch: batch,
          total_points: 0,
          total_units: 0,
          total_segments: 0,
          total_working_days: 0,
          total_days_present: 0,
          total_overtime_days: 0,
          standard_units_weighted: 0,
          total_months: 0,
          monthly_details: [],
        });
      }

      const item = grouped.get(batch);
      const workingDays = Number(record.working_days) || 0;
      item.total_points += Number(record.monthly_total_points) || 0;
      item.total_units += Number(record.total_work_units) || 0;
      item.total_segments += Number(record.total_segments) || 0;
      item.total_working_days += workingDays;
      item.total_days_present += Number(record.days_present) || 0;
      item.total_overtime_days += Number(record.overtime_days_worked) || 0;
      item.standard_units_weighted += (Number(record.standard_units_per_day) || 0) * workingDays;
      item.total_months += 1;
      item.monthly_details.push({
        period: record.period_month,
        monthly_total_points: Number(record.monthly_total_points) || 0,
        penalty_points: Number(record.penalty_points) || 0,
        units_per_day: record.units_per_day,
        standard_units_per_day: record.standard_units_per_day,
        below_standard: record.below_standard,
      });
    });

    return Array.from(grouped.values())
      .filter((item) => matchesSearch(item.no_batch))
      .map((item) => {
        const unitsPerDay = item.total_working_days > 0 ? roundUpWhole(item.total_units / item.total_working_days) : null;
        const standardUnitsPerDay =
          item.total_working_days > 0 ? roundUpWhole(item.standard_units_weighted / item.total_working_days) : null;
        return {
          ...item,
          total_points: roundTwoDecimals(item.total_points),
          units_per_day: unitsPerDay,
          standard_units_per_day: standardUnitsPerDay,
          // dihitung dari seluruh bulan, bukan rata-rata status bulanan
          below_standard:
            unitsPerDay != null && standardUnitsPerDay != null ? unitsPerDay < standardUnitsPerDay - 1e-9 : null,
          monthly_details: item.monthly_details.sort((a, b) => String(a.period).localeCompare(String(b.period))),
        };
      })
      .sort((a, b) => b.total_points - a.total_points || String(nameOf(a.no_batch)).localeCompare(String(nameOf(b.no_batch))))
      .map((item, index) => ({ ...item, rank: index + 1 }));
  }, [latestRecords, matchesSearch, nameOf]);

  const cumulativeSummary = useMemo(
    () => ({
      count: cumulativeRows.length,
      top: cumulativeRows[0] ?? null,
      belowStandardCount: cumulativeRows.filter((row) => row.below_standard === true).length,
    }),
    [cumulativeRows],
  );

  const handleDownload = async (allMonths) => {
    const selectedRecords = (allMonths ? latestRecords : monthRecords).filter((record) =>
      matchesSearch(record.no_batch),
    );
    if (selectedRecords.length === 0) return;

    setExporting(true);
    try {
      const rows = selectedRecords.map((record) => ({
        Bulan: record.period_month,
        "Nama karyawan": nameOf(record.no_batch),
        "No. batch": record.no_batch,
        "Hari hadir": record.days_present,
        "Hari kerja": record.working_days,
        "Hari lembur": record.overtime_days_worked,
        "Total length": record.total_work_units,
        Segment: record.total_segments,
        "Length per hari": record.units_per_day,
        "Standar length per hari": record.standard_units_per_day,
        "Segment per hari": record.segments_per_day,
        "Standar segment per hari": record.standard_segments_per_day,
        "Poin volume": record.volume_points,
        "Skor kehadiran": record.attendance_score,
        "Poin kehadiran": record.attendance_points,
        Penalti: record.penalty_points,
        "Total poin": record.monthly_total_points,
        Status: record.attendance_only
          ? "Absensi saja"
          : record.below_standard
            ? "Di bawah standar"
            : "Sesuai / di atas standar",
      }));
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(rows),
        "Performance Drafter",
      );
      XLSX.writeFile(
        workbook,
        `performance_drafter_${allMonths ? "semua_bulan" : currentPeriod}.xlsx`,
      );
    } catch (exportError) {
      setError(`Gagal mengunduh performance: ${exportError.message}`);
    } finally {
      setExporting(false);
    }
  };

  /* ---------------- RENDER ---------------- */

    const renderStatusBadge = (belowStandard) => {
    const tone = statusToneOf(belowStandard);
    return (
      <span className="sp-perf-badge" style={{ background: tone.background, color: tone.color }}>
        {belowStandard == null ? "-" : belowStandard ? "Di bawah standar" : "Sesuai / di atas standar"}
      </span>
    );
  };

  return (
    <div className="sp-card sp-perf" style={{ marginBottom: 16 }}>
      <div className="sp-perf-head">
        <div>
          <h3>{title}</h3>
        </div>
        <div>
          <button type="button" className="sp-perf-recalc" onClick={handleRecalculateAll} disabled={recalculating}>
            {recalculating ? "Menghitung ulang..." : "Hitung ulang semua"}
          </button>
        </div>
      </div>

      {recalcMessage && <div className="sp-perf-note">{recalcMessage}</div>}
      {error && <div className="sp-alert sp-alert-error">{error}</div>}

      <div className="sp-perf-tabs">
        <button
          type="button"
          className={activeTab === "monthly" ? "active" : ""}
          onClick={() => setActiveTab("monthly")}
        >
          Performance Bulanan
        </button>
        <button
          type="button"
          className={activeTab === "cumulative" ? "active" : ""}
          onClick={() => setActiveTab("cumulative")}
        >
          Performance Kumulatif
        </button>
      </div>

      <div className="sp-perf-tools sp-perf-filter">
        {activeTab === "monthly" && (
          <select
            value={currentPeriod}
            onChange={(event) => {
              setPeriod(event.target.value);
              setOpenBatch(null);
            }}
            disabled={periods.length === 0}
            aria-label="Periode"
          >
            {periods.length === 0 ? (
              <option value="">Belum ada data</option>
            ) : (
              periods.map((periodKey) => (
                <option key={periodKey} value={periodKey}>
                  {monthLabelOf(periodKey)}
                </option>
              ))
            )}
          </select>
        )}

        <input
          type="text"
          placeholder="Cari nama / batch..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {activeTab === "monthly" && (
          <button
            type="button"
            className="sp-perf-recalc"
            aria-label={
              exporting
                ? "Menyiapkan unduhan performance bulan terpilih"
                : `Unduh performance ${monthLabelOf(currentPeriod)}`
            }
            title={`Unduh performance ${monthLabelOf(currentPeriod)}`}
            onClick={() => handleDownload(false)}
            disabled={loading || exporting || !currentPeriod || monthRecords.length === 0}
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
            className="sp-perf-recalc"
            aria-label={
              exporting
                ? "Menyiapkan unduhan performance semua bulan"
                : "Unduh performance semua bulan"
            }
            title="Unduh performance semua bulan"
            onClick={() => handleDownload(true)}
            disabled={loading || exporting || latestRecords.length === 0}
          >
            <i
              className={`bi ${exporting ? "bi-hourglass-split" : "bi-download"}`}
              aria-hidden="true"
            ></i>
          </button>
        )}
      </div>

      {loading ? (
        <p className="sp-perf-empty">Memuat data...</p>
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
                  <small>Standar {UNIT_LABEL} per hari</small>
                  <strong>
                    {summary.standardReference
                      ? formatNumber(summary.standardReference.standard_units_per_day, 0)
                      : "Belum tersedia"}
                  </strong>
                </div>
                <div>
                  <small>Standar segment per hari</small>
                  <strong>
                    {summary.standardReference
                      ? formatNumber(summary.standardReference.standard_segments_per_day, 0)
                      : "Belum tersedia"}
                  </strong>
                </div>
                <div>
                  <small>Di bawah standar</small>
                  <strong>{summary.belowStandardCount}</strong>
                </div>
              </div>

              <div className="sp-perf-scroll">
                <table className="sp-perf-table">
                  <thead>
                    <tr>
                      <th />
                      <th>#</th>
                      <th>Nama</th>
                      <th>Hadir</th>
                      <th>Lembur</th>
                      <th>Total {UNIT_LABEL}</th>
                      <th>Segment</th>
                      <th>Volume ({percentWeight(WEIGHT_VOLUME)}%)</th>
                      <th>Absensi ({percentWeight(WEIGHT_ATTENDANCE)}%)</th>
                      <th>Penalti</th>
                      <th>Total poin</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visible.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="sp-perf-empty">
                          Tidak ada data performa untuk periode ini.
                        </td>
                      </tr>
                    ) : (
                      visible.map((record, index) => {
                        const isOpen = openBatch === record.no_batch;
                        const attendanceOnly = record.attendance_only === true;
                        const overtimeDays = Number(record.overtime_days_worked) || 0;

                        return (
                          <Fragment key={`${record.no_batch}-${record.period_month}`}>
                            <tr>
                              <td>
                                <button
                                  type="button"
                                  className="sp-perf-expand"
                                  aria-label={isOpen ? "Tutup rincian" : "Buka rincian"}
                                  onClick={() => setOpenBatch(isOpen ? null : record.no_batch)}
                                >
                                  {isOpen ? "▾" : "▸"}
                                </button>
                              </td>
                              <td>{index + 1}</td>
                              <td>
                                <strong>{nameOf(record.no_batch)}</strong>
                                <div className="sp-muted">{record.no_batch}</div>
                              </td>
                              <td>
                                {record.days_present} / {record.working_days} hari
                              </td>
                              <td>{overtimeDays > 0 ? `${overtimeDays} hari` : "-"}</td>
                              <td>{attendanceOnly ? "-" : formatNumber(record.total_work_units, 2)}</td>
                              <td>{attendanceOnly ? "-" : record.total_segments}</td>
                              <td>{attendanceOnly ? "-" : formatNumber(record.volume_points, 2)}</td>
                              <td>
                                {formatNumber(record.attendance_points, 2)}
                                <div className="sp-muted">skor {formatNumber(record.attendance_score, 2)}</div>
                              </td>
                              <td>
                                {Number(record.penalty_points) > 0 ? `−${formatNumber(record.penalty_points, 0)}` : "-"}
                              </td>
                              <td>
                                <strong>{formatNumber(record.monthly_total_points, 2)}</strong>
                              </td>
                              <td>
                                {attendanceOnly ? (
                                  <span className="sp-perf-badge">Absensi saja</span>
                                ) : (
                                  renderStatusBadge(record.below_standard)
                                )}
                              </td>
                            </tr>

                            {isOpen && (
                              <tr className="sp-perf-detail-row">
                                <td colSpan={12}>
                                  <PerformanceDetail
                                    record={record}
                                    history={records.filter(
                                      (item) =>
                                        item.no_batch === record.no_batch && item.period_month === record.period_month,
                                    )}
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
            </>
          )}

          {/* ================= PERFORMANCE KUMULATIF ================= */}

          {activeTab === "cumulative" && (
            <>
              <div className="sp-perf-summary">
                <div>
                  <small>Jumlah karyawan</small>
                  <strong>{cumulativeSummary.count}</strong>
                </div>
                <div>
                  <small>Poin tertinggi</small>
                  <strong>
                    {cumulativeSummary.top
                      ? `${nameOf(cumulativeSummary.top.no_batch)} (${formatNumber(cumulativeSummary.top.total_points, 2)})`
                      : "-"}
                  </strong>
                </div>
                <div>
                  <small>Di bawah standar</small>
                  <strong>{cumulativeSummary.belowStandardCount}</strong>
                </div>
              </div>

              <div className="sp-perf-scroll">
                <table className="sp-perf-table">
                  <thead>
                    <tr>
                      <th />
                      <th>Peringkat</th>
                      <th>Nama</th>
                      <th>Jumlah bulan</th>
                      <th>Total hari hadir</th>
                      <th>Total hari lembur</th>
                      <th>Total {UNIT_LABEL}</th>
                      <th>Total segment</th>

                      <th>Standar / hari</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {cumulativeRows.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="sp-perf-empty">
                          Belum ada data performance kumulatif.
                        </td>
                      </tr>
                    ) : (
                      cumulativeRows.map((row) => {
                        const isOpen = openCumulative === row.no_batch;
                        return (
                          <Fragment key={row.no_batch}>
                            <tr>
                              <td>
                                <button
                                  type="button"
                                  className="sp-perf-expand"
                                  aria-label={isOpen ? "Tutup rincian bulanan" : "Buka rincian bulanan"}
                                  onClick={() => setOpenCumulative(isOpen ? null : row.no_batch)}
                                >
                                  {isOpen ? "▾" : "▸"}
                                </button>
                              </td>
                              <td>
                                <strong>{row.rank}</strong>
                              </td>
                              <td>
                                <strong>{nameOf(row.no_batch)}</strong>
                                <div className="sp-muted">{row.no_batch}</div>
                              </td>
                              <td>{row.total_months}</td>
                              <td>{row.total_days_present}</td>
                              <td>{row.total_overtime_days}</td>
                              <td>{formatNumber(row.total_units, 2)}</td>
                              <td>{row.total_segments}</td>
                              <td>
                                <strong>{formatNumber(row.total_points, 2)}</strong>
                              </td>

                              <td>{renderStatusBadge(row.below_standard)}</td>
                            </tr>

                            {isOpen && (
                              <tr>
                                <td colSpan={12}>
                                  <div className="sp-perf-scroll">
                                    <table className="sp-perf-table">
                                      <thead>
                                        <tr>
                                          <th>Bulan</th>
                                          <th>Penalti</th>
                                          <th>Total poin</th>
                                          <th>{UNIT_LABEL.charAt(0).toUpperCase() + UNIT_LABEL.slice(1)} / hari</th>
                                          <th>Standar / hari</th>
                                          <th>Status</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {row.monthly_details.map((month) => (
                                          <tr key={month.period}>
                                            <td>{monthLabelOf(month.period)}</td>
                                            <td>
                                              {Number(month.penalty_points) > 0
                                                ? `−${formatNumber(month.penalty_points, 0)}`
                                                : "-"}
                                            </td>
                                            <td>{formatNumber(month.monthly_total_points, 2)}</td>
                                            <td>{formatNumber(month.units_per_day, 0)}</td>
                                            <td>{formatNumber(month.standard_units_per_day, 0)}</td>
                                            <td>{renderStatusBadge(month.below_standard)}</td>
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
            </>
          )}
        </>
      )}

      <style>{OFFICE_PERFORMANCE_STYLES}</style>
    </div>
  );
}