import { supabase } from "../lib/supabase";

/* =====================================================================
   KONFIGURASI PERFORMANCE LAPANGAN
   ===================================================================== */

export const WEIGHT_FIELD_ATTENDANCE = 0.3;
export const WEIGHT_FIELD_POINTS = 0.7;

export const MINIMUM_DAILY_JOBS = 0;
export const TARGET_DAILY_JOBS = 90;

export const POINT_PER_JOB = 1.11;
export const OVERTIME_BONUS_POINTS = 10;

export const FIELD_OBSTACLE_PENALTY = 5;

export const WORK_TYPES = [
  "UTM",
  "On Plot",
  "Visual",
  "Marking Sleeve",
];

export const VISUAL_METERS_PER_KM = 50;
export const VISUAL_POINT_PER_KM = 1;

export const MARKING_METERS_PER_PAIR = 1.2;

/* =====================================================================
   HELPER
   ===================================================================== */

const pad2 = (n) => String(n).padStart(2, "0");

export const formatISODate = (date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate(),
  )}`;

const getDateOnly = (value) => String(value ?? "").slice(0, 10);

const getMonthKey = (date) => getDateOnly(date).slice(0, 7);

// "|| 0" mengubah -0 menjadi 0
const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100 || 0;

const makeKey = (date, batch) =>
  `${date}|${String(batch ?? "").trim()}`;

export const parseJob = (value) => {
  const normalized = String(value ?? "").trim().replace(",", ".");

  return /^[0-9]+(\.[0-9]+)?$/.test(normalized)
    ? Number(normalized)
    : 0;
};

const isWeekend = (date) => {
  const day = new Date(`${date}T12:00:00`).getDay();

  return day === 0 || day === 6;
};

/* =====================================================================
   KATEGORI PEKERJAAN
   ===================================================================== */

export const getWorkCategory = (workType) => {
  const t = String(workType ?? "").trim().toLowerCase();

  if (t.includes("kehadiran")) return "attendance";

  if (t.startsWith("lain")) {
    if (t.includes("pairs")) return "marking";
    if (t.includes("panjang")) return "visual";

    return "job";
  }

  if (t === "visual") return "visual";

  if (t.includes("marking")) return "marking";

  return "job";
};

/* =====================================================================
   KONVERSI VISUAL
   ===================================================================== */

export const meterToVisualKm = (meters) => {
  const km = Number(meters) / VISUAL_METERS_PER_KM;

  if (!Number.isFinite(km) || km <= 0) return 0;

  return Math.ceil(km - 1e-9);
};

/* =====================================================================
   KONVERSI MARKING SLEEVE
   ===================================================================== */

export const meterToMarkingPairs = (meters) => {
  const pairs = Number(meters) / MARKING_METERS_PER_PAIR;

  if (!Number.isFinite(pairs) || pairs <= 0) return 0;

  return Math.ceil(pairs - 1e-9);
};

/* =====================================================================
   HARI KERJA
   ===================================================================== */

export function getWorkingDaysInMonth(period) {
  if (!period) return 0;

  const [year, month] = period.split("-").map(Number);

  const totalDays = new Date(year, month, 0).getDate();

  let workingDays = 0;

  for (let day = 1; day <= totalDays; day += 1) {
    const iso = `${year}-${pad2(month)}-${pad2(day)}`;

    if (!isWeekend(iso)) {
      workingDays += 1;
    }
  }

  return workingDays;
}

export const getWeekdaysInMonth = getWorkingDaysInMonth;

export function getWorkingDaysInRange(first, last) {
  if (!first || !last || last < first) return 0;

  const start = new Date(`${first}T12:00:00`);
  const end = new Date(`${last}T12:00:00`);

  let workingDays = 0;

  while (start <= end) {
    const iso = formatISODate(start);

    if (!isWeekend(iso)) {
      workingDays += 1;
    }

    start.setDate(start.getDate() + 1);
  }

  return workingDays;
}

export const getAsOfDate = (period, today) => {
  const [year, month] = period.split("-").map(Number);

  const monthEnd = formatISODate(
    new Date(year, month, 0),
  );

  return today < monthEnd ? today : monthEnd;
};

/* =====================================================================
   TABUNGAN JOB
   ===================================================================== */

export const applyJobSavings = (
  jobs,
  previousBalance,
) => {
  const total = Number(jobs) || 0;
  const previous = Number(previousBalance) || 0;

  let effectiveJobs = total;
  let earned = 0;
  let used = 0;

  if (total > TARGET_DAILY_JOBS) {
    earned = total - TARGET_DAILY_JOBS;
    effectiveJobs = TARGET_DAILY_JOBS;
  } else if (
    total > 0 &&
    total < TARGET_DAILY_JOBS &&
    previous > 0
  ) {
    const topUp = Math.min(
      TARGET_DAILY_JOBS - total,
      previous,
    );

    used = topUp;
    effectiveJobs = total + topUp;
  }

  return {
    effectiveJobs,
    earned,
    used,
  };
};

/* =====================================================================
   PERHITUNGAN PERFORMANCE BULANAN
   ===================================================================== */

export function computeFieldPerformance({
  fieldReports = [],
  employees = [],
  fieldObstacles = [],
  today = formatISODate(new Date()),
}) {
  const safeReports = Array.isArray(fieldReports)
    ? fieldReports
    : [];

  const safeEmployees = Array.isArray(employees)
    ? employees
    : [];

  const safeObstacles = Array.isArray(fieldObstacles)
    ? fieldObstacles
    : [];

  const employeeByBatch = new Map(
    safeEmployees
      .filter((employee) =>
        String(employee.no_batch ?? "").trim(),
      )
      .map((employee) => [
        String(employee.no_batch).trim(),
        employee,
      ]),
  );

  const getCrewBatches = (report) => {
    const batches = Array.isArray(report.crew_batches)
      ? report.crew_batches
      : [];

    return [
      ...new Set(
        batches
          .map((batch) => String(batch ?? "").trim())
          .filter(
            (batch) => batch && employeeByBatch.has(batch),
          ),
      ),
    ];
  };

  const pmcowDay = new Map();

  safeReports.forEach((report) => {
    const date = getDateOnly(report.report_date);
    const pmcow = String(report.batch_pmcow ?? "").trim();

    if (!date || !pmcow || date > today) return;

    const key = makeKey(date, pmcow);

    if (!pmcowDay.has(key)) {
      pmcowDay.set(key, {
        report_date: date,
        batch_pmcow: pmcow,
        jobs: 0,
        visual_km: 0,
        marking_length: 0,
        marking_pairs: 0,
        other_points: 0,
      });
    }

    const item = pmcowDay.get(key);
    const category = getWorkCategory(report.work_type);

    if (category === "visual") {
      item.visual_km += meterToVisualKm(
        parseJob(report.total_length),
      );
    } else if (category === "marking") {
      item.marking_length += parseJob(report.total_length);
    } else if (category === "job") {
      item.jobs += parseJob(report.job);
    }
  });

  pmcowDay.forEach((item) => {
    item.marking_pairs = meterToMarkingPairs(
      item.marking_length,
    );

    item.other_points =
      item.visual_km * VISUAL_POINT_PER_KM +
      item.marking_pairs;
  });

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

  pmcowDay.forEach((item) => {
    addParticipation(
      item.report_date,
      item.batch_pmcow,
      item.batch_pmcow,
    );
  });

  safeReports.forEach((report) => {
    const date = getDateOnly(report.report_date);
    const pmcow = String(report.batch_pmcow ?? "").trim();

    if (!date || !pmcow || date > today) return;

    getCrewBatches(report).forEach((crewBatch) => {
      addParticipation(date, crewBatch, pmcow);
    });
  });

  const personDay = new Map();

  participation.forEach((item) => {
    const date = item.report_date;
    const person = item.person_batch;

    const pmcow = pmcowDay.get(
      makeKey(date, item.via_pmcow),
    );

    if (!pmcow) return;

    const key = makeKey(date, person);

    if (!personDay.has(key)) {
      personDay.set(key, {
        person_batch: person,
        report_date: date,
        period: getMonthKey(date),
        is_overtime: isWeekend(date),
        jobs: 0,
        other_points: 0,
        points: 0,
        visual_km: 0,
        marking_pairs: 0,
        savings_earned: 0,
        savings_used: 0,
        pmcows: new Set(),
      });
    }

    const record = personDay.get(key);

    record.jobs += pmcow.jobs;
    record.other_points += pmcow.other_points;
    record.visual_km += pmcow.visual_km;
    record.marking_pairs += pmcow.marking_pairs;
    record.pmcows.add(item.via_pmcow);
  });

  const savingsBalance = new Map();

  Array.from(personDay.values())
    .sort((a, b) =>
      a.report_date.localeCompare(b.report_date),
    )
    .forEach((item) => {
      const previous =
        savingsBalance.get(item.person_batch) ?? 0;

      const { effectiveJobs, earned, used } =
        applyJobSavings(item.jobs, previous);

      const balance = round2(
        previous + earned - used,
      );

      savingsBalance.set(item.person_batch, balance);

      item.savings_earned = earned;
      item.savings_used = used;

      item.points =
        effectiveJobs * POINT_PER_JOB +
        item.other_points +
        (item.is_overtime
          ? OVERTIME_BONUS_POINTS
          : 0);
    });

  const getSavingsBalanceAt = (person, asOf) => {
    let balance = 0;

    Array.from(personDay.values())
      .filter(
        (item) =>
          item.person_batch === person &&
          item.report_date <= asOf,
      )
      .sort((a, b) =>
        a.report_date.localeCompare(b.report_date),
      )
      .forEach((item) => {
        balance +=
          Number(item.savings_earned) -
          Number(item.savings_used);
      });

    return round2(balance);
  };

  const obstacleDeductions = new Map();
  const processedObstacles = new Set();

  safeObstacles.forEach((obstacle) => {
    if (obstacle.field_obstacle !== true) return;

    const adminBatch = String(obstacle.no_batch ?? "").trim();
    const spkNumber = String(obstacle.spk_number ?? "").trim();
    const workOrder = String(obstacle.work_order ?? "").trim();

    if (!adminBatch || !spkNumber || !workOrder) return;

    const assignedPmcows = safeEmployees
      .filter(
        (employee) =>
          String(employee.admin_batch ?? "").trim() ===
          adminBatch,
      )
      .map((employee) =>
        String(employee.no_batch ?? "").trim(),
      )
      .filter(Boolean);

    const relatedReports = safeReports.filter(
      (report) =>
        assignedPmcows.includes(
          String(report.batch_pmcow ?? "").trim(),
        ) &&
        String(report.spk_no ?? "").trim() === spkNumber &&
        String(report.work_order ?? "").trim() === workOrder,
    );

    const affectedPeople = new Map();

    const touchPerson = (batch, date) => {
      const person = String(batch ?? "").trim();

      if (!person || !date) return;

      const current = affectedPeople.get(person);

      if (!current || date > current) {
        affectedPeople.set(person, date);
      }
    };

    relatedReports.forEach((report) => {
      const reportDate = getDateOnly(report.report_date);

      touchPerson(report.batch_pmcow, reportDate);

      getCrewBatches(report).forEach((crewBatch) => {
        touchPerson(crewBatch, reportDate);
      });
    });

    affectedPeople.forEach((workDate, personBatch) => {
      const obstacleKey = [
        spkNumber,
        workOrder,
        personBatch,
      ].join("|");

      if (processedObstacles.has(obstacleKey)) return;

      processedObstacles.add(obstacleKey);

      const monthlyKey =
        `${personBatch}|${getMonthKey(workDate)}`;

      obstacleDeductions.set(
        monthlyKey,
        (obstacleDeductions.get(monthlyKey) ?? 0) +
          FIELD_OBSTACLE_PENALTY,
      );
    });
  });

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
        visual_km: 0,
        marking_pairs: 0,
        savings_earned: 0,
        savings_used: 0,
        as_of: getAsOfDate(item.period, today),
      });
    }

    const record = monthly.get(key);

    if (item.report_date > record.as_of) return;

    record.total_points += item.points;
    record.visual_km += item.visual_km;
    record.marking_pairs += item.marking_pairs;
    record.savings_earned += item.savings_earned;
    record.savings_used += item.savings_used;

    if (item.is_overtime) {
      record.overtime_days += 1;
    } else {
      record.weekdays_present += 1;
    }
  });

  const results = [];

  monthly.forEach((item) => {
    const weekdays = getWorkingDaysInMonth(item.period);

    const workingDaysAsOf = getWorkingDaysInRange(
      `${item.period}-01`,
      item.as_of,
    );

    const deduction =
      obstacleDeductions.get(
        `${item.person_batch}|${item.period}`,
      ) ?? 0;

    item.total_points = Math.max(
      0,
      item.total_points - deduction,
    );

    const attendancePct =
      workingDaysAsOf > 0
        ? Math.min(
            item.weekdays_present / workingDaysAsOf,
            1,
          ) * 100
        : 0;

    const target =
      TARGET_DAILY_JOBS * POINT_PER_JOB * weekdays;

    const pointsPct =
      target > 0
        ? (item.total_points / target) * 100
        : 0;

    const performanceScore =
      attendancePct * WEIGHT_FIELD_ATTENDANCE +
      pointsPct * WEIGHT_FIELD_POINTS;

    const employee = employeeByBatch.get(
      String(item.person_batch).trim(),
    );

    results.push({
      person_batch: item.person_batch,
      employee_name: employee?.employee_name ?? null,
      employee_position:
        employee?.employee_position ?? null,
      period: item.period,
      as_of: item.as_of,
      total_points: round2(item.total_points),
      obstacle_deduction: round2(deduction),
      visual_km: round2(item.visual_km),
      marking_pairs: item.marking_pairs,
      savings_earned: round2(item.savings_earned),
      savings_used: round2(item.savings_used),
      savings_balance: getSavingsBalanceAt(
        item.person_batch,
        item.as_of,
      ),
      weekdays_present: item.weekdays_present,
      overtime_days: item.overtime_days,
      weekdays,
      working_days_as_of: workingDaysAsOf,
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

/* =====================================================================
   PERFORMANCE KUMULATIF
   ===================================================================== */

export function calculateCumulativePerformance(
  monthlyPerformance = [],
) {
  const cumulative = new Map();

  (Array.isArray(monthlyPerformance)
    ? monthlyPerformance
    : []
  ).forEach((item) => {
    const batch = String(item.person_batch ?? "").trim();

    if (!batch) return;

    if (!cumulative.has(batch)) {
      cumulative.set(batch, {
        person_batch: batch,
        employee_name: item.employee_name,
        employee_position: item.employee_position,
        total_performance: 0,
        total_months: 0,
        monthly_details: [],
      });
    }

    const employee = cumulative.get(batch);

    employee.total_performance +=
      Number(item.performance_score ?? 0);

    employee.total_months += 1;

    employee.monthly_details.push({
      period: item.period,
      performance_score:
        Number(item.performance_score ?? 0),
    });
  });

  return Array.from(cumulative.values())
    .map((item) => ({
      ...item,
      total_performance: round2(
        item.total_performance,
      ),
      monthly_details: item.monthly_details.sort(
        (a, b) => a.period.localeCompare(b.period),
      ),
    }))
    .sort((a, b) => {
      if (
        b.total_performance !== a.total_performance
      ) {
        return (
          b.total_performance - a.total_performance
        );
      }

      return String(a.employee_name ?? "").localeCompare(
        String(b.employee_name ?? ""),
      );
    })
    .map((item, index) => ({
      ...item,
      rank: index + 1,
    }));
}

/* =====================================================================
   AMBIL PERFORMANCE (dihitung di React)
   ===================================================================== */

export async function calculateFieldPerformance() {
  try {
    const [fieldReports, employees, fieldObstacles] = await Promise.all([
      fetchAllRows(() =>
        supabase
          .from("field_daily_reports")
          .select(
            "report_date, batch_pmcow, crew_batches, work_type, job, total_length, spk_no, work_order",
          )
          .order("report_date", { ascending: true })
          .order("id", { ascending: true }),
      ),
      fetchAllRows(() =>
        supabase
          .from("employees")
          .select("no_batch, employee_name, employee_position, admin_batch")
          .order("no_batch", { ascending: true }),
      ),
      fetchAllRows(() =>
        supabase
          .from("daily_report_office")
          .select("no_batch, spk_number, work_order, field_obstacle")
          .eq("field_obstacle", true)
          .order("daily_admin_id", { ascending: true }),
      ),
    ]);

    return computeFieldPerformance({
      fieldReports,
      employees,
      fieldObstacles,
    });
  } catch (error) {
    throw new Error(
      `Gagal mengambil data performance: ${error.message}`,
    );
  }
}

/* =====================================================================
   AMBIL PERFORMANCE KUMULATIF
   ===================================================================== */

export async function calculateCumulativeFieldPerformance() {
  const monthlyPerformance =
    await calculateFieldPerformance();

  return calculateCumulativePerformance(
    monthlyPerformance,
  );
}

/* =====================================================================
   SALDO TABUNGAN JOB PMCoW
   ===================================================================== */

export async function fetchPmcowSavings(
  pmcowBatch,
  reportDate = formatISODate(new Date()),
) {
  const batch = String(pmcowBatch ?? "").trim();

  if (!batch) {
    return {
      balanceBefore: 0,
      jobsOnDate: 0,
    };
  }

  const mine = await fetchAllRows(() =>
    supabase
      .from("field_daily_reports")
      .select("report_date, batch_pmcow, crew_batches")
      .or(`batch_pmcow.eq.${batch},crew_batches.cs.{${batch}}`)
      .order("id", { ascending: true }),
  );

  const joined = new Set();
  const pmcows = new Set();

  mine.forEach((row) => {
    const date = getDateOnly(row.report_date);
    const pmcow = String(
      row.batch_pmcow ?? "",
    ).trim();

    if (!date || !pmcow) return;

    joined.add(makeKey(date, pmcow));
    pmcows.add(pmcow);
  });

  if (pmcows.size === 0) {
    return {
      balanceBefore: 0,
      jobsOnDate: 0,
    };
  }

  const data = await fetchAllRows(() =>
    supabase
      .from("field_daily_reports")
      .select("report_date, batch_pmcow, job, work_type")
      .in("batch_pmcow", Array.from(pmcows))
      .order("id", { ascending: true }),
  );

  const perDay = new Map();

  data.forEach((row) => {
    if (getWorkCategory(row.work_type) !== "job") {
      return;
    }

    const date = getDateOnly(row.report_date);
    const pmcow = String(
      row.batch_pmcow ?? "",
    ).trim();

    if (!date || !joined.has(makeKey(date, pmcow))) {
      return;
    }

    perDay.set(
      date,
      (perDay.get(date) ?? 0) + parseJob(row.job),
    );
  });

  let balance = 0;

  Array.from(perDay.keys())
    .sort()
    .forEach((date) => {
      if (date >= reportDate) return;

      const { earned, used } = applyJobSavings(
        perDay.get(date),
        balance,
      );

      balance = round2(balance + earned - used);
    });

  return {
    balanceBefore: balance,
    jobsOnDate: perDay.get(reportDate) ?? 0,
  };
}

/* =====================================================================
   RINCIAN HARIAN SATU ORANG (untuk kartu performa Teknisi)

   Menghitung ulang di sisi aplikasi dengan aturan yang sama seperti
   computeFieldPerformance, hanya untuk satu orang dan satu bulan:
   - poin harian  = job efektif x POINT_PER_JOB + visual + marking + bonus lembur
   - tabungan job dihitung berurutan dari hari pertama orang tersebut
   - pengurangan  = FIELD_OBSTACLE_PENALTY per (SPK + segment) yang ditandai
                    admin "kendala lapangan", dicatat pada tanggal kerja
                    terakhir orang itu di SPK + segment tersebut

   Asumsi nama tabel/kolom (sesuaikan jika berbeda):
   - field_daily_reports: report_date, batch_pmcow, crew_batches, work_type,
     job, total_length, spk_no, work_order
   - daily_report_office: no_batch (admin), spk_number, work_order,
     field_obstacle, report_date
   - employees: no_batch, admin_batch
   ===================================================================== */

const PAGE_LIMIT = 1000;

async function fetchAllRows(buildQuery) {
  const all = [];

  for (let from = 0; ; from += PAGE_LIMIT) {
    const { data, error } = await buildQuery().range(
      from,
      from + PAGE_LIMIT - 1,
    );

    if (error) throw error;

    all.push(...(data ?? []));

    if (!data || data.length < PAGE_LIMIT) break;
  }

  return all;
}

export async function fetchFieldDailyDetail(
  personBatch,
  period,
  today = formatISODate(new Date()),
) {
  const batch = String(personBatch ?? "").trim();
  const month = String(period ?? "").slice(0, 7);

  const empty = {
    days: [],
    penalties: [],
    totals: { points: 0, penalty_points: 0, net_points: 0 },
    obstacleError: "",
  };

  if (!batch || !month) return empty;

  /* ---------- 1. Laporan yang melibatkan orang ini (seluruh waktu,
                    karena saldo tabungan berjalan lintas bulan) ---------- */

  const mine = await fetchAllRows(() =>
    supabase
      .from("field_daily_reports")
      .select(
        "report_date, batch_pmcow, crew_batches, spk_no, work_order",
      )
      .or(
        `batch_pmcow.eq.${batch},crew_batches.cs.{${batch}}`,
      )
      .order("report_date", { ascending: true }),
  );

  const joined = new Set();
  const pmcows = new Set();

  mine.forEach((row) => {
    const date = getDateOnly(row.report_date);
    const pmcow = String(row.batch_pmcow ?? "").trim();

    if (!date || !pmcow || date > today) return;

    joined.add(makeKey(date, pmcow));
    pmcows.add(pmcow);
  });

  if (pmcows.size === 0) return empty;

  /* ---------- 2. Seluruh laporan milik PMCoW terkait ---------- */

  const pmcowList = Array.from(pmcows);

  const reports = await fetchAllRows(() =>
    supabase
      .from("field_daily_reports")
      .select(
        "report_date, batch_pmcow, work_type, job, total_length, work_order",
      )
      .in("batch_pmcow", pmcowList)
      .order("report_date", { ascending: true }),
  );

  /* ---------- 3. Total per PMCoW per hari ---------- */

  const pmcowDay = new Map();

  reports.forEach((row) => {
    const date = getDateOnly(row.report_date);
    const pmcow = String(row.batch_pmcow ?? "").trim();

    if (!date || !pmcow || date > today) return;
    if (!joined.has(makeKey(date, pmcow))) return;

    const key = makeKey(date, pmcow);

    if (!pmcowDay.has(key)) {
      pmcowDay.set(key, {
        date,
        jobs: 0,
        visual_km: 0,
        marking_length: 0,
        length: 0,
        segments: new Set(),
      });
    }

    const item = pmcowDay.get(key);
    const category = getWorkCategory(row.work_type);
    const length = parseJob(row.total_length);

    item.length += length;

    const workOrder = String(row.work_order ?? "").trim();

    if (workOrder) item.segments.add(workOrder);

    if (category === "visual") {
      item.visual_km += meterToVisualKm(length);
    } else if (category === "marking") {
      item.marking_length += length;
    } else if (category === "job") {
      item.jobs += parseJob(row.job);
    }
  });

  /* ---------- 4. Gabungkan per hari untuk orang ini ---------- */

  const personDay = new Map();

  pmcowDay.forEach((item) => {
    const date = item.date;

    if (!personDay.has(date)) {
      personDay.set(date, {
        date,
        overtime: isWeekend(date),
        jobs: 0,
        visual_km: 0,
        marking_pairs: 0,
        length: 0,
        segments: new Set(),
      });
    }

    const day = personDay.get(date);

    day.jobs += item.jobs;
    day.visual_km += item.visual_km;
    day.marking_pairs += meterToMarkingPairs(item.marking_length);
    day.length += item.length;
    item.segments.forEach((s) => day.segments.add(s));
  });

  // Tabungan job berjalan dari hari pertama, lalu poin harian
  let balance = 0;

  const allDays = Array.from(personDay.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => {
      const balanceBefore = balance;

      const { effectiveJobs, earned, used } = applyJobSavings(
        day.jobs,
        balanceBefore,
      );

      balance = round2(balanceBefore + earned - used);

      const points =
        effectiveJobs * POINT_PER_JOB +
        day.visual_km * VISUAL_POINT_PER_KM +
        day.marking_pairs +
        (day.overtime ? OVERTIME_BONUS_POINTS : 0);

      return {
        date: day.date,
        overtime: day.overtime,
        segments: day.segments.size,
        length: round2(day.length),
        jobs: day.jobs,
        visual_km: day.visual_km,
        marking_pairs: day.marking_pairs,
        savings_earned: round2(earned),
        savings_used: round2(used),
        savings_balance_before: balanceBefore,
        savings_balance: balance,
        points: round2(points),
        penalty: 0,
        net_points: round2(points),
      };
    });

  const days = allDays.filter((d) => d.date.startsWith(month));

  /* ---------- 5. Pengurangan poin (kendala lapangan) ---------- */

  const penalties = [];
  let obstacleError = "";

  try {
    const spkSet = new Set(
      mine
        .map((row) => String(row.spk_no ?? "").trim())
        .filter(Boolean),
    );

    if (spkSet.size > 0) {
      const obstacles = await fetchAllRows(() =>
        supabase
          .from("daily_report_office")
          .select(
            "no_batch, spk_number, work_order, field_obstacle, field_obstacle_note",
          )
          .eq("field_obstacle", true)
          .in("spk_number", Array.from(spkSet))
          .order("daily_admin_id", { ascending: true }),
      );

      const { data: employeeRows, error: employeeError } =
        await supabase
          .from("employees")
          .select("no_batch, admin_batch")
          .in("no_batch", pmcowList);

      if (employeeError) throw employeeError;

      const adminOfPmcow = new Map(
        (employeeRows ?? []).map((e) => [
          String(e.no_batch ?? "").trim(),
          String(e.admin_batch ?? "").trim(),
        ]),
      );

      const processed = new Set();

      obstacles.forEach((obstacle) => {
        const admin = String(obstacle.no_batch ?? "").trim();
        const spk = String(obstacle.spk_number ?? "").trim();
        const workOrder = String(obstacle.work_order ?? "").trim();

        if (!admin || !spk || !workOrder) return;

        const key = `${spk}|${workOrder}`;

        if (processed.has(key)) return;

        // tanggal kerja terakhir orang ini di SPK + segment tersebut,
        // hanya pada laporan PMCoW yang ditugaskan ke admin pelapor
        let lastDate = "";

        mine.forEach((row) => {
          const pmcow = String(row.batch_pmcow ?? "").trim();
          const date = getDateOnly(row.report_date);

          if (
            adminOfPmcow.get(pmcow) === admin &&
            String(row.spk_no ?? "").trim() === spk &&
            String(row.work_order ?? "").trim() === workOrder &&
            date &&
            date <= today &&
            date > lastDate
          ) {
            lastDate = date;
          }
        });

        if (!lastDate) return;

        processed.add(key);

        if (!lastDate.startsWith(month)) return;

        penalties.push({
          date: lastDate,
          spk_number: spk,
          work_order: workOrder,
          admin_batch: admin,
          note: obstacle.field_obstacle_note,
          points: FIELD_OBSTACLE_PENALTY,
        });
      });
    }
  } catch (err) {
    obstacleError = err?.message || String(err);
  }

  penalties.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.spk_number.localeCompare(b.spk_number) ||
      a.work_order.localeCompare(b.work_order),
  );

  penalties.forEach((p) => {
    const day = days.find((d) => d.date === p.date);

    if (!day) return;

    day.penalty += p.points;
    day.net_points = round2(day.points - day.penalty);
  });

  const totalPoints = round2(
    days.reduce((sum, d) => sum + d.points, 0),
  );

  const totalPenalty = round2(
    penalties.reduce((sum, p) => sum + p.points, 0),
  );

  return {
    days,
    penalties,
    totals: {
      points: totalPoints,
      penalty_points: totalPenalty,
      // sama seperti perhitungan bulanan: tidak boleh di bawah nol
      net_points: round2(Math.max(0, totalPoints - totalPenalty)),
    },
    obstacleError,
  };
}