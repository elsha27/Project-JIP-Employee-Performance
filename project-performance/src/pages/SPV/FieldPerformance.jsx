
import { useCallback, useEffect, useMemo, useState } from "react";
import { calculateFieldPerformance } from "../../lib/PerformanceField";

/* ---------------- FORMAT ---------------- */

const fmtPeriod = (period) =>
  period
    ? new Date(`${period}T12:00:00`).toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      })
    : "-";

const num = (value, digits = 2) =>
  Number(value ?? 0).toLocaleString("id-ID", {
    maximumFractionDigits: digits,
  });

/* ---------------- KOMPONEN ---------------- */

function FieldPerformance({ employeeMap = {}, onRefreshKey = 0 }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("");
  const [search, setSearch] = useState("");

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

  // Load pertama dan setiap kali dashboard melakukan refresh.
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

  /* ---------------- FILTER ---------------- */

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();

    return rows
      .filter((r) => r.period === period)
      .filter((r) => {
        if (!q) return true;

        const name = String(
          r.employee_name ?? r.person_batch ?? "",
        ).toLowerCase();

        const batch = String(r.person_batch ?? "").toLowerCase();

        return name.includes(q) || batch.includes(q);
      })
      .sort(
        (a, b) =>
          Number(b.performance_score) - Number(a.performance_score),
      );
  }, [rows, period, search]);

  /* ---------------- RINGKASAN ---------------- */

  const summary = useMemo(() => {
    const all = rows.filter((r) => r.period === period);

    if (all.length === 0) {
      return {
        count: 0,
        avg: 0,
        top: null,
      };
    }

    const avg =
      all.reduce(
        (sum, r) => sum + Number(r.performance_score || 0),
        0,
      ) / all.length;

    const top = [...all].sort(
      (a, b) =>
        Number(b.performance_score) - Number(a.performance_score),
    )[0];

    return {
      count: all.length,
      avg,
      top,
    };
  }, [rows, period]);

  /* ---------------- RENDER ---------------- */

  return (
    <div className="sp-card sp-perf">
      <div className="sp-perf-head">
        <div>
          <h3>Performa PMCoW &amp; Crew</h3>
          <p>
            Nilai performa = 30% kehadiran + 70% poin.
            Minimal 30 job untuk memperoleh poin (job × 1,11).
            Setiap hari lembur mendapatkan tambahan 2 poin.
          </p>
        </div>

        <div className="sp-perf-tools">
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

          <input
            type="text"
            placeholder="Cari nama / batch..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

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

      <div className="sp-perf-summary">
        <div>
          <small>Jumlah personel</small>
          <strong>{summary.count}</strong>
        </div>

        <div>
          <small>Rata-rata performa</small>
          <strong>{num(summary.avg)}</strong>
        </div>

        <div>
          <small>Performa tertinggi</small>
          <strong>
            {summary.top
              ? `${summary.top.employee_name ?? summary.top.person_batch} (${num(summary.top.performance_score)})`
              : "-"}
          </strong>
        </div>
      </div>

      {loading ? (
        <p className="sp-perf-empty">Memuat data...</p>
      ) : (
        <div className="sp-perf-scroll">
          <table className="sp-perf-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Nama</th>
                <th>Posisi</th>
                <th>Total poin</th>
                <th>Hari kerja hadir</th>
                <th>Hari lembur</th>
                <th>Kehadiran (%)</th>
                <th>Poin (%)</th>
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
                  const position =
                    employeeMap[String(r.person_batch)]?.position ??
                    r.employee_position ??
                    "-";

                  const score = Math.min(
                    Math.max(Number(r.performance_score) || 0, 0),
                    100,
                  );

                  return (
                    <tr key={`${r.person_batch}-${r.period}`}>
                      <td>{i + 1}</td>

                      <td>
                        {r.employee_name ?? r.person_batch}
                      </td>

                      <td>{position}</td>

                      <td>{num(r.total_points)}</td>

                      <td>
                        {r.weekdays_present} / {r.weekdays}
                      </td>

                      <td>{r.overtime_days}</td>

                      <td>{num(r.attendance_pct)}</td>

                      <td>{num(r.points_pct)}</td>

                      <td>
                        <div className="sp-perf-bar">
                          <span
                            style={{
                              width: `${score}%`,
                            }}
                          />
                        </div>

                        <strong>{num(r.performance_score)}</strong>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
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

        .sp-perf-tools button:disabled {
          opacity:.6;
          cursor:not-allowed;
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
      `}</style>
    </div>
  );
}

export default FieldPerformance;
