import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/header";
import Footer from "../../components/footer";
import { supabase } from "../../lib/supabase";
import "../../../public/assets/css/main.css";

import SpvDashboardView from "./SpvDashboardView";
import SpvDailyPanel from "./SpvDailyPanel";
import SpvSpkSegment from "./SpvSpkSegment";
import SpvKaryawan from "./SpvKaryawan";
import SpvDailyLocationSettings from "./SpvDailyLocationSettings";

// IMPORT PERHITUNGAN PERFORMANCE
import {
  computeFieldPerformance,
  calculateCumulativePerformance,
} from "../../lib/PerformanceField";

const MENU = [
  { key: "dashboard", label: "Dashboard", icon: "bi-speedometer2" },
  { key: "daily", label: "Daftar Daily", icon: "bi-journal-text" },
  { key: "spk", label: "Daftar SPK & Segment", icon: "bi-diagram-3" },
  { key: "karyawan", label: "Daftar Data Karyawan", icon: "bi-people" },
  { key: "lokasi-daily", label: "Lokasi Daily", icon: "bi-geo-alt" },
];

const initialMenu = () => {
  const hash = window.location.hash.replace("#", "");
  return MENU.some((m) => m.key === hash) ? hash : "dashboard";
};

const getReportPrimaryKey = (report) =>
  report?.id ??
  report?.report_id ??
  report?.field_report_id ??
  report?.daily_report_id ??
  null;

function DashboardSPV() {
  const navigate = useNavigate();

  const [menu, setMenu] = useState(initialMenu);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [actioningId, setActioningId] = useState(null);

  const [data, setData] = useState({
    fieldReports: [],
    adminReports: [],
    employees: [],
    spkRecords: [],
    segments: [],
  });

  /* ---------------- LOAD DATA ---------------- */

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);

      const [field, admin, emp, spk, seg] = await Promise.all([
        supabase
          .from("field_daily_reports")
          .select("*")
          .order("report_date", { ascending: false })
          .order("created_at", { ascending: false }),

        supabase
          .from("daily_report_office")
          .select("*")
          .order("report_date", { ascending: false })
          .order("created_at", { ascending: false }),

        supabase
          .from("employees")
          .select(
            "no_batch, created_at, employee_name, employee_position, user_id, email, admin_batch, drafter_batch, is_drafter, is_admin, is_active"
          )
          .order("employee_name", { ascending: true }),

        supabase
          .from("spk")
          .select("*")
          .order("spk_number", { ascending: true }),

        supabase
          .from("segments")
          .select("*")
          .order("work_order", { ascending: true }),
      ]);

      if (!active) return;

      console.log("SUPABASE URL:", import.meta.env.VITE_SUPABASE_URL);
