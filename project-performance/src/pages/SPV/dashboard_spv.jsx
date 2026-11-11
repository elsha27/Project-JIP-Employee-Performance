<<<<<<< HEAD
﻿
import { useEffect, useMemo, useState } from "react";
import "/public/assets/css/main.css";
import "/public/assets/DashboardAdmin.css";
=======
﻿import { useEffect, useMemo, useState } from "react";
>>>>>>> e461425 (logika performance 11/11/2026)
import { useNavigate } from "react-router-dom";
import Header from "../../components/header";
import Footer from "../../components/footer";
import { supabase } from "../../lib/supabase";
import "../../../public/assets/css/main.css";
import SpvDashboardView from "./SpvDashboardView";
import SpvDailyPanel from "./SpvDailyPanel";
import SpvSpkSegment from "./SpvSpkSegment";
import SpvKaryawan from "./SpvKaryawan";

<<<<<<< HEAD
const defaultRange = () => {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 29);

  const formatDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  return {
    startDate: formatDate(start),
    endDate: formatDate(today),
  };
};

const toDisplayValue = (value) => {
  if (value === null || value === undefined || value === "") return "-";
  return String(value);
};

const safeNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
=======
const MENU = [
  { key: "dashboard", label: "Dashboard", icon: "bi-speedometer2" },
  { key: "daily", label: "Daftar Daily", icon: "bi-journal-text" },
  { key: "spk", label: "Daftar SPK & Segment", icon: "bi-diagram-3" },
  { key: "karyawan", label: "Daftar Data Karyawan", icon: "bi-people" },
];

const initialMenu = () => {
  const hash = window.location.hash.replace("#", "");
  return MENU.some((m) => m.key === hash) ? hash : "dashboard";
>>>>>>> e461425 (logika performance 11/11/2026)
};

const getReportPrimaryKey = (report) =>
  report?.id ??
  report?.report_id ??
  report?.field_report_id ??
  report?.daily_report_id ??
  null;

const getEmployeePerformanceKey = (record) =>
  String(
    record?.no_batch ??
      record?.employee_no_batch ??
      record?.employee_name ??
      record?.employee_id ??
      record?.id ??
      ""
  ).trim();

const getPerformanceScore = (record) =>
  safeNumber(
    record?.final_score ??
      record?.total_score ??
      record?.score ??
      record?.nilai_akhir ??
      0
  );

const parseSegmentPayload = (value) => {
  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
};

const normalize = (value) =>
  String(value ?? "").trim().toLowerCase();

const isCompletedStatus = (status) =>
  ["finish", "finished", "selesai", "completed", "complete"].includes(
    normalize(status)
  );

<<<<<<< HEAD
const getStatusBadgeClass = (status) => {
  const normalized = normalize(status);

  if (normalized === "terverifikasi") return "bg-success";
  if (normalized === "ditolak") return "bg-danger";

  if (
    normalized === "menunggu verifikasi" ||
    normalized === "menunggu_verifikasi"
  ) {
    return "bg-warning text-dark";
  }

  return "bg-secondary";
};

const getSpkStatus = (progress, totalSegments) => {
  if (totalSegments === 0) return "Belum Ada Segmen";
  if (progress >= 100) return "Selesai";
  if (progress > 0) return "Dalam Proses";
  return "Belum Dimulai";
};

const getSpkBadgeClass = (status) => {
  if (status === "Selesai") return "bg-success";
  if (status === "Dalam Proses") return "bg-primary";
  if (status === "Belum Dimulai") return "bg-secondary";
  return "bg-warning text-dark";
};

