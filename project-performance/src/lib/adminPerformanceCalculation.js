import { supabase } from "./supabase";
import {
  buildFieldFinishInfoBySegment,
  buildPerformanceRecord,
  buildSegmentRecord,
  calculateMonthlyPerformance,
  calculateStandards,
  fetchAllPages,
  fetchEmployeeRoleInfo,
  fetchFieldFinishRowsBySpk,
  fetchHolidayDateSet,
  fetchOtherRoleDailyRows,
  formatISODate,
  getStandardWindow,
  makeSegmentKey,
  sliceDay,
} from "./officePerformanceShared";

/* =====================================================================
   PERFORMANCE ADMIN (berdiri sendiri, tidak berbagi alur dengan Drafter)

   Alur: Lapangan Finish -> Admin Finish
   - Hitungan mulai: tanggal Finish TERAKHIR dari tim lapangan untuk segment itu
     (field_daily_reports, status Finish).
   - Hitungan selesai: tanggal Finish pertama dari admin (daily_report_office,
     report_role = ADMIN, status_report = Finish) pada atau sesudah tanggal mulai.
   - Joint segment: jumlah joint dari laporan lapangan yang Finish.
   - Standar dihitung dari seluruh data ADMIN dalam 3 bulan terakhir.
   ===================================================================== */

const DAILY_TABLE = "daily_report_office";
const PERFORMANCE_TABLE = "admin_performance_records";
const REPORT_ROLE = "ADMIN";

async function fetchAdminDailyRows(windowStart, windowEnd) {
  return fetchAllPages(() =>
    supabase
      .from(DAILY_TABLE)
      .select("daily_admin_id, no_batch, report_date, spk_number, work_order, status_report, field_obstacle")
      .eq("report_role", REPORT_ROLE)
      .gte("report_date", windowStart)
      .lte("report_date", windowEnd)
      .order("report_date", { ascending: true })
      .order("daily_admin_id", { ascending: true }),
  );
}

// satu baris per (admin + segment) yang sudah Finish di sisi admin
export function buildAdminSegmentRecords({ adminDailyRows, fieldFinishInfoBySegment, holidays }) {
  const obstacleKeys = new Set();
  const finishDatesByPersonSegment = {};

  adminDailyRows.forEach((row) => {
    if (!row.spk_number || !row.work_order) return;
    const personSegmentKey = `${row.no_batch}|${makeSegmentKey(row.spk_number, row.work_order)}`;
    if (row.field_obstacle === true) obstacleKeys.add(personSegmentKey);
    if (row.status_report === "Finish") {
      if (!finishDatesByPersonSegment[personSegmentKey]) finishDatesByPersonSegment[personSegmentKey] = [];
      finishDatesByPersonSegment[personSegmentKey].push(sliceDay(row.report_date));
    }
  });

  const records = [];
  Object.entries(finishDatesByPersonSegment).forEach(([personSegmentKey, finishDates]) => {
    const [noBatch, spkNumber, workOrder] = personSegmentKey.split("|");
    const fieldInfo = fieldFinishInfoBySegment[makeSegmentKey(spkNumber, workOrder)];
    if (!fieldInfo) return; // belum ada Finish dari lapangan: tidak ada titik mulai

    const finishDate = [...finishDates].sort().find((date) => date >= fieldInfo.fieldFinishDate);
    if (!finishDate) return;

    records.push(
      buildSegmentRecord({
        noBatch,
        spkNumber: Number(spkNumber),
        workOrder: Number(workOrder),
        startDate: fieldInfo.fieldFinishDate,
        finishDate,
        jointCount: fieldInfo.jointCount,
        hasObstacle: obstacleKeys.has(personSegmentKey),
        holidays,
      }),
    );
  });
  return records;
}

/* Dipanggil setelah daily ADMIN berhasil disubmit */
export async function calculateAndSaveAdminPerformance(batch, triggerDate) {
  const monthKey = triggerDate.slice(0, 7);
  const today = formatISODate(new Date());
  const { windowStart, windowEnd } = getStandardWindow(monthKey, today);

  const holidays = await fetchHolidayDateSet();
  const roleInfo = await fetchEmployeeRoleInfo(batch);
  const otherRoleDailyRows = await fetchOtherRoleDailyRows(batch, "DRAFTER", monthKey, windowEnd);
  const adminDailyRows = await fetchAdminDailyRows(windowStart, windowEnd);

  const finishedSpkNumbers = adminDailyRows
    .filter((row) => row.status_report === "Finish" && row.spk_number)
    .map((row) => row.spk_number);
  const fieldFinishRows = await fetchFieldFinishRowsBySpk(finishedSpkNumbers);
  const fieldFinishInfoBySegment = buildFieldFinishInfoBySegment(fieldFinishRows);

  const segmentRecords = buildAdminSegmentRecords({ adminDailyRows, fieldFinishInfoBySegment, holidays });

  // hari hadir seluruh admin dalam jendela = penyebut standar joint per hari
  const presentPersonDayCount = new Set(
    adminDailyRows.map((row) => `${row.no_batch}|${sliceDay(row.report_date)}`),
  ).size;

  const standards = calculateStandards({ segmentRecords, presentPersonDayCount, windowStart, windowEnd });

  const result = calculateMonthlyPerformance({
    ownDailyRows: adminDailyRows.filter((row) => row.no_batch === batch),
    ownSegmentRecords: segmentRecords.filter((record) => record.noBatch === batch),
    standards,
    holidays,
    monthKey,
    today,
    otherRoleDailyRows,
    isPrimaryRole: roleInfo.primaryRole == null || roleInfo.primaryRole === "ADMIN",
  });

  // riwayat: baris terbaru = performance saat ini
  const { error } = await supabase
    .from(PERFORMANCE_TABLE)
    .insert([buildPerformanceRecord(batch, triggerDate, result)]);
  if (error) throw error;

  return result;
}

/* Hitung ulang semua bulan yang punya daily untuk satu admin (mengisi ulang riwayat) */
export async function recalculateAdminPerformanceForAllMonths(batch) {
  const rows = await fetchAllPages(() =>
    supabase
      .from(DAILY_TABLE)
      .select("daily_admin_id, report_date")
      .eq("no_batch", batch)
      .eq("report_role", REPORT_ROLE)
      .order("report_date", { ascending: true })
      .order("daily_admin_id", { ascending: true }),
  );

  const latestDateByMonth = {};
  rows.forEach((row) => {
    const date = sliceDay(row.report_date);
    const monthKey = date.slice(0, 7);
    if (!latestDateByMonth[monthKey] || date > latestDateByMonth[monthKey]) latestDateByMonth[monthKey] = date;
  });

  for (const monthKey of Object.keys(latestDateByMonth).sort()) {
    await calculateAndSaveAdminPerformance(batch, latestDateByMonth[monthKey]);
  }
}