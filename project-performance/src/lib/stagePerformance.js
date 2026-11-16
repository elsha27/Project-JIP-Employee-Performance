import { supabase } from "./supabase";

/* =====================================================================
   PERFORMANCE PER TAHAP (ADMIN & DRAFTER)

   Alur: Lapangan Finish  ->  Admin Finish  ->  Drafter Finish
   - ADMIN   : hitungan mulai saat lapangan input segment Finish,
               selesai saat admin input daily dengan segment Finish.
   - DRAFTER : hitungan mulai saat admin input daily dengan segment Finish,
               selesai saat drafter input daily dengan segment Finish.

   Nilai (0-100) = Kecepatan (70%) + Kehadiran (30%) + Bonus libur

   Peran (ADMIN / DRAFTER) mengikuti employees.employee_position dan
   dikirim dari form daily. Tabel daily_report_admin TIDAK perlu kolom role.
   ===================================================================== */

/* ---------- konfigurasi ---------- */
export const WEIGHT_SPEED = 0.7;
export const WEIGHT_ATTENDANCE = 0.3;
export const BONUS_PER_HOLIDAY = 10; // per hari Sabtu/Minggu/libur yang dilaporkan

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
const day10 = (s) => String(s).slice(0, 10);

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
   starts    : saat hitungan dimulai per segment
               [{ spk, work_order, date }]
   ownRows   : daily milik orang ini
               { report_date, spk_number, work_order, status_report, field_obstacle }
   holidays  : Set tanggal libur 'YYYY-MM-DD'
   triggerDate : report_date yang baru diinput (menentukan bulan penilaian)
   today     : 'YYYY-MM-DD'
   ===================================================================== */