function DashboardSPV() {
  const navigate = useNavigate();

  const initialRange = defaultRange();

  const [filters, setFilters] = useState({
    startDate: initialRange.startDate,
    endDate: initialRange.endDate,
    month: "",
    year: "",
    workType: "all",
    status: "all",
    search: "",
  });

=======
function DashboardSPV() {
  const navigate = useNavigate();
  const [menu, setMenu] = useState(initialMenu);
>>>>>>> e461425 (logika performance 11/11/2026)
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [actioningId, setActioningId] = useState(null);

<<<<<<< HEAD
  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
  const [employeeSuccessMsg, setEmployeeSuccessMsg] = useState("");

  const [data, setData] = useState({
    fieldReports: [],
    adminReports: [],
    crewLinks: [],
    reportSegments: [],
=======
  const [data, setData] = useState({
    fieldReports: [],
    adminReports: [],
>>>>>>> e461425 (logika performance 11/11/2026)
    employees: [],
    spkRecords: [],
    segments: [],
  });

  // =========================================================
  // LOAD DATA SUPABASE
  // =========================================================

  useEffect(() => {
    let active = true;

<<<<<<< HEAD
    const loadDashboard = async () => {
      setLoading(true);
      setError("");
      setSuccessMessage("");

      try {
        const results = await Promise.all([
          supabase
            .from("field_daily_reports")
            .select("*")
            .order("report_date", { ascending: false }),

          supabase
            .from("daily_report_admin")
            .select("*")
            .order("report_date", { ascending: false }),

          supabase.from("daily_report_crew").select("*"),

          supabase.from("daily_report_segments").select("*"),

          supabase
            .from("employees")
            .select("*")
            .order("employee_name", { ascending: true }),

          supabase
            .from("attendance")
            .select("*")
            .order("attendance_date", { ascending: false }),

          supabase
            .from("spk")
            .select("*")
            .order("spk_number", { ascending: true }),

          supabase
            .from("segments")
            .select("*")
            .order("work_order", { ascending: true }),

          supabase.from("performance_rules").select("*"),

          supabase.from("performance_records").select("*"),
        ]);

        const [
          fieldReportsRes,
          adminRes,
          crewRes,
          reportSegmentsRes,
          employeesRes,
          attendanceRes,
          spkRes,
          segmentsRes,
          rulesRes,
          recordsRes,
        ] = results;

        const responseErrors = [
          fieldReportsRes,
          adminRes,
          crewRes,
          reportSegmentsRes,
          employeesRes,
          attendanceRes,
          spkRes,
          segmentsRes,
          rulesRes,
          recordsRes,
        ];

        const failedRequest = responseErrors.find((result) => result.error);

        if (failedRequest?.error) {
          throw failedRequest.error;
        }

        if (!active) return;

        setData({
          fieldReports: fieldReportsRes.data ?? [],
          adminReports: adminRes.data ?? [],
          crewLinks: crewRes.data ?? [],
          reportSegments: reportSegmentsRes.data ?? [],
          employees: employeesRes.data ?? [],
          attendance: attendanceRes.data ?? [],
          spkRecords: spkRes.data ?? [],
          segments: segmentsRes.data ?? [],
          performanceRules: rulesRes.data ?? [],
          performanceRecords: recordsRes.data ?? [],
        });
      } catch (fetchError) {
        if (active) {
          setError(
            fetchError?.message ??
              "Gagal memuat data dashboard Supervisor."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
=======
    const load = async () => {
      // loading penuh hanya saat pertama kali; refresh berjalan di latar belakang
      const [field, admin, emp, spk, seg] = await Promise.all([
        supabase
          .from("field_daily_reports")
          .select("*")
          .order("report_date", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("daily_report_admin")
          .select("*")
          .order("report_date", { ascending: false })
          .order("created_at", { ascending: false }),
        // password sengaja tidak diambil
        supabase
          .from("employees")
          .select("no_batch, created_at, employee_name, employee_position, user_id, email, admin_batch, drafter_batch, is_active")
          .order("employee_name", { ascending: true }),
        supabase.from("spk").select("*").order("spk_number", { ascending: true }),
        supabase.from("segments").select("*").order("work_order", { ascending: true }),
      ]);

      if (!active) return;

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
>>>>>>> e461425 (logika performance 11/11/2026)
    };

    loadDashboard();

    return () => {
      active = false;
    };
  }, [refreshKey]);

<<<<<<< HEAD
  // =========================================================
  // DATA PEKERJA
  // =========================================================

  const employeeMap = useMemo(() => {
    const result = {};

    data.employees.forEach((employee) => {
      result[String(employee.no_batch ?? "").trim()] = {
        name: employee.employee_name ?? "-",
        position: employee.employee_position ?? "-",
      };
    });

    return result;
  }, [data.employees]);

  // =========================================================
  // RELASI LAPORAN DENGAN ANGGOTA TIM
  // =========================================================

  const reportCrewMap = useMemo(() => {
    const result = {};

    data.crewLinks.forEach((link) => {
      const reportId = getReportPrimaryKey(link);

      if (!reportId) return;

      if (!result[reportId]) result[reportId] = [];

      result[reportId].push(link);
    });

    return result;
  }, [data.crewLinks]);

  // =========================================================
  // RELASI LAPORAN DENGAN DETAIL SEGMEN
  // =========================================================

  const reportSegmentsMap = useMemo(() => {
    const result = {};

    data.reportSegments.forEach((segment) => {
      const reportId = segment.report_id;

      if (!reportId) return;

      if (!result[reportId]) result[reportId] = [];

      result[reportId].push(segment);
    });

    return result;
  }, [data.reportSegments]);

  // =========================================================
  // FILTER LAPORAN
  // =========================================================

  const filteredReports = useMemo(() => {
    const search = filters.search.trim().toLowerCase();

    return data.fieldReports.filter((report) => {
      const reportDate = String(report.report_date ?? "");

      const dateMatch =
        (!filters.startDate || reportDate >= filters.startDate) &&
        (!filters.endDate || reportDate <= filters.endDate);

      const monthMatch =
        !filters.month ||
        reportDate.slice(5, 7) === filters.month;

      const yearMatch =
        !filters.year ||
        reportDate.slice(0, 4) === filters.year;

      const workTypeMatch =
        filters.workType === "all" ||
        normalize(report.work_type) === normalize(filters.workType);

      const statusMatch =
        filters.status === "all" ||
        normalize(report.status) === normalize(filters.status);

      const searchable = [
        report.crew_code,
        report.crew_lead_name,
        report.pmcow,
        report.spk_no,
        report.area,
        report.work_order,
        report.permit_no,
        report.crew_names,
      ]
        .join(" ")
        .toLowerCase();

      return (
        dateMatch &&
        monthMatch &&
        yearMatch &&
        workTypeMatch &&
        statusMatch &&
        (!search || searchable.includes(search))
      );
    });
  }, [data.fieldReports, filters]);

  const filteredAdminReports = useMemo(() => {
    const search = filters.search.trim().toLowerCase();

    return data.adminReports.filter((report) => {
      const reportDate = String(report.report_date ?? "");

      const dateMatch =
        (!filters.startDate || reportDate >= filters.startDate) &&
        (!filters.endDate || reportDate <= filters.endDate);

      const searchable = [
        report.no_batch,
        report.spk_number,
        report.other_activities,
        report.notes_report,
      ]
        .join(" ")
        .toLowerCase();

      return dateMatch && (!search || searchable.includes(search));
    });
  }, [data.adminReports, filters]);

  // =========================================================
  // RINGKASAN LAPORAN
  // =========================================================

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
      const status = normalize(report.status);

      if (status === "menunggu verifikasi") summary.waiting += 1;
      if (status === "terverifikasi") summary.verified += 1;
      if (status === "ditolak") summary.rejected += 1;
    });

    const uniqueWorkers = new Set();

    filteredReports.forEach((report) => {
      const reportId = getReportPrimaryKey(report);
      const members = reportCrewMap[reportId] ?? [];

      members.forEach((member) => {
        if (member.no_batch) {
          uniqueWorkers.add(String(member.no_batch).trim());
        }
      });
    });

    summary.activeWorkers = uniqueWorkers.size;

    return summary;
  }, [filteredReports, filteredAdminReports, reportCrewMap]);

  // =========================================================
  // PROGRESS SPK
  //
  // Sumber jumlah seluruh segmen:
  // tabel segments.
  //
  // Segmen dianggap selesai jika:
  // 1. Status master segments sudah selesai; ATAU
  // 2. Ada laporan TERverifikasi dengan detail segmen Finish.
  //
  // Cocokkan nomor segmen dengan segment_code/no_segment.
  // =========================================================

  const spkProgressRows = useMemo(() => {
    return data.spkRecords.map((spk) => {
      const spkNumber = String(spk.spk_number ?? "").trim();

      const masterSegments = data.segments.filter(
        (segment) =>
          String(segment.spk_number ?? "").trim() === spkNumber
      );

      const completedSegmentKeys = new Set();

      // Segmen yang status master-nya sudah selesai.
      masterSegments.forEach((segment) => {
        if (isCompletedStatus(segment.status)) {
          const key = String(
            segment.no_segment ??
              segment.work_order ??
              ""
          ).trim();

          if (key) completedSegmentKeys.add(key);
        }
      });

      // Segmen dari laporan lapangan yang sudah disetujui.
      data.fieldReports
        .filter(
          (report) =>
            normalize(report.status) === "terverifikasi" &&
            String(report.spk_no ?? "").trim() === spkNumber
        )
        .forEach((report) => {
          const reportId = getReportPrimaryKey(report);
          const details = reportSegmentsMap[reportId] ?? [];

          details.forEach((detail) => {
            if (!isCompletedStatus(detail.status)) return;

            const code = String(detail.segment_code ?? "").trim();

            if (!code) return;

            // Hanya hitung segmen yang cocok dengan SPK ini.
            const matchedMaster = masterSegments.find((segment) => {
              const noSegment = String(
                segment.no_segment ?? ""
              ).trim();

              const workOrder = String(
                segment.work_order ?? ""
              ).trim();

              return (
                noSegment === code ||
                workOrder === code
              );
            });

            if (matchedMaster) {
              completedSegmentKeys.add(
                String(
                  matchedMaster.no_segment ??
                    matchedMaster.work_order
                ).trim()
              );
            }
          });
        });

      const totalSegments = masterSegments.length;

      const completedSegments = Math.min(
        completedSegmentKeys.size,
        totalSegments
      );

      const progress =
        totalSegments > 0
          ? Math.round((completedSegments / totalSegments) * 100)
          : 0;

      const statusLabel = getSpkStatus(progress, totalSegments);

      return {
        ...spk,
        totalSegments,
        completedSegments,
        progress,
        statusLabel,
      };
    });
  }, [
    data.spkRecords,
    data.segments,
    data.fieldReports,
    reportSegmentsMap,
  ]);

  const spkSummary = useMemo(() => {
    const totalSpk = data.spkRecords.length;
    const totalSegments = data.segments.length;

    const completedSpk = spkProgressRows.filter(
      (spk) => spk.statusLabel === "Selesai"
    ).length;

    const inProgressSpk = spkProgressRows.filter(
      (spk) => spk.statusLabel === "Dalam Proses"
    ).length;

    return {
      totalSpk,
      totalSegments,
      completedSpk,
      inProgressSpk,
    };
  }, [data.spkRecords, data.segments, spkProgressRows]);

  // =========================================================
  // RINGKASAN ABSENSI
  // =========================================================

  const attendanceSummary = useMemo(() => {
    const summary = {
      Hadir: 0,
      Izin: 0,
      Sakit: 0,
      Alpha: 0,
      "Menunggu Verifikasi": 0,
    };

    data.attendance.forEach((item) => {
      const status = String(item.status ?? "").trim();

      if (Object.prototype.hasOwnProperty.call(summary, status)) {
        summary[status] += 1;
      }
    });

    return summary;
  }, [data.attendance]);

  // =========================================================
  // PERFORMANCE PEKERJA
  //
  // Hanya record terverifikasi yang ditampilkan.
  // =========================================================

  const verifiedPerformanceRecords = useMemo(
    () =>
      data.performanceRecords.filter(
        (record) =>
          normalize(record.status) === "terverifikasi"
      ),
    [data.performanceRecords]
  );

  const employeePerformanceSummary = useMemo(() => {
    const summaryMap = {};

    verifiedPerformanceRecords.forEach((record) => {
      const employeeKey = getEmployeePerformanceKey(record);

      if (!employeeKey) return;

      const existing = summaryMap[employeeKey] ?? {
        employeeKey,
        employeeName:
          employeeMap[employeeKey]?.name ??
          record.employee_name ??
          employeeKey,
        totalScore: 0,
        count: 0,
      };

      existing.totalScore += getPerformanceScore(record);
      existing.count += 1;

      summaryMap[employeeKey] = existing;
    });

    return Object.values(summaryMap)
      .map((item) => ({
        ...item,
        averageScore:
          item.count > 0 ? item.totalScore / item.count : 0,
        employeeName:
          employeeMap[item.employeeKey]?.name ??
          item.employeeName,
      }))
      .sort((a, b) => b.averageScore - a.averageScore)
      .slice(0, 8);
  }, [verifiedPerformanceRecords, employeeMap]);

  const performanceRows = useMemo(() => {
    return verifiedPerformanceRecords
      .slice()
      .sort((a, b) =>
        String(b.period_month ?? "").localeCompare(
          String(a.period_month ?? "")
        )
      )
      .slice(0, 8)
      .map((record) => {
        const key = String(record.no_batch ?? "").trim();

        return {
          employee:
            employeeMap[key]?.name ??
            record.employee_name ??
            key ??
            "-",
          period:
            record.period_month ??
            record.month ??
            record.period ??
            "-",
          score: getPerformanceScore(record),
          status: record.status ?? "-",
        };
      });
  }, [verifiedPerformanceRecords, employeeMap]);

  // =========================================================
  // BARIS LAPORAN
  // =========================================================

  const reportRows = useMemo(() => {
    return filteredReports.map((report) => {
      const reportId = getReportPrimaryKey(report);
      const crew = reportCrewMap[reportId] ?? [];
      const details = reportSegmentsMap[reportId] ?? [];

      const crewNames = crew.map((member) => {
        const key = String(member.no_batch ?? "").trim();

        return employeeMap[key]?.name ?? key ?? "-";
      });

      return {
        ...report,
        crewNames,
        reportSegments: details,
        segmentCount:
          details.length || parseSegmentPayload(report.segments).length,
        totalJoints: safeNumber(report.total_joints),
        totalLength: safeNumber(report.total_length),
      };
    });
  }, [
    filteredReports,
    reportCrewMap,
    reportSegmentsMap,
    employeeMap,
  ]);

  // =========================================================
  // LOGOUT / REFRESH
  // =========================================================

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };

  const handleRefresh = () => {
    setRefreshKey((value) => value + 1);
  };

  // =========================================================
  // VERIFIKASI LAPORAN
  // =========================================================

=======
  const refresh = () => setRefreshKey((v) => v + 1);

  const employeeMap = useMemo(
    () =>
      Object.fromEntries(
        data.employees.map((e) => [
          String(e.no_batch ?? ""),
          { name: e.employee_name ?? "-", position: e.employee_position ?? "-" },
        ]),
      ),
    [data.employees],
  );

  /* ---------- verifikasi / tolak laporan lapangan  ---------- */
>>>>>>> e461425 (logika performance 11/11/2026)
  const onReportAction = async (report, action) => {
    const reportId = getReportPrimaryKey(report);

    if (!reportId) {
      setError("ID laporan tidak valid.");
      return;
    }

    if (action === "approve" && normalize(report.status) === "terverifikasi") {
      setError("Laporan ini sudah terverifikasi.");
      return;
    }

    const confirmMessages = {
      approve:
        "Setujui laporan ini? Performance pekerja akan diproses.",
      reject: "Yakin ingin menolak laporan ini?",
      revision: "Kembalikan laporan ini untuk diperiksa kembali?",
    };
<<<<<<< HEAD

    if (!confirmMessages[action]) return;

    if (!window.confirm(confirmMessages[action])) return;

    setError("");
    setSuccessMessage("");
    setActioningId(reportId);
=======
    const nextAction = actionMap[action];
    if (!nextAction) return;

    const confirmMessage =
      action === "approve"
        ? "Yakin ingin memverifikasi laporan ini?"
        : action === "reject"
          ? "Yakin ingin menolak laporan ini?"
          : "Yakin ingin mengembalikan laporan ini untuk revisi?";
    if (!window.confirm(confirmMessage)) return;
>>>>>>> e461425 (logika performance 11/11/2026)

    try {
<<<<<<< HEAD
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        throw new Error("Sesi supervisor berakhir. Silakan login ulang.");
      }

      const actionMap = {
        approve: {
          status: "Terverifikasi",
          verified_by: user.id,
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

      const updatePayload = actionMap[action];

      // Update laporan dan pastikan database mengembalikan barisnya.
      const { data: updatedRows, error: updateError } = await supabase
        .from("field_daily_reports")
        .update(updatePayload)
        .eq("id", reportId)
        .select("id");

      if (updateError) throw updateError;

      if (!updatedRows || updatedRows.length === 0) {
        throw new Error(
          "Status laporan tidak berubah. Periksa izin UPDATE pada kebijakan RLS Supabase."
        );
      }

      // Jika laporan bukan persetujuan, tidak ada performance baru.
      if (action !== "approve") {
        setSuccessMessage(
          action === "reject"
            ? "Laporan berhasil ditolak."
            : "Laporan berhasil dikembalikan untuk revisi."
        );

        setSelectedReport(null);
        setRefreshKey((value) => value + 1);
        return;
      }

      // Ambil anggota tim laporan.
      const members = reportCrewMap[reportId] ?? [];

      const uniqueNoBatches = [
        ...new Set(
          members
            .map((member) => String(member.no_batch ?? "").trim())
            .filter(Boolean)
        ),
      ];

      if (uniqueNoBatches.length === 0) {
        setSuccessMessage(
          "Laporan berhasil diverifikasi. Performance belum dibuat karena anggota tim tidak ditemukan."
        );

        setSelectedReport(null);
        setRefreshKey((value) => value + 1);
        return;
      }

      // Ambil aturan berdasarkan jenis pekerjaan.
      const workType = report.work_type || "UTM";

      const rule = data.performanceRules.find(
        (item) => normalize(item.work_type) === normalize(workType)
      );

      if (!rule) {
        setSuccessMessage(
          "Laporan berhasil diverifikasi, tetapi aturan performance untuk jenis pekerjaan ini belum tersedia."
        );

        setSelectedReport(null);
        setRefreshKey((value) => value + 1);
        return;
      }

      const target = safeNumber(rule.daily_target);

      if (target <= 0) {
        setSuccessMessage(
          "Laporan berhasil diverifikasi, tetapi target performance belum valid."
        );

        setSelectedReport(null);
        setRefreshKey((value) => value + 1);
        return;
      }

      const reportDate = String(
        report.report_date ?? new Date().toISOString().slice(0, 10)
      );

      const periodMonth = reportDate.slice(0, 7);

      const actualTotal =
        safeNumber(report.total_length) ||
        safeNumber(report.total_joints);

      const productivityScore = Math.min(
        100,
        Math.round((actualTotal / target) * 100)
      );

      // Nilai kualitas, ketepatan waktu, dan absensi sementara
      // memakai nilai default. Sesuaikan dengan aturan penilaian
      // aktual jika datanya sudah tersedia.
      const qualityScore = 90;
      const timelinessScore = 100;
      const attendanceScore = 100;

      const finalScore = Number(
        (
          productivityScore *
            safeNumber(rule.weight_productivity) +
          qualityScore * safeNumber(rule.weight_quality) +
          timelinessScore * safeNumber(rule.weight_timeliness) +
          attendanceScore * safeNumber(rule.weight_attendance)
        ).toFixed(2)
      );

      const perfRows = uniqueNoBatches.map((noBatch) => ({
        no_batch: noBatch,
        period_month: periodMonth,
        productivity_score: productivityScore,
        quality_score: qualityScore,
        timeliness_score: timelinessScore,
        attendance_score: attendanceScore,
        final_score: finalScore,
        status: "Terverifikasi",
        calculated_at: new Date().toISOString(),
      }));

      // Memerlukan unique constraint pada no_batch + period_month
      // jika menggunakan onConflict berikut.
      const { error: perfError } = await supabase
        .from("performance_records")
        .upsert(perfRows, {
          onConflict: "no_batch,period_month",
        });

      if (perfError) {
        throw new Error(
          `Laporan telah terverifikasi, tetapi penyimpanan performance gagal: ${perfError.message}`
        );
      }

      setSuccessMessage(
        "Laporan berhasil diverifikasi dan performance pekerja berhasil diperbarui."
      );

      setSelectedReport(null);
      setRefreshKey((value) => value + 1);
    } catch (actionError) {
      setError(
        actionError?.message ??
          "Terjadi kesalahan saat memproses verifikasi laporan."
      );

      // Refresh karena status laporan mungkin sudah berubah
      // sebelum penyimpanan performance gagal.
      setRefreshKey((value) => value + 1);
=======
      const { error: updateError } = await supabase
        .from("field_daily_reports")
        .update(nextAction)
        .eq("id", reportKey);
      if (updateError) throw updateError;

      refresh();
    } catch (err) {
      setError(err?.message || "Gagal memperbarui status laporan.");
>>>>>>> e461425 (logika performance 11/11/2026)
    } finally {
      setActioningId(null);
    }
  };

<<<<<<< HEAD
  // =========================================================
  // TAMPILAN
  // =========================================================
=======
  const changeMenu = (key) => {
    setMenu(key);
    window.history.replaceState(null, "", `#${key}`);
    window.scrollTo({ top: 0 });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };
>>>>>>> e461425 (logika performance 11/11/2026)

  return (
    <div className="appointment-page df-page sp-page">
      <Header />

      <main className="main">
        <div className="page-title"></div>
        <p></p>

        <div className="sp-shell">
          {/* ===== SIDEBAR ===== */}
          <aside className="sp-sidebar">
            <nav>
              {MENU.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className={menu === m.key ? "sp-nav-item active" : "sp-nav-item"}
                  onClick={() => changeMenu(m.key)}
                >
                  <i className={`bi ${m.icon}`} />
                  <span>{m.label}</span>
                </button>
              ))}
            </nav>

            <div className="sp-nav-label">AKUN</div>
            <button type="button" className="sp-nav-item" onClick={handleLogout}>
              <i className="bi bi-box-arrow-right" />
              <span>Logout</span>
            </button>
          </aside>

          {/* ===== KONTEN ===== */}
          <section className="sp-content">
            {error && <div className="sp-alert sp-alert-error">{error}</div>}

            {loading ? (
              <div className="sp-card sp-loading">Memuat data...</div>
            ) : (
              <>
                {menu === "dashboard" && (
                  <SpvDashboardView
                    fieldReports={data.fieldReports}
                    adminReports={data.adminReports}
                    employees={data.employees}
                    employeeMap={employeeMap}
                    updatedAt={updatedAt}
                    onRefresh={refresh}
                  />
                )}

                {menu === "daily" && (
                  <SpvDailyPanel
                    adminRows={data.adminReports}
                    fieldRows={data.fieldReports}
                    employees={data.employees}
                    onAction={onReportAction}
                    actioningId={actioningId}
                  />
                )}

                {menu === "spk" && (
                  <SpvSpkSegment
                    spkRecords={data.spkRecords}
                    segments={data.segments}
                    onChanged={refresh}
                  />
                )}

                {menu === "karyawan" && (
                  <SpvKaryawan employees={data.employees} onChanged={refresh} />
                )}
              </>
            )}
          </section>
        </div>
<<<<<<< HEAD

        <div className="metis-actions d-flex align-items-center gap-2">
          <button
            className="btn btn-primary btn-sm"
            type="button"
            onClick={() => setShowAddEmployeeModal(true)}
          >
            <i className="bi bi-person-plus me-1" />
            Tambah Karyawan
          </button>

          <button
            className="btn btn-outline-secondary btn-sm"
            type="button"
            onClick={handleRefresh}
            disabled={loading}
          >
            <i className="bi bi-arrow-repeat me-1" />
            Refresh
          </button>

          <button
            className="icon-btn"
            type="button"
            aria-label="Logout"
            onClick={handleLogout}
          >
            <i className="bi bi-box-arrow-right" />
          </button>
        </div>
      </header>

      <main className="metis-main">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
          <div>
            <h1 className="page-title">Dashboard Supervisor JIP</h1>
            <p className="page-sub">
              Monitoring laporan harian, performance pekerja,
              absensi, dan progress SPK.
            </p>
          </div>
        </div>

        {employeeSuccessMsg && (
          <div className="alert alert-success" role="alert">
            {employeeSuccessMsg}
          </div>
        )}

        {successMessage && (
          <div className="alert alert-success" role="status">
            {successMessage}
          </div>
        )}

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        {/* FILTER */}
        <section className="metis-card mb-4 p-3">
          <div className="row g-3 align-items-end">
            <div className="col-md-3">
              <label className="form-label">Tanggal mulai</label>
              <input
                type="date"
                className="form-control"
                value={filters.startDate}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    startDate: event.target.value,
                  }))
                }
              />
            </div>

            <div className="col-md-3">
              <label className="form-label">Tanggal akhir</label>
              <input
                type="date"
                className="form-control"
                value={filters.endDate}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    endDate: event.target.value,
                  }))
                }
              />
            </div>

            <div className="col-md-2">
              <label className="form-label">Bulan</label>
              <select
                className="form-select"
                value={filters.month}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    month: event.target.value,
                  }))
                }
              >
                <option value="">Semua</option>
                {Array.from({ length: 12 }, (_, index) => index + 1).map(
                  (month) => (
                    <option
                      key={month}
                      value={String(month).padStart(2, "0")}
                    >
                      {String(month).padStart(2, "0")}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="col-md-2">
              <label className="form-label">Tahun</label>
              <input
                type="number"
                className="form-control"
                value={filters.year}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    year: event.target.value,
                  }))
                }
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
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    search: event.target.value,
                  }))
                }
              />
            </div>

            <div className="col-md-3">
              <label className="form-label">Jenis pekerjaan</label>
              <select
                className="form-select"
                value={filters.workType}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    workType: event.target.value,
                  }))
                }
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
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
              >
                <option value="all">Semua</option>
                <option value="Menunggu verifikasi">
                  Menunggu verifikasi
                </option>
                <option value="Terverifikasi">Terverifikasi</option>
                <option value="Ditolak">Ditolak</option>
              </select>
            </div>

            <div className="col-md-3 d-flex align-items-end">
              <button
                type="button"
                className="btn btn-outline-secondary w-100"
                onClick={() =>
                  setFilters({
                    startDate: "",
                    endDate: "",
                    month: "",
                    year: "",
                    workType: "all",
                    status: "all",
                    search: "",
                  })
                }
              >
                Reset Filter
              </button>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="metis-card p-4 text-center">
            <div className="spinner-border spinner-border-sm me-2" />
            Memuat data dashboard Supervisor...
          </div>
        ) : (
          <>
            {/* STATISTIK UTAMA */}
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
                    <div className="stat-label">Total Segmen</div>
                    <div className="stat-value">
                      {spkSummary.totalSegments}
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-md-3">
                <div className="metis-card stat-card">
                  <div className="stat-icon">
                    <i className="bi bi-check-circle" />
                  </div>
                  <div>
                    <div className="stat-label">SPK Selesai</div>
                    <div className="stat-value">
                      {spkSummary.completedSpk}
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-md-3">
                <div className="metis-card stat-card">
                  <div className="stat-icon">
                    <i className="bi bi-people" />
                  </div>
                  <div>
                    <div className="stat-label">Pekerja Tercatat</div>
                    <div className="stat-value">
                      {statusSummary.activeWorkers}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RINGKASAN STATUS */}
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

            {/* PROGRESS SPK */}
            <section className="metis-card p-3 mb-4">
              <div className="card-head mb-3">
                <h5>Progress dan Penyelesaian SPK</h5>
                <p className="text-muted small mb-0">
                  Progress dihitung dari jumlah segmen selesai dibandingkan
                  seluruh segmen yang terdaftar pada SPK.
                </p>
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr>
                      <th>Nomor SPK</th>
                      <th>Open SPK</th>
                      <th>Close SPK</th>
                      <th>Segmen Selesai</th>
                      <th style={{ minWidth: "170px" }}>Progress</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {spkProgressRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan="6"
                          className="text-center text-muted py-4"
                        >
                          Belum ada data SPK.
                        </td>
                      </tr>
                    ) : (
                      spkProgressRows.map((spk) => (
                        <tr key={spk.spk_number}>
                          <td className="fw-semibold">
                            {toDisplayValue(spk.spk_number)}
                          </td>
                          <td>{toDisplayValue(spk.open_spk)}</td>
                          <td>{toDisplayValue(spk.close_spk)}</td>
                          <td>
                            {spk.completedSegments} / {spk.totalSegments}
                          </td>
                          <td>
                            <div className="d-flex justify-content-between mb-1">
                              <small>Progress</small>
                              <small className="fw-semibold">
                                {spk.progress}%
                              </small>
                            </div>

                            <div
                              className="progress"
                              style={{ height: "8px" }}
                            >
                              <div
                                className={`progress-bar ${
                                  spk.progress === 100
                                    ? "bg-success"
                                    : "bg-primary"
                                }`}
                                role="progressbar"
                                style={{ width: `${spk.progress}%` }}
                                aria-valuenow={spk.progress}
                                aria-valuemin="0"
                                aria-valuemax="100"
                              />
                            </div>
                          </td>
                          <td>
                            <span
                              className={`badge ${getSpkBadgeClass(
                                spk.statusLabel
                              )}`}
                            >
                              {spk.statusLabel}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* PERFORMANCE PEKERJA */}
            <section className="metis-card p-3 mb-4">
              <div className="card-head mb-3">
                <h5>Performance Pekerja</h5>
                <p className="text-muted small mb-0">
                  Hanya record performance berstatus Terverifikasi yang
                  ditampilkan.
                </p>
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr>
                      <th>Pekerja</th>
                      <th>Rata-rata skor</th>
                      <th>Jumlah record</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {employeePerformanceSummary.length === 0 ? (
                      <tr>
                        <td
                          colSpan="4"
                          className="text-center text-muted py-4"
                        >
                          Belum ada performance pekerja yang terverifikasi.
                        </td>
                      </tr>
                    ) : (
                      employeePerformanceSummary.map((row) => (
                        <tr key={row.employeeKey}>
                          <td>{toDisplayValue(row.employeeName)}</td>
                          <td>
                            <span className="fw-semibold">
                              {row.averageScore.toFixed(2)}
                            </span>
                            <span className="text-muted"> / 100</span>
                          </td>
                          <td>{row.count}</td>
                          <td>
                            <span className="badge bg-success">
                              Terverifikasi
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="row g-4 mb-4">
              {/* MONITORING LAPORAN */}
              <div className="col-12 col-xl-8">
                <section className="metis-card p-3 h-100">
                  <div className="card-head mb-3">
                    <h5>Monitoring Verifikasi Laporan</h5>
                  </div>

                  <div className="table-responsive">
                    <table className="table table-hover align-middle">
                      <thead>
                        <tr>
                          <th>Tanggal</th>
                          <th>Kode Tim</th>
                          <th>Area</th>
                          <th>SPK</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {reportRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan="6"
                              className="text-center text-muted py-4"
                            >
                              Tidak ada laporan sesuai filter.
                            </td>
                          </tr>
                        ) : (
                          reportRows.map((report) => {
                            const reportId = getReportPrimaryKey(report);
                            const alreadyVerified =
                              normalize(report.status) === "terverifikasi";

                            return (
                              <tr key={reportId}>
                                <td>{toDisplayValue(report.report_date)}</td>
                                <td>{toDisplayValue(report.crew_code)}</td>
                                <td>{toDisplayValue(report.area)}</td>
                                <td>{toDisplayValue(report.spk_no)}</td>
                                <td>
                                  <span
                                    className={`badge ${getStatusBadgeClass(
                                      report.status
                                    )}`}
                                  >
                                    {toDisplayValue(report.status)}
                                  </span>
                                </td>
                                <td>
                                  <div className="d-flex flex-wrap gap-2">
                                    <button
                                      className="btn btn-sm btn-outline-primary"
                                      type="button"
                                      onClick={() =>
                                        setSelectedReport(report)
                                      }
                                    >
                                      Detail
                                    </button>

                                    <button
                                      className="btn btn-sm btn-success"
                                      type="button"
                                      disabled={
                                        actioningId === reportId ||
                                        alreadyVerified
                                      }
                                      onClick={() =>
                                        onReportAction(report, "approve")
                                      }
                                    >
                                      {actioningId === reportId
                                        ? "Memproses..."
                                        : alreadyVerified
                                          ? "Terverifikasi"
                                          : "Verifikasi"}
                                    </button>

                                    <button
                                      className="btn btn-sm btn-outline-danger"
                                      type="button"
                                      disabled={
                                        actioningId === reportId ||
                                        alreadyVerified
                                      }
                                      onClick={() =>
                                        onReportAction(report, "reject")
                                      }
                                    >
                                      Tolak
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>

              {/* ABSENSI */}
              <div className="col-12 col-xl-4">
                <section className="metis-card p-3 h-100">
                  <div className="card-head mb-3">
                    <h5>Ringkasan Absensi</h5>
                  </div>

                  <ul className="list-group list-group-flush">
                    {[
                      ["Hadir", "bg-success"],
                      ["Izin", "bg-info"],
                      ["Sakit", "bg-warning text-dark"],
                      ["Alpha", "bg-danger"],
                      ["Menunggu Verifikasi", "bg-secondary"],
                    ].map(([label, badgeClass]) => (
                      <li
                        key={label}
                        className="list-group-item d-flex justify-content-between align-items-center"
                      >
                        {label}
                        <span className={`badge rounded-pill ${badgeClass}`}>
                          {attendanceSummary[label]}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>

            {/* PERFORMANCE RECORD DETAIL */}
            <section className="metis-card p-3 mb-4">
              <div className="card-head mb-3">
                <h5>Performance Records Terverifikasi</h5>
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle">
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
                        <td
                          colSpan="4"
                          className="text-center text-muted py-4"
                        >
                          Belum ada performance records terverifikasi.
                        </td>
                      </tr>
                    ) : (
                      performanceRows.map((row, index) => (
                        <tr key={`${row.employee}-${row.period}-${index}`}>
                          <td>{toDisplayValue(row.employee)}</td>
                          <td>{toDisplayValue(row.period)}</td>
                          <td>{safeNumber(row.score).toFixed(2)}</td>
                          <td>
                            <span className="badge bg-success">
                              {toDisplayValue(row.status)}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* LAPORAN ADMIN */}
            <section className="metis-card p-3 mb-4">
              <div className="card-head mb-3">
                <h5>Laporan Admin</h5>
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>No. Batch</th>
                      <th>SPK</th>
                      <th>Kegiatan</th>
                      <th>Catatan</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredAdminReports.length === 0 ? (
                      <tr>
                        <td
                          colSpan="5"
                          className="text-center text-muted py-4"
                        >
                          Belum ada laporan admin sesuai filter.
                        </td>
                      </tr>
                    ) : (
                      filteredAdminReports.map((report, index) => (
                        <tr
                          key={
                            report.id ??
                            `${report.no_batch}-${report.report_date}-${index}`
                          }
                        >
                          <td>{toDisplayValue(report.report_date)}</td>
                          <td>{toDisplayValue(report.no_batch)}</td>
                          <td>{toDisplayValue(report.spk_number)}</td>
                          <td>
                            {toDisplayValue(report.other_activities)}
                          </td>
                          <td>{toDisplayValue(report.notes_report)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      {/* MODAL DETAIL LAPORAN */}
      {selectedReport && (
        <div
          className="modal show d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedReport(null);
            }
          }}
        >
          <div className="modal-dialog modal-lg modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Detail Laporan Lapangan</h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Tutup"
                  onClick={() => setSelectedReport(null)}
                />
              </div>

              <div className="modal-body">
                <div className="row g-3">
                  {[
                    ["Tanggal", selectedReport.report_date],
                    ["Kode Tim", selectedReport.crew_code],
                    ["Ketua Tim", selectedReport.crew_lead_name],
                    ["PMCoW", selectedReport.pmcow],
                    ["Area", selectedReport.area],
                    ["SPK", selectedReport.spk_no],
                    ["Permit", selectedReport.permit_no],
                    ["Work Order", selectedReport.work_order],
                    ["Jenis Pekerjaan", selectedReport.work_type],
                    ["Jam Mulai", selectedReport.work_start],
                    ["Jam Selesai", selectedReport.work_end],
                    ["Status", selectedReport.status],
                    ["Total Joint", selectedReport.total_joints],
                    ["Total Panjang", selectedReport.total_length],
                    ["Catatan", selectedReport.notes],
                  ].map(([label, value]) => (
                    <div className="col-md-6" key={label}>
                      <div className="text-muted small">{label}</div>
                      <div className="fw-medium">
                        {toDisplayValue(value)}
                      </div>
                    </div>
                  ))}
                </div>

                <hr />

                <h6>Anggota Tim</h6>
                <ul>
                  {(reportCrewMap[getReportPrimaryKey(selectedReport)] ?? [])
                    .map((member) => {
                      const key = String(member.no_batch ?? "").trim();

                      return (
                        employeeMap[key]?.name ??
                        member.employee_name ??
                        key
                      );
                    })
                    .filter(Boolean)
                    .map((name, index) => (
                      <li key={`${name}-${index}`}>{name}</li>
                    ))}
                </ul>

                <h6 className="mt-3">Detail Segmen</h6>
                <div className="table-responsive">
                  <table className="table table-sm table-bordered">
                    <thead>
                      <tr>
                        <th>Segmen</th>
                        <th>Job</th>
                        <th>Joint Awal</th>
                        <th>Joint Akhir</th>
                        <th>Total Joint</th>
                        <th>Panjang</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {(
                        reportSegmentsMap[
                          getReportPrimaryKey(selectedReport)
                        ] ?? []
                      ).length === 0 ? (
                        <tr>
                          <td
                            colSpan="7"
                            className="text-center text-muted"
                          >
                            Belum ada detail segmen pada tabel
                            daily_report_segments.
                          </td>
                        </tr>
                      ) : (
                        (
                          reportSegmentsMap[
                            getReportPrimaryKey(selectedReport)
                          ] ?? []
                        ).map((segment, index) => (
                          <tr key={segment.id ?? index}>
                            <td>
                              {toDisplayValue(segment.segment_code)}
                            </td>
                            <td>{toDisplayValue(segment.job_type)}</td>
                            <td>{toDisplayValue(segment.start_joint)}</td>
                            <td>{toDisplayValue(segment.end_joint)}</td>
                            <td>{toDisplayValue(segment.actual_joints)}</td>
                            <td>{toDisplayValue(segment.actual_length)}</td>
                            <td>{toDisplayValue(segment.status)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="modal-footer">
                {normalize(selectedReport.status) !== "terverifikasi" && (
                  <>
                    <button
                      type="button"
                      className="btn btn-outline-danger"
                      disabled={
                        actioningId === getReportPrimaryKey(selectedReport)
                      }
                      onClick={() =>
                        onReportAction(selectedReport, "reject")
                      }
                    >
                      Tolak Laporan
                    </button>

                    <button
                      type="button"
                      className="btn btn-success"
                      disabled={
                        actioningId === getReportPrimaryKey(selectedReport)
                      }
                      onClick={() =>
                        onReportAction(selectedReport, "approve")
                      }
                    >
                      {actioningId === getReportPrimaryKey(selectedReport)
                        ? "Memproses..."
                        : "Setujui Laporan"}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSelectedReport(null)}
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH KARYAWAN */}
      {showAddEmployeeModal && (
        <div
          className="modal show d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog">
            <div className="modal-content border-0 bg-transparent">
              <TambahKaryawan
                onSuccess={() => {
                  setEmployeeSuccessMsg(
                    "Karyawan berhasil ditambahkan ke database."
                  );
                  setShowAddEmployeeModal(false);
                  setRefreshKey((value) => value + 1);
                }}
                onCancel={() => setShowAddEmployeeModal(false)}
              />
            </div>
          </div>
        </div>
      )}
=======
      </main>

      <Footer />
>>>>>>> e461425 (logika performance 11/11/2026)
    </div>
  );
}

export default DashboardSPV;
