import { useMemo, useState } from "react";
import FieldPerformance from "./FieldPerformance";

/* ================= HELPER TANGGAL & BUCKET ================= */

const RANGES = ["7D", "30D", "90D", "1Y"];

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const daysAgo = (dateStr, today) => {
  const [y, m, d] = String(dateStr).slice(0, 10).split("-").map(Number);
  return Math.round((today - new Date(y, m - 1, d)) / 86400000);
};

const shortDate = (d) =>
  d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
  });

// Membuat bucket sesuai rentang waktu
function buildBuckets(range) {
  const today = startOfToday();
  const labels = [];
  let indexOf;

  if (range === "7D" || range === "30D") {
    const n = range === "7D" ? 7 : 30;

    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      labels.push(shortDate(d));
    }

    indexOf = (s) => {
      const diff = daysAgo(s, today);
      return diff >= 0 && diff < n ? n - 1 - diff : -1;
    };
  } else if (range === "90D") {
    const n = 13;

    for (let k = 0; k < n; k++) {
      const end = new Date(today);
      end.setDate(end.getDate() - (n - 1 - k) * 7);
      labels.push(shortDate(end));
    }

    indexOf = (s) => {
      const diff = daysAgo(s, today);
      return diff >= 0 && diff < n * 7
        ? n - 1 - Math.floor(diff / 7)
        : -1;
    };
  } else {
    const n = 12;

    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(
        today.getFullYear(),
        today.getMonth() - i,
        1
      );

      labels.push(
        d.toLocaleDateString("id-ID", {
          month: "short",
        })
      );
    }

    indexOf = (s) => {
      const [y, m] = String(s).slice(0, 10).split("-").map(Number);

      const diff =
        (today.getFullYear() - y) * 12 +
        (today.getMonth() - (m - 1));

      return diff >= 0 && diff < n ? n - 1 - diff : -1;
    };
  }

  return { labels, indexOf };
}

const relTime = (ts) => {
  if (!ts) return "";

  const mins = Math.round(
    (Date.now() - new Date(ts).getTime()) / 60000
  );

  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} menit lalu`;

  const hours = Math.round(mins / 60);

  if (hours < 24) return `${hours} jam lalu`;

  const days = Math.round(hours / 24);

  if (days < 30) return `${days} hari lalu`;

  return new Date(ts).toLocaleDateString("id-ID");
};

const niceMax = (v) => {
  if (v <= 0) return 10;

  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;

  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};

const fmtNum = (n) =>
  Number(n || 0).toLocaleString("id-ID", {
    maximumFractionDigits: 1,
  });

/* ================= GRAFIK SVG ================= */

const smoothPath = (pts, top, bottom) => {
  if (pts.length < 2) return "";

  const clamp = (y) => Math.min(Math.max(y, top), bottom);

  let d = `M${pts[0][0]},${pts[0][1]}`;

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;

    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = clamp(p1[1] + (p2[1] - p0[1]) / 6);

    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = clamp(p2[1] - (p3[1] - p1[1]) / 6);

    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`;
  }

  return d;
};

/* ================= LINE CHART ================= */

