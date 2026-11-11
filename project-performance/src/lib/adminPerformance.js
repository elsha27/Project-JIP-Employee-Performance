import { supabase } from "./supabase";

/* =====================================================================
   PERFORMANCE ADMIN
   Nilai (0-100) = Kecepatan report (70%) + Kehadiran (30%) + Bonus libur
   ===================================================================== */

/* ---------- konfigurasi ---------- */
export const WEIGHT_SPEED = 0.7;
export const WEIGHT_ATTENDANCE = 0.3;
export const BONUS_PER_HOLIDAY = 2; // per hari Sabtu/Minggu/libur yang admin lapor
export const BONUS_MAX = 10;

// batas hari kerja -> nilai
const SPEED_TIERS = [
  { maxDays: 1, score: 100 },
  { maxDays: 2, score: 85 },
  { maxDays: 3, score: 70 },
  { maxDays: 4, score: 55 },
  { maxDays: 5, score: 40 },
];
const SPEED_FALLBACK = 25; // lebih dari 5 hari kerja

export const speedScore = (days) =>
  SPEED_TIERS.find((t) => days <= t.maxDays)?.score ?? SPEED_FALLBACK;

/* ---------- helper tanggal (format YYYY-MM-DD, zona waktu lokal) ---------- */
const pad2 = (n) => String(n).padStart(2, "0");
export const fmtISO = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const parseISO = (s) => {
  const [y, m, d] = String(s).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};
const lastDayOfMonth = (monthKey) => {
  const [y, m] = monthKey.split("-").map(Number);
  return fmtISO(new Date(y, m, 0));
};
const round2 = (n) => Math.round(n * 100) / 100;

// hari kerja = Senin-Jumat yang bukan hari libur
const isWorkingDay = (d, holidays) => {
  const w = d.getDay();
  return w !== 0 && w !== 6 && !holidays.has(fmtISO(d));
};
export const isWorkingISO = (iso, holidays) => isWorkingDay(parseISO(iso), holidays);

// jumlah hari kerja SETELAH start sampai DENGAN end (hari start tidak dihitung)
export const workingDaysBetween = (start, end, holidays) => {
  if (end <= start) return 0;
  const d = parseISO(start);
  const stop = parseISO(end);
  let n = 0;
  while (d < stop) {
    d.setDate(d.getDate() + 1);
    if (isWorkingDay(d, holidays)) n += 1;
  }
  return n;
};

// jumlah hari kerja dari first sampai last (keduanya dihitung)
export const workingDaysInRange = (first, last, holidays) => {
  if (last < first) return 0;
  const d = parseISO(first);
  const stop = parseISO(last);
  let n = 0;
  while (d <= stop) {
    if (isWorkingDay(d, holidays)) n += 1;
    d.setDate(d.getDate() + 1);
  }
  return n;
};

/* =====================================================================
   PERHITUNGAN MURNI (tanpa database)
   fieldFinishRows : laporan lapangan berstatus Finish milik PMCOW admin ini
                     { report_date, spk_no, work_order }
   adminRows       : semua daily_report_admin milik admin ini
                     { report_date, spk_number, work_order, status_report, field_obstacle }
   holidays        : Set tanggal libur 'YYYY-MM-DD'
   triggerDate     : report_date yang baru diinput (menentukan bulan penilaian)
   today           : 'YYYY-MM-DD'
   ===================================================================== */
