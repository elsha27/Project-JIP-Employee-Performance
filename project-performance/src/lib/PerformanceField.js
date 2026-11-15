
import { supabase } from "../lib/supabase";

export const WEIGHT_FIELD_ATTENDANCE = 0.3;
export const WEIGHT_FIELD_POINTS = 0.7;

export const MINIMUM_DAILY_JOBS = 30;
export const TARGET_DAILY_JOBS = 90;
export const POINT_PER_JOB = 1.11;

// Bonus tambahan untuk setiap hari lembur.
export const OVERTIME_BONUS_POINTS = 5;

/* ---------------- HELPER ---------------- */

const pad2 = (n) => String(n).padStart(2, "0");

export const formatISODate = (date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate(),
  )}`;

const getDateOnly = (value) => String(value ?? "").slice(0, 10);

const getMonthKey = (date) => getDateOnly(date).slice(0, 7);

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const parseJob = (value) => {
  const normalized = String(value ?? "").trim().replace(",", ".");

  return /^[0-9]+(\.[0-9]+)?$/.test(normalized)
    ? Number(normalized)
    : 0;
};

const makeKey = (date, batch) =>
  `${date}|${String(batch ?? "").trim()}`;

const isWeekend = (date) => {
  const day = new Date(`${date}T12:00:00`).getDay();
  return day === 0 || day === 6;
};

/* ---------------- HARI KERJA BULANAN ---------------- */

// Senin-Jumat dihitung sebagai hari kerja.
// Sabtu-Minggu tidak dihitung sebagai hari kerja.
export function getWeekdaysInMonth(period) {
  if (!period) return 0;

  const [year, month] = period.split("-").map(Number);
  const totalDays = new Date(year, month, 0).getDate();

  let weekdays = 0;

  for (let day = 1; day <= totalDays; day += 1) {
    const date = new Date(year, month - 1, day);
    const weekday = date.getDay();

    if (weekday !== 0 && weekday !== 6) {
      weekdays += 1;
    }
  }

  return weekdays;
}

/* ---------------- PERHITUNGAN MURNI ---------------- */

export function computeFieldPerformance({
  fieldReports = [],
  employees = [],
}) {
  const safeReports = Array.isArray(fieldReports)
    ? fieldReports
    : [];

  const safeEmployees = Array.isArray(employees)
    ? employees
    : [];

  /* ---------------- PETA KARYAWAN ---------------- */

  const employeeByName = new Map();

  safeEmployees.forEach((employee) => {
    const name = String(employee.employee_name ?? "").trim();

    if (!name) return;

    if (!employeeByName.has(name)) {
      employeeByName.set(name, []);
    }

    employeeByName.get(name).push(employee);
  });

  /* ---------------- A. TOTAL JOB PMCoW PER HARI ---------------- */

  const pmcowDay = new Map();

  safeReports.forEach((report) => {
    const date = getDateOnly(report.report_date);
    const pmcow = String(report.batch_pmcow ?? "").trim();

    if (!date || !pmcow) return;

    const key = makeKey(date, pmcow);

    if (!pmcowDay.has(key)) {
      pmcowDay.set(key, {
        report_date: date,
        batch_pmcow: pmcow,
        jobs: 0,
      });
    }

    // Mengakumulasi seluruh JOB berdasarkan
    // batch PMCoW dan tanggal yang sama.
    pmcowDay.get(key).jobs += parseJob(report.job);
  });

  /* ---------------- B. POIN PMCoW PER HARI ---------------- */

  pmcowDay.forEach((item) => {
    // Minimal 30 JOB untuk memperoleh poin.
    // Tidak ada batas maksimal poin harian.
    item.points =
      item.jobs >= MINIMUM_DAILY_JOBS
        ? item.jobs * POINT_PER_JOB
        : 0;
  });

  /* ---------------- C. PARTISIPASI PERSONEL ---------------- */

  const participation = new Map();

  const addParticipation = (date, personBatch, viaPmcow) => {
    const person = String(personBatch ?? "").trim();
    const pmcow = String(viaPmcow ?? "").trim();

    if (!date || !person || !pmcow) return;

    const key = `${date}|${person}|${pmcow}`;

    participation.set(key, {
      report_date: date,
      person_batch: person,
      via_pmcow: pmcow,
    });
  };

  // PMCoW ikut dihitung sebagai personel.
  pmcowDay.forEach((item) => {
    addParticipation(
      item.report_date,
      item.batch_pmcow,
      item.batch_pmcow,
    );
  });

  // Crew dihitung berdasarkan crew_names.
  safeReports.forEach((report) => {
    const date = getDateOnly(report.report_date);
    const pmcow = String(report.batch_pmcow ?? "").trim();

    if (!date || !pmcow) return;

    const crewNames = Array.isArray(report.crew_names)
      ? report.crew_names
      : [];

    crewNames.forEach((crewName) => {
      const name = String(crewName ?? "").trim();

      if (!name) return;

      const matchedEmployees = employeeByName.get(name) ?? [];

      matchedEmployees.forEach((employee) => {
        if (!employee.no_batch) return;

        addParticipation(date, employee.no_batch, pmcow);
      });
    });
  });

  /* ---------------- D. POIN PER PERSONEL PER HARI ---------------- */

  const personDay = new Map();

  participation.forEach((item) => {
    const date = item.report_date;
    const person = item.person_batch;

    const pmcowKey = makeKey(date, item.via_pmcow);
    const pmcow = pmcowDay.get(pmcowKey);

    if (!pmcow) return;

    const key = makeKey(date, person);

    // Menentukan apakah tanggal termasuk lembur.
    const overtime = isWeekend(date);

    if (!personDay.has(key)) {
      personDay.set(key, {
        person_batch: person,
        report_date: date,
        period: getMonthKey(date),
        is_overtime: overtime,
        points: 0,
      });
    }

    // Hari biasa = poin normal.
    // Hari lembur = poin normal + bonus 2 poin.
    const dailyPoints =
      pmcow.points +
      (overtime ? OVERTIME_BONUS_POINTS : 0);

    // Menambahkan poin ke total personel.
    personDay.get(key).points += dailyPoints;
  });

  /* ---------------- E. REKAP BULANAN ---------------- */

  const monthly = new Map();

  personDay.forEach((item) => {
    const key = `${item.person_batch}|${item.period}`;

    if (!monthly.has(key)) {
      monthly.set(key, {
        person_batch: item.person_batch,
        period: item.period,
        total_points: 0,
        weekdays_present: 0,
        overtime_days: 0,
      });
    }

    const record = monthly.get(key);

    // Total poin sudah termasuk bonus lembur.
    record.total_points += item.points;

    if (item.is_overtime) {
      record.overtime_days += 1;
    } else {
      record.weekdays_present += 1;
    }
  });

  /* ---------------- F. NILAI AKHIR ---------------- */

  const results = [];

  monthly.forEach((item) => {
    const weekdays = getWeekdaysInMonth(item.period);

    // Persentase kehadiran maksimal 100%.
    const attendancePct =
      weekdays > 0
        ? Math.min(item.weekdays_present / weekdays, 1) * 100
        : 0;

    // Target poin bulanan:
    // 90 JOB x 1,11 poin x jumlah hari kerja.
    const monthlyPointTarget =
      TARGET_DAILY_JOBS *
      POINT_PER_JOB *
      weekdays;

    // Persentase poin tidak dibatasi 100%.
    // Bonus lembur ikut menambah persentase.
    const pointsPct =
      monthlyPointTarget > 0
        ? (item.total_points / monthlyPointTarget) * 100
        : 0;

    // Performa akhir:
    // 30% kehadiran + 70% poin.
    const performanceScore =
      attendancePct * WEIGHT_FIELD_ATTENDANCE +
      pointsPct * WEIGHT_FIELD_POINTS;

    const employee = safeEmployees.find(
      (e) =>
        String(e.no_batch) === String(item.person_batch),
    );

    results.push({
      person_batch: item.person_batch,
      employee_name: employee?.employee_name ?? null,
      employee_position: employee?.employee_position ?? null,
      period: item.period,
      total_points: round2(item.total_points),
      weekdays_present: item.weekdays_present,
      overtime_days: item.overtime_days,
      weekdays,
      attendance_pct: round2(attendancePct),
      points_pct: round2(pointsPct),
      performance_score: round2(performanceScore),
    });
  });

  return results.sort((a, b) => {
    if (a.period !== b.period) {
      return b.period.localeCompare(a.period);
    }

    return b.performance_score - a.performance_score;
  });
}

/* ---------------- AMBIL DATA SUPABASE ---------------- */

// Mengambil data langsung dari Supabase.
// Tidak membuat tabel atau mengubah database.
export async function calculateFieldPerformance() {
  const [fieldResult, employeeResult] = await Promise.all([
    supabase
      .from("field_daily_reports")
      .select("report_date, batch_pmcow, job, crew_names"),

    supabase
      .from("employees")
      .select("no_batch, employee_name, employee_position"),
  ]);

  if (fieldResult.error) {
    throw new Error(
      `Gagal mengambil daily report lapangan: ${fieldResult.error.message}`,
    );
  }

  if (employeeResult.error) {
    throw new Error(
      `Gagal mengambil data karyawan: ${employeeResult.error.message}`,
    );
  }

  return computeFieldPerformance({
    fieldReports: fieldResult.data ?? [],
    employees: employeeResult.data ?? [],
  });
}
