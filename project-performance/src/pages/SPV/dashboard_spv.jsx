import { useState, useMemo } from "react";
import "/public/assets/DashboardAdmin.css";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";

/* Butuh: Bootstrap 5 CSS + Bootstrap Icons
   npm i bootstrap bootstrap-icons
   lalu di main.jsx / index.js:
   import "bootstrap/dist/css/bootstrap.min.css";
   import "bootstrap-icons/font/bootstrap-icons.css";
*/

const MENU = [
  { label: "Dashboard", icon: "bi-speedometer2", active: true },
  {
    label: "Go Pro",
    icon: "bi-rocket-takeoff",
    pill: { text: "Hot", type: "hot" },
  },
  { label: "Analytics", icon: "bi-graph-up" },
  { label: "Users", icon: "bi-people" },
  { label: "Products", icon: "bi-box-seam" },
  { label: "Orders", icon: "bi-bag-check" },
  { label: "Forms", icon: "bi-ui-checks", pill: { text: "New", type: "new" } },
  {
    label: "Elements",
    icon: "bi-puzzle",
    pill: { text: "New", type: "new" },
    sub: true,
  },
  { label: "Reports", icon: "bi-file-earmark-text" },
  {
    label: "Messages",
    icon: "bi-chat-dots",
    pill: { text: "3", type: "count" },
  },
  { label: "Calendar", icon: "bi-calendar2" },
  { label: "Files", icon: "bi-folder2" },
  { label: "Pages", icon: "bi-file-earmark", sub: true },
];

const STATS = [
  {
    label: "Total Users",
    value: "12,445",
    delta: "+12.5%",
    up: true,
    icon: "bi-people",
  },
  {
    label: "Revenue",
    value: "$54,320",
    delta: "+8.2%",
    up: true,
    icon: "bi-graph-up",
  },
  {
    label: "Orders",
    value: "1,852",
    delta: "-2.1%",
    up: false,
    icon: "bi-bag-check",
  },
  {
    label: "Avg. Response",
    value: "2.3s",
    delta: "+5.4%",
    up: true,
    icon: "bi-clock",
  },
];

const ACTIVITY = [
  {
    icon: "bi-person-plus",
    title: "New user registered",
    meta: "Priya Raman · Engineering · 2 minutes ago",
  },
  {
    icon: "bi-bag-check",
    title: "Order #1234 completed",
    meta: "Shipped to Rotterdam, NL · 5 minutes ago",
  },
  {
    icon: "bi-box-arrow-in-right",
    title: "Sign-in from a new device",
    meta: "Jane Smith · Chrome on macOS · 12 minutes ago",
  },
  {
    icon: "bi-file-earmark-text",
    title: "Monthly revenue report exported",
    meta: "CSV · 4,812 rows · 24 minutes ago",
  },
  {
    icon: "bi-currency-dollar",
    title: "Payment of $2,480 received",
    meta: "Invoice INV-2098 settled · 40 minutes ago",
  },
  {
    icon: "bi-person-check",
    title: "Profile updated",
    meta: "Alex Kim · Design · 1 hour ago",
  },
];

const MONTHS = [
  "Nov",
  "Dec",
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
];
const SERIES = {
  "7D": {
    blue: [50, 31, 50, 13, 14, 47, 18, 37, 50, 51, 18, 46],
    green: [14.5, 14, 18, 20, 18.5, 7, 17, 13, 8, 5, 25, 22.5],
  },
  "30D": {
    blue: [42, 35, 44, 25, 22, 40, 28, 36, 45, 48, 30, 44],
    green: [16, 15, 19, 21, 20, 10, 18, 15, 11, 9, 22, 21],
  },
  "90D": {
    blue: [38, 36, 40, 32, 30, 38, 34, 38, 41, 44, 37, 42],
    green: [17, 16, 18, 20, 19, 14, 17, 16, 13, 12, 20, 20],
  },
  "1Y": {
    blue: [30, 33, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54],
    green: [10, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 23],
  },
};

