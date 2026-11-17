import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

/* ---------- helper ---------- */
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
  const [y, m] = String(ym).split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

// warna nilai: >=85 hijau, >=70 biru, >=50 kuning, selain itu merah
const scoreTone = (v) =>
  v >= 85
    ? { bg: "#e8f6ee", fg: "#14663a", bar: "#16a34a" }
    : v >= 70
      ? { bg: "#e7efff", fg: "#1d4fd8", bar: "#2563eb" }
      : v >= 50
        ? { bg: "#fff3dc", fg: "#9a5b00", bar: "#f59e0b" }
        : { bg: "#fdecec", fg: "#b42318", bar: "#dc2626" };

function ScoreCell({ value }) {
  if (value == null) return "-";
  const tone = scoreTone(Number(value));
  return (
    <div style={{ minWidth: 120 }}>
      <span
        style={{
          display: "inline-block",
          padding: "2px 10px",
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 700,
          background: tone.bg,
          color: tone.fg,
        }}
      >
        {fmt(value, 2)}
      </span>
      <div style={{ height: 5, marginTop: 6, borderRadius: 999, background: "#eef1f5" }}>
        <div
          style={{
            width: `${Math.min(100, Math.max(0, Number(value)))}%`,
            height: "100%",
            borderRadius: 999,
            background: tone.bar,
          }}
        />
      </div>
    </div>
  );
}

