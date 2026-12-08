import { supabase } from "./supabase";

/* =====================================================================
   BERKAS BERSAMA PERFORMANCE KANTOR (netral, TANPA parameter peran)

   Isi berkas ini hanya hal yang benar-benar identik untuk Admin dan Drafter:
   konfigurasi bobot, helper tanggal, pembagi halaman Supabase, rumus murni
   (standar dan nilai bulanan), serta helper tampilan. Alur data masing-masing
   peran ada di adminPerformanceCalculation dan drafterPerformanceCalculation.

   ALUR PENILAIAN
   - Indikator: kecepatan 45%, volume kerja 30% (diukur dengan LENGTH), absensi 25%.
   - Length per segment = jumlah total_length dari laporan lapangan. Length yang
     dikerjakan = joint unik yang diinput orang itu x (length segment / joint segment).
   - Volume kerja dicatat pada hari pekerjaan dilakukan (status apa pun).
     Kecepatan dicatat saat segment Finish, berbobot length yang dikerjakan.
   - Standar (hari per length dan length per hari) DIHITUNG OTOMATIS dari data
     nyata peran yang sama, jendela 3 bulan bergulir. Tidak ada angka tetap.
   - Poin harian dijumlah per bulan, baru dijadikan persen:
       persentase = total poin bulan ÷ (standar length per hari × hari kerja) × 100
   ===================================================================== */

/* ---------- konfigurasi ---------- */
export const WEIGHT_SPEED = 0.45;
export const WEIGHT_VOLUME = 0.3;
export const WEIGHT_ATTENDANCE = 0.25;
export const SPEED_RATIO_MAXIMUM = 1.2;
export const NOMINAL_LENGTH_PER_DAY_FOR_POINTS = 100; // satuan sementara kalau standar length per hari belum ada
export const OVERTIME_BONUS_RATIO = 0.1; // per hari lembur = 0,10 x standar joint per hari
export const EVALUATION_THRESHOLD_PERCENTAGE = 90;
export const MINIMUM_SEGMENTS_FOR_RELIABLE_STANDARD = 10;
export const STANDARD_WINDOW_MONTHS = 3;
export const SUPABASE_PAGE_SIZE = 1000;

export const PERFORMANCE_CATEGORIES = [
  { minimumPercentage: 90, label: "Sangat Baik" },
  { minimumPercentage: 80, label: "Baik" },
  { minimumPercentage: 70, label: "Cukup" },
];
export const PERFORMANCE_CATEGORY_LOWEST = "Kurang";

export const performanceCategoryOf = (percentage) => {
  if (percentage == null || Number.isNaN(Number(percentage))) return null;
  const found = PERFORMANCE_CATEGORIES.find((c) => Number(percentage) >= c.minimumPercentage);
  return found ? found.label : PERFORMANCE_CATEGORY_LOWEST;
};

/* ---------- helper tanggal (format YYYY-MM-DD, zona waktu lokal) ---------- */
const padTwoDigits = (n) => String(n).padStart(2, "0");
export const formatISODate = (date) =>
  `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}`;
export const parseISODate = (text) => {
  const [year, month, day] = String(text).slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
};
export const sliceDay = (text) => String(text).slice(0, 10);
export const lastDayOfMonth = (monthKey) => {
  const [year, month] = monthKey.split("-").map(Number);
  return formatISODate(new Date(year, month, 0));
};
export const firstDayOfMonthShifted = (monthKey, deltaMonths) => {
  const [year, month] = monthKey.split("-").map(Number);
  return formatISODate(new Date(year, month - 1 + deltaMonths, 1));
};
export const roundTwoDecimals = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const makeSegmentKey = (spkNumber, workOrder) => `${spkNumber}|${workOrder}`;

// hari kerja = Senin-Jumat yang bukan hari libur
const isWorkingDate = (date, holidays) => {
  const weekday = date.getDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(formatISODate(date));
};
export const isWorkingISO = (iso, holidays) => isWorkingDate(parseISODate(iso), holidays);

