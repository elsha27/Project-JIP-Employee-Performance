import { useEffect, useMemo, useState } from "react";
import "/public/assets/css/main.css";
import "/public/assets/DashboardAdmin.css";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import TambahKaryawan from "./TambahKaryawan";

const defaultRange = () => {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 29);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: today.toISOString().slice(0, 10),
  };
};

const toDisplayValue = (value) => {
  if (value === null || value === undefined || value === "") return "-";
  return String(value);
};

const safeNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const getPerformanceScore = (record) => {
  const candidate =
    record?.final_score ??
    record?.total_score ??
    record?.score ??
    record?.nilai_akhir ??
    record?.finalScore ??
    record?.totalScore ??
    0;

  const parsed = Number(candidate);
  return Number.isFinite(parsed) ? parsed : 0;
};

const getEmployeePerformanceKey = (record) =>
  String(record?.no_batch ?? record?.employee_no_batch ?? record?.employee_name ?? record?.employee_id ?? record?.id ?? "")
    .trim();

const parseSegmentPayload = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const getReportPrimaryKey = (report) =>
  report?.id ?? report?.report_id ?? report?.field_report_id ?? report?.daily_report_id ?? null;

const getStatusBadgeClass = (status) => {
  const normalized = String(status ?? "").trim();
  if (normalized === "Terverifikasi") return "bg-success";
  if (normalized === "Ditolak") return "bg-danger";
  if (normalized === "Menunggu verifikasi") return "bg-warning text-dark";
  return "bg-secondary";
};

