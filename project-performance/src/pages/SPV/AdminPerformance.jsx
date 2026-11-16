import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

/* ---------------- FORMAT ---------------- */

const fmt = (n, digits = 1) =>
  n == null || n === ""
    ? "-"
    : Number(n).toLocaleString("id-ID", { maximumFractionDigits: digits });

const fmtDate = (iso) =>
  iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "-";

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

const monthLabel = (ym) => {
  if (!ym) return "-";
  const [y, m] = String(ym).split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
};

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// warna chip riwayat: >=85 hijau, >=70 biru, >=50 kuning, selain itu merah
const scoreTone = (v) =>
  v >= 85
    ? { bg: "#e8f6ee", fg: "#14663a" }
    : v >= 70
      ? { bg: "#e7efff", fg: "#1d4fd8" }
      : v >= 50
        ? { bg: "#fff3dc", fg: "#9a5b00" }
        : { bg: "#fdecec", fg: "#b42318" };

/* ---------------- DETAIL SATU ORANG (BULANAN) ---------------- */

function Detail({ row, history, role }) {
  const segments = Array.isArray(row.details) ? row.details : [];
  const startLabel = role === "DRAFTER" ? "Selesai oleh admin" : "Selesai di lapangan";
  const endLabel = role === "DRAFTER" ? "Selesai oleh drafter" : "Selesai oleh admin";

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ fontSize: 13, color: "#3b4557" }}>
        <strong>Rumus:</strong> 70% kecepatan report + 30% kehadiran + bonus libur
        {row.speed_score == null &&
          " (belum ada segment yang dinilai, jadi hanya kehadiran + bonus)"}
        . Hadir <strong>{row.days_present}</strong> dari{" "}
        <strong>{row.working_days}</strong> hari kerja
        {row.holiday_days_worked > 0 && (
          <>
            {" "}
            · lapor di <strong>{row.holiday_days_worked}</strong> hari libur/akhir
            pekan (bonus +{fmt(row.holiday_bonus, 0)})
          </>
        )}
        . Terakhir dihitung {fmtDateTime(row.calculated_at)}.
      </div>

      <div>
        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
          Rincian segment ({row.segments_scored} dinilai dari {row.segments_total})
        </div>

        {segments.length === 0 ? (
          <p className="sp-perf-empty" style={{ padding: 12 }}>
            {role === "DRAFTER"
              ? "Belum ada segment yang selesai di admin pada periode ini."
              : "Belum ada segment yang selesai di lapangan pada periode ini."}
          </p>
        ) : (
          <div className="sp-perf-scroll">
            <table className="sp-perf-table">
              <thead>
                <tr>
                  <th>SPK</th>
                  <th>Work order</th>
                  <th>{startLabel}</th>
                  <th>{endLabel}</th>
                  <th>Hari kerja</th>
                  <th>Nilai</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {segments.map((s, i) => (
                  <tr key={`${s.spk_number}-${s.work_order}-${i}`}>
                    <td>{s.spk_number}</td>
                    <td>{s.work_order}</td>
                    <td>{fmtDate(s.start_date ?? s.field_date)}</td>
                    <td>
                      {s.done ? fmtDate(s.finish_date ?? s.admin_finish_date) : "Belum"}
                    </td>
                    <td>{s.working_days}</td>
                    <td>{s.obstacle ? "-" : s.score}</td>
                    <td>
                      {s.obstacle
                        ? "Kendala lapangan (tidak mengurangi nilai)"
                        : s.done
                          ? "Selesai"
                          : "Belum dikerjakan, umur terus dihitung"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {history.length > 1 && (
        <div>
          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
            Riwayat perhitungan bulan ini
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {history.slice(0, 8).map((h) => {
              const tone = scoreTone(Number(h.final_score));
              return (
                <span
                  key={h.id}
                  title={fmtDateTime(h.calculated_at)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 8,
                    fontSize: 12,
                    background: tone.bg,
                    color: tone.fg,
                  }}
                >
                  {fmtDate(h.trigger_report_date)} ·{" "}
                  <strong>{fmt(h.final_score, 2)}</strong>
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

export default function AdminPerformance({
  employeeMap = {},
  onRefreshKey,
  role = "ADMIN",
  title = "Performance Admin",
}) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("monthly");
  const [open, setOpen] = useState(null); // no_batch yang rincian segment-nya terbuka
  const [positions, setPositions] = useState({}); // no_batch -> employee_position (huruf besar)

  const roleLabel = role === "DRAFTER" ? "drafter" : "admin";

  /* ---------------- DATA ---------------- */

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: fetchError } = await supabase
        .from("admin_performance_records")
        .select("*")
        .order("calculated_at", { ascending: false });

      if (!active) return;
      if (fetchError) {
        setError("Performance " + roleLabel + ": " + fetchError.message);
        setRecords([]);
      } else {
        setError("");
        setRecords(data ?? []);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [onRefreshKey, roleLabel]);

  // posisi karyawan (ADMIN / DRAFTER) menentukan kartu tempat nilainya tampil
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: posError } = await supabase
        .from("employees")
        .select("no_batch, employee_position");

      if (!active || posError) return;
      const map = {};
      (data ?? []).forEach((e) => {
        map[String(e.no_batch)] = String(e.employee_position ?? "").trim().toUpperCase();
      });
      setPositions(map);
    })();
    return () => {
      active = false;
    };
  }, []);

  const nameOf = useCallback(
    (batch) => employeeMap[String(batch)]?.name ?? batch,
    [employeeMap],
  );

  // peran dari employee_position; kolom role hanya cadangan,
  // baris tanpa keterangan peran dianggap milik admin
  const roleRecords = useMemo(
    () =>
      records.filter((r) => {
        const pos = positions[String(r.no_batch)];
        const recRole = pos === "ADMIN" || pos === "DRAFTER" ? pos : r.role ?? "ADMIN";
        return recRole === role;
      }),
    [records, positions, role],
  );

  // snapshot TERBARU per orang per bulan (data sudah urut calculated_at menurun)
  const latestRecords = useMemo(() => {
    const seen = new Set();
    const out = [];
    roleRecords.forEach((r) => {
      const k = `${r.no_batch}|${r.period_month}`;
      if (seen.has(k)) return;
      seen.add(k);
      out.push(r);
    });
    return out;
  }, [roleRecords]);

  /* ---------------- PERIODE ---------------- */

  const periods = useMemo(
    () => [...new Set(latestRecords.map((r) => r.period_month))].sort().reverse(),
    [latestRecords],
  );
  const currentPeriod = period && periods.includes(period) ? period : periods[0] ?? "";

  /* ---------------- FILTER PENCARIAN ---------------- */

  const matchesSearch = useCallback(
    (batch) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        String(nameOf(batch) ?? "").toLowerCase().includes(q) ||
        String(batch ?? "").toLowerCase().includes(q)
      );
    },
    [search, nameOf],
  );

  /* ---------------- PERFORMANCE BULANAN ---------------- */

  const visible = useMemo(
    () =>
      latestRecords
        .filter((r) => r.period_month === currentPeriod)
        .filter((r) => matchesSearch(r.no_batch))
        .sort((a, b) => Number(b.final_score) - Number(a.final_score)),
    [latestRecords, currentPeriod, matchesSearch],
  );

  const summary = useMemo(() => {
    const all = latestRecords.filter((r) => r.period_month === currentPeriod);
    if (all.length === 0) return { count: 0, avg: 0, top: null };

    const avg = all.reduce((s, r) => s + Number(r.final_score || 0), 0) / all.length;
    const top = [...all].sort((a, b) => Number(b.final_score) - Number(a.final_score))[0];
    return { count: all.length, avg, top };
  }, [latestRecords, currentPeriod]);

  /* ---------------- PERFORMANCE KUMULATIF ---------------- */

  const cumulativeRows = useMemo(() => {
    const grouped = new Map();

    latestRecords.forEach((r) => {
      const batch = String(r.no_batch ?? "").trim();
      if (!batch) return;

      if (!grouped.has(batch)) {
        grouped.set(batch, {
          no_batch: batch,
          total_performance: 0,
          total_months: 0,
          total_days_present: 0,
          total_segments_scored: 0,
          monthly_details: [],
        });
      }

      const item = grouped.get(batch);
      item.total_performance += Number(r.final_score) || 0; // jumlah nilai tiap bulan
      item.total_months += 1;
      item.total_days_present += Number(r.days_present) || 0;
      item.total_segments_scored += Number(r.segments_scored) || 0;
      item.monthly_details.push({
        period: r.period_month,
        final_score: Number(r.final_score) || 0,
        speed_score: r.speed_score,
        attendance_score: r.attendance_score,
        holiday_bonus: r.holiday_bonus,
      });
    });

    return Array.from(grouped.values())
      .filter((item) => matchesSearch(item.no_batch))
      .map((item) => ({
        ...item,
        total_performance: round2(item.total_performance),
        monthly_details: item.monthly_details.sort((a, b) =>
          String(a.period).localeCompare(String(b.period)),
        ),
      }))
      .sort((a, b) => {
        if (b.total_performance !== a.total_performance) {
          return b.total_performance - a.total_performance;
        }
        return String(nameOf(a.no_batch)).localeCompare(String(nameOf(b.no_batch)));
      })
      .map((item, index) => ({ ...item, rank: index + 1 }));
  }, [latestRecords, matchesSearch, nameOf]);

  const cumulativeSummary = useMemo(() => {
    if (cumulativeRows.length === 0) return { count: 0, top: null, total: 0 };
    return {
      count: cumulativeRows.length,
      top: cumulativeRows[0],
      total: cumulativeRows.reduce((s, i) => s + i.total_performance, 0),
    };
  }, [cumulativeRows]);

  /* ---------------- RENDER ---------------- */

  const medal = (rank) =>
    rank === 1 ? "🥇 1" : rank === 2 ? "🥈 2" : rank === 3 ? "🥉 3" : rank;

  return (
    <div className="sp-card sp-perf" style={{ marginBottom: 16 }}>
      <div className="sp-perf-head">
        <div>
          <h3>{title}</h3>
          <p>
            Nilai performa = 70% kecepatan report + 30% kehadiran + bonus libur.
            Setiap hari Sabtu/Minggu/libur yang ada daily mendapat tambahan 10 poin.
            Dinilai per bulan dan otomatis tercatat setiap {roleLabel} mengirim daily.
          </p>
        </div>
      </div>

      {error && <div className="sp-alert sp-alert-error">{error}</div>}

      {/* ---------------- TAB ---------------- */}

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

      {/* ---------------- FILTER ---------------- */}

      <div className="sp-perf-tools sp-perf-filter">
        {activeTab === "monthly" && (
          <select
            value={currentPeriod}
            onChange={(e) => {
              setPeriod(e.target.value);
              setOpen(null);
            }}
            disabled={periods.length === 0}
            aria-label="Periode"
          >
            {periods.length === 0 ? (
              <option value="">Belum ada data</option>
            ) : (
              periods.map((p) => (
                <option key={p} value={p}>
                  {monthLabel(p)}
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
                  <small>Rata-rata performa</small>
                  <strong>{fmt(summary.avg, 2)}</strong>
                </div>
                <div>
                  <small>Performa tertinggi</small>
                  <strong>
                    {summary.top
                      ? `${nameOf(summary.top.no_batch)} (${fmt(summary.top.final_score, 2)})`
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
                      <th>Kecepatan (70%)</th>
                      <th>Kehadiran (30%)</th>
                      <th>Bonus libur</th>
                      <th>Segment</th>
                      <th>Hari kerja hadir</th>
                      <th>Performa Bulanan</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visible.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="sp-perf-empty">
                          Tidak ada data performa untuk periode ini.
                        </td>
                      </tr>
                    ) : (
                      visible.map((r, i) => {
                        const isOpen = open === r.no_batch;
                        const score = Math.min(Math.max(Number(r.final_score) || 0, 0), 100);

                        return (
                          <Fragment key={`${r.no_batch}-${r.period_month}`}>
                            <tr>
                              <td>
                                <button
                                  type="button"
                                  className="sp-perf-expand"
                                  aria-label={isOpen ? "Tutup rincian" : "Buka rincian"}
                                  onClick={() => setOpen(isOpen ? null : r.no_batch)}
                                >
                                  {isOpen ? "▾" : "▸"}
                                </button>
                              </td>
                              <td>{i + 1}</td>
                              <td>
                                <strong>{nameOf(r.no_batch)}</strong>
                                <div className="sp-muted">{r.no_batch}</div>
                              </td>
                              <td>{r.speed_score == null ? "-" : fmt(r.speed_score, 2)}</td>
                              <td>{fmt(r.attendance_score, 2)}</td>
                              <td>
                                {r.holiday_bonus > 0 ? `+${fmt(r.holiday_bonus, 0)}` : "-"}
                              </td>
                              <td>
                                {r.segments_scored}/{r.segments_total}
                              </td>
                              <td>
                                {r.days_present} / {r.working_days}
                              </td>
                              <td>
                                <div className="sp-perf-bar">
                                  <span style={{ width: `${score}%` }} />
                                </div>
                                <strong>{fmt(r.final_score, 2)}</strong>
                              </td>
                            </tr>

                            {isOpen && (
                              <tr className="sp-perf-detail-row">
                                <td colSpan={9}>
                                  <Detail
                                    row={r}
                                    role={role}
                                    history={roleRecords.filter(
                                      (h) =>
                                        h.no_batch === r.no_batch &&
                                        h.period_month === r.period_month,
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
                  <small>Total seluruh nilai performa</small>
                  <strong>{fmt(cumulativeSummary.total, 2)}</strong>
                </div>
                <div>
                  <small>Terbaik keseluruhan</small>
                  <strong>
                    {cumulativeSummary.top
                      ? `${nameOf(cumulativeSummary.top.no_batch)} (${fmt(cumulativeSummary.top.total_performance, 2)})`
                      : "-"}
                  </strong>
                </div>
              </div>

              <div className="sp-perf-note">
                Ranking berdasarkan penjumlahan nilai performance bulanan seluruh
                periode yang tersedia.
              </div>

              <div className="sp-perf-scroll">
                <table className="sp-perf-table">
                  <thead>
                    <tr>
                      <th>Peringkat</th>
                      <th>Nama</th>
                      <th>Jumlah Bulan</th>
                      <th>Total Segment Dinilai</th>
                      <th>Total Hari Hadir</th>
                      <th>Total Performance</th>
                    </tr>
                  </thead>

                  <tbody>
                    {cumulativeRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="sp-perf-empty">
                          Belum ada data performance kumulatif.
                        </td>
                      </tr>
                    ) : (
                      cumulativeRows.map((r) => (
                        <tr key={r.no_batch}>
                          <td>
                            <strong>{medal(r.rank)}</strong>
                          </td>
                          <td>
                            <strong>{nameOf(r.no_batch)}</strong>
                            <div className="sp-muted">{r.no_batch}</div>
                          </td>
                          <td>{r.total_months}</td>
                          <td>{r.total_segments_scored}</td>
                          <td>{r.total_days_present}</td>
                          <td>
                            <strong>{fmt(r.total_performance, 2)}</strong>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* DETAIL NILAI BULANAN */}

              {cumulativeRows.length > 0 && (
                <div className="sp-perf-month-details">
                  <h4>Rincian Performance per Bulan</h4>

                  {cumulativeRows.map((r) => (
                    <details key={r.no_batch}>
                      <summary>
                        {nameOf(r.no_batch)}
                        {" — "}
                        Total: {fmt(r.total_performance, 2)}
                      </summary>

                      <div className="sp-perf-scroll">
                        <table className="sp-perf-table">
                          <thead>
                            <tr>
                              <th>Bulan</th>
                              <th>Kecepatan</th>
                              <th>Kehadiran</th>
                              <th>Bonus libur</th>
                              <th>Performance</th>
                            </tr>
                          </thead>
                          <tbody>
                            {r.monthly_details.map((m) => (
                              <tr key={m.period}>
                                <td>{monthLabel(m.period)}</td>
                                <td>{m.speed_score == null ? "-" : fmt(m.speed_score, 2)}</td>
                                <td>{fmt(m.attendance_score, 2)}</td>
                                <td>
                                  {m.holiday_bonus > 0 ? `+${fmt(m.holiday_bonus, 0)}` : "-"}
                                </td>
                                <td>
                                  <strong>{fmt(m.final_score, 2)}</strong>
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
          max-width:520px;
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
          grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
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
        }

        .sp-perf-summary strong {
          font-size:18px;
          overflow-wrap:anywhere;
        }

        .sp-perf-note {
          color:#64748b;
          font-size:12px;
          margin-bottom:12px;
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

        .sp-perf-table .sp-muted {
          color:#8a94a3;
          font-size:12px;
        }

        .sp-perf-expand {
          border:0;
          background:transparent;
          cursor:pointer;
          font-size:14px;
          color:#64748b;
          padding:0 4px;
        }

        .sp-perf-detail-row > td {
          white-space:normal;
          background:#f8fafc;
          padding:14px;
        }

        .sp-perf-bar {
          width:90px;
          height:6px;
          background:#eef1f5;
          border-radius:99px;
          overflow:hidden;
          display:inline-block;
          vertical-align:middle;
          margin-right:8px;
        }

        .sp-perf-bar span {
          display:block;
          height:100%;
          background:#0d6efd;
        }

        .sp-perf-empty {
          text-align:center !important;
          padding:24px !important;
          color:#8a94a3;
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