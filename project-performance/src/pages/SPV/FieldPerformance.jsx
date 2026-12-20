import { useCallback, useEffect, useMemo, useState } from "react";
import { calculateFieldPerformance } from "../../lib/PerformanceField";
import { statusToneOf } from "../../lib/officePerformanceShared";

/* ---------------- FORMAT ---------------- */

const PAGE_SIZE = 10;

const fmtPeriod = (period) =>
  period
    ? new Date(`${period}-01T12:00:00`).toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      })
    : "-";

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
        <button type="button" disabled={page <= 1} onClick={() => onChange(1)}>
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

/* ---------------- KOMPONEN ---------------- */

function FieldPerformance({ employeeMap = {}, onRefreshKey = 0 }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("monthly");
  const [page, setPage] = useState(1);

  /* ---------------- LOAD DATA ---------------- */

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await calculateFieldPerformance();
      setRows(data ?? []);
    } catch (err) {
      setError(err?.message || "Gagal memuat data performa.");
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
      [...new Set(rows.map((r) => r.period).filter(Boolean))]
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

  /* ---------------- FILTER PENCARIAN ---------------- */

  const matchesSearch = useCallback(
    (r) => {
      const q = search.trim().toLowerCase();

      if (!q) return true;

      const name = String(r.employee_name ?? r.person_batch ?? "").toLowerCase();
      const batch = String(r.person_batch ?? "").toLowerCase();

      return name.includes(q) || batch.includes(q);
    },
    [search],
  );

  /* ---------------- PERFORMANCE BULANAN ---------------- */

  const visible = useMemo(() => {
    return rows
      .filter((r) => r.period === period)
      .filter(matchesSearch)
      .sort((a, b) => Number(b.total_points) - Number(a.total_points));
  }, [rows, period, matchesSearch]);

  /* ---------------- PERFORMANCE KUMULATIF ---------------- */

  const cumulativeRows = useMemo(() => {
    const grouped = new Map();

    rows.forEach((r) => {
      const batch = String(r.person_batch ?? "").trim();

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

      employee.total_performance += Number(r.performance_score) || 0;
      employee.total_points += Number(r.total_points) || 0;
      employee.total_months += 1;
      employee.total_weekdays_present += Number(r.weekdays_present) || 0;
      employee.total_overtime_days += Number(r.overtime_days) || 0;
      employee.total_visual_km += Number(r.visual_km) || 0;
      employee.total_marking_pairs += Number(r.marking_pairs) || 0;
      employee.total_savings_earned += Number(r.savings_earned) || 0;
      employee.total_savings_used += Number(r.savings_used) || 0;

      // Saldo tabungan = saldo pada periode terbaru.
      if (r.period >= employee.latest_period) {
        employee.latest_period = r.period;
        employee.savings_balance = Number(r.savings_balance) || 0;
      }

      employee.monthly_details.push({
        period: r.period,
        performance_score: Number(r.performance_score) || 0,
        attendance_pct: Number(r.attendance_pct) || 0,
        points_pct: Number(r.points_pct) || 0,
        total_points: Number(r.total_points) || 0,
        visual_km: Number(r.visual_km) || 0,
        marking_pairs: Number(r.marking_pairs) || 0,
        savings_earned: Number(r.savings_earned) || 0,
        savings_used: Number(r.savings_used) || 0,
        savings_balance: Number(r.savings_balance) || 0,
        weekdays_present: Number(r.weekdays_present) || 0,
        working_days_as_of: Number(r.working_days_as_of ?? r.weekdays) || 0,
      });
    });

    return Array.from(grouped.values())
      .filter(matchesSearch)
      .map((item) => ({
        ...item,
        total_performance: round2(item.total_performance),
        total_points: round2(item.total_points),
        total_visual_km: round2(item.total_visual_km),
        total_marking_pairs: item.total_marking_pairs,
        total_savings_earned: round2(item.total_savings_earned),
        total_savings_used: round2(item.total_savings_used),
        savings_balance: round2(item.savings_balance),
        monthly_details: item.monthly_details.sort((a, b) =>
          a.period.localeCompare(b.period),
        ),
      }))
      .sort((a, b) => {
        if (b.total_performance !== a.total_performance) {
          return b.total_performance - a.total_performance;
        }

        return String(a.employee_name ?? "").localeCompare(
          String(b.employee_name ?? ""),
        );
      })
      .map((item, index) => ({
        ...item,
        rank: index + 1,
      }));
  }, [rows, matchesSearch]);

  /* ---------------- RINGKASAN BULANAN ---------------- */

  const summary = useMemo(() => {
    const all = rows.filter((r) => r.period === period);

    if (all.length === 0) {
      return { count: 0, avg: 0, top: null };
    }

    const avg =
      all.reduce((sum, r) => sum + (Number(r.total_points) || 0), 0) /
      all.length;

    const top = [...all].sort(
      (a, b) => Number(b.total_points) - Number(a.total_points),
    )[0];

    return { count: all.length, avg, top };
  }, [rows, period]);

  /* ---------------- RINGKASAN KUMULATIF ---------------- */

  const cumulativeSummary = useMemo(() => {
    if (cumulativeRows.length === 0) {
      return { count: 0, top: null, total: 0 };
    }

    return {
      count: cumulativeRows.length,
      top: cumulativeRows[0],
      total: cumulativeRows.reduce(
        (sum, item) => sum + item.total_performance,
        0,
      ),
    };
  }, [cumulativeRows]);

  /* ---------------- PAGINATION (10 BARIS) ---------------- */

  useEffect(() => {
    setPage(1);
  }, [period, search, activeTab, rows]);

  const pageStart = (page - 1) * PAGE_SIZE;
  const pagedVisible = visible.slice(pageStart, pageStart + PAGE_SIZE);
  const pagedCumulative = cumulativeRows.slice(
    pageStart,
    pageStart + PAGE_SIZE,
  );

  /* ---------------- RENDER ---------------- */

  return (
    <div className="sp-card sp-perf">
      {/* HEADER */}

      <div className="sp-perf-head">
        <div>
          <h3>Performa PMCoW &amp; Crew</h3>

          <p>
            Nilai performa = 30% kehadiran + 70% poin. UTM / On Plot: tanpa
            minimal job, maksimal 90 job per hari (job × 1,11).
            Kelebihan di atas 90 job masuk Tabungan Job masing-masing orang (PMCoW maupun crew, satuan JOB, bukan poin) dan otomatis dipakai saat hari lain kurang dari 90 job.
            Visual: poin dihitung per km (50 m = 1 km, hasil berkoma dibulatkan
            ke atas per segment), tanpa target harian. Marking Sleeve: total
            panjang pipa ÷ 1,2 m = pairs (dibulatkan ke atas), jumlah pairs
            langsung menjadi poin (tidak dikali 1,11), tanpa batas. Bonus
            lembur 10 poin per hari.
          </p>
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

      {/* ERROR */}

      {error && <div className="sp-alert sp-alert-error">{error}</div>}

      {/* TAB */}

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

      {/* FILTER */}

      <div className="sp-perf-tools sp-perf-filter">
        {activeTab === "monthly" && (
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            disabled={periods.length === 0}
          >
            {periods.length === 0 ? (
              <option value="">Belum ada data</option>
            ) : (
              periods.map((p) => (
                <option key={p} value={p}>
                  {fmtPeriod(p)}
                </option>
              ))
            )}
          </select>
        )}

        <input
          type="text"
          placeholder="Cari nama / batch..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* LOADING */}

      {loading ? (
        <p className="sp-perf-empty">Memuat data...</p>
      ) : (
        <>
          {/* PERFORMANCE BULANAN */}

          {activeTab === "monthly" && (
            <>
              {/* RINGKASAN */}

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
                      ? `${summary.top.employee_name ?? "Nama tidak tersedia"} (${num(summary.top.total_points)})`
                      : "-"}
                  </strong>
                </div>
              </div>

              {/* TABEL BULANAN */}

              <div className="sp-perf-scroll">
                <table className="sp-perf-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Nama</th>
                      <th>Posisi</th>
                      <th title="Total poin">Poin</th>
                      <th title="Visual (km): total panjang dibagi 50 meter, dibulatkan ke atas per segment">
                        Visual
                      </th>
                      <th title="Marking (pairs): total panjang sleeve dibagi 1,2 meter, dibulatkan ke atas. Jumlah pairs langsung menjadi poin">
                        Marking
                      </th>
                      <th title="Kelebihan job di atas 90 per hari yang disimpan (satuan JOB, hanya PMCoW)">
                        Tab. masuk
                      </th>
                      <th title="Tabungan yang dipakai untuk menutup hari dengan job kurang dari 90 (satuan JOB)">
                        Tab. terpakai
                      </th>
                      <th title="Sisa tabungan job sampai akhir periode (satuan JOB)">
                        Saldo
                      </th>
                      <th title="Hari kerja hadir">Hadir</th>
                      <th title="Hari lembur">Lembur</th>
                      <th>Kehadiran (%)</th>
                      <th>Poin (%)</th>
                      <th title="Status terhadap rata-rata">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {pagedVisible.length === 0 ? (
                      <tr>
                        <td colSpan={14} className="sp-perf-empty">
                          Tidak ada data performa untuk periode ini.
                        </td>
                      </tr>
                    ) : (
                      pagedVisible.map((r, i) => {
                        const position =
                          employeeMap[String(r.person_batch)]?.position ??
                          r.employee_position ??
                          "-";

                        const workingDays =
                          Number(r.working_days_as_of ?? r.weekdays) || 0;
                        const belowStandard =
                          (Number(r.total_points) || 0) < summary.avg;
                        const statusTone = statusToneOf(belowStandard);

                        return (
                          <tr key={`${r.person_batch}-${r.period}`}>
                            <td>{pageStart + i + 1}</td>

                            <td>{r.employee_name ?? "Nama tidak tersedia"}</td>

                            <td>{position}</td>

                            <td>{num(r.total_points)}</td>

                            <td>{num(r.visual_km)}</td>

                            <td>{num(r.marking_pairs)}</td>

                            <td>{num(r.savings_earned)}</td>

                            <td>{num(r.savings_used)}</td>

                            <td>
                              <strong>{num(r.savings_balance)}</strong>
                            </td>

                            <td>
                              {r.weekdays_present} / {workingDays}
                            </td>

                            <td>{r.overtime_days}</td>

                            <td>{num(r.attendance_pct)}%</td>

                            <td>{num(r.points_pct)}%</td>

                            <td>
                              <span
                                className="sp-perf-badge"
                                style={{
                                  background: statusTone.background,
                                  color: statusTone.color,
                                }}
                              >
                                {belowStandard
                                  ? "Di bawah standar"
                                  : "Sesuai / di atas standar"}
                              </span>
                            </td>
                          </tr>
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

              <div className="sp-perf-note">
                <strong>Keterangan:</strong> Hari kerja hadir dihitung
                berdasarkan hari kerja yang telah berjalan. Sabtu, Minggu, dan
                tanggal merah tidak masuk perhitungan absensi. Target poin tetap
                berdasarkan total hari kerja satu bulan.
                <br />
                <strong>Tabungan Masuk</strong> = job di atas 90 pada hari
                tersebut (kelebihannya disimpan, satuan JOB).{" "}
                <strong>Tabungan Terpakai</strong> = job tambahan dari tabungan
                saat job harian kurang dari 90 (tanpa syarat minimal job).{" "}
                <strong>Saldo Tabungan</strong> = sisa tabungan sampai akhir
                periode. Tabungan dimiliki masing-masing orang (PMCoW maupun crew) dan hanya berlaku untuk UTM dan On Plot. Crew menerima job yang sama dengan PMCoW yang mengajaknya pada hari itu. <strong>Visual (km)</strong> = panjang ÷ 50 meter,
                dibulatkan ke atas per segment. <strong>Marking (pairs)</strong>{" "}
                = total panjang pipa marking sleeve per hari ÷ 1,2 m,
                dibulatkan ke atas; jumlah pairs langsung menjadi poin (tidak
                dikali 1,11), tanpa batas.
                <br />
                <strong>Status</strong> dibandingkan dengan rata-rata total
                poin seluruh karyawan pada bulan terpilih. Nilai yang sama
                dengan rata-rata termasuk memenuhi standar.
              </div>
            </>
          )}

          {/* PERFORMANCE KUMULATIF */}

          {activeTab === "cumulative" && (
            <>
              {/* RINGKASAN KUMULATIF */}

              <div className="sp-perf-summary">
                <div>
                  <small>Jumlah karyawan</small>
                  <strong>{cumulativeSummary.count}</strong>
                </div>

                <div>
                  <small>Total seluruh nilai performa</small>
                  <strong>{num(cumulativeSummary.total)}</strong>
                </div>

                <div>
                  <small>Karyawan terbaik keseluruhan</small>
                  <strong>
                    {cumulativeSummary.top
                      ? `${cumulativeSummary.top.employee_name ?? "Nama tidak tersedia"} (${num(cumulativeSummary.top.total_performance)})`
                      : "-"}
                  </strong>
                </div>
              </div>

              <div className="sp-perf-note">
                Ranking berdasarkan penjumlahan nilai performance bulanan
                seluruh periode yang tersedia. Saldo Tabungan adalah sisa
                tabungan job (satuan JOB) pada periode terbaru.
              </div>

              {/* TABEL KUMULATIF */}

              <div className="sp-perf-scroll">
                <table className="sp-perf-table">
                  <thead>
                    <tr>
                      <th>Peringkat</th>
                      <th>Nama Karyawan</th>
                      <th>Posisi</th>
                      <th>Jumlah Bulan</th>
                      <th>Total Poin</th>
                      <th>Total Visual (km)</th>
                      <th>Total Marking (pairs)</th>
                      <th title="Sisa tabungan job pada periode terbaru (satuan JOB)">
                        Saldo Tabungan
                      </th>
                      <th>Total Hari Lembur</th>
                      <th>Total Performance</th>
                    </tr>
                  </thead>

                  <tbody>
                    {pagedCumulative.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="sp-perf-empty">
                          Belum ada data performance kumulatif.
                        </td>
                      </tr>
                    ) : (
                      pagedCumulative.map((r) => {
                        const position =
                          employeeMap[String(r.person_batch)]?.position ??
                          r.employee_position ??
                          "-";

                        return (
                          <tr key={r.person_batch}>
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

                            <td>{r.employee_name ?? "Nama tidak tersedia"}</td>

                            <td>{position}</td>

                            <td>{r.total_months}</td>

                            <td>{num(r.total_points)}</td>

                            <td>{num(r.total_visual_km)}</td>

                            <td>{num(r.total_marking_pairs)}</td>

                            <td>{num(r.savings_balance)}</td>

                            <td>{r.total_overtime_days}</td>

                            <td>
                              <strong>{num(r.total_performance)}</strong>
                            </td>
                          </tr>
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

              {/* DETAIL PERFORMANCE BULANAN */}

              {pagedCumulative.length > 0 && (
                <div className="sp-perf-month-details">
                  <h4>Rincian Performance per Bulan</h4>

                  {pagedCumulative.map((r) => (
                    <details key={r.person_batch}>
                      <summary>
                        {r.employee_name ?? "Nama tidak tersedia"}
                        {" — "}
                        Total: {num(r.total_performance)}
                      </summary>

                      <div className="sp-perf-scroll">
                        <table className="sp-perf-table">
                          <thead>
                            <tr>
                              <th>Bulan</th>
                              <th>Hari Hadir</th>
                              <th>Kehadiran (%)</th>
                              <th>Poin (%)</th>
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
                                  {m.weekdays_present} / {m.working_days_as_of}
                                </td>

                                <td>{num(m.attendance_pct)}%</td>

                                <td>{num(m.points_pct)}%</td>

                                <td>{num(m.total_points)}</td>

                                <td>{num(m.visual_km)}</td>

                                <td>{num(m.marking_pairs)}</td>

                                <td>{num(m.savings_earned)}</td>

                                <td>{num(m.savings_used)}</td>

                                <td>{num(m.savings_balance)}</td>

                                <td>
                                  <strong>{num(m.performance_score)}</strong>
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

      {/* STYLE */}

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

        .sp-perf-head p {
          margin:0;
          font-size:13px;
          color:#5b6573;
          max-width:620px;
          line-height:1.6;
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
          margin-top:12px;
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

        .sp-perf-badge {
          display:inline-block;
          padding:2px 8px;
          border-radius:99px;
          font-size:12px;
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

        .sp-perf-month-details {
          margin-top:22px;
        }

        .sp-perf-month-details h4 {
          font-size:15px;
          margin-bottom:12px;
        }

        .sp-perf-month-details details {
          border:1px solid #e1e5ee;
          border-radius:8px;
          margin-bottom:8px;
          overflow:hidden;
        }

        .sp-perf-month-details summary {
          cursor:pointer;
          padding:12px;
          font-size:13px;
          font-weight:600;
          background:#f8fafc;
        }

        .sp-perf-month-details .sp-perf-scroll {
          border:0;
          border-radius:0;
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