export function computeStagePerformance({ starts, ownRows, holidays, triggerDate, today }) {
  const monthKey = triggerDate.slice(0, 7);
  const monthStart = `${monthKey}-01`;
  const monthEnd = lastDayOfMonth(monthKey);
  const asOf = today < monthEnd ? today : monthEnd;

  const keyOf = (spk, wo) => `${spk}|${wo}`;

  // tanggal mulai paling awal per (SPK + work order)
  const startByKey = {};
  starts.forEach((r) => {
    if (!r.spk || !r.work_order || !r.date) return;
    const k = keyOf(r.spk, r.work_order);
    const date = day10(r.date);
    if (!startByKey[k] || date < startByKey[k].date) {
      startByKey[k] = { date, spk: r.spk, work_order: r.work_order };
    }
  });

  const ownByKey = {};
  ownRows.forEach((r) => {
    if (!r.spk_number || !r.work_order) return;
    const k = keyOf(r.spk_number, r.work_order);
    if (!ownByKey[k]) ownByKey[k] = [];
    ownByKey[k].push(r);
  });

  /* ---- A. kecepatan per segment ---- */
  const segments = [];
  Object.entries(startByKey).forEach(([k, f]) => {
    if (f.date > asOf) return; // belum ada pada periode ini

    const rows = ownByKey[k] || [];
    const obstacle = rows.some((r) => r.field_obstacle === true); // kendala lapangan
    const finishDates = rows
      .filter((r) => r.status_report === "Finish" && day10(r.report_date) <= asOf)
      .map((r) => day10(r.report_date))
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
      start_date: f.date,
      finish_date: done ? end : null,
      done,
      working_days: days,
      score: speedScore(days),
      obstacle, // true -> tidak mengurangi nilai
    });
  });

  const scored = segments.filter((s) => !s.obstacle);
  const speed = scored.length ? scored.reduce((a, s) => a + s.score, 0) / scored.length : null;

  /* ---- B. kehadiran & C. bonus libur ---- */
  const presentDates = new Set(
    ownRows
      .map((r) => day10(r.report_date))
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
  const bonus = holidayWorked * BONUS_PER_HOLIDAY;

  /* ---- nilai akhir ---- */
  // kalau belum ada segment yang dinilai, kehadiran jadi satu-satunya komponen
  const base = speed == null ? attendance : speed * WEIGHT_SPEED + attendance * WEIGHT_ATTENDANCE;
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
   role: "ADMIN" | "DRAFTER" (dari employees.employee_position)
   Dipanggil setelah daily berhasil disubmit.
   ===================================================================== */

export async function calculateAndSavePerformance(batch, role, triggerDate) {
  const isDrafter = role === "DRAFTER";

  // 1. daily milik orang ini (satu orang = satu peran sesuai posisinya)
  const { data: myRows, error: myError } = await supabase
    .from("daily_report_admin")
    .select("report_date, spk_number, work_order, status_report, field_obstacle")
    .eq("no_batch", batch);
  if (myError) throw myError;
  const ownRows = myRows ?? [];

  // 2. hari libur (kalau tabelnya belum ada, hanya Sabtu/Minggu yang dilewati)
  const { data: holidayRows, error: holidayError } = await supabase
    .from("holidays")
    .select("holiday_date");
  if (holidayError) console.warn("Tabel holidays belum bisa dibaca:", holidayError.message);
  const holidays = new Set((holidayRows ?? []).map((h) => day10(h.holiday_date)));

  // 3. PMCOW yang dipegang orang ini
  const { data: pmcows, error: pmcowError } = await supabase
    .from("employees")
    .select("no_batch, admin_batch")
    .eq(isDrafter ? "drafter_batch" : "admin_batch", batch);
  if (pmcowError) throw pmcowError;
  const pmcowBatches = (pmcows ?? []).map((e) => e.no_batch);

  // 4. segment yang sudah Finish di lapangan (milik PMCOW tersebut)
  let fieldRows = [];
  if (pmcowBatches.length > 0) {
    const { data, error } = await supabase
      .from("field_daily_reports")
      .select("report_date, spk_no, work_order, batch_pmcow")
      .in("batch_pmcow", pmcowBatches)
      .eq("status", "Finish");
    if (error) throw error;
    fieldRows = data ?? [];
  }

  // 5. saat hitungan dimulai
  let starts = [];
  if (!isDrafter) {
    // ADMIN: sejak lapangan input segment Finish
    starts = fieldRows.map((r) => ({ spk: r.spk_no, work_order: r.work_order, date: r.report_date }));
  } else if (fieldRows.length > 0) {
    // DRAFTER: sejak admin (pemegang PMCOW itu) input daily dengan segment Finish
    const adminOfPmcow = Object.fromEntries((pmcows ?? []).map((p) => [p.no_batch, p.admin_batch]));
    const keyOf = (spk, wo) => `${spk}|${wo}`;

    const adminsByKey = {};
    fieldRows.forEach((r) => {
      const admin = adminOfPmcow[r.batch_pmcow];
      if (!admin) return;
      const k = keyOf(r.spk_no, r.work_order);
      if (!adminsByKey[k]) adminsByKey[k] = { spk: r.spk_no, work_order: r.work_order, admins: new Set() };
      adminsByKey[k].admins.add(admin);
    });

    const allAdmins = [...new Set(Object.values(adminsByKey).flatMap((v) => [...v.admins]))];
    if (allAdmins.length > 0) {
      const { data: adminFinish, error } = await supabase
        .from("daily_report_admin")
        .select("no_batch, report_date, spk_number, work_order")
        .in("no_batch", allAdmins)
        .eq("status_report", "Finish");
      if (error) throw error;

      Object.entries(adminsByKey).forEach(([k, v]) => {
        const dates = (adminFinish ?? [])
          .filter(
            (r) =>
              v.admins.has(r.no_batch) &&
              keyOf(r.spk_number, r.work_order) === k,
          )
          .map((r) => day10(r.report_date))
          .sort();
        // mulai dari Finish admin yang terakhir
        if (dates.length) starts.push({ spk: v.spk, work_order: v.work_order, date: dates[dates.length - 1] });
      });
    }
  }

  const result = computeStagePerformance({
    starts,
    ownRows,
    holidays,
    triggerDate,
    today: fmtISO(new Date()),
  });

  // 6. simpan sebagai riwayat; baris terbaru = performance saat ini
  const record = {
    no_batch: batch,
    role,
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
  };

  let { error: insertError } = await supabase
    .from("admin_performance_records")
    .insert([record]);

  // kalau kolom role belum ada, simpan tanpa role (peran dibaca dari employee_position)
  if (insertError && /role/i.test(insertError.message)) {
    // eslint-disable-next-line no-unused-vars
    const { role: _omit, ...withoutRole } = record;
    ({ error: insertError } = await supabase
      .from("admin_performance_records")
      .insert([withoutRole]));
  }
  if (insertError) throw insertError;

  return result;
}