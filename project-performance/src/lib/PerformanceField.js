import { supabase } from "../lib/supabase";

/* =====================================================================
   KONFIGURASI PERFORMANCE LAPANGAN
   ===================================================================== */

export const WEIGHT_FIELD_ATTENDANCE = 0.3;
export const WEIGHT_FIELD_POINTS = 0.7;

export const MINIMUM_DAILY_JOBS = 30;
export const TARGET_DAILY_JOBS = 90;
export const POINT_PER_JOB = 1.11;

export const OVERTIME_BONUS_POINTS = 10;

// Pengurangan untuk setiap kendala lapangan.
export const FIELD_OBSTACLE_PENALTY = 5;

// Sumber data hari libur nasional.
export const HOLIDAY_API_URL =
  "https://api-harilibur.vercel.app/api";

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

const normalizeDate = (value) => {
  const [year, month, day] = getDateOnly(value).split("-");

  if (!year || !month || !day) return "";

  return `${year}-${pad2(month)}-${pad2(day)}`;
};

const isWeekend = (date) => {
  const day = new Date(`${date}T12:00:00`).getDay();
  return day === 0 || day === 6;
};

// Hari tidak kerja = Sabtu/Minggu ATAU tanggal merah.
const isNonWorkingDay = (date, holidaySet) =>
  isWeekend(date) || holidaySet.has(date);