// jumlah hari kerja SETELAH start sampai DENGAN end (hari start tidak dihitung)
export const workingDaysBetween = (start, end, holidays) => {
  if (end <= start) return 0;
  const cursor = parseISODate(start);
  const stop = parseISODate(end);
  let count = 0;
  while (cursor < stop) {
    cursor.setDate(cursor.getDate() + 1);
    if (isWorkingDate(cursor, holidays)) count += 1;
  }
  return count;
};

// jumlah hari kerja dari first sampai last (keduanya dihitung)
export const workingDaysInRange = (first, last, holidays) => {
  if (last < first) return 0;
  const cursor = parseISODate(first);
  const stop = parseISODate(last);
  let count = 0;
  while (cursor <= stop) {
    if (isWorkingDate(cursor, holidays)) count += 1;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
};

// hari pengerjaan: hari kerja setelah start sampai end. Kalau end jatuh di
// Sabtu/Minggu/tanggal merah, hari end itu tetap dihitung 1 hari.
export const processingDays = (start, end, holidays) => {
  if (end <= start) return 0;
  return workingDaysBetween(start, end, holidays) + (isWorkingISO(end, holidays) ? 0 : 1);
};

/* ---------- jendela data untuk standar ---------- */
export const getStandardWindow = (monthKey, today) => {
  const monthEnd = lastDayOfMonth(monthKey);
  return {
    windowStart: firstDayOfMonthShifted(monthKey, -(STANDARD_WINDOW_MONTHS - 1)),
    windowEnd: today < monthEnd ? today : monthEnd,
  };
};

/* ---------- akses data Supabase yang netral ---------- */

// membaca semua halaman (batas bawaan Supabase 1000 baris per permintaan)
// buildQuery harus mengembalikan query BARU dengan order yang pasti
export async function fetchAllPages(buildQuery) {
  const rows = [];
  for (let from = 0; ; from += SUPABASE_PAGE_SIZE) {
    const { data, error } = await buildQuery().range(from, from + SUPABASE_PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < SUPABASE_PAGE_SIZE) break;
  }
  return rows;
}

// kalau tabel holidays belum bisa dibaca, hanya Sabtu/Minggu yang dilewati
export async function fetchHolidayDateSet() {
  const { data, error } = await supabase.from("holidays").select("holiday_date");
  if (error) {
    console.warn("Tabel holidays belum bisa dibaca:", error.message);
    return new Set();
  }
  return new Set((data ?? []).map((row) => sliceDay(row.holiday_date)));
}

// peran yang dimiliki karyawan: posisi utama + peran tambahan (is_admin / is_drafter)
export async function fetchEmployeeRoleInfo(noBatch) {
  const { data, error } = await supabase
    .from("employees")
    .select("employee_position, is_admin, is_drafter")
    .eq("no_batch", noBatch)
    .maybeSingle();
  if (error) throw error;
  const position = String(data?.employee_position ?? "").trim().toUpperCase();
  return {
    primaryRole: position === "ADMIN" || position === "DRAFTER" ? position : null,
    hasAdminRole: position === "ADMIN" || data?.is_admin === true,
    hasDrafterRole: position === "DRAFTER" || data?.is_drafter === true,
  };
}

// daily orang ini yang dikirim sebagai PERAN LAIN pada bulan itu (dasar absensi lintas peran)
export async function fetchOtherRoleDailyRows(noBatch, otherReportRole, monthKey, windowEnd) {
  return fetchAllPages(() =>
    supabase
      .from("daily_report_office")
      .select("daily_admin_id, report_date")
      .eq("no_batch", noBatch)
      .eq("report_role", otherReportRole)
      .gte("report_date", `${monthKey}-01`)
      .lte("report_date", windowEnd)
      .order("report_date", { ascending: true })
      .order("daily_admin_id", { ascending: true }),
  );
}

// semua laporan lapangan (status apa pun) untuk daftar SPK, dipecah per 100 SPK
export async function fetchFieldRowsBySpk(spkNumbers) {
  const uniqueSpkNumbers = [...new Set(spkNumbers.filter((value) => value != null))];
  const rows = [];
  for (let start = 0; start < uniqueSpkNumbers.length; start += 100) {
    const chunk = uniqueSpkNumbers.slice(start, start + 100);
    const chunkRows = await fetchAllPages(() =>
      supabase
        .from("field_daily_reports")
        .select("id, report_date, spk_no, work_order, status, total_joints, total_length")
        .in("spk_no", chunk)
        .order("report_date", { ascending: true })
        .order("id", { ascending: true }),
    );
    rows.push(...chunkRows);
  }
  return rows;
}

/* ---------- length dan tanggal Finish lapangan per segment ---------- */

// per (SPK + work order): total joint dan total length dari input lapangan
// (dijumlah dari semua laporan, sama seperti batas joint di form daily), serta
// tanggal Finish lapangan TERAKHIR
export const buildFieldSegmentInfo = (fieldRows) => {
  const infoBySegment = {};
  fieldRows.forEach((row) => {
    if (row.spk_no == null || row.work_order == null) return;
    const segmentKey = makeSegmentKey(row.spk_no, row.work_order);
    if (!infoBySegment[segmentKey]) {
      infoBySegment[segmentKey] = { fieldFinishDate: null, totalJoints: 0, totalLength: 0, lengthPerJoint: 0 };
    }
    const entry = infoBySegment[segmentKey];
    entry.totalJoints += Number(row.total_joints) || 0;
    entry.totalLength += Number(row.total_length) || 0;
    if (String(row.status ?? "").trim().toLowerCase() === "finish") {
      const date = sliceDay(row.report_date);
      if (!entry.fieldFinishDate || date > entry.fieldFinishDate) entry.fieldFinishDate = date;
    }
  });
  Object.values(infoBySegment).forEach((entry) => {
    entry.lengthPerJoint = entry.totalJoints > 0 ? entry.totalLength / entry.totalJoints : 0;
  });
  return infoBySegment;
};

// volume kerja: joint UNIK yang dikerjakan tiap orang per hari per segment.
// Joint yang sudah pernah dikerjakan orang yang sama (misalnya revisi) tidak dihitung dua kali.
// length dikerjakan = joint baru x (length segment / joint segment)
const MAXIMUM_JOINT_RANGE_SIZE = 100000;
export function buildWorkItems({ dailyRows, fieldSegmentInfo }) {
  const usableRows = dailyRows
    .filter(
      (row) =>
        row.spk_number &&
        row.work_order &&
        row.start_joint != null &&
        row.end_joint != null &&
        Number(row.end_joint) >= Number(row.start_joint) &&
        Number(row.end_joint) - Number(row.start_joint) < MAXIMUM_JOINT_RANGE_SIZE,
    )
    .sort(
      (a, b) =>
        sliceDay(a.report_date).localeCompare(sliceDay(b.report_date)) ||
        String(a.daily_admin_id).localeCompare(String(b.daily_admin_id)),
    );

  const coveredJointsByPersonSegment = {};
  const itemsByKey = {};

  usableRows.forEach((row) => {
    const segmentKey = makeSegmentKey(row.spk_number, row.work_order);
    const personSegmentKey = `${row.no_batch}|${segmentKey}`;
    if (!coveredJointsByPersonSegment[personSegmentKey]) {
      coveredJointsByPersonSegment[personSegmentKey] = new Set();
    }
    const coveredJoints = coveredJointsByPersonSegment[personSegmentKey];

    let newJoints = 0;
    for (let joint = Number(row.start_joint); joint <= Number(row.end_joint); joint += 1) {
      if (!coveredJoints.has(joint)) {
        coveredJoints.add(joint);
        newJoints += 1;
      }
    }
    if (newJoints === 0) return;

    const date = sliceDay(row.report_date);
    const itemKey = `${personSegmentKey}|${date}`;
    const lengthPerJoint = fieldSegmentInfo[segmentKey]?.lengthPerJoint ?? 0;
    if (!itemsByKey[itemKey]) {
      itemsByKey[itemKey] = {
        noBatch: row.no_batch,
        date,
        spkNumber: Number(row.spk_number),
        workOrder: Number(row.work_order),
        jointsWorked: 0,
        lengthWorked: 0,
      };
    }
    itemsByKey[itemKey].jointsWorked += newJoints;
    itemsByKey[itemKey].lengthWorked += newJoints * lengthPerJoint;
  });

  return Object.values(itemsByKey);
}

// joint dan length yang sudah dikerjakan satu orang pada satu segment sampai tanggal Finish.
// Kalau tidak ada rentang joint yang tercatat, dipakai seluruh segment (cadangan).
export function workedTotalsUntil({ workItems, noBatch, spkNumber, workOrder, untilDate, fieldSegmentInfo }) {
  let jointsWorked = 0;
  let lengthWorked = 0;
  workItems.forEach((item) => {
    if (
      item.noBatch === noBatch &&
      item.spkNumber === Number(spkNumber) &&
      item.workOrder === Number(workOrder) &&
      item.date <= untilDate
    ) {
      jointsWorked += item.jointsWorked;
      lengthWorked += item.lengthWorked;
    }
  });
  if (jointsWorked > 0) return { jointsWorked, lengthWorked };
  const info = fieldSegmentInfo[makeSegmentKey(spkNumber, workOrder)];
  return { jointsWorked: info?.totalJoints ?? 0, lengthWorked: info?.totalLength ?? 0 };
}

// satu segment yang diselesaikan satu orang
export const buildSegmentRecord = ({
  noBatch,
  spkNumber,
  workOrder,
  startDate,
  finishDate,
  jointsWorked,
  lengthWorked,
  hasObstacle,
  holidays,
}) => ({
  noBatch,
  spkNumber,
  workOrder,
  startDate,
  finishDate,
  jointsWorked,
  lengthWorked,
  hasObstacle,
  actualWorkingDays: Math.max(1, processingDays(startDate, finishDate, holidays)),
});

/* =====================================================================
   RUMUS MURNI
   ===================================================================== */

// standar tim dari data nyata (satu peran, dalam jendela tanggal)
export function calculateStandards({
  segmentRecords,
  workItems,
  presentPersonDayCount,
  windowStart,
  windowEnd,
}) {
  const recordsInWindow = segmentRecords.filter(
    (record) =>
      record.finishDate >= windowStart && record.finishDate <= windowEnd && record.lengthWorked > 0,
  );
  const recordsWithoutObstacle = recordsInWindow.filter((record) => !record.hasObstacle);
  const speedBasis = recordsWithoutObstacle.length > 0 ? recordsWithoutObstacle : recordsInWindow;

  const totalLengthForSpeed = speedBasis.reduce((sum, record) => sum + record.lengthWorked, 0);
  const totalWorkingDays = speedBasis.reduce((sum, record) => sum + record.actualWorkingDays, 0);
  const totalLengthWorked = workItems
    .filter((item) => item.date >= windowStart && item.date <= windowEnd)
    .reduce((sum, item) => sum + item.lengthWorked, 0);

  return {
    // hari per length = total hari pengerjaan / total length segment yang Finish
    standardDaysPerLength: totalLengthForSpeed > 0 ? totalWorkingDays / totalLengthForSpeed : null,
    // length per hari = total length yang dikerjakan / total hari hadir semua karyawan
    standardLengthPerDay:
      presentPersonDayCount > 0 && totalLengthWorked > 0 ? totalLengthWorked / presentPersonDayCount : null,
    sampleSegments: speedBasis.length,
    samplePersonDays: presentPersonDayCount,
    isProvisional: speedBasis.length < MINIMUM_SEGMENTS_FOR_RELIABLE_STANDARD,
  };
}

// nilai satu orang untuk satu bulan: poin harian lalu persen bulanan
export function calculateMonthlyPerformance({
  ownDailyRows,
  ownSegmentRecords,
  ownWorkItems = [],
  standards,
  holidays,
  monthKey,
  today,
  otherRoleDailyRows = [], // daily orang ini di peran lain (karyawan berperan ganda)
  isPrimaryRole = true, // true kalau peran ini = posisi utama karyawan
}) {
  const monthStart = `${monthKey}-01`;
  const monthEnd = lastDayOfMonth(monthKey);
  const asOfDate = today < monthEnd ? today : monthEnd;

  const presentDates = new Set(
    ownDailyRows
      .map((row) => sliceDay(row.report_date))
      .filter((date) => date >= monthStart && date <= asOfDate),
  );

  let ownPresentWorkingDays = 0;
  let overtimeDaysWorked = 0;
  presentDates.forEach((date) => {
    if (isWorkingISO(date, holidays)) ownPresentWorkingDays += 1;
    else overtimeDaysWorked += 1;
  });
  const workingDays = workingDaysInRange(monthStart, asOfDate, holidays);

  // hari kerja yang hanya dikerjakan di PERAN LAIN: peran ini tetap dapat kehadiran penuh,
  // tetapi hanya dinilai absensinya (poin yang diharapkan = poin yang didapat, jadi netral)
  const crossRoleDates = [...new Set(otherRoleDailyRows.map((row) => sliceDay(row.report_date)))]
    .filter(
      (date) =>
        date >= monthStart &&
        date <= asOfDate &&
        !presentDates.has(date) &&
        isWorkingISO(date, holidays),
    )
    .sort();
  const crossRoleWorkingDays = crossRoleDates.length;
  const daysPresent = ownPresentWorkingDays + crossRoleWorkingDays;

  // tidak ada satu pun daily di peran ini selama bulan itu: hanya kehadiran yang ditampilkan,
  // tanpa persentase (tidak ada pekerjaan yang bisa dibandingkan) dan tidak masuk kumulatif
  const attendanceOnly = presentDates.size === 0 && crossRoleWorkingDays > 0;

  // hari kerja tanpa daily di peran mana pun: hanya dibebankan ke peran utama
  const absentWorkingDays = Math.max(0, workingDays - daysPresent);
  const chargedAbsentDays = isPrimaryRole ? absentWorkingDays : 0;

  const { standardDaysPerLength, standardLengthPerDay } = standards;
  // Poin harian SELALU dihitung. Kalau standar length per hari belum ada (belum ada length yang
  // dikerjakan), dipakai satuan sementara 100 supaya poin absensi tetap muncul. Total bulanan dan
  // persentase baru ditampilkan setelah standar nyata tersedia. Kalau standar hari per length
  // belum ada (belum ada segment Finish untuk dibandingkan), kecepatan dihitung 0.
  const hasRealStandard = standardLengthPerDay != null;
  const pointUnit = hasRealStandard ? standardLengthPerDay : NOMINAL_LENGTH_PER_DAY_FOR_POINTS;
  const pointsAvailable = true;
  const daysPerLengthForSpeed = standardDaysPerLength ?? 0;

  const segmentsOfMonth = ownSegmentRecords.filter(
    (record) => record.finishDate >= monthStart && record.finishDate <= asOfDate,
  );
  const workItemsOfMonth = ownWorkItems.filter(
    (item) => item.date >= monthStart && item.date <= asOfDate,
  );
  const allDates = new Set([
    ...presentDates,
    ...segmentsOfMonth.map((record) => record.finishDate),
    ...workItemsOfMonth.map((item) => item.date),
  ]);

  let totalSpeedPoints = 0;
  let totalVolumePoints = 0;
  let totalAttendancePoints = 0;
  let totalWeightedDailyPoints = 0;

  const ownDailies = [...allDates].sort().map((date) => {
    const overtime = !isWorkingISO(date, holidays);
    let dailySpeedPoints = 0;
    let dailyVolumePoints = 0;

    // kecepatan: segment yang Finish pada tanggal ini, berbobot length yang dikerjakan
    const segments = segmentsOfMonth
      .filter((record) => record.finishDate === date)
      .map((record) => {
        let standardDaysForSegment = null;
        let speedRatio = null;
        let speedRatioCapped = false;
        let speedPoints = null;

        if (pointsAvailable) {
          standardDaysForSegment = record.lengthWorked * daysPerLengthForSpeed;
          if (standardDaysPerLength == null) {
            speedRatio = 0; // belum ada pembanding kecepatan
          } else if (record.hasObstacle) {
            speedRatio = 1; // kendala lapangan: tidak mengurangi nilai
          } else {
            const rawRatio = standardDaysForSegment / record.actualWorkingDays;
            speedRatioCapped = rawRatio > SPEED_RATIO_MAXIMUM;
            speedRatio = Math.min(SPEED_RATIO_MAXIMUM, rawRatio);
          }
          speedPoints = record.lengthWorked * speedRatio;
          dailySpeedPoints += speedPoints;
        }

        return {
          spk_number: record.spkNumber,
          work_order: record.workOrder,
          joints_worked: record.jointsWorked,
          length_worked: roundTwoDecimals(record.lengthWorked),
          start_date: record.startDate,
          finish_date: record.finishDate,
          standard_days:
            standardDaysForSegment == null || standardDaysPerLength == null
              ? null
              : roundTwoDecimals(standardDaysForSegment),
          actual_working_days: record.actualWorkingDays,
          speed_ratio: speedRatio == null ? null : roundTwoDecimals(speedRatio),
          speed_ratio_capped: speedRatioCapped,
          speed_points: speedPoints == null ? null : roundTwoDecimals(speedPoints),
          obstacle: record.hasObstacle,
          length_missing: record.lengthWorked === 0,
        };
      });

    // volume kerja: length yang dikerjakan pada tanggal ini (status apa pun)
    const works = workItemsOfMonth
      .filter((item) => item.date === date)
      .map((item) => {
        dailyVolumePoints += item.lengthWorked;
        return {
          spk_number: item.spkNumber,
          work_order: item.workOrder,
          joints_worked: item.jointsWorked,
          length_worked: roundTwoDecimals(item.lengthWorked),
          length_missing: item.lengthWorked === 0,
        };
      });

    const dailyAttendancePoints =
      pointsAvailable && presentDates.has(date) && !overtime ? pointUnit : 0;

    let dailyTotalPoints = null;
    if (pointsAvailable) {
      dailyTotalPoints =
        WEIGHT_SPEED * dailySpeedPoints +
        WEIGHT_VOLUME * dailyVolumePoints +
        WEIGHT_ATTENDANCE * dailyAttendancePoints;
      totalWeightedDailyPoints += dailyTotalPoints;
    }
    totalSpeedPoints += dailySpeedPoints;
    totalVolumePoints += dailyVolumePoints;
    totalAttendancePoints += dailyAttendancePoints;

    return {
      date,
      overtime,
      segments,
      works,
      speed_points: roundTwoDecimals(dailySpeedPoints),
      volume_points: roundTwoDecimals(dailyVolumePoints),
      attendance_points: roundTwoDecimals(dailyAttendancePoints),
      total_points: dailyTotalPoints == null ? null : roundTwoDecimals(dailyTotalPoints),
    };
  });

  const crossRoleDailies = crossRoleDates.map((date) => {
    const attendancePoints = pointsAvailable ? pointUnit : 0;
    const dailyTotalPoints = pointsAvailable ? WEIGHT_ATTENDANCE * pointUnit : null;
    if (pointsAvailable) totalWeightedDailyPoints += dailyTotalPoints;
    totalAttendancePoints += attendancePoints;
    return {
      date,
      overtime: false,
      cross_role: true,
      segments: [],
      works: [],
      speed_points: 0,
      volume_points: 0,
      attendance_points: roundTwoDecimals(attendancePoints),
      total_points: dailyTotalPoints == null ? null : roundTwoDecimals(dailyTotalPoints),
    };
  });
  const dailies = [...ownDailies, ...crossRoleDailies].sort((a, b) => a.date.localeCompare(b.date));

  // bonus lembur: ditambahkan di akhir, tanpa batas, tidak menambah poin standar
  const overtimeBonusPoints = pointsAvailable
    ? overtimeDaysWorked * OVERTIME_BONUS_RATIO * pointUnit
    : 0;
  const monthlyTotalPoints = pointsAvailable ? totalWeightedDailyPoints + overtimeBonusPoints : null;
  const monthlyStandardPoints = pointsAvailable
    ? pointUnit * (ownPresentWorkingDays + chargedAbsentDays) +
      WEIGHT_ATTENDANCE * pointUnit * crossRoleWorkingDays
    : null;
  const performancePercentage =
    pointsAvailable && monthlyStandardPoints > 0
      ? (monthlyTotalPoints / monthlyStandardPoints) * 100
      : null;

  // total bulanan dan persentase hanya tampil kalau standar nyata ada dan bukan bulan "absensi saja"
  const hidePercentage = attendanceOnly || !hasRealStandard;

  return {
    periodMonth: monthKey,
    standardAvailable: hasRealStandard,
    standardDaysPerLength: standardDaysPerLength ?? null,
    standardLengthPerDay: standardLengthPerDay ?? null,
    standardSampleSegments: standards.sampleSegments,
    standardSamplePersonDays: standards.samplePersonDays,
    standardIsProvisional: standards.isProvisional,
    totalSpeedPoints: roundTwoDecimals(totalSpeedPoints),
    totalVolumePoints: roundTwoDecimals(totalVolumePoints),
    totalAttendancePoints: roundTwoDecimals(totalAttendancePoints),
    overtimeBonusPoints: roundTwoDecimals(overtimeBonusPoints),
    attendanceOnly,
    monthlyTotalPoints:
      hidePercentage || monthlyTotalPoints == null ? null : roundTwoDecimals(monthlyTotalPoints),
    monthlyStandardPoints:
      hidePercentage || monthlyStandardPoints == null ? null : roundTwoDecimals(monthlyStandardPoints),
    performancePercentage:
      hidePercentage || performancePercentage == null ? null : roundTwoDecimals(performancePercentage),
    segmentsFinished: segmentsOfMonth.length,
    daysPresent,
    crossRoleDays: crossRoleWorkingDays,
    workingDays,
    overtimeDaysWorked,
    dailies,
  };
}

// baris yang disimpan ke tabel riwayat (nama tabel dipilih oleh pemanggil)
export const buildPerformanceRecord = (noBatch, triggerDate, result) => ({
  no_batch: noBatch,
  period_month: result.periodMonth,
  trigger_report_date: triggerDate,
  total_speed_points: result.totalSpeedPoints,
  total_volume_points: result.totalVolumePoints,
  total_attendance_points: result.totalAttendancePoints,
  overtime_bonus_points: result.overtimeBonusPoints,
  monthly_total_points: result.monthlyTotalPoints,
  monthly_standard_points: result.monthlyStandardPoints,
  performance_percentage: result.performancePercentage,
  standard_days_per_length:
    result.standardDaysPerLength == null ? null : Math.round(result.standardDaysPerLength * 1e8) / 1e8,
  standard_length_per_day:
    result.standardLengthPerDay == null ? null : Math.round(result.standardLengthPerDay * 1e4) / 1e4,
  standard_sample_segments: result.standardSampleSegments,
  standard_sample_person_days: result.standardSamplePersonDays,
  segments_finished: result.segmentsFinished,
  days_present: result.daysPresent,
  working_days: result.workingDays,
  overtime_days_worked: result.overtimeDaysWorked,
  details: result.dailies,
});

/* =====================================================================
   HELPER TAMPILAN (dipakai AdminPerformance dan DrafterPerformance)
   ===================================================================== */

export const formatNumber = (n, digits = 1) =>
  n == null || n === ""
    ? "-"
    : Number(n).toLocaleString("id-ID", { maximumFractionDigits: digits });

export const formatDate = (iso) =>
  iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "-";

export const formatDateTime = (timestamp) =>
  timestamp
    ? new Date(timestamp).toLocaleString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

export const monthLabelOf = (monthKey) => {
  if (!monthKey) return "-";
  const [year, month] = String(monthKey).split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

export const dayNameOf = (iso) =>
  iso
    ? new Date(`${String(iso).slice(0, 10)}T12:00:00`).toLocaleDateString("id-ID", { weekday: "long" })
    : "-";

// warna chip: sesuai kategori; kosong = abu-abu
export const performanceToneOf = (percentage) => {
  if (percentage == null) return { background: "#eef1f5", color: "#5b6573" };
  if (percentage >= 90) return { background: "#e8f6ee", color: "#14663a" };
  if (percentage >= 80) return { background: "#e7efff", color: "#1d4fd8" };
  if (percentage >= 70) return { background: "#fff3dc", color: "#9a5b00" };
  return { background: "#fdecec", color: "#b42318" };
};

export const OFFICE_PERFORMANCE_STYLES = `
  .sp-perf-head { display:flex; justify-content:space-between; gap:16px; flex-wrap:wrap; margin-bottom:16px; }
  .sp-perf-head h3 { margin:0 0 4px; }
  .sp-perf-head p { margin:0; font-size:13px; color:#5b6573; max-width:680px; line-height:1.5; }
  .sp-perf-tools { display:flex; gap:8px; align-items:flex-start; flex-wrap:wrap; }
  .sp-perf-tools select, .sp-perf-tools input { padding:6px 10px; border:1px solid #cfd5de; border-radius:6px; font-size:13px; }
  .sp-perf-tabs { display:flex; gap:8px; border-bottom:1px solid #e1e5ee; margin-bottom:16px; }
  .sp-perf-tabs button { border:0; background:transparent; padding:11px 15px; cursor:pointer; color:#64748b; font-size:13px; font-weight:600; border-bottom:3px solid transparent; }
  .sp-perf-tabs button.active { color:#2563eb; border-bottom-color:#2563eb; }
  .sp-perf-filter { margin-bottom:16px; }
  .sp-perf-summary { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:12px; margin-bottom:16px; }
  .sp-perf-summary > div { border:1px solid #e1e5ee; border-radius:10px; padding:12px 14px; }
  .sp-perf-summary small { display:block; color:#5b6573; font-size:12px; }
  .sp-perf-summary strong { font-size:18px; overflow-wrap:anywhere; }
  .sp-perf-note { color:#64748b; font-size:12px; margin-bottom:12px; line-height:1.5; }
  .sp-perf-warning { background:#fff8e6; border:1px solid #f3d58a; color:#7a4a00; border-radius:8px; padding:10px 12px; font-size:12px; margin-bottom:12px; line-height:1.5; }
  .sp-perf-scroll { overflow-x:auto; border:1px solid #d9dee5; border-radius:8px; }
  .sp-perf-table { width:100%; border-collapse:collapse; font-size:13px; }
  .sp-perf-table th, .sp-perf-table td { padding:8px 10px; border-bottom:1px solid #e8ebf0; text-align:left; white-space:nowrap; }
  .sp-perf-table thead th { background:#f5f7fa; font-weight:600; }
  .sp-perf-table .sp-muted { color:#8a94a3; font-size:12px; }
  .sp-perf-seg-row > td { padding:0 0 0 24px; background:#fafbfd; white-space:normal; }
  .sp-perf-subtable { font-size:12px; }
  .sp-perf-subtable thead th { background:#f0f3f8; }
  .sp-perf-badge { display:inline-block; padding:2px 8px; border-radius:99px; font-size:12px; background:#eef1f5; color:#3b4557; }
  .sp-perf-badge-ot { background:#fff3dc; color:#9a5b00; }
  .sp-perf-badge-evaluation { background:#fdecec; color:#b42318; margin-left:6px; }
  .sp-perf-expand { border:0; background:transparent; cursor:pointer; font-size:14px; color:#64748b; padding:0 4px; }
  .sp-perf-detail-row > td { white-space:normal; background:#f8fafc; padding:14px; }
  .sp-perf-bar { width:90px; height:6px; background:#eef1f5; border-radius:99px; overflow:hidden; display:inline-block; vertical-align:middle; margin-right:8px; }
  .sp-perf-bar span { display:block; height:100%; background:#0d6efd; }
  .sp-perf-bar span.sp-perf-bar-over { background:#14a05a; }
  .sp-perf-empty { text-align:center !important; padding:24px !important; color:#8a94a3; }
  .sp-perf-month-details { margin-top:22px; }
  .sp-perf-month-details h4 { font-size:15px; margin-bottom:12px; }
  .sp-perf-month-details details { border:1px solid #e1e5ee; border-radius:8px; margin-bottom:8px; overflow:hidden; }
  .sp-perf-month-details summary { cursor:pointer; padding:12px; font-size:13px; font-weight:600; background:#f8fafc; }
  .sp-perf-month-details .sp-perf-scroll { border:0; border-radius:0; }
  @media(max-width:600px) {
    .sp-perf-tabs button { padding:10px 8px; font-size:12px; }
    .sp-perf-summary { grid-template-columns:1fr; }
  }
`;