console.log("SPK dari Supabase:", spk.data, spk.error);

      const errs = [
        field.error && "Daily lapangan: " + field.error.message,
        admin.error && "Daily admin: " + admin.error.message,
        emp.error && "Karyawan: " + emp.error.message,
        spk.error && "SPK: " + spk.error.message,
        seg.error && "Segment: " + seg.error.message,
      ].filter(Boolean);

      setError(errs.join(" | "));

      setData({
        fieldReports: field.data ?? [],
        adminReports: admin.data ?? [],
        employees: emp.data ?? [],
        spkRecords: spk.data ?? [],
        segments: seg.data ?? [],
      });

      setUpdatedAt(new Date().toISOString());
      setLoading(false);
    };

    load();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  /* ---------------- REFRESH ---------------- */

  const refresh = () => setRefreshKey((v) => v + 1);

  /* ---------------- EMPLOYEE MAP ---------------- */

  const employeeMap = useMemo(
    () =>
      Object.fromEntries(
        data.employees.map((e) => [
          String(e.no_batch ?? ""),
          {
            name: e.employee_name ?? "-",
            position: e.employee_position ?? "-",
          },
        ])
      ),
    [data.employees]
  );

  /* ---------------- PERFORMANCE BULANAN ---------------- */

  const monthlyPerformance = useMemo(() => {
    return computeFieldPerformance({
      fieldReports: data.fieldReports.filter(
        (report) => report.status === "Terverifikasi"
      ),
      employees: data.employees,
    });
  }, [data.fieldReports, data.employees]);

  /* ---------------- PERFORMANCE KUMULATIF ---------------- */

  const cumulativePerformance = useMemo(() => {
    return calculateCumulativePerformance(monthlyPerformance);
  }, [monthlyPerformance]);

  /* ---------------- VERIFIKASI / TOLAK LAPORAN ---------------- */

  const onReportAction = async (report, action) => {
    const reportKey = getReportPrimaryKey(report);

    if (!reportKey) {
      setError(
        "Data laporan tidak memiliki identifier yang valid untuk diubah."
      );
      return;
    }

    const currentUser = await supabase.auth.getUser();
    const userId = currentUser?.data?.user?.id;

    if (!userId) {
      setError("Sesi supervisor tidak valid. Silakan login ulang.");
      return;
    }

    const actionMap = {
      approve: {
        status: "Terverifikasi",
        verified_by: userId,
        verified_at: new Date().toISOString(),
      },
      reject: {
        status: "Ditolak",
        verified_by: null,
        verified_at: null,
      },
      revision: {
        status: "Menunggu verifikasi",
        verified_by: null,
        verified_at: null,
      },
    };

    const nextAction = actionMap[action];
    if (!nextAction) return;

    const confirmMessage =
      action === "approve"
        ? "Yakin ingin memverifikasi laporan ini?"
        : action === "reject"
          ? "Yakin ingin menolak laporan ini?"
          : "Yakin ingin mengembalikan laporan ini untuk revisi?";

    if (!window.confirm(confirmMessage)) return;

    setActioningId(reportKey);
    setError("");

    try {
      const { error: updateError } = await supabase
        .from("field_daily_reports")
        .update(nextAction)
        .eq("id", reportKey);

      if (updateError) throw updateError;

      refresh();
    } catch (err) {
      setError(err?.message || "Gagal memperbarui status laporan.");
    } finally {
      setActioningId(null);
    }
  };

  /* ---------------- GANTI MENU ---------------- */

  const changeMenu = (key) => {
    setMenu(key);
    window.history.replaceState(null, "", `#${key}`);
    window.scrollTo({ top: 0 });
  };

  /* ---------------- LOGOUT ---------------- */

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };

  /* ---------------- TAMPILAN ---------------- */

  return (
    <div className="appointment-page df-page sp-page">
      <Header />

      <main className="main">
        <div className="page-title"></div>
        <p></p>

        <div className="sp-shell">
          {/* SIDEBAR */}
          <aside className="sp-sidebar">
            <nav>
              {MENU.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className={
                    menu === m.key ? "sp-nav-item active" : "sp-nav-item"
                  }
                  onClick={() => changeMenu(m.key)}
                >
                  <i className={`bi ${m.icon}`} />
                  <span>{m.label}</span>
                </button>
              ))}
            </nav>

            <div className="sp-nav-label">AKUN</div>

            <button
              type="button"
              className="sp-nav-item"
              onClick={handleLogout}
            >
              <i className="bi bi-box-arrow-right" />
              <span>Logout</span>
            </button>
          </aside>

          {/* KONTEN */}
          <section className="sp-content">
            {error && (
              <div className="sp-alert sp-alert-error">
                {error}
              </div>
            )}

            {loading ? (
              <div className="sp-card sp-loading">
                Memuat data...
              </div>
            ) : (
              <>
                {/* DASHBOARD */}
                {menu === "dashboard" && (
                  <SpvDashboardView
                    fieldReports={data.fieldReports}
                    adminReports={data.adminReports}
                    employees={data.employees}
                    employeeMap={employeeMap}
                    monthlyPerformance={monthlyPerformance}
                    cumulativePerformance={cumulativePerformance}
                    updatedAt={updatedAt}
                    onRefresh={refresh}
                  />
                )}

                {/* DAILY */}
                {menu === "daily" && (
                  <SpvDailyPanel
                    adminRows={data.adminReports}
                    fieldRows={data.fieldReports}
                    employees={data.employees}
                    segments={data.segments}
                    onAction={onReportAction}
                    actioningId={actioningId}
                    onChanged={refresh}
                  />
                )}

                {/* SPK & SEGMENT */}
                {menu === "spk" && (
                  <SpvSpkSegment
                    spkRecords={data.spkRecords}
                    segments={data.segments}
                    onChanged={refresh}
                  />
                )}

                {/* KARYAWAN */}
                {menu === "karyawan" && (
                  <SpvKaryawan
                    employees={data.employees}
                    onChanged={refresh}
                  />
                )}

                {menu === "lokasi-daily" && <SpvDailyLocationSettings />}
              </>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default DashboardSPV;