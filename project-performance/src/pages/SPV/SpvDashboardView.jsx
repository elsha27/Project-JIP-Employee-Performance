import { useMemo } from "react";
import AdminPerformance from "./AdminPerformance";
import DrafterPerformance from "./DrafterPerformance";
import FieldPerformance from "./FieldPerformance";

/* ================= HELPER ================= */

const relTime = (ts) => {
  if (!ts) return "";

  const mins = Math.round((Date.now() - new Date(ts).getTime()) / 60000);

  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} menit lalu`;

  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;

  const days = Math.round(hours / 24);
  if (days < 30) return `${days} hari lalu`;

  return new Date(ts).toLocaleDateString("id-ID");
};

const fmtNum = (n) =>
  Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 });

// Laporan lapangan yang hanya mencatat kehadiran (tanpa pekerjaan).
const isAttendanceReport = (r) =>
  String(r?.work_type ?? "").trim().toLowerCase() === "kehadiran";

/*
  Segment "on progress" pada satu tahap = segment (SPK + work order) yang sudah
  dikerjakan tahap itu, tapi status terakhirnya belum Finish.
  Mengembalikan jumlah segment dan jumlah SPK yang berbeda.
  Baris tanpa SPK / work order (mis. laporan kehadiran) otomatis dilewati.
*/
function onProgress(rows, { spkOf, woOf, statusOf }) {
  const latest = {};

  rows.forEach((r) => {
    const spk = spkOf(r);
    const wo = woOf(r);
    if (!spk || !wo) return;

    const key = `${spk}|${wo}`;
    const stamp = `${String(r.report_date ?? "").slice(0, 10)}|${r.created_at ?? ""}`;

    if (!latest[key] || stamp > latest[key].stamp) {
      latest[key] = { stamp, spk, status: statusOf(r) };
    }
  });

  const active = Object.values(latest).filter((x) => x.status && x.status !== "Finish");

  return {
    segments: active.length,
    spk: new Set(active.map((x) => x.spk)).size,
  };
}

/* ================= DONUT CHART ================= */

function Donut({ parts = [] }) {
  const total = parts.reduce((a, p) => a + p.value, 0);

  const r = 62;
  const c = 2 * Math.PI * r;

  let offset = 0;

  return (
    <div className="sp-donut-wrap">
      <svg
        viewBox="0 0 180 180"
        className="sp-donut"
        role="img"
        aria-label="Status pekerjaan segment"
      >
        <circle cx="90" cy="90" r={r} fill="none" stroke="#eef1f5" strokeWidth="24" />

        {total > 0 &&
          parts.map((p) => {
            const len = (p.value / total) * c;

            const el = (
              <circle
                key={p.label}
                cx="90"
                cy="90"
                r={r}
                fill="none"
                stroke={p.color}
                strokeWidth="24"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 90 90)"
              />
            );

            offset += len;

            return el;
          })}

        <text x="90" y="88" textAnchor="middle" className="sp-donut-num">
          {total}
        </text>

        <text x="90" y="108" textAnchor="middle" className="sp-axis">
          laporan
        </text>
      </svg>

      <ul className="sp-legend">
        {parts.map((p) => (
          <li key={p.label}>
            <span className="sp-dot" style={{ background: p.color }} />
            {p.label} <strong>{p.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ================= TAMPILAN DASHBOARD ================= */

export default function SpvDashboardView({
  fieldReports = [],
  adminReports = [],
  employees = [],
  employeeMap = {},
  updatedAt,
  onRefresh,
}) {
  // daily admin & drafter ada di tabel yang sama; perannya mengikuti kolom report_role
  // (cadangan untuk baris lama yang kosong: posisi karyawan)
  const isDrafterRow = (r) => {
    const reportRole = String(r.report_role ?? "").trim().toUpperCase();
    if (reportRole === "ADMIN" || reportRole === "DRAFTER") return reportRole === "DRAFTER";
    return String(employeeMap[String(r.no_batch)]?.position ?? "").trim().toUpperCase() === "DRAFTER";
  };
  const isAdminRow = (r) => !isDrafterRow(r);

  /* ================= KARTU STATISTIK ================= */

  const stats = useMemo(() => {
    const pos = (e) => String(e.employee_position ?? "").trim().toLowerCase();
    const active = employees.filter((e) => e.is_active !== false);

    return {
      employees: active.length,
      crew: active.filter((e) => pos(e) === "crew").length,
      pmcow: active.filter((e) => pos(e) === "pmcow").length,

      // lapangan: status pekerjaan terakhir per segment belum Finish
      field: onProgress(fieldReports, {
        spkOf: (r) => r.spk_no,
        woOf: (r) => r.work_order,
        statusOf: (r) => r.status,
      }),

      // admin & drafter: daily di tabel yang sama, dibedakan oleh posisi karyawan
      admin: onProgress(adminReports.filter(isAdminRow), {
        spkOf: (r) => r.spk_number,
        woOf: (r) => r.work_order,
        statusOf: (r) => r.status_report,
      }),
      drafter: onProgress(adminReports.filter(isDrafterRow), {
        spkOf: (r) => r.spk_number,
        woOf: (r) => r.work_order,
        statusOf: (r) => r.status_report,
      }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, fieldReports, adminReports, employeeMap]);

  /* ================= DONUT STATUS PEKERJAAN ================= */

  // Laporan kehadiran tidak punya status, jadi otomatis tidak ikut terhitung.
  const donut = useMemo(
    () => [
      { label: "Finish", color: "#16a34a", value: fieldReports.filter((r) => r.status === "Finish").length },
      { label: "Continue", color: "#2563eb", value: fieldReports.filter((r) => r.status === "Continue").length },
      { label: "Revisi", color: "#f59e0b", value: fieldReports.filter((r) => r.status === "Revisi").length },
    ],
    [fieldReports],
  );

  /* ================= AKTIVITAS TERBARU ================= */

  const activity = useMemo(() => {
    const items = [
      ...fieldReports.map((r) => {
        // Hadir tanpa pekerjaan: tampilkan nama PMCoW dan alasan dari catatan.
        if (isAttendanceReport(r)) {
          const name =
            employeeMap[String(r.batch_pmcow)]?.name ?? r.batch_pmcow ?? "-";

          return {
            id: `f-${r.id}`,
            ts: r.created_at,
            icon: "bi-person-check",
            title: `Kehadiran ${name}`,
            sub: r.notes?.trim() || "Hadir tanpa pekerjaan",
          };
        }

        return {
          id: `f-${r.id}`,
          ts: r.created_at,
          icon: "bi-clipboard-check",
          title: `Daily lapangan ${r.crew_code || r.work_order || "-"}`,
          sub: `${(r.area ?? "-").trim() || "-"} · ${r.status ?? "-"}`,
        };
      }),

      ...adminReports.map((r) => ({
        id: `a-${r.daily_admin_id}`,
        ts: r.created_at,
        icon: isDrafterRow(r) ? "bi-pencil-square" : "bi-person-workspace",
        title: `Daily ${isDrafterRow(r) ? "drafter" : "admin"} ${
          employeeMap[String(r.no_batch)]?.name ?? r.no_batch ?? "-"
        }`,
        sub: r.spk_number ? `SPK ${r.spk_number}` : r.other_activities || "-",
      })),
    ];

    return items
      .filter((i) => i.ts)
      .sort((a, b) => new Date(b.ts) - new Date(a.ts))
      .slice(0, 5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldReports, adminReports, employeeMap]);

  /* ================= RENDER ================= */

  return (
    <>
      {/* HEADER DASHBOARD */}
      <div className="sp-page-head">
        <div>
          <h1 className="sp-title">Dashboard</h1>

          <p className="sp-sub">
            Performance & aktivitas pekerja · diperbarui {relTime(updatedAt) || "-"}
          </p>
        </div>

        <div className="sp-head-actions">
          <button type="button" className="sp-btn sp-btn-outline" onClick={onRefresh}>
            <i className="bi bi-arrow-repeat" /> Refresh
          </button>
        </div>
      </div>

      {/* ================= KARTU STATISTIK ================= */}

      <div className="sp-stats">
        <div className="sp-card sp-stat">
          <div className="sp-stat-icon">
            <i className="bi bi-people" />
          </div>

          <div>
            <div className="sp-stat-label">TOTAL KARYAWAN</div>
            <div className="sp-stat-value">{stats.employees}</div>
            <div className="sp-stat-sub">
              {stats.crew} crew · {stats.pmcow} PMCOW
            </div>
          </div>
        </div>

        <div className="sp-card sp-stat">
          <div className="sp-stat-icon">
            <i className="bi bi-cone-striped" />
          </div>

          <div>
            <div className="sp-stat-label">LAPANGAN ON PROGRESS</div>
            <div className="sp-stat-value">{stats.field.segments}</div>
            <div className="sp-stat-sub">segment · {stats.field.spk} SPK</div>
          </div>
        </div>

        <div className="sp-card sp-stat">
          <div className="sp-stat-icon">
            <i className="bi bi-person-workspace" />
          </div>

          <div>
            <div className="sp-stat-label">ADMIN ON PROGRESS</div>
            <div className="sp-stat-value">{stats.admin.segments}</div>
            <div className="sp-stat-sub">segment · {stats.admin.spk} SPK</div>
          </div>
        </div>

        <div className="sp-card sp-stat">
          <div className="sp-stat-icon">
            <i className="bi bi-pencil-square" />
          </div>

          <div>
            <div className="sp-stat-label">DRAFTER ON PROGRESS</div>
            <div className="sp-stat-value">{stats.drafter.segments}</div>
            <div className="sp-stat-sub">segment · {stats.drafter.spk} SPK</div>
          </div>
        </div>
      </div>

      {/* ================= AKTIVITAS + DONUT ================= */}

      <div className="sp-grid-half">
        <div className="sp-card">
          <div className="sp-card-head">
            <h5>Aktivitas Terbaru</h5>
          </div>

          <ul className="sp-activity">
            {activity.length === 0 ? (
              <li className="sp-detail-empty">Belum ada aktivitas.</li>
            ) : (
              activity.map((a) => (
                <li key={a.id}>
                  <span className="sp-activity-icon">
                    <i className={`bi ${a.icon}`} />
                  </span>

                  <div>
                    <div className="sp-activity-title">{a.title}</div>

                    <div className="sp-activity-sub">
                      {a.sub} · {relTime(a.ts)}
                    </div>
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="sp-card">
          <div className="sp-card-head">
            <h5>Status Pekerjaan Segment</h5>
          </div>

          <div className="sp-card-body">
            <Donut parts={donut} />
          </div>
        </div>
      </div>

      {/* ================= PERFORMANCE ================= */}

      <AdminPerformance
        title="Performance Admin"
        employeeMap={employeeMap}
        onRefreshKey={updatedAt}
      />

      <DrafterPerformance
        title="Performance Drafter"
        employeeMap={employeeMap}
        onRefreshKey={updatedAt}
      />

      <div style={{ marginTop: "20px" }}>
        <FieldPerformance employeeMap={employeeMap} onRefreshKey={updatedAt} />
      </div>
    </>
  );
}