/* ---------- helper: kurva halus (Catmull-Rom -> Bezier) ---------- */
function smoothPath(pts) {
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

function RevenueChart({ range }) {
  const W = 1000,
    H = 400;
  const L = 85,
    R = 30,
    T = 20,
    B = 55;
  const innerW = W - L - R,
    innerH = H - T - B;
  const max = 60;

  const toPts = (arr) =>
    arr.map((v, i) => [
      L + (innerW * i) / (arr.length - 1),
      T + innerH - (innerH * v) / max,
    ]);

  const blue = useMemo(() => toPts(SERIES[range].blue), [range]);
  const green = useMemo(() => toPts(SERIES[range].green), [range]);
  const baseY = T + innerH;

  const area = (pts) =>
    `${smoothPath(pts)} L ${pts[pts.length - 1][0]} ${baseY} L ${pts[0][0]} ${baseY} Z`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Revenue overview chart"
    >
      <defs>
        <linearGradient id="gBlue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2f5bea" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#2f5bea" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="gGreen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f9d82" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#0f9d82" stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0, 10, 20, 30, 40, 50, 60].map((v) => {
        const y = T + innerH - (innerH * v) / max;
        return (
          <g key={v}>
            <line
              x1={L}
              x2={W - R}
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity="0.15"
              strokeDasharray="4 4"
            />
            <text x={L - 12} y={y + 4} textAnchor="end">
              {`$${v},000`.replace("$0,000", "$0")}
            </text>
          </g>
        );
      })}

      {blue.map((p, i) => (
        <g key={MONTHS[i]}>
          <line
            x1={p[0]}
            x2={p[0]}
            y1={baseY}
            y2={baseY + 6}
            stroke="currentColor"
            strokeOpacity="0.25"
          />
          <text x={p[0]} y={baseY + 26} textAnchor="middle">
            {MONTHS[i]}
          </text>
        </g>
      ))}

      <path d={area(blue)} fill="url(#gBlue)" />
      <path d={area(green)} fill="url(#gGreen)" />
      <path
        d={smoothPath(green)}
        fill="none"
        stroke="#0f9d82"
        strokeWidth="2.5"
      />
      <path
        d={smoothPath(blue)}
        fill="none"
        stroke="#2f5bea"
        strokeWidth="2.5"
      />
    </svg>
  );
}

