import { supabase } from "./supabase";
import {
  buildPerformanceRecord,
  calculateRoleMonth,
  fetchAllPages,
  buildFieldSegmentInfo,
  fetchFieldRowsBySpk,
  fetchSpkCloseDates,
  fetchBatchesWithRole,
  fetchHolidayDateSet,
  lastCalculationDate,
  fetchMonthDailyRows,
  formatISODate,
  sliceDay,
} from "./officePerformanceShared";

/* =====================================================================
   PERFORMANCE DRAFTER (berdiri sendiri, tidak berbagi alur dengan Drafter)

   - Volume kerja = LENGTH yang dikerjakan (joint unik x length per joint dari laporan lapangan).
   - poin bulanan = length x 70% + skor kehadiran x 30%
       skor kehadiran = hari hadir / hari kerja x 100 + 5 per hari lembur
   - Standar bulan itu = rata-rata length per hari dan segment per hari seluruh drafter
     (dibagi hari kerja penuh, termasuk hari tidak masuk).
   - Karena standar berasal dari seluruh drafter, setiap daily yang masuk menghitung ulang
     bulan itu untuk SEMUA drafter lalu menyimpan snapshot baru per orang.
   ===================================================================== */

const PERFORMANCE_TABLE = "drafter_performance_records";
const REPORT_ROLE = "DRAFTER";
const WORK_UNIT = "length";

/* Dipanggil setelah daily DRAFTER berhasil disubmit */
export async function calculateAndSaveDrafterPerformance(batch, triggerDate) {
  const monthKey = triggerDate.slice(0, 7);
  const today = formatISODate(new Date());
  const lastDate = today < triggerDate ? triggerDate : today;

  const holidays = await fetchHolidayDateSet();
  const allRows = await fetchMonthDailyRows(monthKey, lastDate);
  const roleRows = allRows.filter((row) => String(row.report_role ?? "").toUpperCase() === REPORT_ROLE);

  // length per joint segment berasal dari laporan lapangan
  const fieldRows = await fetchFieldRowsBySpk(roleRows.map((row) => row.spk_number));
  const fieldSegmentInfo = buildFieldSegmentInfo(fieldRows);
  const spkCloseDates = await fetchSpkCloseDates(roleRows.map((row) => row.spk_number));

  const results = calculateRoleMonth({
    unit: WORK_UNIT,
    monthKey,
    today,
    holidays,
    roleRows,
    allRows,
    fieldSegmentInfo,
    spkCloseDates,
    extraBatches: [batch],
  });

  const records = results.map((result) => buildPerformanceRecord(triggerDate, result));
  if (records.length === 0) return null;

  // riwayat: baris terbaru = performance saat ini
  const { error } = await supabase.from(PERFORMANCE_TABLE).insert(records);
  if (error) throw error;

  return results.find((result) => result.noBatch === batch) ?? null;
}

/* Hitung ulang semua bulan yang punya daily Drafter (mengisi ulang riwayat) */
export async function recalculateDrafterPerformanceForAllMonths(batch) {
  const rows = await fetchAllPages(() =>
    supabase
      .from("daily_report_office")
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

/* HITUNG ULANG SEMUA: seluruh bulan dan seluruh karyawan dihitung dari data daily,
   lalu snapshot lama diganti. Dipakai setelah kode perhitungan diubah atau data daily dikoreksi.
   Data baru dihitung dulu; snapshot lama baru dihapus kalau perhitungan berhasil. */
export async function recalculateAllDrafterPerformanceFromScratch() {
  const today = formatISODate(new Date());
  const holidays = await fetchHolidayDateSet();
  const roleBatches = await fetchBatchesWithRole(REPORT_ROLE);

  const dateRows = await fetchAllPages(() =>
    supabase
      .from("daily_report_office")
      .select("daily_admin_id, report_date")
      .eq("report_role", REPORT_ROLE)
      .order("report_date", { ascending: true })
      .order("daily_admin_id", { ascending: true }),
  );
  const latestDateByMonth = {};
  dateRows.forEach((row) => {
    const date = sliceDay(row.report_date);
    const monthKey = date.slice(0, 7);
    if (!latestDateByMonth[monthKey] || date > latestDateByMonth[monthKey]) latestDateByMonth[monthKey] = date;
  });

  const records = [];
  for (const monthKey of Object.keys(latestDateByMonth).sort()) {
    const allRows = await fetchMonthDailyRows(monthKey, lastCalculationDate(monthKey, today));
    const roleRows = allRows.filter((row) => String(row.report_role ?? "").toUpperCase() === REPORT_ROLE);
    const fieldRows = await fetchFieldRowsBySpk(roleRows.map((row) => row.spk_number));
    const fieldSegmentInfo = buildFieldSegmentInfo(fieldRows);
    const spkCloseDates = await fetchSpkCloseDates(roleRows.map((row) => row.spk_number));

    // orang berperan ganda yang hanya punya daily di peran lain: tampil sebagai absensi saja
    const extraBatches = [...new Set(allRows.map((row) => row.no_batch))].filter((id) => roleBatches.has(id));

    const results = calculateRoleMonth({
      unit: WORK_UNIT,
      monthKey,
      today,
      holidays,
      roleRows,
      allRows,
      fieldSegmentInfo,
      spkCloseDates,
      extraBatches,
    });
    results.forEach((result) => records.push(buildPerformanceRecord(latestDateByMonth[monthKey], result)));
  }

  // semua perhitungan berhasil: ganti snapshot lama
  const { error: deleteError } = await supabase
    .from(PERFORMANCE_TABLE)
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000");
  if (deleteError) throw deleteError;

  for (let start = 0; start < records.length; start += 500) {
    const { error } = await supabase.from(PERFORMANCE_TABLE).insert(records.slice(start, start + 500));
    if (error) throw error;
  }
  return { months: Object.keys(latestDateByMonth).length, records: records.length };
}