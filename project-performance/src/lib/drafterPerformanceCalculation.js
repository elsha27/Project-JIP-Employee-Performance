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
   PERFORMANCE DRAFTER (berdiri sendiri, tidak berbagi alur dengan Admin)

   Alur: Admin Finish -> Drafter Finish
   - Hitungan mulai: tanggal Finish TERAKHIR dari admin (daily_report_office,
     report_role = ADMIN) pada atau sebelum tanggal Finish drafter.
   - Hitungan selesai: tanggal Finish pertama dari drafter (daily_report_office,
     report_role = DRAFTER, status_report = Finish) yang sudah punya Finish admin.
   - Volume kerja: length dari rentang joint yang diinput drafter (length segment dari
     laporan lapangan), dicatat pada hari pekerjaan dilakukan.
   - Standar dihitung dari seluruh data DRAFTER dalam 3 bulan terakhir.
   ===================================================================== */

const DAILY_TABLE = "daily_report_office";
const PERFORMANCE_TABLE = "drafter_performance_records";
const REPORT_ROLE = "DRAFTER";
const UPSTREAM_REPORT_ROLE = "ADMIN";

async function fetchDrafterDailyRows(windowStart, windowEnd) {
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

// tanggal Finish dari admin untuk daftar SPK (titik mulai hitungan drafter)
async function fetchAdminFinishRowsBySpk(spkNumbers) {
  const uniqueSpkNumbers = [...new Set(spkNumbers.filter((value) => value != null))];
  const rows = [];
  for (let start = 0; start < uniqueSpkNumbers.length; start += 100) {
    const chunk = uniqueSpkNumbers.slice(start, start + 100);
    const chunkRows = await fetchAllPages(() =>
      supabase
        .from(DAILY_TABLE)
        .select("daily_admin_id, report_date, spk_number, work_order")
        .eq("report_role", UPSTREAM_REPORT_ROLE)
        .eq("status_report", "Finish")
        .in("spk_number", chunk)
        .order("report_date", { ascending: true })
        .order("daily_admin_id", { ascending: true }),
    );
    rows.push(...chunkRows);
  }
  return rows;
}

// satu baris per (drafter + segment) yang sudah Finish di sisi drafter
export function buildDrafterSegmentRecords({
  drafterDailyRows,
  adminFinishRows,
  fieldSegmentInfo,
  workItems,
  holidays,
}) {
  const adminFinishDatesBySegment = {};
  adminFinishRows.forEach((row) => {
    if (!row.spk_number || !row.work_order) return;
    const segmentKey = makeSegmentKey(row.spk_number, row.work_order);
    if (!adminFinishDatesBySegment[segmentKey]) adminFinishDatesBySegment[segmentKey] = [];
    adminFinishDatesBySegment[segmentKey].push(sliceDay(row.report_date));
  });
  Object.values(adminFinishDatesBySegment).forEach((dates) => dates.sort());

  const obstacleKeys = new Set();
  const finishDatesByPersonSegment = {};
  drafterDailyRows.forEach((row) => {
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
    const segmentKey = makeSegmentKey(spkNumber, workOrder);
    const adminFinishDates = adminFinishDatesBySegment[segmentKey] ?? [];

    let startDate = null;
    let finishDate = null;
    for (const date of [...finishDates].sort()) {
      const earlierAdminDates = adminFinishDates.filter((adminDate) => adminDate <= date);
      if (earlierAdminDates.length > 0) {
        startDate = earlierAdminDates[earlierAdminDates.length - 1];
        finishDate = date;
        break;
      }
    }
    if (!startDate) return; // admin belum Finish: tidak ada titik mulai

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
        startDate,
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

/* Dipanggil setelah daily DRAFTER berhasil disubmit */
export async function calculateAndSaveDrafterPerformance(batch, triggerDate) {
  const monthKey = triggerDate.slice(0, 7);
  const today = formatISODate(new Date());
  const { windowStart, windowEnd } = getStandardWindow(monthKey, today);

  const holidays = await fetchHolidayDateSet();
  const roleInfo = await fetchEmployeeRoleInfo(batch);
  const otherRoleDailyRows = await fetchOtherRoleDailyRows(batch, "ADMIN", monthKey, windowEnd);
  const drafterDailyRows = await fetchDrafterDailyRows(windowStart, windowEnd);

  const finishedSpkNumbers = drafterDailyRows
    .filter((row) => row.status_report === "Finish" && row.spk_number)
    .map((row) => row.spk_number);
  const adminFinishRows = await fetchAdminFinishRowsBySpk(finishedSpkNumbers);
  const fieldRows = await fetchFieldRowsBySpk(drafterDailyRows.map((row) => row.spk_number));
  const fieldSegmentInfo = buildFieldSegmentInfo(fieldRows);

  const workItems = buildWorkItems({ dailyRows: drafterDailyRows, fieldSegmentInfo });
  const segmentRecords = buildDrafterSegmentRecords({
    drafterDailyRows,
    adminFinishRows,
    fieldSegmentInfo,
    workItems,
    holidays,
  });

  // hari hadir seluruh drafter dalam jendela = penyebut standar joint per hari
  const presentPersonDayCount = new Set(
    drafterDailyRows.map((row) => `${row.no_batch}|${sliceDay(row.report_date)}`),
  ).size;

  const standards = calculateStandards({
    segmentRecords,
    workItems,
    presentPersonDayCount,
    windowStart,
    windowEnd,
  });

  const result = calculateMonthlyPerformance({
    ownDailyRows: drafterDailyRows.filter((row) => row.no_batch === batch),
    ownSegmentRecords: segmentRecords.filter((record) => record.noBatch === batch),
    ownWorkItems: workItems.filter((item) => item.noBatch === batch),
    standards,
    holidays,
    monthKey,
    today,
    otherRoleDailyRows,
    isPrimaryRole: roleInfo.primaryRole == null || roleInfo.primaryRole === "DRAFTER",
  });

  // riwayat: baris terbaru = performance saat ini
  const { error } = await supabase
    .from(PERFORMANCE_TABLE)
    .insert([buildPerformanceRecord(batch, triggerDate, result)]);
  if (error) throw error;

  return result;
}

/* Hitung ulang semua bulan yang punya daily untuk satu drafter (mengisi ulang riwayat) */
export async function recalculateDrafterPerformanceForAllMonths(batch) {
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
    await calculateAndSaveDrafterPerformance(batch, latestDateByMonth[monthKey]);
  }
}