export default function DashboardSPV() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [range, setRange] = useState("7D");

  const toggleSidebar = () => {
    if (window.innerWidth < 992) setMobileOpen((v) => !v);
    else setCollapsed((v) => !v);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement)
      document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  };

  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/LandingPage", { replace: true });
  };
  return (
    <div
      className={`metis-app ${collapsed ? "metis-collapsed" : ""} ${mobileOpen ? "metis-open" : ""}`}
      data-theme={dark ? "dark" : "light"}
      data-bs-theme={dark ? "dark" : "light"}
    >
      {/* ===== Header ===== */}
      <header className="metis-header">
        <div className="metis-brand">
          <a className="logo" href="#!">
            <span className="logo-box">M</span> Metis
          </a>
          <button
            className="metis-toggle"
            onClick={toggleSidebar}
            aria-label="Toggle sidebar"
          >
            <i className="bi bi-list" />
          </button>
        </div>

        <div className="metis-search d-none d-md-block">
          <input
            type="search"
            placeholder="Search... (Ctrl+K)"
            aria-label="Search"
          />
          <i className="bi bi-search" />
        </div>

        <div className="metis-actions">
          <button
            className="icon-btn"
            onClick={() => setDark((v) => !v)}
            aria-label="Toggle theme"
          >
            <i className={`bi ${dark ? "bi-moon" : "bi-brightness-high"}`} />
          </button>
          <button
            className="icon-btn d-none d-sm-inline"
            onClick={toggleFullscreen}
            aria-label="Fullscreen"
          >
            <i className="bi bi-fullscreen" />
          </button>
          <button className="icon-btn" aria-label="Notifications">
            <i className="bi bi-bell" />
            <span className="badge-dot">3</span>
          </button>
          <button className="metis-user" type="button">
            <i className="bi bi-person-circle avatar" />
            <span className="d-none d-sm-inline">John Doe</span>
            <i className="bi bi-chevron-down" />
          </button>

          <button
            className="icon-btn"
            onClick={handleLogout}
            aria-label="Logout"
            title="Logout"
          >
            <i className="bi bi-box-arrow-right" />
          </button>
        </div>
      </header>

      {/* ===== Sidebar ===== */}
      <aside className="metis-sidebar">
        <ul className="metis-nav">
          {MENU.map((m) => (
            <li key={m.label}>
              <a
                href="#!"
                className={`${m.active ? "active" : ""} ${m.sub ? "has-sub" : ""}`}
              >
                <i className={`bi ${m.icon} ico`} />
                <span>{m.label}</span>
                {m.pill && (
                  <span className={`pill ${m.pill.type}`}>{m.pill.text}</span>
                )}
                {m.sub && <i className="bi bi-chevron-down caret" />}
              </a>
            </li>
          ))}
        </ul>
      </aside>

      {/* ===== Main ===== */}
      <main className="metis-main">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
          <div>
            <h1 className="page-title">Dashboard</h1>
            <p className="page-sub">Last 30 days · updated 5 minutes ago</p>
          </div>
          <div className="d-flex gap-2">
            <button className="btn btn-primary px-4">
              <i className="bi bi-plus-lg me-2" />
              New Item
            </button>
            <button className="btn btn-outline-secondary" aria-label="Refresh">
              <i className="bi bi-arrow-repeat" />
            </button>
            <button className="btn btn-outline-secondary" aria-label="Download">
              <i className="bi bi-download" />
            </button>
            <button className="btn btn-outline-secondary" aria-label="Settings">
              <i className="bi bi-gear" />
            </button>
          </div>
        </div>

        {/* Stat cards */}
        <div className="row g-4 mb-4">
          {STATS.map((s) => (
            <div className="col-12 col-sm-6 col-xl-3" key={s.label}>
              <div className="metis-card stat-card">
                <div className="stat-icon">
                  <i className={`bi ${s.icon}`} />
                </div>
                <div>
                  <div className="stat-label">{s.label}</div>
                  <div className="stat-value">{s.value}</div>
                  <div className={`stat-delta ${s.up ? "up" : "down"}`}>
                    <i
                      className={`bi ${s.up ? "bi-arrow-up" : "bi-arrow-down"} me-1`}
                    />
                    {s.delta}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="row g-4">
          {/* Revenue overview */}
          <div className="col-12 col-xl-8">
            <div className="metis-card h-100">
              <div className="card-head">
                <h5>Revenue Overview</h5>
                <div
                  className="btn-group btn-group-sm"
                  role="group"
                  aria-label="Range"
                >
                  {Object.keys(SERIES).map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`btn ${range === r ? "btn-primary" : "btn-outline-primary"} fw-semibold px-3`}
                      onClick={() => setRange(r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="chart-wrap">
                <RevenueChart range={range} />
              </div>
            </div>
          </div>

          {/* Recent activity */}
          <div className="col-12 col-xl-4">
            <div className="metis-card h-100">
              <div className="card-head">
                <h5>Recent Activity</h5>
              </div>
              <ul className="activity-list">
                {ACTIVITY.map((a) => (
                  <li className="activity-item" key={a.title}>
                    <div className="activity-icon">
                      <i className={`bi ${a.icon}`} />
                    </div>
                    <div>
                      <div className="activity-title">{a.title}</div>
                      <div className="activity-meta">{a.meta}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