function LineChart({ labels = [], series = [] }) {
  const W = 720;
  const H = 280;

  const pad = {
    l: 52,
    r: 14,
    t: 14,
    b: 30,
  };

  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;

  const max = niceMax(
    Math.max(0, ...series.flatMap((s) => s.values || []))
  );

  const n = labels.length;

  const x = (i) =>
    pad.l +
    (n === 1 ? innerW / 2 : (i * innerW) / (n - 1));

  const y = (v) =>
    pad.t + innerH - (v / max) * innerH;

  const step = Math.max(1, Math.ceil(n / 7));

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="sp-svg"
      role="img"
      aria-label="Grafik produktivitas"
    >
      <defs>
        <linearGradient
          id="sp-grad"
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop
            offset="0%"
            stopColor="#2563eb"
            stopOpacity="0.16"
          />
          <stop
            offset="100%"
            stopColor="#2563eb"
            stopOpacity="0"
          />
        </linearGradient>
      </defs>

      {[0, 1, 2, 3, 4].map((i) => {
        const v = (max * i) / 4;

        return (
          <g key={i}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(v)}
              y2={y(v)}
              className="sp-grid"
            />

            <text
              x={pad.l - 8}
              y={y(v) + 4}
              textAnchor="end"
              className="sp-axis"
            >
              {fmtNum(v)}
            </text>
          </g>
        );
      })}

      {labels.map((l, i) =>
        i % step === 0 || i === n - 1 ? (
          <text
            key={i}
            x={x(i)}
            y={H - 8}
            textAnchor="middle"
            className="sp-axis"
          >
            {l}
          </text>
        ) : null
      )}

      {series.map((s, si) => {
        const pts = (s.values || []).map((v, i) => [
          x(i),
          y(v),
        ]);

        const line = smoothPath(
          pts,
          pad.t,
          pad.t + innerH
        );

        return (
          <g key={s.name}>
            {si === 0 && pts.length > 1 && (
              <path
                d={`${line} L${pts[pts.length - 1][0]},${pad.t + innerH} L${pts[0][0]},${pad.t + innerH} Z`}
                fill="url(#sp-grad)"
              />
            )}

            <path
              d={line}
              fill="none"
              stroke={s.color}
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {pts.map((p, i) => (
              <circle
                key={i}
                cx={p[0]}
                cy={p[1]}
                r="7"
                fill="transparent"
              >
                <title>
                  {`${labels[i]} · ${s.name}: ${fmtNum(
                    s.values[i]
                  )}`}
                </title>
              </circle>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/* ================= BAR CHART ================= */

function BarChart({ data = [] }) {
  if (!data.length) return null;

  const W = 560;
  const H = 240;

  const pad = {
    l: 48,
    r: 10,
    t: 12,
    b: 34,
  };

  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;

  const slot = innerW / data.length;
  const barW = Math.min(44, slot * 0.6);

  const max = niceMax(
    Math.max(0, ...data.map((d) => d.value))
  );

  const y = (v) =>
    pad.t + innerH - (v / max) * innerH;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="sp-svg"
      role="img"
      aria-label="Panjang pekerjaan per karyawan"
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const v = (max * i) / 4;

        return (
          <g key={i}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(v)}
              y2={y(v)}
              className="sp-grid"
            />

            <text
              x={pad.l - 8}
              y={y(v) + 4}
              textAnchor="end"
              className="sp-axis"
            >
              {fmtNum(v)}
            </text>
          </g>
        );
      })}

      {data.map((d, i) => {
        const cx = pad.l + slot * i + slot / 2;

        const name =
          d.name.length > 9
            ? d.name.slice(0, 8) + "…"
            : d.name;

        return (
          <g key={d.key}>
            <rect
              x={cx - barW / 2}
              y={y(d.value)}
              width={barW}
              height={pad.t + innerH - y(d.value)}
              rx="4"
              fill="#3b82f6"
            >
              <title>
                {`${d.name}: ${fmtNum(d.value)}`}
              </title>
            </rect>

            <text
              x={cx}
              y={H - 12}
              textAnchor="middle"
              className="sp-axis"
            >
              {name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ================= DONUT CHART ================= */

function Donut({ parts = [] }) {
  const total = parts.reduce(
    (a, p) => a + p.value,
    0
  );

  const r = 62;
  const c = 2 * Math.PI * r;

  let offset = 0;

  return (
    <div className="sp-donut-wrap">
      <svg
        viewBox="0 0 180 180"
        className="sp-donut"
        role="img"
        aria-label="Status laporan"
      >
        <circle
          cx="90"
          cy="90"
          r={r}
          fill="none"
          stroke="#eef1f5"
          strokeWidth="24"
        />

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

        <text
          x="90"
          y="88"
          textAnchor="middle"
          className="sp-donut-num"
        >
          {total}
        </text>

        <text
          x="90"
          y="108"
          textAnchor="middle"
          className="sp-axis"
        >
          laporan
        </text>
      </svg>

      <ul className="sp-legend">
        {parts.map((p) => (
          <li key={p.label}>
            <span
              className="sp-dot"
              style={{ background: p.color }}
            />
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
  const [range, setRange] = useState("30D");

  // Pastikan data selalu berbentuk array
  const safeFieldReports = Array.isArray(fieldReports)
    ? fieldReports
    : [];

  const safeAdminReports = Array.isArray(adminReports)
    ? adminReports
    : [];

  const safeEmployees = Array.isArray(employees)
    ? employees
    : [];

  /* ================= KARTU STATISTIK ================= */

  const stats = useMemo(() => {
    const pos = (e) =>
      String(e.employee_position ?? "")
        .trim()
        .toLowerCase();

    const verified = safeFieldReports.filter(
      (r) => r.status === "Terverifikasi"
    );

    return {
      employees: safeEmployees.filter(
        (e) => e.is_active !== false
      ).length,

      crew: safeEmployees.filter(
        (e) =>
          e.is_active !== false &&
          pos(e) === "crew"
      ).length,

      pmcow: safeEmployees.filter(
        (e) =>
          e.is_active !== false &&
          pos(e) === "pmcow"
      ).length,

      reports: safeFieldReports.length,

      verified: verified.length,

      waiting: safeFieldReports.filter(
        (r) => r.status === "Menunggu verifikasi"
      ).length,

      length: verified.reduce(
        (a, r) => a + (Number(r.total_length) || 0),
        0
      ),

      joints: verified.reduce(
        (a, r) => a + (Number(r.total_joints) || 0),
        0
      ),
    };
  }, [safeEmployees, safeFieldReports]);

  /* ================= GRAFIK PRODUKTIVITAS ================= */

  const line = useMemo(() => {
    const { labels, indexOf } = buildBuckets(range);

    const panjang = Array(labels.length).fill(0);
    const joint = Array(labels.length).fill(0);

    safeFieldReports.forEach((r) => {
      if (!r.report_date || r.status === "Ditolak") {
        return;
      }

      const i = indexOf(r.report_date);

      if (i < 0) return;

      panjang[i] += Number(r.total_length) || 0;
      joint[i] += Number(r.total_joints) || 0;
    });

    return {
      labels,
      series: [
        {
          name: "Total panjang",
          color: "#2563eb",
          values: panjang,
        },
        {
          name: "Total joint",
          color: "#10b981",
          values: joint,
        },
      ],
    };
  }, [safeFieldReports, range]);

  /* ================= BAR PANJANG PEKERJAAN ================= */

  const bars = useMemo(() => {
    const acc = {};

    safeFieldReports
      .filter((r) => r.status === "Terverifikasi")
      .forEach((r) => {
        (r.crew_names ?? []).forEach((raw) => {
          const name = String(raw ?? "").trim();

          if (!name) return;

          const key = name.toLowerCase();

          acc[key] = acc[key] || {
            name,
            value: 0,
          };

          acc[key].value +=
            Number(r.total_length) || 0;
        });
      });

    return Object.entries(acc)
      .map(([key, a]) => ({
        key,
        name: a.name,
        value: a.value,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [safeFieldReports]);

  /* ================= DONUT STATUS LAPORAN ================= */

  const donut = useMemo(
    () => [
      {
        label: "Terverifikasi",
        color: "#16a34a",
        value: safeFieldReports.filter(
          (r) => r.status === "Terverifikasi"
        ).length,
      },
      {
        label: "Menunggu verifikasi",
        color: "#f59e0b",
        value: safeFieldReports.filter(
          (r) => r.status === "Menunggu verifikasi"
        ).length,
      },
      {
        label: "Ditolak",
        color: "#dc2626",
        value: safeFieldReports.filter(
          (r) => r.status === "Ditolak"
        ).length,
      },
    ],
    [safeFieldReports]
  );

  /* ================= AKTIVITAS TERBARU ================= */

  const activity = useMemo(() => {
    const items = [
      ...safeFieldReports.map((r) => ({
        id: `f-${r.id}`,
        ts: r.created_at,
        icon: "bi-clipboard-check",
        title: `Daily lapangan ${r.crew_code ?? "-"}`,
        sub: `${(r.area ?? "-").trim() || "-"} · ${r.status ?? "-"
          }`,
      })),

      ...safeAdminReports.map((r) => ({
        id: `a-${r.daily_admin_id}`,
        ts: r.created_at,
        icon: "bi-person-workspace",
        title: `Daily admin ${employeeMap[String(r.no_batch)]?.name ??
          r.no_batch ??
          "-"
          }`,
        sub: r.spk_number
          ? `SPK ${r.spk_number}`
          : r.other_activities || "-",
      })),
    ];

    return items
      .filter((i) => i.ts)
      .sort(
        (a, b) =>
          new Date(b.ts) - new Date(a.ts)
      )
      .slice(0, 5);
  }, [
    safeFieldReports,
    safeAdminReports,
    employeeMap,
  ]);

  /* ================= RENDER ================= */

  return (
    <>
      {/* HEADER DASHBOARD */}
      <div className="sp-page-head">
        <div>
          <h1 className="sp-title">Dashboard</h1>

          <p className="sp-sub">
            Produktivitas & aktivitas pekerja · diperbarui{" "}
            {relTime(updatedAt) || "-"}
          </p>
        </div>

        <div className="sp-head-actions">
          <button
            type="button"
            className="sp-btn sp-btn-outline"
            onClick={onRefresh}
          >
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
            <div className="sp-stat-label">
              TOTAL KARYAWAN
            </div>

            <div className="sp-stat-value">
              {stats.employees}
            </div>

            <div className="sp-stat-sub">
              {stats.crew} crew · {stats.pmcow} PMCOW
            </div>
          </div>
        </div>

        <div className="sp-card sp-stat">
          <div className="sp-stat-icon">
            <i className="bi bi-clipboard-data" />
          </div>

          <div>
            <div className="sp-stat-label">
              LAPORAN LAPANGAN
            </div>

            <div className="sp-stat-value">
              {stats.reports}
            </div>

            <div className="sp-stat-sub">
              {stats.verified} terverifikasi
            </div>
          </div>
        </div>

        <div className="sp-card sp-stat">
          <div className="sp-stat-icon">
            <i className="bi bi-graph-up-arrow" />
          </div>

          <div>
            <div className="sp-stat-label">
              PANJANG TERVERIFIKASI
            </div>

            <div className="sp-stat-value">
              {fmtNum(stats.length)}
            </div>

            <div className="sp-stat-sub">
              {fmtNum(stats.joints)} joint
            </div>
          </div>
        </div>

        <div className="sp-card sp-stat">
          <div className="sp-stat-icon">
            <i className="bi bi-hourglass-split" />
          </div>

          <div>
            <div className="sp-stat-label">
              MENUNGGU VERIFIKASI
            </div>

            <div className="sp-stat-value">
              {stats.waiting}
            </div>

            <div className="sp-stat-sub">
              perlu ditindaklanjuti
            </div>
          </div>
        </div>
      </div>

      {/* ================= GRAFIK UTAMA + AKTIVITAS ================= */}

      <div className="sp-grid-2-1">
        <div className="sp-card">
          <div className="sp-card-head">
            <h5>Produktivitas Lapangan</h5>

            <div
              className="sp-seg"
              role="group"
              aria-label="Rentang waktu"
            >
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={
                    r === range ? "active" : ""
                  }
                  onClick={() => setRange(r)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="sp-card-body">
            <LineChart
              labels={line.labels}
              series={line.series}
            />

            <div className="sp-legend sp-legend-inline">
              {line.series.map((s) => (
                <span key={s.name}>
                  <span
                    className="sp-dot"
                    style={{ background: s.color }}
                  />
                  {s.name}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* AKTIVITAS TERBARU */}
        <div className="sp-card">
          <div className="sp-card-head">
            <h5>Aktivitas Terbaru</h5>
          </div>

          <ul className="sp-activity">
            {activity.length === 0 ? (
              <li className="sp-detail-empty">
                Belum ada aktivitas.
              </li>
            ) : (
              activity.map((a) => (
                <li key={a.id}>
                  <span className="sp-activity-icon">
                    <i className={`bi ${a.icon}`} />
                  </span>

                  <div>
                    <div className="sp-activity-title">
                      {a.title}
                    </div>

                    <div className="sp-activity-sub">
                      {a.sub} · {relTime(a.ts)}
                    </div>
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {/* ================= BAR + DONUT ================= */}

      <div className="sp-grid-half">
        <div className="sp-card">
          <div className="sp-card-head">
            <h5>Panjang Pekerjaan per Karyawan</h5>

            <span className="sp-muted">
              dari laporan terverifikasi
            </span>
          </div>

          <div className="sp-card-body">
            {bars.length === 0 ? (
              <p className="sp-detail-empty">
                Belum ada laporan terverifikasi.
              </p>
            ) : (
              <BarChart data={bars} />
            )}
          </div>
        </div>

        <div className="sp-card">
          <div className="sp-card-head">
            <h5>Status Laporan Lapangan</h5>
          </div>

          <div className="sp-card-body">
            <Donut parts={donut} />
          </div>
        </div>
      </div>

      {/* ================= FIELD PERFORMANCE ================= */}

      {/* ================= FIELD PERFORMANCE ================= */}
      <div style={{ marginTop: "20px" }}>
        <FieldPerformance
          employeeMap={employeeMap}
          onRefreshKey={updatedAt}
        />
      </div>
    </>
  );
}
