import { supabase } from "./supabase";
import {
  buildFieldSegmentInfo,
  buildPerformanceRecord,
  buildSegmentRecord,
  buildWorkItems,
  calculateMonthlyPerformance,
  calculateStandards,
  fetchAllPages,
  fetchEmployeeRoleInfo,
  fetchFieldRowsBySpk,
  fetchHolidayDateSet,
  fetchOtherRoleDailyRows,
  formatISODate,
  getStandardWindow,
  makeSegmentKey,
  sliceDay,
  workedTotalsUntil,
} from "./officePerformanceShared";

/* =====================================================================
   PERFORMANCE ADMIN (berdiri sendiri, tidak berbagi alur dengan Drafter)

   Alur: Lapangan Finish -> Admin Finish
   - Hitungan mulai: tanggal Finish TERAKHIR dari tim lapangan untuk segment itu
     (field_daily_reports, status Finish).
   - Hitungan selesai: tanggal Finish pertama dari admin (daily_report_office,
     report_role = ADMIN, status_report = Finish) pada atau sesudah tanggal mulai.
   - Volume kerja: length dari rentang joint yang diinput admin (length segment dari
     laporan lapangan), dicatat pada hari pekerjaan dilakukan.
   - Standar dihitung dari seluruh data ADMIN dalam 3 bulan terakhir.
   ===================================================================== */

const DAILY_TABLE = "daily_report_office";
const PERFORMANCE_TABLE = "admin_performance_records";
const REPORT_ROLE = "ADMIN";

async function fetchAdminDailyRows(windowStart, windowEnd) {
  return fetchAllPages(() =>
    supabase
      .from(DAILY_TABLE)
      .select(
        "daily_admin_id, no_batch, report_date, spk_number, work_order, start_joint, end_joint, status_report, field_obstacle",
      )
      .eq("report_role", REPORT_ROLE)
      .gte("report_date", windowStart)
      .lte("report_date", windowEnd)
      .order("report_date", { ascending: true })
      .order("daily_admin_id", { ascending: true }),
  );
}

// satu baris per (admin + segment) yang sudah Finish di sisi admin
export function buildAdminSegmentRecords({ adminDailyRows, fieldSegmentInfo, workItems, holidays }) {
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
    const fieldInfo = fieldSegmentInfo[makeSegmentKey(spkNumber, workOrder)];
    if (!fieldInfo || !fieldInfo.fieldFinishDate) return; // belum ada Finish dari lapangan: tidak ada titik mulai

    const finishDate = [...finishDates].sort().find((date) => date >= fieldInfo.fieldFinishDate);
    if (!finishDate) return;

    const worked = workedTotalsUntil({
      workItems,
      noBatch,
      spkNumber,
      workOrder,
      untilDate: finishDate,
      fieldSegmentInfo,
    });

    records.push(
      buildSegmentRecord({
        noBatch,
        spkNumber: Number(spkNumber),
        workOrder: Number(workOrder),
        startDate: fieldInfo.fieldFinishDate,
        finishDate,
        jointsWorked: worked.jointsWorked,
        lengthWorked: worked.lengthWorked,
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

  const fieldRows = await fetchFieldRowsBySpk(adminDailyRows.map((row) => row.spk_number));
  const fieldSegmentInfo = buildFieldSegmentInfo(fieldRows);

  const workItems = buildWorkItems({ dailyRows: adminDailyRows, fieldSegmentInfo });
  const segmentRecords = buildAdminSegmentRecords({
    adminDailyRows,
    fieldSegmentInfo,
    workItems,
    holidays,
  });

  // hari hadir seluruh admin dalam jendela = penyebut standar joint per hari
  const presentPersonDayCount = new Set(
    adminDailyRows.map((row) => `${row.no_batch}|${sliceDay(row.report_date)}`),
  ).size;

  const standards = calculateStandards({
    segmentRecords,
    workItems,
    presentPersonDayCount,
    windowStart,
    windowEnd,
  });

  const result = calculateMonthlyPerformance({
    ownDailyRows: adminDailyRows.filter((row) => row.no_batch === batch),
    ownSegmentRecords: segmentRecords.filter((record) => record.noBatch === batch),
    ownWorkItems: workItems.filter((item) => item.noBatch === batch),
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