export function computeAdminPerformance({
  fieldFinishRows,
  adminRows,
  holidays,
  triggerDate,
  today,
}) {
  const monthKey = triggerDate.slice(0, 7);
  const monthStart = `${monthKey}-01`;
  const monthEnd = lastDayOfMonth(monthKey);
  const asOf = today < monthEnd ? today : monthEnd;

  const keyOf = (spk, wo) => `${spk}|${wo}`;

  // tanggal mulai = tanggal Finish paling awal dari lapangan, per (SPK + work order)
  const fieldStart = {};
  fieldFinishRows.forEach((r) => {
    if (!r.spk_no || !r.work_order || !r.report_date) return;
    const k = keyOf(r.spk_no, r.work_order);
    const date = String(r.report_date).slice(0, 10);
    if (!fieldStart[k] || date < fieldStart[k].date) {
      fieldStart[k] = { date, spk: r.spk_no, work_order: r.work_order };
    }
  });

  const adminByKey = {};
  adminRows.forEach((r) => {
    if (!r.spk_number || !r.work_order) return;
    const k = keyOf(r.spk_number, r.work_order);
    if (!adminByKey[k]) adminByKey[k] = [];
    adminByKey[k].push(r);
  });

  /* ---- A. kecepatan report per segment ---- */
  const segments = [];
  Object.entries(fieldStart).forEach(([k, f]) => {
    if (f.date > asOf) return; // belum ada pada periode ini

    const rows = adminByKey[k] || [];
    const obstacle = rows.some((r) => r.field_obstacle === true); // kendala lapangan
    const finishDates = rows
      .filter((r) => r.status_report === "Finish" && String(r.report_date).slice(0, 10) <= asOf)
      .map((r) => String(r.report_date).slice(0, 10))
      .sort();

    let end = null;
    let done = false;
    if (finishDates.length) {
      end = finishDates[finishDates.length - 1]; // Finish terakhir
      done = true;
      if (end < monthStart) return; // sudah dinilai di bulan sebelumnya
    } else {
      end = asOf; // belum dikerjakan: umur dihitung sampai hari ini
    }

    const days = workingDaysBetween(f.date, end, holidays);
    segments.push({
      spk_number: f.spk,
      work_order: f.work_order,
      field_date: f.date,
      admin_finish_date: done ? end : null,
      done,
      working_days: days,
      score: speedScore(days),
      obstacle, // true -> tidak mengurangi nilai admin
    });
  });

  const scored = segments.filter((s) => !s.obstacle);
  const speed = scored.length
    ? scored.reduce((a, s) => a + s.score, 0) / scored.length
    : null;

  /* ---- B. kehadiran & C. bonus libur ---- */
  const presentDates = new Set(
    adminRows
      .map((r) => String(r.report_date).slice(0, 10))
      .filter((d) => d >= monthStart && d <= asOf),
  );
  let presentWorking = 0;
  let holidayWorked = 0;
  presentDates.forEach((d) => {
    if (isWorkingISO(d, holidays)) presentWorking += 1;
    else holidayWorked += 1;
  });
  const workingDays = workingDaysInRange(monthStart, asOf, holidays);
  const attendance = workingDays > 0 ? Math.min(100, (presentWorking / workingDays) * 100) : 100;
  const bonus = Math.min(BONUS_MAX, holidayWorked * BONUS_PER_HOLIDAY);

  /* ---- nilai akhir ---- */
  // kalau belum ada segment yang dinilai, kehadiran jadi satu-satunya komponen
  const base =
    speed == null ? attendance : speed * WEIGHT_SPEED + attendance * WEIGHT_ATTENDANCE;
  const finalScore = Math.min(100, base + bonus);

  return {
    periodMonth: monthKey,
    speedScore: speed == null ? null : round2(speed),
    attendanceScore: round2(attendance),
    holidayBonus: bonus,
    finalScore: round2(finalScore),
    segmentsTotal: segments.length,
    segmentsScored: scored.length,
    daysPresent: presentWorking,
    workingDays,
    holidayDaysWorked: holidayWorked,
    segments,
  };
}

/* =====================================================================
   AMBIL DATA + SIMPAN SNAPSHOT
   Dipanggil setelah admin berhasil submit daily.
   ===================================================================== */
export async function calculateAndSaveAdminPerformance(adminBatch, triggerDate) {
  // 1. PMCOW yang dipegang admin ini (employees.admin_batch = no_batch admin)
  const { data: pmcows, error: pmcowError } = await supabase
    .from("employees")
    .select("no_batch")
    .eq("admin_batch", adminBatch);
  if (pmcowError) throw pmcowError;
  const pmcowBatches = (pmcows ?? []).map((e) => e.no_batch);

  // 2. laporan lapangan berstatus Finish dari PMCOW tersebut
  let fieldFinishRows = [];
  if (pmcowBatches.length > 0) {
    const { data, error } = await supabase
      .from("field_daily_reports")
      .select("report_date, spk_no, work_order")
      .in("batch_pmcow", pmcowBatches)
      .eq("status", "Finish");
    if (error) throw error;
    fieldFinishRows = data ?? [];
  }

  // 3. semua daily admin milik admin ini
  const { data: adminRows, error: adminError } = await supabase
    .from("daily_report_admin")
    .select("report_date, spk_number, work_order, status_report, field_obstacle")
    .eq("no_batch", adminBatch);
  if (adminError) throw adminError;

  // 4. hari libur (kalau tabelnya belum ada, hanya Sabtu/Minggu yang dilewati)
  const { data: holidayRows, error: holidayError } = await supabase
    .from("holidays")
    .select("holiday_date");
  if (holidayError) console.warn("Tabel holidays belum bisa dibaca:", holidayError.message);
  const holidays = new Set((holidayRows ?? []).map((h) => String(h.holiday_date).slice(0, 10)));

  const result = computeAdminPerformance({
    fieldFinishRows,
    adminRows: adminRows ?? [],
    holidays,
    triggerDate,
    today: fmtISO(new Date()),
  });

  // 5. simpan sebagai riwayat; baris terbaru = performance admin saat ini
  const { error: insertError } = await supabase.from("admin_performance_records").insert([
    {
      no_batch: adminBatch,
      period_month: result.periodMonth,
      trigger_report_date: triggerDate,
      speed_score: result.speedScore,
      attendance_score: result.attendanceScore,
      holiday_bonus: result.holidayBonus,
      final_score: result.finalScore,
      segments_total: result.segmentsTotal,
      segments_scored: result.segmentsScored,
      days_present: result.daysPresent,
      working_days: result.workingDays,
      holiday_days_worked: result.holidayDaysWorked,
      details: result.segments,
    },
  ]);
  if (insertError) throw insertError;

  return result;
}