function DashboardSPV() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    startDate: defaultRange().startDate,
    endDate: defaultRange().endDate,
    month: "",
    year: "",
    workType: "all",
    status: "all",
    search: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedReport, setSelectedReport] = useState(null);
  const [actioningId, setActioningId] = useState(null);

  // State untuk modal tambah karyawan
  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
  const [employeeSuccessMsg, setEmployeeSuccessMsg] = useState("");

  const [data, setData] = useState({
    fieldReports: [],
    adminReports: [],
    crewLinks: [],
    employees: [],
    attendance: [],
    spkRecords: [],
    segments: [],
    performanceRules: [],
    performanceRecords: [],
  });

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const [
          fieldReportsRes,
          adminRes,
          crewRes,
          employeesRes,
          attendanceRes,
          spkRes,
          segmentsRes,
          rulesRes,
          recordsRes,
        ] = await Promise.all([
          supabase.from("field_daily_reports").select("*").order("report_date", { ascending: false }),
          supabase.from("daily_report_admin").select("*").order("report_date", { ascending: false }),
          supabase.from("daily_report_crew").select("*"),
          supabase.from("employees").select("*").order("employee_name", { ascending: true }),
          supabase.from("attendance").select("*").order("attendance_date", { ascending: false }),
          supabase.from("spk").select("*").order("spk_number", { ascending: true }),
          supabase.from("segments").select("*").order("work_order", { ascending: true }),
          supabase.from("performance_rules").select("*"),
          supabase.from("performance_records").select("*"),
        ]);

        if (fieldReportsRes.error) throw fieldReportsRes.error;
        if (adminRes.error) throw adminRes.error;
        if (crewRes.error) throw crewRes.error;
        if (employeesRes.error) throw employeesRes.error;
        if (attendanceRes.error) throw attendanceRes.error;
        if (spkRes.error) throw spkRes.error;
        if (segmentsRes.error) throw segmentsRes.error;
        if (rulesRes.error) throw rulesRes.error;
        if (recordsRes.error) throw recordsRes.error;

        if (active) {
          setData({
            fieldReports: fieldReportsRes.data ?? [],
            adminReports: adminRes.data ?? [],
            crewLinks: crewRes.data ?? [],
            employees: employeesRes.data ?? [],
            attendance: attendanceRes.data ?? [],
            spkRecords: spkRes.data ?? [],
            segments: segmentsRes.data ?? [],
            performanceRules: rulesRes.data ?? [],
            performanceRecords: recordsRes.data ?? [],
          });
        }
      } catch (fetchError) {
        if (active) {
          setError(fetchError?.message || "Gagal memuat data dashboard Supervisor.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const employeeMap = useMemo(
    () =>
      Object.fromEntries(
        (data.employees || []).map((employee) => [
          String(employee.no_batch ?? ""),
          {
            name: employee.employee_name ?? "-",
            position: employee.employee_position ?? "-",
          },
        ]),
      ),
    [data.employees],
  );

  const filteredReports = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    const startDate = filters.startDate || "";
    const endDate = filters.endDate || "";

    return (data.fieldReports || []).filter((report) => {
      const reportDate = String(report.report_date ?? "");
      const monthMatch = !filters.month || reportDate.slice(5, 7) === String(filters.month).padStart(2, "0");
      const yearMatch = !filters.year || reportDate.slice(0, 4) === String(filters.year);
      const inDateRange = (!startDate || reportDate >= startDate) && (!endDate || reportDate <= endDate);
      const passWorkType =
        filters.workType === "all" ||
        String(report.work_type ?? "").toLowerCase() === String(filters.workType ?? "").toLowerCase();
      const passStatus = filters.status === "all" || String(report.status ?? "").trim() === filters.status;
      const searchable = [
        report.crew_code,
        report.crew_lead_name,
        report.pmcow,
        report.spk_no,
        report.area,
        report.work_order,
        report.crew_names,
      ]
        .join(" ")
        .toLowerCase();
      const passSearch = !search || searchable.includes(search);

      return inDateRange && monthMatch && yearMatch && passWorkType && passStatus && passSearch;
    });
  }, [data.fieldReports, filters]);

  const filteredAdminReports = useMemo(() => {
    const startDate = filters.startDate || "";
    const endDate = filters.endDate || "";
    const search = filters.search.trim().toLowerCase();

    return (data.adminReports || []).filter((report) => {
      const reportDate = String(report.report_date ?? "");
      const inDateRange = (!startDate || reportDate >= startDate) && (!endDate || reportDate <= endDate);
      const searchable = [report.no_batch, report.spk_number, report.other_activities, report.notes_report]
        .join(" ")
        .toLowerCase();
      return inDateRange && (!search || searchable.includes(search));
    });
  }, [data.adminReports, filters]);

  const reportCrewMap = useMemo(() => {
    const map = {};
    (data.crewLinks || []).forEach((link) => {
      const reportKey = getReportPrimaryKey(link);
      if (!reportKey) return;
      map[reportKey] = map[reportKey] || [];
      map[reportKey].push(link);
    });
    return map;
  }, [data.crewLinks]);

  const statusSummary = useMemo(() => {
    const summary = {
      waiting: 0,
      verified: 0,
      rejected: 0,
      admin: filteredAdminReports.length,
      activeWorkers: 0,
      totalReports: filteredReports.length,
    };

    filteredReports.forEach((report) => {
      const status = String(report.status ?? "").trim();
      if (status === "Menunggu verifikasi") summary.waiting += 1;
      if (status === "Terverifikasi") summary.verified += 1;
      if (status === "Ditolak") summary.rejected += 1;
    });

    const uniqueWorkers = new Set(
      filteredReports.flatMap((report) => {
        const members = reportCrewMap[getReportPrimaryKey(report)] ?? [];
        return members.map((row) => String(row.no_batch ?? "").trim()).filter(Boolean);
      }),
    );

    summary.activeWorkers = uniqueWorkers.size;
    return summary;
  }, [filteredReports, filteredAdminReports, reportCrewMap]);

  const spkSummary = useMemo(() => {
    const totalSpk = new Set((data.spkRecords || []).map((item) => item.spk_number).filter(Boolean)).size;
    const totalSegments = (data.segments || []).length;
    return { totalSpk, totalSegments };
  }, [data.spkRecords, data.segments]);

  const attendanceSummary = useMemo(() => {
    const byStatus = { Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0, "Menunggu Verifikasi": 0 };
    (data.attendance || []).forEach((item) => {
      const status = String(item.status ?? "").trim();
      if (Object.prototype.hasOwnProperty.call(byStatus, status)) {
        byStatus[status] += 1;
      }
    });
    return byStatus;
  }, [data.attendance]);

  const employeePerformanceSummary = useMemo(() => {
    const summaryMap = {};

    (data.performanceRecords || []).forEach((record) => {
      const employeeKey = getEmployeePerformanceKey(record);
      if (!employeeKey) return;

      const existing = summaryMap[employeeKey] || {
        employeeKey,
        employeeName: record.employee_name ?? employeeKey,
        totalScore: 0,
        count: 0,
        latestStatus: String(record.status ?? "-").trim() || "-",
      };

      existing.totalScore += getPerformanceScore(record);
      existing.count += 1;
      existing.employeeName = record.employee_name ?? employeeMap[employeeKey]?.name ?? existing.employeeName;
      if (record.status) {
        existing.latestStatus = String(record.status).trim();
      }

      summaryMap[employeeKey] = existing;
    });

    return Object.values(summaryMap)
      .map((item) => ({
        ...item,
        averageScore: item.count ? item.totalScore / item.count : 0,
        employeeName: employeeMap[item.employeeKey]?.name ?? item.employeeName,
      }))
      .sort((left, right) => right.averageScore - left.averageScore)
      .slice(0, 8);
  }, [data.performanceRecords, employeeMap]);

  const performanceRows = useMemo(() => {
    return (data.performanceRecords || []).slice(0, 8).map((record) => ({
      employee:
        employeeMap[record.no_batch]?.name ??
        record.no_batch ??
        record.employee_no_batch ??
        record.employee_name ??
        "-",
      period: record.period_month ?? record.month ?? record.period ?? "-",
      score: record.final_score ?? record.total_score ?? record.score ?? record.nilai_akhir ?? "-",
      status: record.status ?? "-",
    }));
  }, [data.performanceRecords, employeeMap]);

  const reportRows = useMemo(
    () =>
      filteredReports.map((report) => {
        const reportKey = getReportPrimaryKey(report);
        const crewNames = (reportCrewMap[reportKey] ?? [])
          .map((row) => {
            const noBatch = String(row.no_batch ?? "").trim();
            return employeeMap[noBatch]?.name || noBatch || "-";
          })
          .filter(Boolean);
        const segments = parseSegmentPayload(report.segments);

        return {
          ...report,
          crewNames,
          segmentCount: segments.length,
          totalJoints: safeNumber(report.total_joints),
          totalLength: safeNumber(report.total_length),
        };
      }),
    [filteredReports, reportCrewMap, employeeMap],
  );

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };

  const handleRefresh = () => {
    setRefreshKey((value) => value + 1);
  };

  const onReportAction = async (report, action) => {
    const reportKey = getReportPrimaryKey(report);
    if (!reportKey) {
      setError("Data laporan tidak memiliki identifier yang valid untuk diubah.");
      return;
    }

    const currentUser = await supabase.auth.getUser();
    const userId = currentUser?.data?.user?.id;
    if (!userId) {
      setError("Sesi supervisor tidak valid. Silakan login ulang.");
      return;
    }

    const actionMap = {
      approve: { status: "Terverifikasi", verified_by: userId, verified_at: new Date().toISOString() },
      reject: { status: "Ditolak", verified_by: null, verified_at: null },
      revision: { status: "Menunggu verifikasi", verified_by: null, verified_at: null },
    };

    const nextAction = actionMap[action];
    if (!nextAction) return;

    const confirmMessage =
      action === "approve"
        ? "Yakin ingin memverifikasi laporan ini dan memperbarui performance pekerja?"
        : action === "reject"
          ? "Yakin ingin menolak laporan ini?"
          : "Yakin ingin mengembalikan laporan ini untuk revisi?";

    if (!window.confirm(confirmMessage)) return;

    setActioningId(reportKey);
    try {
      const { error: updateError } = await supabase.from("field_daily_reports").update(nextAction).eq("id", reportKey);

      if (updateError) throw updateError;

      if (action === "approve") {
        const workType = report.work_type || "UTM";
        const reportDate = report.report_date;
        const periodMonth = reportDate ? reportDate.slice(0, 7) : new Date().toISOString().slice(0, 7);

        const rule = (data.performanceRules || []).find(
          (r) => String(r.work_type).toLowerCase() === String(workType).toLowerCase(),
        ) || {
          daily_target: 100,
          weight_productivity: 0.4,
          weight_quality: 0.3,
          weight_timeliness: 0.2,
          weight_attendance: 0.1,
        };

        const target = Number(rule.daily_target) || 100;
        const actualTotal = Number(report.total_length) || Number(report.total_joints) || 0;

        const productivityScore = Math.min(100, Math.round((actualTotal / (target > 0 ? target : 1)) * 100));
        const qualityScore = 90;
        const timelinessScore = 100;
        const attendanceScore = 100;

        const finalScore = Number(
          (
            productivityScore * Number(rule.weight_productivity ?? 0.4) +
            qualityScore * Number(rule.weight_quality ?? 0.3) +
            timelinessScore * Number(rule.weight_timeliness ?? 0.2) +
            attendanceScore * Number(rule.weight_attendance ?? 0.1)
          ).toFixed(2),
        );

        const members = reportCrewMap[reportKey] || [];
        const uniqueNoBatches = [...new Set(members.map((m) => m.no_batch).filter(Boolean))];

        if (uniqueNoBatches.length > 0) {
          const perfRows = uniqueNoBatches.map((batch) => ({
            no_batch: batch,
            period_month: periodMonth,
            productivity_score: productivityScore,
            quality_score: qualityScore,
            timeliness_score: timelinessScore,
            attendance_score: attendanceScore,
            final_score: finalScore,
            status: "Terverifikasi",
            calculated_at: new Date().toISOString(),
          }));

          const { error: perfError } = await supabase
            .from("performance_records")
            .upsert(perfRows, { onConflict: "no_batch,period_month" });

          if (perfError) {
            console.error("Gagal menyimpan performance record:", perfError.message);
          }
        }
      }

      setSelectedReport(null);
      setRefreshKey((value) => value + 1);
    } catch (updateError) {
      setError(updateError?.message || "Gagal memperbarui status laporan.");
    } finally {
      setActioningId(null);
    }
  };

  return (
    <div className="metis-app">
      <header className="metis-header">
        <div className="metis-brand">
          <a className="logo" href="#!">
            <span className="logo-box">J</span> JIP
          </a>
        </div>

        <div className="metis-actions d-flex align-items-center gap-2">
          <button className="btn btn-primary btn-sm" type="button" onClick={() => setShowAddEmployeeModal(true)}>
            <i className="bi bi-person-plus me-1" /> Tambah Karyawan
          </button>
          <button className="btn btn-outline-secondary btn-sm" type="button" onClick={handleRefresh}>
            <i className="bi bi-arrow-repeat me-2" />
            Refresh
          </button>
          <button className="icon-btn" aria-label="Logout" onClick={handleLogout}>
            <i className="bi bi-box-arrow-right" />
          </button>
        </div>
      </header>

      <main className="metis-main">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
          <div>
            <h1 className="page-title">Dashboard Supervisor JIP</h1>
            <p className="page-sub">Monitoring laporan harian, performance, absensi, dan deadline SPK</p>
          </div>
        </div>

        {employeeSuccessMsg && (
          <div className="alert alert-success" role="alert">
            {employeeSuccessMsg}
          </div>
        )}

        <div className="metis-card mb-4 p-3">
          <div className="row g-3 align-items-end">
            <div className="col-md-3">
              <label className="form-label">Tanggal mulai</label>
              <input
                type="date"
                className="form-control"
                value={filters.startDate}
                onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Tanggal akhir</label>
              <input
                type="date"
                className="form-control"
                value={filters.endDate}
                onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label">Bulan</label>
              <select
                className="form-select"
                value={filters.month}
                onChange={(event) => setFilters((current) => ({ ...current, month: event.target.value }))}
              >
                <option value="">Semua</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((month) => (
                  <option key={month} value={String(month).padStart(2, "0")}>
                    {String(month).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label">Tahun</label>
              <input
                type="number"
                className="form-control"
                value={filters.year}
                onChange={(event) => setFilters((current) => ({ ...current, year: event.target.value }))}
                placeholder="2026"
              />
            </div>
            <div className="col-md-2">
              <label className="form-label">Pencarian</label>
              <input
                type="search"
                className="form-control"
                placeholder="Nama / SPK / segmen"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Jenis pekerjaan</label>
              <select
                className="form-select"
                value={filters.workType}
                onChange={(event) => setFilters((current) => ({ ...current, workType: event.target.value }))}
              >
                <option value="all">Semua</option>
                <option value="UTM">UTM</option>
                <option value="Visual">Visual</option>
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label">Status laporan</label>
              <select
                className="form-select"
                value={filters.status}
                onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
              >
                <option value="all">Semua</option>
                <option value="Menunggu verifikasi">Menunggu verifikasi</option>
                <option value="Terverifikasi">Terverifikasi</option>
                <option value="Ditolak">Ditolak</option>
              </select>
            </div>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="metis-card p-4 text-center">Memuat data dashboard Supervisor...</div>
        ) : (
          <>
            <div className="row g-4 mb-4">
              <div className="col-md-3">
                <div className="metis-card stat-card">
                  <div className="stat-icon">
                    <i className="bi bi-briefcase" />
                  </div>
                  <div>
                    <div className="stat-label">Total SPK</div>
                    <div className="stat-value">{spkSummary.totalSpk}</div>
                  </div>
                </div>
              </div>
              <div className="col-md-3">
                <div className="metis-card stat-card">
                  <div className="stat-icon">
                    <i className="bi bi-diagram-3" />
                  </div>
                  <div>
                    <div className="stat-label">Total segment</div>
                    <div className="stat-value">{spkSummary.totalSegments}</div>
                  </div>
                </div>
              </div>
              <div className="col-md-3">
                <div className="metis-card stat-card">
                  <div className="stat-icon">
                    <i className="bi bi-file-earmark-check" />
                  </div>
                  <div>
                    <div className="stat-label">Laporan lapangan</div>
                    <div className="stat-value">{statusSummary.totalReports}</div>
                  </div>
                </div>
              </div>
              <div className="col-md-3">
                <div className="metis-card stat-card">
                  <div className="stat-icon">
                    <i className="bi bi-people" />
                  </div>
                  <div>
                    <div className="stat-label">Pekerja tercatat</div>
                    <div className="stat-value">{statusSummary.activeWorkers}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="row g-4 mb-4">
              <div className="col-md-3">
                <div className="metis-card p-3">
                  <div className="text-muted">Menunggu verifikasi</div>
                  <h3>{statusSummary.waiting}</h3>
                </div>
              </div>
              <div className="col-md-3">
                <div className="metis-card p-3">
                  <div className="text-muted">Terverifikasi</div>
                  <h3>{statusSummary.verified}</h3>
                </div>
              </div>
              <div className="col-md-3">
                <div className="metis-card p-3">
                  <div className="text-muted">Ditolak</div>
                  <h3>{statusSummary.rejected}</h3>
                </div>
              </div>
              <div className="col-md-3">
                <div className="metis-card p-3">
                  <div className="text-muted">Laporan admin</div>
                  <h3>{statusSummary.admin}</h3>
                </div>
              </div>
            </div>

            <div className="row g-4 mb-4">
              <div className="col-12">
                <div className="metis-card p-3">
                  <div className="card-head mb-3 d-flex justify-content-between align-items-center">
                    <h5>Performance pekerja</h5>
                    <span className="text-muted small">Rata-rata skor dari performance_records</span>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-sm align-middle">
                      <thead>
                        <tr>
                          <th>Pekerja</th>
                          <th>Rata-rata skor</th>
                          <th>Jumlah record</th>
                          <th>Status terakhir</th>
                        </tr>
                      </thead>
                      <tbody>
                        {employeePerformanceSummary.length === 0 ? (
                          <tr>
                            <td colSpan="4" className="text-center text-muted">
                              Belum ada data performance_records yang dapat ditampilkan.
                            </td>
                          </tr>
                        ) : (
                          employeePerformanceSummary.map((row, index) => (
                            <tr key={`${row.employeeKey}-${index}`}>
                              <td>{toDisplayValue(row.employeeName)}</td>
                              <td>{Number(row.averageScore || 0).toFixed(1)}</td>
                              <td>{row.count}</td>
                              <td>{toDisplayValue(row.latestStatus)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            <div className="row g-4 mb-4">
              <div className="col-12 col-xl-8">
                <div className="metis-card h-100 p-3">
                  <div className="card-head mb-3">
                    <h5>Monitoring verifikasi laporan</h5>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-hover align-middle">
                      <thead>
                        <tr>
                          <th>Tanggal</th>
                          <th>Kode tim</th>
                          <th>Area</th>
                          <th>SPK</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reportRows.length === 0 ? (
                          <tr>
                            <td colSpan="6" className="text-center text-muted py-4">
                              Tidak ada laporan sesuai filter aktif.
                            </td>
                          </tr>
                        ) : (
                          reportRows.map((report) => (
                            <tr key={getReportPrimaryKey(report) || JSON.stringify(report)}>
                              <td>{report.report_date || "-"}</td>
                              <td>{toDisplayValue(report.crew_code)}</td>
                              <td>{toDisplayValue(report.area)}</td>
                              <td>{toDisplayValue(report.spk_no)}</td>
                              <td>
                                <span className={`badge ${getStatusBadgeClass(report.status)}`}>
                                  {toDisplayValue(report.status)}
                                </span>
                              </td>
                              <td>
                                <div className="d-flex flex-wrap gap-2">
                                  <button
                                    className="btn btn-sm btn-outline-primary"
                                    type="button"
                                    onClick={() => setSelectedReport(report)}
                                  >
                                    Detail
                                  </button>
                                  <button
                                    className="btn btn-sm btn-success"
                                    type="button"
                                    disabled={actioningId === getReportPrimaryKey(report)}
                                    onClick={() => onReportAction(report, "approve")}
                                  >
                                    Verifikasi
                                  </button>
                                  <button
                                    className="btn btn-sm btn-outline-danger"
                                    type="button"
                                    disabled={actioningId === getReportPrimaryKey(report)}
                                    onClick={() => onReportAction(report, "reject")}
                                  >
                                    Tolak
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="col-12 col-xl-4">
                <div className="metis-card h-100 p-3">
                  <div className="card-head mb-3">
                    <h5>Ringkasan absensi</h5>
                  </div>
                  <ul className="list-group list-group-flush">
                    <li className="list-group-item d-flex justify-content-between align-items-center">
                      Hadir <span className="badge bg-success rounded-pill">{attendanceSummary.Hadir}</span>
                    </li>
                    <li className="list-group-item d-flex justify-content-between align-items-center">
                      Izin <span className="badge bg-info rounded-pill">{attendanceSummary.Izin}</span>
                    </li>
                    <li className="list-group-item d-flex justify-content-between align-items-center">
                      Sakit <span className="badge bg-warning text-dark rounded-pill">{attendanceSummary.Sakit}</span>
                    </li>
                    <li className="list-group-item d-flex justify-content-between align-items-center">
                      Alpha <span className="badge bg-danger rounded-pill">{attendanceSummary.Alpha}</span>
                    </li>
                    <li className="list-group-item d-flex justify-content-between align-items-center">
                      Menunggu Verifikasi{" "}
                      <span className="badge bg-secondary rounded-pill">{attendanceSummary["Menunggu Verifikasi"]}</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="row g-4 mb-4">
              <div className="col-12 col-xl-6">
                <div className="metis-card p-3">
                  <div className="card-head mb-3">
                    <h5>SPK & deadline</h5>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-sm align-middle">
                      <thead>
                        <tr>
                          <th>SPK</th>
                          <th>Open SPK</th>
                          <th>Close SPK</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.spkRecords.length === 0 ? (
                          <tr>
                            <td colSpan="3" className="text-center text-muted">
                              Belum ada data SPK.
                            </td>
                          </tr>
                        ) : (
                          data.spkRecords.map((spk) => (
                            <tr key={spk.spk_number}>
                              <td>{toDisplayValue(spk.spk_number)}</td>
                              <td>{toDisplayValue(spk.open_spk)}</td>
                              <td>{toDisplayValue(spk.close_spk)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="col-12 col-xl-6">
                <div className="metis-card p-3">
                  <div className="card-head mb-3">
                    <h5>Performance records</h5>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-sm align-middle">
                      <thead>
                        <tr>
                          <th>Pekerja</th>
                          <th>Periode</th>
                          <th>Skor</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {performanceRows.length === 0 ? (
                          <tr>
                            <td colSpan="4" className="text-center text-muted">
                              Belum ada data performance_records.
                            </td>
                          </tr>
                        ) : (
                          performanceRows.map((row, i) => (
                            <tr key={i}>
                              <td>{toDisplayValue(row.employee)}</td>
                              <td>{toDisplayValue(row.period)}</td>
                              <td>{toDisplayValue(row.score)}</td>
                              <td>{toDisplayValue(row.status)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Modal Detail Laporan */}
      {selectedReport && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Detail Laporan Lapangan</h5>
                <button type="button" className="btn-close" onClick={() => setSelectedReport(null)}></button>
              </div>
              <div className="modal-body">
                <p>
                  <strong>Tanggal:</strong> {selectedReport.report_date}
                </p>
                <p>
                  <strong>Kode Tim:</strong> {selectedReport.crew_code}
                </p>
                <p>
                  <strong>Area:</strong> {selectedReport.area}
                </p>
                <p>
                  <strong>SPK:</strong> {selectedReport.spk_no}
                </p>
                <p>
                  <strong>Jenis Pekerjaan:</strong> {selectedReport.work_type}
                </p>
                <p>
                  <strong>Status:</strong> {selectedReport.status}
                </p>
                <p>
                  <strong>Catatan:</strong> {selectedReport.notes || "-"}
                </p>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedReport(null)}>
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Karyawan Terpisah */}
      {showAddEmployeeModal && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
          <div className="modal-dialog">
            <div className="modal-content border-0 bg-transparent">
              <TambahKaryawan
                onSuccess={() => {
                  setEmployeeSuccessMsg("Karyawan baru beserta password berhasil ditambahkan ke database!");
                  setShowAddEmployeeModal(false);
                  setRefreshKey((value) => value + 1);
                }}
                onCancel={() => setShowAddEmployeeModal(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardSPV;