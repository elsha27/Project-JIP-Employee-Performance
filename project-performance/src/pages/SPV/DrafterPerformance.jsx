import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import {
  EVALUATION_THRESHOLD_PERCENTAGE,
  OFFICE_PERFORMANCE_STYLES,
  SPEED_RATIO_MAXIMUM,
  WEIGHT_ATTENDANCE,
  WEIGHT_VOLUME,
  WEIGHT_SPEED,
  dayNameOf,
  fetchAllPages,
  formatDate,
  formatDateTime,
  formatNumber,
  monthLabelOf,
  performanceCategoryOf,
  performanceToneOf,
  roundTwoDecimals,
} from "../../lib/officePerformanceShared";

/* =====================================================================
   KARTU PERFORMANCE DRAFTER (berdiri sendiri, membaca drafter_performance_records)
   Nilai = poin harian dijumlah per bulan, lalu dijadikan persen terhadap
   poin standar (standar dihitung otomatis dari data seluruh drafter).
   ===================================================================== */

const PERFORMANCE_TABLE = "drafter_performance_records";
const PAGE_TITLE_DEFAULT = "Performance Drafter";
const STAGE_START_LABEL = "Selesai oleh admin";
const STAGE_FINISH_LABEL = "Selesai oleh drafter";
const ROLE_LABEL = "drafter";

const percentWeight = (weight) => formatNumber(weight * 100, 0);

/* ---------------- DETAIL SATU ORANG (BULANAN) ---------------- */

