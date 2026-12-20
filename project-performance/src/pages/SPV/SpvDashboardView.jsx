import { useEffect, useMemo, useState } from "react";
// Sesuaikan path ini dengan lokasi supabase di project Anda
import { supabase } from "../../lib/supabase";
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

// const fmtNum = (n) =>
//   Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 });

// Laporan lapangan yang hanya mencatat kehadiran (tanpa pekerjaan).
const isAttendanceReport = (r) =>
  String(r?.work_type ?? "").trim().toLowerCase() === "kehadiran";

/*
  Segment "on progress" per tahap (alur: Lapangan -> Admin -> Drafter):
  - Lapangan : segment di tabel segments yang BELUM pernah berstatus Finish di daily lapangan
  - Admin    : segment yang sudah Finish di lapangan, tapi BELUM Finish di daily admin
  - Drafter  : segment yang sudah Finish di daily admin, tapi BELUM Finish di daily drafter
  Segment berkurang dari kolom tahap itu saat tahap tersebut menginput status Finish.
  Data dibaca per halaman supaya tidak terpotong 1000 baris.
*/
// true = segment yang belum pernah diinput lapangan ikut dihitung "on progress" lapangan
const COUNT_UNSTARTED_FIELD_SEGMENTS = true;

const fetchAllPages = async (buildQuery) => {
  const pageSize = 1000;
  const all = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) throw error;
    all.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return all;
};

const segmentKeyOf = (spk, wo) => `${spk}|${wo}`;
const isFinish = (status) => String(status ?? "").trim().toLowerCase() === "finish";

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
          REPORT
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
  // const isAdminRow = (r) => !isDrafterRow(r);

  /* ================= KARTU STATISTIK ================= */

  const [progress, setProgress] = useState({ field: 0, admin: 0, drafter: 0 });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [segmentRows, fieldRowsAll, officeRows] = await Promise.all([
          fetchAllPages(() => supabase.from("segments").select("spk_number, work_order").order("work_order")),
          fetchAllPages(() =>
            supabase.from("field_daily_reports").select("spk_no, work_order, status").order("id"),
          ),
          fetchAllPages(() =>
            supabase
              .from("daily_report_office")
              .select("spk_number, work_order, status_report, report_role, no_batch")
              .order("daily_admin_id"),
          ),
        ]);

        const fieldFinished = new Set();
        const fieldSeen = new Set();
        fieldRowsAll.forEach((r) => {
          if (!r.spk_no || !r.work_order) return;
          const key = segmentKeyOf(r.spk_no, r.work_order);
          fieldSeen.add(key);
          if (isFinish(r.status)) fieldFinished.add(key);
        });

        const adminFinished = new Set();
        const drafterFinished = new Set();
        officeRows.forEach((r) => {
          if (!r.spk_number || !r.work_order || !isFinish(r.status_report)) return;
          const key = segmentKeyOf(r.spk_number, r.work_order);
          (isDrafterRow(r) ? drafterFinished : adminFinished).add(key);
        });

        const allKeys = new Set(
          segmentRows.filter((x) => x.spk_number && x.work_order).map((x) => segmentKeyOf(x.spk_number, x.work_order)),
        );
        // segment lapangan yang tidak ada di tabel segments tetap dihitung
        fieldSeen.forEach((key) => allKeys.add(key));

        const fieldOnProgress = [...allKeys].filter(
          (key) => !fieldFinished.has(key) && (COUNT_UNSTARTED_FIELD_SEGMENTS || fieldSeen.has(key)),
        ).length;
        const adminOnProgress = [...fieldFinished].filter((key) => !adminFinished.has(key)).length;
        const drafterOnProgress = [...adminFinished].filter((key) => !drafterFinished.has(key)).length;

        if (!cancelled) {
          setProgress({ field: fieldOnProgress, admin: adminOnProgress, drafter: drafterOnProgress });
        }
      } catch (err) {
        console.error("Gagal menghitung segment on progress:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updatedAt]);

  const stats = useMemo(() => {
    const pos = (e) => String(e.employee_position ?? "").trim().toLowerCase();
    const active = employees.filter((e) => e.is_active !== false);
    return {
      employees: active.length,
      crew: active.filter((e) => pos(e) === "crew").length,
      pmcow: active.filter((e) => pos(e) === "pmcow").length,
      field: { segments: progress.field },
      admin: { segments: progress.admin },
      drafter: { segments: progress.drafter },
    };
  }, [employees, progress]);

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
          </div>
        </div>

        <div className="sp-card sp-stat">
          <div className="sp-stat-icon">
            <i className="bi bi-cone-striped" />
          </div>

          <div>
            <div className="sp-stat-label">LAPANGAN ON PROGRESS</div>
            <div className="sp-stat-value">{stats.field.segments}</div>
            <div className="sp-stat-sub">segment</div>
          </div>
        </div>

        <div className="sp-card sp-stat">
          <div className="sp-stat-icon">
            <i className="bi bi-person-workspace" />
          </div>

          <div>
            <div className="sp-stat-label">ADMIN ON PROGRESS</div>
            <div className="sp-stat-value">{stats.admin.segments}</div>
            <div className="sp-stat-sub">segment</div>
          </div>
        </div>

        <div className="sp-card sp-stat">
          <div className="sp-stat-icon">
            <i className="bi bi-pencil-square" />
          </div>

          <div>
            <div className="sp-stat-label">DRAFTER ON PROGRESS</div>
            <div className="sp-stat-value">{stats.drafter.segments}</div>
            <div className="sp-stat-sub">segment</div>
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