// Membuat Set tanggal libur dari tabel holidays.
const buildHolidaySet = (holidays = []) => {
  const safeHolidays = Array.isArray(holidays)
    ? holidays
    : [];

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

/* ---------------- HARI KERJA BULANAN ---------------- */

// Menghitung seluruh hari kerja dalam satu bulan.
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

// Kompatibilitas dengan kode lama.
export const getWeekdaysInMonth = getWorkingDaysInMonth;

/* ---------------- HARI KERJA AS OF ---------------- */

// Menghitung hari kerja dari tanggal awal sampai asOf.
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

// Menentukan tanggal asOf berdasarkan bulan penilaian.
export const getAsOfDate = (period, today) => {
  const [year, month] = period.split("-").map(Number);

  const monthEnd = formatISODate(
    new Date(year, month, 0),
  );

  return today < monthEnd ? today : monthEnd;
};

/* =====================================================================
   PERHITUNGAN PERFORMANCE LAPANGAN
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

  /* ---------------- A. PETA KARYAWAN ---------------- */

  const employeeByName = new Map();

  safeEmployees.forEach((employee) => {
    const name = String(
      employee.employee_name ?? "",
    ).trim();

    if (!name) return;

    if (!employeeByName.has(name)) {
      employeeByName.set(name, []);
    }

    employeeByName.get(name).push(employee);
  });

  /* ---------------- B. TOTAL JOB PMCoW PER HARI ---------------- */

  const pmcowDay = new Map();

  safeReports.forEach((report) => {
    const date = getDateOnly(report.report_date);

    const pmcow = String(
      report.batch_pmcow ?? "",
    ).trim();

    if (!date || !pmcow) return;

    const key = makeKey(date, pmcow);

    if (!pmcowDay.has(key)) {
      pmcowDay.set(key, {
        report_date: date,
        batch_pmcow: pmcow,
        jobs: 0,
      });
    }

    // Akumulasi JOB berdasarkan PMCoW dan tanggal.
    pmcowDay.get(key).jobs += parseJob(report.job);
  });

  /* ---------------- C. POIN PMCoW PER HARI ---------------- */

  pmcowDay.forEach((item) => {
    // Minimal 30 JOB untuk memperoleh poin.
    // Tidak ada batas maksimal poin harian.
    item.points =
      item.jobs >= MINIMUM_DAILY_JOBS
        ? item.jobs * POINT_PER_JOB
        : 0;
  });

  /* ---------------- D. PARTISIPASI PERSONEL ---------------- */

  const participation = new Map();

  const addParticipation = (
    date,
    personBatch,
    viaPmcow,
  ) => {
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

    const pmcow = String(
      report.batch_pmcow ?? "",
    ).trim();

    if (!date || !pmcow) return;

    const crewNames = Array.isArray(report.crew_names)
      ? report.crew_names
      : [];

    crewNames.forEach((crewName) => {
      const name = String(crewName ?? "").trim();

      if (!name) return;

      const matchedEmployees =
        employeeByName.get(name) ?? [];

      matchedEmployees.forEach((employee) => {
        if (!employee.no_batch) return;

        addParticipation(
          date,
          employee.no_batch,
          pmcow,
        );
      });
    });
  });

  /* ---------------- E. POIN PER PERSONEL PER HARI ---------------- */

  const personDay = new Map();

  participation.forEach((item) => {
    const date = item.report_date;
    const person = item.person_batch;

    // Jangan menghitung laporan setelah tanggal hari ini.
    if (date > today) return;

    const pmcowKey = makeKey(
      date,
      item.via_pmcow,
    );

    const pmcow = pmcowDay.get(pmcowKey);

    if (!pmcow) return;

    const key = makeKey(date, person);

    // Lembur = Sabtu, Minggu, atau tanggal merah.
    const overtime = isNonWorkingDay(
      date,
      holidaySet,
    );

    if (!personDay.has(key)) {
      personDay.set(key, {
        person_batch: person,
        report_date: date,
        period: getMonthKey(date),
        is_overtime: overtime,
        points: 0,
      });
    }

    // Poin normal + bonus lembur.
    const dailyPoints =
      pmcow.points +
      (overtime ? OVERTIME_BONUS_POINTS : 0);

    // Akumulasi poin jika personel ikut beberapa PMCoW.
    personDay.get(key).points += dailyPoints;
  });

  /* ---------------- E2. PENGURANGAN POIN KENDALA LAPANGAN ---------------- */

  const obstacleDeductions = new Map();
  const processedObstacles = new Set();

  safeObstacles.forEach((obstacle) => {
    if (obstacle.field_obstacle !== true) return;

    const adminBatch = String(
      obstacle.no_batch ?? "",
    ).trim();

    const spkNumber = String(
      obstacle.spk_number ?? "",
    ).trim();

    const workOrder = String(
      obstacle.work_order ?? "",
    ).trim();

    if (!adminBatch || !spkNumber || !workOrder) {
      return;
    }

    // Cari PMCoW yang ditugaskan kepada admin tersebut.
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

    // Cari laporan lapangan pada segment yang sama
    // (PMCoW, SPK, dan Work Order). Tanggal laporan admin
    // tidak dipakai sebagai pencocok karena admin biasanya
    // menginput daily di hari yang berbeda dari lapangan.
    const relatedReports = safeReports.filter(
      (report) =>
        assignedPmcows.includes(
          String(report.batch_pmcow ?? "").trim(),
        ) &&
        String(report.spk_no ?? "").trim() === spkNumber &&
        String(report.work_order ?? "").trim() === workOrder,
    );

    // Menampung PMCoW dan crew yang terlibat beserta
    // tanggal laporan lapangan terakhir mereka di segment ini.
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

      // PMCoW ikut terkena pengurangan.
      touchPerson(report.batch_pmcow, reportDate);

      // Anggota crew ikut terkena pengurangan.
      const crewNames = Array.isArray(report.crew_names)
        ? report.crew_names
        : [];

      crewNames.forEach((crewName) => {
        const name = String(crewName ?? "").trim();

        const matchedEmployees =
          employeeByName.get(name) ?? [];

        matchedEmployees.forEach((employee) => {
          touchPerson(employee.no_batch, reportDate);
        });
      });
    });

    // Terapkan pengurangan poin kendala kepada setiap personel.
    // Pengurangan dicatat di bulan saat personel mengerjakan segment.
    affectedPeople.forEach((workDate, personBatch) => {
      const obstacleKey = [
        spkNumber,
        workOrder,
        personBatch,
      ].join("|");

      // Satu segment hanya mengurangi satu kali per personel,
      // walaupun admin mencentang kendala di beberapa daily.
      if (processedObstacles.has(obstacleKey)) return;

      processedObstacles.add(obstacleKey);

      const monthlyKey = `${personBatch}|${getMonthKey(
        workDate,
      )}`;

      obstacleDeductions.set(
        monthlyKey,
        (obstacleDeductions.get(monthlyKey) ?? 0) +
          FIELD_OBSTACLE_PENALTY,
      );
    });
  });

  /* ---------------- F. REKAP BULANAN ---------------- */

  const monthly = new Map();

  personDay.forEach((item) => {
    const key = `${item.person_batch}|${item.period}`;

    const asOf = getAsOfDate(item.period, today);

    // Laporan setelah tanggal asOf tidak dihitung.
    if (item.report_date > asOf) return;

    if (!monthly.has(key)) {
      monthly.set(key, {
        person_batch: item.person_batch,
        period: item.period,
        total_points: 0,
        weekdays_present: 0,
        overtime_days: 0,
        as_of: asOf,
      });
    }

    const record = monthly.get(key);

    // Total poin termasuk bonus lembur.
    record.total_points += item.points;

    // Lembur tidak menambah kehadiran hari kerja.
    if (item.is_overtime) {
      record.overtime_days += 1;
    } else {
      record.weekdays_present += 1;
    }
  });

  /* ---------------- F2. TERAPKAN PENGURANGAN POIN ---------------- */

  monthly.forEach((item) => {
    const key = `${item.person_batch}|${item.period}`;

    const deduction = obstacleDeductions.get(key) ?? 0;

    item.obstacle_deduction = deduction;

    // Poin tidak boleh kurang dari 0.
    item.total_points = Math.max(
      0,
      item.total_points - deduction,
    );
  });

  /* ---------------- G. NILAI AKHIR ---------------- */

  const results = [];

  monthly.forEach((item) => {
    // Total hari kerja satu bulan penuh.
    const weekdays = getWorkingDaysInMonth(
      item.period,
      holidaySet,
    );

    // Tanggal awal bulan.
    const monthStart = `${item.period}-01`;

    // Tanggal terakhir penilaian.
    const asOf = item.as_of;

    // Hari kerja yang sudah berjalan sampai asOf.
    const workingDaysAsOf = getWorkingDaysInRange(
      monthStart,
      asOf,
      holidaySet,
    );

    // Persentase kehadiran berdasarkan AS OF.
    const attendancePct =
      workingDaysAsOf > 0
        ? Math.min(
            item.weekdays_present / workingDaysAsOf,
            1,
          ) * 100
        : 0;

    // Target poin tetap berdasarkan satu bulan penuh.
    const monthlyPointTarget =
      TARGET_DAILY_JOBS *
      POINT_PER_JOB *
      weekdays;

    // Persentase poin tidak dibatasi 100%.
    const pointsPct =
      monthlyPointTarget > 0
        ? (item.total_points / monthlyPointTarget) * 100
        : 0;

    // Nilai akhir:
    // 30% kehadiran + 70% poin.
    const performanceScore =
      attendancePct * WEIGHT_FIELD_ATTENDANCE +
      pointsPct * WEIGHT_FIELD_POINTS;

    const employee = safeEmployees.find(
      (e) =>
        String(e.no_batch) ===
        String(item.person_batch),
    );

    results.push({
      person_batch: item.person_batch,
      employee_name: employee?.employee_name ?? null,
      employee_position:
        employee?.employee_position ?? null,

      period: item.period,
      as_of: asOf,

      total_points: round2(item.total_points),

      // Informasi pengurangan kendala.
      obstacle_deduction: round2(
        item.obstacle_deduction ?? 0,
      ),

      weekdays_present: item.weekdays_present,
      overtime_days: item.overtime_days,

      // Hari kerja dalam satu bulan penuh.
      weekdays,

      // Hari kerja yang sudah berjalan.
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

// Menjumlahkan performance bulanan setiap karyawan.
export function calculateCumulativePerformance(
  monthlyPerformance = [],
) {
  const safePerformance = Array.isArray(
    monthlyPerformance,
  )
    ? monthlyPerformance
    : [];

  const cumulative = new Map();

  safePerformance.forEach((item) => {
    const batch = String(
      item.person_batch ?? "",
    ).trim();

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

    employee.total_performance += Number(
      item.performance_score ?? 0,
    );

    employee.total_months += 1;

    employee.monthly_details.push({
      period: item.period,
      performance_score: Number(
        item.performance_score ?? 0,
      ),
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
        b.total_performance !==
        a.total_performance
      ) {
        return (
          b.total_performance -
          a.total_performance
        );
      }

      return String(
        a.employee_name ?? "",
      ).localeCompare(
        String(b.employee_name ?? ""),
      );
    })
    .map((item, index) => ({
      ...item,
      rank: index + 1,
    }));
}

/* =====================================================================
   SINKRON HARI LIBUR DARI API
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
      (item) =>
        item.is_national_holiday === true,
    )
    .map((item) => ({
      holiday_date: normalizeDate(
        item.holiday_date,
      ),
      holiday_name: String(
        item.holiday_name ?? "",
      ).trim(),
      type: "nasional",
      source: "api",
    }))
    .filter(
      (row) =>
        row.holiday_date && row.holiday_name,
    );

  if (rows.length === 0) {
    throw new Error(
      `Tidak ada libur nasional untuk tahun ${targetYear} pada respons API`,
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
   AMBIL DATA SUPABASE
   ===================================================================== */

// Mengambil data langsung dari Supabase.
export async function calculateFieldPerformance() {
  const [
    fieldResult,
    employeeResult,
    holidayResult,
    obstacleResult,
  ] = await Promise.all([
    supabase
      .from("field_daily_reports")
      .select(
        "report_date, batch_pmcow, job, crew_names, spk_no, work_order",
      ),

    supabase
      .from("employees")
      .select(
        "no_batch, employee_name, employee_position, admin_batch",
      ),

    supabase
      .from("holidays")
      .select("holiday_date"),

    supabase
      .from("daily_report_office")
      .select(
        "report_date, no_batch, spk_number, work_order, field_obstacle",
      )
      .eq("field_obstacle", true),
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

  if (holidayResult.error) {
    throw new Error(
      `Gagal mengambil data hari libur: ${holidayResult.error.message}`,
    );
  }

  if (obstacleResult.error) {
    throw new Error(
      `Gagal mengambil data kendala lapangan: ${obstacleResult.error.message}`,
    );
  }

  const fieldReports = fieldResult.data ?? [];
  const holidays = holidayResult.data ?? [];
  const employees = employeeResult.data ?? [];
  const fieldObstacles = obstacleResult.data ?? [];

  // Memeriksa ketersediaan data hari libur per tahun.
  const holidayYears = new Set(
    holidays.map((h) =>
      normalizeDate(h.holiday_date).slice(0, 4),
    ),
  );

  const reportYears = new Set(
    fieldReports
      .map((r) =>
        getDateOnly(r.report_date).slice(0, 4),
      )
      .filter(Boolean),
  );

  reportYears.forEach((year) => {
    if (!holidayYears.has(year)) {
      console.warn(
        `[fieldPerformance] Tabel holidays belum berisi data tahun ${year}. ` +
          `Tanggal merah tahun ${year} dihitung sebagai hari kerja. ` +
          `Jalankan syncHolidays(${year}).`,
      );
    }
  });

  return computeFieldPerformance({
    fieldReports,
    employees,
    holidays,
    fieldObstacles,
    today: formatISODate(new Date()),
  });
}

/* =====================================================================
   AMBIL PERFORMANCE KUMULATIF
   ===================================================================== */

// Mengambil performance bulanan lalu menjumlahkannya
// berdasarkan batch karyawan.
export async function calculateCumulativeFieldPerformance() {
  const monthlyPerformance =
    await calculateFieldPerformance();

  return calculateCumulativePerformance(
    monthlyPerformance,
  );
}