function PerformanceDetail({ record, history }) {
  const dailies = Array.isArray(record.details) ? record.details : [];
  const overtimeDays = Number(record.overtime_days_worked) || 0;
  // bulan tanpa daily di peran ini: semua hari hanya absensi dari peran lain
  const attendanceOnly = dailies.length > 0 && dailies.every((daily) => daily.cross_role);
  const standardMissing = record.performance_percentage == null && !attendanceOnly;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ fontSize: 13, color: "#3b4557", lineHeight: 1.6 }}>
        <strong>Rumus:</strong> poin harian = {formatNumber(WEIGHT_SPEED, 2)} × poin kecepatan +{" "}
        {formatNumber(WEIGHT_VOLUME, 2)} × poin volume + {formatNumber(WEIGHT_ATTENDANCE, 2)} × poin
        absensi. Persentase bulanan = total poin ÷ poin standar × 100. Hadir{" "}
        <strong>{record.days_present}</strong> dari <strong>{record.working_days}</strong> hari kerja
        {overtimeDays > 0 && (
          <>
            {" "}
            · lembur <strong>{overtimeDays}</strong> hari, bonus +{formatNumber(record.overtime_bonus_points, 2)} poin
          </>
        )}
        . Terakhir dihitung {formatDateTime(record.calculated_at)}.
        {dailies.some((daily) => daily.cross_role) &&
          " Hari yang dikerjakan di peran lain hanya dinilai absensinya (poin yang diharapkan sama dengan yang didapat)."}
      </div>

      {attendanceOnly ? (
        <div className="sp-perf-note">
          Tidak ada daily di peran ini pada bulan ini, jadi hanya kehadiran yang ditampilkan. Bulan ini tidak
          masuk perhitungan persentase maupun kumulatif.
        </div>
      ) : standardMissing ? (
        <div className="sp-perf-warning">
          Standar belum bisa dihitung karena belum ada segment selesai yang punya data length pada 3 bulan
          terakhir. Persentase akan muncul otomatis setelah data tersedia.
        </div>
      ) : (
        <div className="sp-perf-note">
          Standar yang dipakai (dari data seluruh {ROLE_LABEL} 3 bulan terakhir):{" "}
          <strong>{formatNumber(record.standard_days_per_length, 4)}</strong> hari per length dan{" "}
          <strong>{formatNumber(record.standard_length_per_day, 2)}</strong> length per hari, berasal dari{" "}
          {record.standard_sample_segments} segment dan {record.standard_sample_person_days} hari hadir.
          {record.standard_sample_segments < 10 &&
            " Data masih sedikit, jadi standar ini sementara dan akan menyesuaikan seiring bertambahnya data."}
        </div>
      )}

      <div>
        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
          Rincian poin harian ({dailies.length} hari input daily)
        </div>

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
                  <th>Segment selesai</th>
                  <th>Poin kecepatan</th>
                  <th>Poin volume</th>
                  <th>Poin absensi</th>
                  <th>Poin harian</th>
                </tr>
              </thead>
              <tbody>
                {dailies.map((daily) => {
                  const segments = Array.isArray(daily.segments) ? daily.segments : [];
                  const works = Array.isArray(daily.works) ? daily.works : [];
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
                        <td>{segments.length}</td>
                        <td>{formatNumber(daily.speed_points, 2)}</td>
                        <td>{formatNumber(daily.volume_points, 2)}</td>
                        <td>{daily.overtime ? "- (bonus lembur)" : formatNumber(daily.attendance_points, 2)}</td>
                        <td>
                          <strong>{formatNumber(daily.total_points, 2)}</strong>
                        </td>
                      </tr>

                      {works.length > 0 && (
                        <tr className="sp-perf-seg-row">
                          <td colSpan={8}>
                            <table className="sp-perf-table sp-perf-subtable">
                              <thead>
                                <tr>
                                  <th>SPK</th>
                                  <th>Work order</th>
                                  <th>Joint dikerjakan hari ini</th>
                                  <th>Length dikerjakan</th>
                                  <th>Keterangan</th>
                                </tr>
                              </thead>
                              <tbody>
                                {works.map((work, index) => (
                                  <tr key={`${daily.date}-work-${work.spk_number}-${work.work_order}-${index}`}>
                                    <td>{work.spk_number ?? "-"}</td>
                                    <td>{work.work_order ?? "-"}</td>
                                    <td>{formatNumber(work.joints_worked, 0)}</td>
                                    <td>{formatNumber(work.length_worked, 2)}</td>
                                    <td>
                                      {work.length_missing
                                        ? "Length segment belum tercatat di laporan lapangan"
                                        : "Masuk poin volume"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}

                      {segments.length > 0 && (
                        <tr className="sp-perf-seg-row">
                          <td colSpan={8}>
                            <table className="sp-perf-table sp-perf-subtable">
                              <thead>
                                <tr>
                                  <th>SPK</th>
                                  <th>Work order</th>
                                  <th>Joint dikerjakan</th>
                                  <th>Length</th>
                                  <th>{STAGE_START_LABEL}</th>
                                  <th>{STAGE_FINISH_LABEL}</th>
                                  <th>Standar hari</th>
                                  <th>Hari aktual</th>
                                  <th>Rasio</th>
                                  <th>Poin kecepatan</th>
                                  <th>Keterangan</th>
                                </tr>
                              </thead>
                              <tbody>
                                {segments.map((segment, index) => (
                                  <tr key={`${daily.date}-${segment.spk_number}-${segment.work_order}-${index}`}>
                                    <td>{segment.spk_number ?? "-"}</td>
                                    <td>{segment.work_order ?? "-"}</td>
                                    <td>{formatNumber(segment.joints_worked, 0)}</td>
                                    <td>{formatNumber(segment.length_worked, 2)}</td>
                                    <td>{formatDate(segment.start_date)}</td>
                                    <td>{formatDate(segment.finish_date)}</td>
                                    <td>{formatNumber(segment.standard_days, 2)}</td>
                                    <td>{segment.actual_working_days ?? "-"}</td>
                                    <td>{formatNumber(segment.speed_ratio, 2)}</td>
                                    <td>{formatNumber(segment.speed_points, 2)}</td>
                                    <td>
                                      {segment.length_missing
                                        ? "Length belum tercatat di laporan lapangan"
                                        : segment.obstacle
                                          ? "Kendala lapangan (rasio dianggap 1,0)"
                                          : segment.speed_ratio_capped
                                            ? `Lebih cepat dari standar (rasio dibatasi ${formatNumber(SPEED_RATIO_MAXIMUM, 1)})`
                                            : segment.speed_ratio != null && segment.speed_ratio >= 1
                                              ? "Sesuai standar"
                                              : "Lebih lambat dari standar"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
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
              const tone = performanceToneOf(
                item.performance_percentage == null ? null : Number(item.performance_percentage),
              );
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
                  {formatDate(item.trigger_report_date)} ·{" "}
                  <strong>
                    {item.performance_percentage == null ? "-" : `${formatNumber(item.performance_percentage, 2)}%`}
                  </strong>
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
  }, [onRefreshKey]);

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
          const left = a.performance_percentage == null ? -Infinity : Number(a.performance_percentage);
          const right = b.performance_percentage == null ? -Infinity : Number(b.performance_percentage);
          return right - left;
        }),
    [monthRecords, matchesSearch],
  );

  const summary = useMemo(() => {
    const scored = monthRecords.filter((record) => record.performance_percentage != null);
    const averagePercentage = scored.length
      ? scored.reduce((sum, record) => sum + Number(record.performance_percentage), 0) / scored.length
      : null;
    const needsEvaluationCount = scored.filter(
      (record) => Number(record.performance_percentage) < EVALUATION_THRESHOLD_PERCENTAGE,
    ).length;
    const standardReference = [...monthRecords]
      .filter((record) => record.standard_length_per_day != null)
      .sort((a, b) => new Date(b.calculated_at) - new Date(a.calculated_at))[0];
    return { count: monthRecords.length, averagePercentage, needsEvaluationCount, standardReference };
  }, [monthRecords]);

  /* ---------------- PERFORMANCE KUMULATIF ---------------- */

  const cumulativeRows = useMemo(() => {
    const grouped = new Map();

    latestRecords.forEach((record) => {
      const batch = String(record.no_batch ?? "").trim();
      if (!batch || record.monthly_total_points == null) return;

      if (!grouped.has(batch)) {
        grouped.set(batch, {
          no_batch: batch,
          total_points: 0,
          total_standard_points: 0,
          total_months: 0,
          total_segments_finished: 0,
          total_days_present: 0,
          total_overtime_days: 0,
          monthly_details: [],
        });
      }

      const item = grouped.get(batch);
      item.total_points += Number(record.monthly_total_points) || 0;
      item.total_standard_points += Number(record.monthly_standard_points) || 0;
      item.total_months += 1;
      item.total_segments_finished += Number(record.segments_finished) || 0;
      item.total_days_present += Number(record.days_present) || 0;
      item.total_overtime_days += Number(record.overtime_days_worked) || 0;
      item.monthly_details.push({
        period: record.period_month,
        monthly_total_points: Number(record.monthly_total_points) || 0,
        monthly_standard_points: Number(record.monthly_standard_points) || 0,
        performance_percentage: record.performance_percentage,
      });
    });

    return Array.from(grouped.values())
      .filter((item) => matchesSearch(item.no_batch))
      .map((item) => ({
        ...item,
        total_points: roundTwoDecimals(item.total_points),
        total_standard_points: roundTwoDecimals(item.total_standard_points),
        // dihitung ulang dari total semua bulan, bukan rata-rata persen bulanan
        cumulative_percentage:
          item.total_standard_points > 0 ? roundTwoDecimals((item.total_points / item.total_standard_points) * 100) : null,
        monthly_details: item.monthly_details.sort((a, b) => String(a.period).localeCompare(String(b.period))),
      }))
      .sort((a, b) => {
        const left = a.cumulative_percentage ?? -Infinity;
        const right = b.cumulative_percentage ?? -Infinity;
        if (right !== left) return right - left;
        return String(nameOf(a.no_batch)).localeCompare(String(nameOf(b.no_batch)));
      })
      .map((item, index) => ({ ...item, rank: index + 1 }));
  }, [latestRecords, matchesSearch, nameOf]);

  const cumulativeSummary = useMemo(() => {
    const scored = cumulativeRows.filter((row) => row.cumulative_percentage != null);
    return {
      count: cumulativeRows.length,
      top: scored[0] ?? null,
      needsEvaluationCount: scored.filter((row) => row.cumulative_percentage < EVALUATION_THRESHOLD_PERCENTAGE).length,
    };
  }, [cumulativeRows]);

  /* ---------------- RENDER ---------------- */

  const medal = (rank) => (rank === 1 ? "🥇 1" : rank === 2 ? "🥈 2" : rank === 3 ? "🥉 3" : rank);

  const renderEvaluationBadge = (percentage) =>
    percentage != null && Number(percentage) < EVALUATION_THRESHOLD_PERCENTAGE ? (
      <span className="sp-perf-badge sp-perf-badge-evaluation">Perlu evaluasi</span>
    ) : null;

  return (
    <div className="sp-card sp-perf" style={{ marginBottom: 16 }}>
      <div className="sp-perf-head">
        <div>
          <h3>{title}</h3>
          <p>
            Penilaian memakai poin: {percentWeight(WEIGHT_SPEED)}% kecepatan pengerjaan segment,{" "}
            {percentWeight(WEIGHT_VOLUME)}% volume kerja (length), dan {percentWeight(WEIGHT_ATTENDANCE)}% absensi.
            Poin dicatat tiap hari daily, dijumlah per bulan, lalu dijadikan persen terhadap poin standar. Standar
            dihitung otomatis dari data seluruh {ROLE_LABEL} (3 bulan terakhir), jadi 100% berarti setara rata-rata
            tim dengan kehadiran penuh. Persentase di bawah {EVALUATION_THRESHOLD_PERCENTAGE}% ditandai perlu
            evaluasi. Tercatat otomatis setiap {ROLE_LABEL} mengirim daily.
          </p>
        </div>
      </div>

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
                  <small>Jumlah personel</small>
                  <strong>{summary.count}</strong>
                </div>
                <div>
                  <small>Rata-rata persentase</small>
                  <strong>
                    {summary.averagePercentage == null ? "-" : `${formatNumber(summary.averagePercentage, 2)}%`}
                  </strong>
                </div>
                <div>
                  <small>Perlu evaluasi (di bawah {EVALUATION_THRESHOLD_PERCENTAGE}%)</small>
                  <strong>{summary.needsEvaluationCount}</strong>
                </div>
                <div>
                  <small>Standar yang dipakai</small>
                  <strong style={{ fontSize: 13 }}>
                    {summary.standardReference
                      ? `${formatNumber(summary.standardReference.standard_days_per_length, 4)} hari/length · ${formatNumber(summary.standardReference.standard_length_per_day, 2)} length/hari`
                      : "Belum tersedia"}
                  </strong>
                </div>
              </div>

              {summary.standardReference && summary.standardReference.standard_sample_segments < 10 && (
                <div className="sp-perf-warning">
                  Standar masih sementara karena baru berasal dari {summary.standardReference.standard_sample_segments}{" "}
                  segment selesai. Angkanya akan menyesuaikan otomatis seiring bertambahnya data.
                </div>
              )}

              <div className="sp-perf-scroll">
                <table className="sp-perf-table">
                  <thead>
                    <tr>
                      <th />
                      <th>#</th>
                      <th>Nama</th>
                      <th>Kecepatan ({percentWeight(WEIGHT_SPEED)}%)</th>
                      <th>Volume ({percentWeight(WEIGHT_VOLUME)}%)</th>
                      <th>Absensi ({percentWeight(WEIGHT_ATTENDANCE)}%)</th>
                      <th>Bonus lembur</th>
                      <th>Total poin</th>
                      <th>Poin standar</th>
                      <th>Persentase</th>
                      <th>Kategori</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visible.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="sp-perf-empty">
                          Tidak ada data performa untuk periode ini.
                        </td>
                      </tr>
                    ) : (
                      visible.map((record, index) => {
                        const isOpen = openBatch === record.no_batch;
                        const percentage =
                          record.performance_percentage == null ? null : Number(record.performance_percentage);
                        const barWidth = Math.min(Math.max(percentage ?? 0, 0), 100);
                        const overflow = percentage != null && percentage > 100;
                        const category = performanceCategoryOf(percentage);
                        const tone = performanceToneOf(percentage);
                        const overtimeDays = Number(record.overtime_days_worked) || 0;
                        const recordDailies = Array.isArray(record.details) ? record.details : [];
                        const attendanceOnly =
                          recordDailies.length > 0 && recordDailies.every((daily) => daily.cross_role);
                        const attendancePercentage =
                          Number(record.working_days) > 0
                            ? (Number(record.days_present) / Number(record.working_days)) * 100
                            : null;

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
                              <td>{attendanceOnly ? "-" : formatNumber(Number(record.total_speed_points) * WEIGHT_SPEED, 2)}</td>
                              <td>{attendanceOnly ? "-" : formatNumber(Number(record.total_volume_points) * WEIGHT_VOLUME, 2)}</td>
                              <td>
                                {attendanceOnly
                                  ? `${record.days_present} / ${record.working_days} hari`
                                  : formatNumber(Number(record.total_attendance_points) * WEIGHT_ATTENDANCE, 2)}
                              </td>
                              <td>
                                {Number(record.overtime_bonus_points) > 0 ? (
                                  <>
                                    +{formatNumber(record.overtime_bonus_points, 2)}
                                    <div className="sp-muted">{overtimeDays} hari lembur</div>
                                  </>
                                ) : (
                                  "-"
                                )}
                              </td>
                              <td>
                                <strong>{formatNumber(record.monthly_total_points, 2)}</strong>
                              </td>
                              <td>{formatNumber(record.monthly_standard_points, 2)}</td>
                              <td>
                                {attendanceOnly ? (
                                  <>
                                    <strong>{formatNumber(attendancePercentage, 2)}%</strong>
                                    <div className="sp-muted">absensi saja</div>
                                  </>
                                ) : (
                                  <>
                                    <div className="sp-perf-bar">
                                      <span className={overflow ? "sp-perf-bar-over" : ""} style={{ width: `${barWidth}%` }} />
                                    </div>
                                    <strong>{percentage == null ? "-" : `${formatNumber(percentage, 2)}%`}</strong>
                                    {renderEvaluationBadge(percentage)}
                                  </>
                                )}
                              </td>
                              <td>
                                {category ? (
                                  <span
                                    className="sp-perf-badge"
                                    style={{ background: tone.background, color: tone.color }}
                                  >
                                    {category}
                                  </span>
                                ) : (
                                  "-"
                                )}
                              </td>
                            </tr>

                            {isOpen && (
                              <tr className="sp-perf-detail-row">
                                <td colSpan={11}>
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
                  <small>Jumlah personel</small>
                  <strong>{cumulativeSummary.count}</strong>
                </div>
                <div>
                  <small>Terbaik keseluruhan</small>
                  <strong>
                    {cumulativeSummary.top
                      ? `${nameOf(cumulativeSummary.top.no_batch)} (${formatNumber(cumulativeSummary.top.cumulative_percentage, 2)}%)`
                      : "-"}
                  </strong>
                </div>
                <div>
                  <small>Perlu evaluasi (di bawah {EVALUATION_THRESHOLD_PERCENTAGE}%)</small>
                  <strong>{cumulativeSummary.needsEvaluationCount}</strong>
                </div>
              </div>

              <div className="sp-perf-note">
                Persentase kumulatif dihitung ulang dari jumlah seluruh poin dibagi jumlah seluruh poin standar pada
                semua bulan yang tersedia (sudah termasuk bonus lembur), bukan rata-rata dari persentase bulanan.
              </div>

              <div className="sp-perf-scroll">
                <table className="sp-perf-table">
                  <thead>
                    <tr>
                      <th>Peringkat</th>
                      <th>Nama</th>
                      <th>Jumlah bulan</th>
                      <th>Segment selesai</th>
                      <th>Total hari hadir</th>
                      <th>Total hari lembur</th>
                      <th>Total poin</th>
                      <th>Total poin standar</th>
                      <th>Persentase kumulatif</th>
                    </tr>
                  </thead>

                  <tbody>
                    {cumulativeRows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="sp-perf-empty">
                          Belum ada data performance kumulatif.
                        </td>
                      </tr>
                    ) : (
                      cumulativeRows.map((row) => (
                        <tr key={row.no_batch}>
                          <td>
                            <strong>{medal(row.rank)}</strong>
                          </td>
                          <td>
                            <strong>{nameOf(row.no_batch)}</strong>
                            <div className="sp-muted">{row.no_batch}</div>
                          </td>
                          <td>{row.total_months}</td>
                          <td>{row.total_segments_finished}</td>
                          <td>{row.total_days_present}</td>
                          <td>{row.total_overtime_days}</td>
                          <td>{formatNumber(row.total_points, 2)}</td>
                          <td>{formatNumber(row.total_standard_points, 2)}</td>
                          <td>
                            <strong>
                              {row.cumulative_percentage == null ? "-" : `${formatNumber(row.cumulative_percentage, 2)}%`}
                            </strong>
                            {renderEvaluationBadge(row.cumulative_percentage)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {cumulativeRows.length > 0 && (
                <div className="sp-perf-month-details">
                  <h4>Rincian Performance per Bulan</h4>

                  {cumulativeRows.map((row) => (
                    <details key={row.no_batch}>
                      <summary>
                        {nameOf(row.no_batch)}
                        {" — "}
                        Kumulatif: {row.cumulative_percentage == null ? "-" : `${formatNumber(row.cumulative_percentage, 2)}%`}
                      </summary>

                      <div className="sp-perf-scroll">
                        <table className="sp-perf-table">
                          <thead>
                            <tr>
                              <th>Bulan</th>
                              <th>Total poin</th>
                              <th>Poin standar</th>
                              <th>Persentase</th>
                            </tr>
                          </thead>
                          <tbody>
                            {row.monthly_details.map((month) => (
                              <tr key={month.period}>
                                <td>{monthLabelOf(month.period)}</td>
                                <td>{formatNumber(month.monthly_total_points, 2)}</td>
                                <td>{formatNumber(month.monthly_standard_points, 2)}</td>
                                <td>
                                  <strong>
                                    {month.performance_percentage == null
                                      ? "-"
                                      : `${formatNumber(month.performance_percentage, 2)}%`}
                                  </strong>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      <style>{OFFICE_PERFORMANCE_STYLES}</style>
    </div>
  );
}