/* ---------- detail satu admin ---------- */
function Detail({ row, history, role }) {
  const segments = Array.isArray(row.details) ? row.details : [];
  const startLabel = role === "DRAFTER" ? "Selesai oleh admin" : "Selesai di lapangan";
  const endLabel = role === "DRAFTER" ? "Selesai oleh drafter" : "Selesai oleh admin";

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ fontSize: 13, color: "#3b4557" }}>
        <strong>Rumus:</strong> 70% kecepatan report + 30% kehadiran + bonus libur
        {row.speed_score == null && " (belum ada segment yang dinilai, jadi hanya kehadiran + bonus)"}.{" "}
        Hadir <strong>{row.days_present}</strong> dari <strong>{row.working_days}</strong> hari kerja
        {row.holiday_days_worked > 0 && (
          <>
            {" "}
            · lapor di <strong>{row.holiday_days_worked}</strong> hari libur/akhir pekan (bonus +
            {fmt(row.holiday_bonus, 0)})
          </>
        )}
        .
      </div>

      <div>
        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
          Rincian segment ({row.segments_scored} dinilai dari {row.segments_total})
        </div>
        {segments.length === 0 ? (
          <p className="sp-detail-empty">{role === "DRAFTER" ? "Belum ada segment yang selesai di admin pada periode ini." : "Belum ada segment yang selesai di lapangan pada periode ini."}</p>
        ) : (
          <div className="sp-table-scroll sp-inner">
            <table className="sp-table sp-table-sm">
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
                    <td>{s.done ? fmtDate(s.finish_date ?? s.admin_finish_date) : "Belum"}</td>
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
          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>Riwayat perhitungan terakhir</div>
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
                  {fmtDate(h.trigger_report_date)} · <strong>{fmt(h.final_score, 2)}</strong>
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- komponen utama ---------- */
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
  const [open, setOpen] = useState(null); // no_batch admin yang terbuka
  const [sort, setSort] = useState({ key: "final_score", dir: "desc" });

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: fetchError } = await supabase
        .from("admin_performance_records")
        .select("*")
        .order("calculated_at", { ascending: false });

      if (!active) return;
      if (fetchError) {
        setError("Performance admin: " + fetchError.message);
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
  }, [onRefreshKey]);

  const nameOf = (batch) => employeeMap[String(batch)]?.name ?? batch;

  // peran record: dari kolom role; kalau kosong, dari posisi karyawan (DRAFTER atau selain itu = ADMIN)
  const roleRecords = useMemo(() => {
    const recordRole = (r) =>
      r.role ??
      (String(employeeMap[String(r.no_batch)]?.position ?? "").trim().toUpperCase() === "DRAFTER"
        ? "DRAFTER"
        : "ADMIN");
    return records.filter((r) => recordRole(r) === role);
  }, [records, role, employeeMap]);

  const periods = useMemo(
    () => [...new Set(roleRecords.map((r) => r.period_month))].sort().reverse(),
    [roleRecords],
  );
  const currentPeriod = period && periods.includes(period) ? period : periods[0] ?? "";

  // nilai terkini = snapshot terakhir tiap admin pada periode terpilih
  const rows = useMemo(() => {
    const seen = new Set();
    const out = [];
    roleRecords
      .filter((r) => r.period_month === currentPeriod)
      .forEach((r) => {
        if (seen.has(r.no_batch)) return;
        seen.add(r.no_batch);
        out.push(r);
      });

    const get = {
      name: (r) => String(nameOf(r.no_batch)).toLowerCase(),
      final_score: (r) => Number(r.final_score),
      speed_score: (r) => (r.speed_score == null ? -1 : Number(r.speed_score)),
      attendance_score: (r) => Number(r.attendance_score),
      calculated_at: (r) => new Date(r.calculated_at).getTime(),
    }[sort.key];
    const mult = sort.dir === "asc" ? 1 : -1;
    return out.sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      return (va > vb ? 1 : va < vb ? -1 : 0) * mult;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleRecords, currentPeriod, sort, employeeMap]);

  const summary = useMemo(() => {
    if (!rows.length) return null;
    const scores = rows.map((r) => Number(r.final_score));
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const best = rows.reduce((a, b) => (Number(b.final_score) > Number(a.final_score) ? b : a));
    const worst = rows.reduce((a, b) => (Number(b.final_score) < Number(a.final_score) ? b : a));
    return { avg, best, worst };
  }, [rows]);

  const toggleSort = (key) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" },
    );
  const arrow = (key) => (sort.key === key ? (sort.dir === "asc" ? " ▲" : " ▼") : "");

  return (
    <div className="sp-card" style={{ marginBottom: 16 }}>
      <div className="sp-card-head">
        <h5>{title}</h5>
        {periods.length > 0 && (
          <select
            value={currentPeriod}
            onChange={(e) => {
              setPeriod(e.target.value);
              setOpen(null);
            }}
            aria-label="Periode"
            style={{ padding: "4px 8px", border: "1px solid #cfd5de", borderRadius: 6, fontSize: 13 }}
          >
            {periods.map((p) => (
              <option key={p} value={p}>
                {monthLabel(p)}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && <div className="sp-alert sp-alert-error">{error}</div>}

      {loading ? (
        <p className="sp-detail-empty">Memuat performance admin...</p>
      ) : rows.length === 0 ? (
        <p className="sp-detail-empty">
          {role === "DRAFTER" ? "Belum ada data performance drafter. Nilai tercatat otomatis setiap drafter mengirim daily." : "Belum ada data performance admin. Nilai tercatat otomatis setiap admin mengirim daily."}
        </p>
      ) : (
        <>
          {summary && (
            <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginBottom: 14, fontSize: 13 }}>
              <span>
                Rata-rata <strong>{fmt(summary.avg, 2)}</strong>
              </span>
              <span>
                Tertinggi{" "}
                <strong>
                  {nameOf(summary.best.no_batch)} ({fmt(summary.best.final_score, 2)})
                </strong>
              </span>
              <span>
                Terendah{" "}
                <strong>
                  {nameOf(summary.worst.no_batch)} ({fmt(summary.worst.final_score, 2)})
                </strong>
              </span>
              <span className="sp-muted">{rows.length} {role === "DRAFTER" ? "drafter" : "admin"}</span>
            </div>
          )}

          <div className="sp-table-scroll">
            <table className="sp-table">
              <thead>
                <tr>
                  <th className="sp-no" />
                  <th className="sp-sortable" onClick={() => toggleSort("name")}>
                    {role === "DRAFTER" ? "Drafter" : "Admin"}{arrow("name")}
                  </th>
                  <th className="sp-sortable" onClick={() => toggleSort("final_score")}>
                    Nilai akhir{arrow("final_score")}
                  </th>
                  <th className="sp-sortable" onClick={() => toggleSort("speed_score")}>
                    Kecepatan (70%){arrow("speed_score")}
                  </th>
                  <th className="sp-sortable" onClick={() => toggleSort("attendance_score")}>
                    Kehadiran (30%){arrow("attendance_score")}
                  </th>
                  <th>Bonus libur</th>
                  <th>Segment</th>
                  <th>Hadir</th>
                  <th className="sp-sortable" onClick={() => toggleSort("calculated_at")}>
                    Dihitung{arrow("calculated_at")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const isOpen = open === r.no_batch;
                  return (
                    <FragmentRow key={r.no_batch}>
                      <tr>
                        <td className="sp-no">
                          <button
                            type="button"
                            className="sp-expand"
                            aria-label={isOpen ? "Tutup rincian" : "Buka rincian"}
                            onClick={() => setOpen(isOpen ? null : r.no_batch)}
                          >
                            {isOpen ? "▾" : "▸"}
                          </button>
                        </td>
                        <td>
                          <strong>{nameOf(r.no_batch)}</strong>
                          <div className="sp-muted">{r.no_batch}</div>
                        </td>
                        <td>
                          <ScoreCell value={r.final_score} />
                        </td>
                        <td>{r.speed_score == null ? "-" : fmt(r.speed_score, 2)}</td>
                        <td>{fmt(r.attendance_score, 2)}</td>
                        <td>{r.holiday_bonus > 0 ? `+${fmt(r.holiday_bonus, 0)}` : "-"}</td>
                        <td>
                          {r.segments_scored}/{r.segments_total}
                        </td>
                        <td>
                          {r.days_present}/{r.working_days}
                        </td>
                        <td>{fmtDateTime(r.calculated_at)}</td>
                      </tr>
                      {isOpen && (
                        <tr className="sp-detail-row">
                          <td colSpan={9}>
                            <Detail row={r} role={role} history={roleRecords.filter((h) => h.no_batch === r.no_batch)} />
                          </td>
                        </tr>
                      )}
                    </FragmentRow>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// Fragment kecil supaya <tr> detail berpasangan dengan <tr> utama
function FragmentRow({ children }) {
  return <>{children}</>;
}