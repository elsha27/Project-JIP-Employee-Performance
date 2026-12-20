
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

export const HOLIDAY_API_URL =
  "https://api-harilibur.vercel.app/api";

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

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const normalizeDate = (value) => {
  const [year, month, day] = getDateOnly(value).split("-");

  if (!year || !month || !day) return "";

  return `${year}-${pad2(month)}-${pad2(day)}`;
};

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

const isNonWorkingDay = (date, holidaySet) =>
  isWeekend(date) || holidaySet.has(date);

const buildHolidaySet = (holidays = []) => {
  const safeHolidays = Array.isArray(holidays) ? holidays : [];

  return new Set(
    safeHolidays
      .map((holiday) =>
        normalizeDate(
          typeof holiday === "string"
            ? holiday
            : holiday?.holiday_date,
        ),
      )
      .filter(Boolean),
  );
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

export function getWorkingDaysInMonth(
  period,
  holidaySet = new Set(),
) {
  if (!period) return 0;

  const [year, month] = period.split("-").map(Number);

  const totalDays = new Date(year, month, 0).getDate();

  let workingDays = 0;

  for (let day = 1; day <= totalDays; day += 1) {
    const iso = `${year}-${pad2(month)}-${pad2(day)}`;

    if (!isNonWorkingDay(iso, holidaySet)) {
      workingDays += 1;
    }
  }

  return workingDays;
}

export const getWeekdaysInMonth = getWorkingDaysInMonth;

export function getWorkingDaysInRange(
  first,
  last,
  holidaySet = new Set(),
) {
  if (!first || !last || last < first) return 0;

  const start = new Date(`${first}T12:00:00`);
  const end = new Date(`${last}T12:00:00`);

  let workingDays = 0;

  while (start <= end) {
    const iso = formatISODate(start);

    if (!isNonWorkingDay(iso, holidaySet)) {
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
   PERHITUNGAN PERFORMANCE LAMA
   Tetap disediakan untuk kompatibilitas fungsi lain.
   ===================================================================== */

export function computeFieldPerformance({
  fieldReports = [],
  employees = [],
  holidays = [],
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

  const holidaySet = buildHolidaySet(holidays);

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
        is_overtime: isNonWorkingDay(date, holidaySet),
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
    const weekdays = getWorkingDaysInMonth(
      item.period,
      holidaySet,
    );

    const workingDaysAsOf = getWorkingDaysInRange(
      `${item.period}-01`,
      item.as_of,
      holidaySet,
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
   SINKRON HARI LIBUR
   ===================================================================== */

export async function syncHolidays(year) {
  const targetYear = Number(year);

  if (!Number.isInteger(targetYear)) {
    throw new Error("Tahun libur tidak valid");
  }

  const response = await fetch(
    `${HOLIDAY_API_URL}?year=${targetYear}`,
  );

  if (!response.ok) {
    throw new Error(
      `API hari libur gagal: HTTP ${response.status}`,
    );
  }

  const data = await response.json();

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(
      `Data hari libur tahun ${targetYear} belum tersedia di API`,
    );
  }

  const rows = data
    .filter(
      (item) => item.is_national_holiday === true,
    )
    .map((item) => ({
      holiday_date: normalizeDate(item.holiday_date),
      holiday_name: String(
        item.holiday_name ?? "",
      ).trim(),
      type: "nasional",
      source: "api",
    }))
    .filter(
      (row) => row.holiday_date && row.holiday_name,
    );

  if (rows.length === 0) {
    throw new Error(
      `Tidak ada libur nasional untuk tahun ${targetYear}`,
    );
  }

  const { error } = await supabase
    .from("holidays")
    .upsert(rows, {
      onConflict: "holiday_date",
      ignoreDuplicates: true,
    });

  if (error) {
    throw new Error(
      `Gagal menyimpan hari libur: ${error.message}`,
    );
  }

  return rows.length;
}

/* =====================================================================
   AMBIL PERFORMANCE LANGSUNG DARI SQL VIEW
   ===================================================================== */

export async function calculateFieldPerformance() {
  const { data, error } = await supabase.rpc("get_field_performance");

  if (error) {
    throw new Error(
      `Gagal mengambil data performance: ${error.message}`,
    );
  }

  const sorted = [...(data ?? [])].sort((a, b) => {
    const pa = String(a.period ?? "");
    const pb = String(b.period ?? "");

    if (pa !== pb) return pb.localeCompare(pa);

    return (
      (Number(b.performance_score) || 0) -
      (Number(a.performance_score) || 0)
    );
  });

  return sorted.map((row) => ({
    ...row,

    // Kolom SQL period bertipe DATE.
    // UI memakai format YYYY-MM.
    period: String(row.period ?? "").slice(0, 7),

    total_points: Number(row.total_points) || 0,
    weekdays_present: Number(row.weekdays_present) || 0,
    overtime_days: Number(row.overtime_days) || 0,
    weekdays: Number(row.weekdays) || 0,

    attendance_pct: Number(row.attendance_pct) || 0,
    points_pct: Number(row.points_pct) || 0,
    performance_score: Number(row.performance_score) || 0,

    visual_km: Number(row.visual_km) || 0,
    marking_pairs: Number(row.marking_pairs) || 0,

    savings_earned: Number(row.savings_earned) || 0,
    savings_used: Number(row.savings_used) || 0,
    savings_balance: Number(row.savings_balance) || 0,

    working_days_as_of:
      Number(row.working_days_as_of ?? row.weekdays) || 0,
  }));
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

  const { data: mine, error } = await supabase
    .from("field_daily_reports")
    .select("report_date, batch_pmcow, crew_batches")
    .or(
      `batch_pmcow.eq.${batch},crew_batches.cs.{${batch}}`,
    );

  if (error) {
    throw new Error(
      `Gagal mengambil data tabungan: ${error.message}`,
    );
  }

  const joined = new Set();
  const pmcows = new Set();

  (mine ?? []).forEach((row) => {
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

  const { data, error: jobError } = await supabase
    .from("field_daily_reports")
    .select(
      "report_date, batch_pmcow, job, work_type",
    )
    .in("batch_pmcow", Array.from(pmcows));

  if (jobError) {
    throw new Error(
      `Gagal mengambil data tabungan: ${jobError.message}`,
    );
  }

  const perDay = new Map();

  (data ?? []).forEach((row) => {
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
