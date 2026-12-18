import { supabase } from "../lib/supabase";

/* =====================================================================
   KONFIGURASI PERFORMANCE LAPANGAN
   ===================================================================== */

export const WEIGHT_FIELD_ATTENDANCE = 0.3;
export const WEIGHT_FIELD_POINTS = 0.7;

// UTM & On Plot (dihitung per JOB)
// Minimal job harian SUDAH DIHAPUS. Konstanta ini dibiarkan hanya agar
// file lain yang masih meng-import-nya tidak error. Tidak dipakai di hitungan.
export const MINIMUM_DAILY_JOBS = 0;
export const TARGET_DAILY_JOBS = 90; // maksimal job yang dihitung per hari

// PENTING: POINT_PER_JOB hanya untuk POIN KINERJA.
// Tabungan selalu dalam satuan JOB, tidak pernah dikali konstanta ini.
export const POINT_PER_JOB = 1.11;

export const OVERTIME_BONUS_POINTS = 10;

// Pengurangan untuk setiap kendala lapangan.
export const FIELD_OBSTACLE_PENALTY = 5;

// Jenis pekerjaan yang tersedia di dropdown.
export const WORK_TYPES = ["UTM", "On Plot", "Visual", "Marking Sleeve"];

// Visual: 1 km hitungan = 50 meter pipa.
export const VISUAL_METERS_PER_KM = 50;
// Poin per 1 km visual (sesuaikan bobotnya).
export const VISUAL_POINT_PER_KM = 1;

// Marking Sleeve: 1 pair = 1,2 meter pipa.
export const MARKING_METERS_PER_PAIR = 1.2;

// Sumber data hari libur nasional.
export const HOLIDAY_API_URL = "https://api-harilibur.vercel.app/api";

// Kategori hitungan dari jenis pekerjaan.
// UTM, On Plot, dan data lama (kosong) = "job".
export const getWorkCategory = (workType) => {
  const t = String(workType ?? "").trim().toLowerCase();

  if (t.includes("kehadiran")) return "attendance"; // tidak ada job/poin kerja

  // Pekerjaan Lain: "Lain - Job" | "Lain - Panjang" | "Lain - Pairs"
  if (t.startsWith("lain")) {
    if (t.includes("pairs")) return "marking";
    if (t.includes("panjang")) return "visual";
    return "job";
  }

  if (t === "visual") return "visual";
  if (t.includes("marking")) return "marking"; // dihitung dari panjang (pairs)

  return "job";
};

// Visual: hasil berkoma dibulatkan ke atas per segment.
// 75 m = 1,5 km -> 2 km | 200 m = 4 km -> 4 km
// (ganti Math.ceil menjadi Math.round jika ingin pembulatan biasa)
export const meterToVisualKm = (meters) => {
  const km = Number(meters) / VISUAL_METERS_PER_KM;

  if (!Number.isFinite(km) || km <= 0) return 0;

  // 1e-9 menghindari kesalahan floating point (mis. 4.0000000001).
  return Math.ceil(km - 1e-9);
};

// Marking Sleeve: total panjang pipa / 1,2 m = pairs, dibulatkan ke ATAS.
// 220 m / 1,2 = 183,33 -> 184 pairs. Jumlah pairs langsung menjadi poin.
export const meterToMarkingPairs = (meters) => {
  const pairs = Number(meters) / MARKING_METERS_PER_PAIR;

  if (!Number.isFinite(pairs) || pairs <= 0) return 0;

  // 1e-9 menghindari kesalahan floating point (mis. 5.0000000001).
  return Math.ceil(pairs - 1e-9);
};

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

export const parseJob = (value) => {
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
  const safeHolidays = Array.isArray(holidays) ? holidays : [];

  return new Set(
    safeHolidays
      .map((holiday) =>
        normalizeDate(
          typeof holiday === "string" ? holiday : holiday?.holiday_date,
        ),
      )
      .filter(Boolean),
  );
};

/* ---------------- HARI KERJA BULANAN ---------------- */

// Menghitung seluruh hari kerja dalam satu bulan.
export function getWorkingDaysInMonth(period, holidaySet = new Set()) {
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
export function getWorkingDaysInRange(first, last, holidaySet = new Set()) {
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

  const monthEnd = formatISODate(new Date(year, month, 0));

  return today < monthEnd ? today : monthEnd;
};

/* =====================================================================
   PERHITUNGAN PERFORMANCE LAPANGAN
   ===================================================================== */

// Aturan tabungan job harian (dipakai halaman performance dan form daily report).
// SEMUA ANGKA DALAM SATUAN JOB (bukan poin).
// - job > 90  : kelebihannya masuk tabungan (earned), poin dihitung 90 job.
// - job < 90  : dilengkapi dari tabungan sampai maksimal 90 (tanpa minimal job).
export const applyJobSavings = (jobs, previousBalance) => {
  const total = Number(jobs) || 0;
  const previous = Number(previousBalance) || 0;

  let effectiveJobs = total;
  let earned = 0;
  let used = 0;

  if (total > TARGET_DAILY_JOBS) {
    earned = total - TARGET_DAILY_JOBS;
    effectiveJobs = TARGET_DAILY_JOBS;
  } else if (total > 0 && total < TARGET_DAILY_JOBS && previous > 0) {
    const topUp = Math.min(TARGET_DAILY_JOBS - total, previous);

    used = topUp;
    effectiveJobs = total + topUp;
  }

  return { effectiveJobs, earned, used };
};

export function computeFieldPerformance({
  fieldReports = [],
  employees = [],
  holidays = [],
  fieldObstacles = [],
  today = formatISODate(new Date()),
}) {
  const safeReports = Array.isArray(fieldReports) ? fieldReports : [];
  const safeEmployees = Array.isArray(employees) ? employees : [];
  const safeObstacles = Array.isArray(fieldObstacles) ? fieldObstacles : [];

  const holidaySet = buildHolidaySet(holidays);

  /* ---------------- A. PETA KARYAWAN ---------------- */

  // no_batch adalah primary key employees. Nama hanya untuk tampilan,
  // tidak pernah dipakai untuk menentukan identitas anggota crew.
  const employeeByBatch = new Map(
    safeEmployees
      .filter((employee) => String(employee.no_batch ?? "").trim())
      .map((employee) => [String(employee.no_batch).trim(), employee]),
  );

  const getCrewBatches = (report) => {
    const batches = Array.isArray(report.crew_batches)
      ? report.crew_batches
      : [];

    return [...new Set(
      batches
        .map((batch) => String(batch ?? "").trim())
        .filter((batch) => batch && employeeByBatch.has(batch)),
    )];
  };

  /* ---------------- B. TOTAL JOB / KM VISUAL PMCoW PER HARI ---------------- */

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
        jobs: 0, // job UTM + On Plot
        visual_km: 0, // km visual (meter / 50, dibulatkan ke atas per segment)
        marking_length: 0, // total panjang marking sleeve (meter) hari itu
        marking_pairs: 0, // pairs = marking_length / 1,2 (dibulatkan ke atas)
        other_points: 0, // poin visual + marking (job & tabungan dihitung per orang)
      });
    }

    const item = pmcowDay.get(key);
    const category = getWorkCategory(report.work_type);

    if (category === "visual") {
      item.visual_km += meterToVisualKm(parseJob(report.total_length));
    } else if (category === "marking") {
      // Dijumlahkan dulu per hari, pairs dihitung dari total panjang hari itu.
      item.marking_length += parseJob(report.total_length);
    } else if (category === "job") {
      item.jobs += parseJob(report.job);
    }
  });

  /* ---------------- C. POIN VISUAL & MARKING PER PMCoW PER HARI ---------------- */

  // Poin job dan tabungan job dihitung PER ORANG (bagian E), karena crew
  // memiliki tabungan sendiri dan bisa ikut PMCoW yang berbeda tiap hari.
  pmcowDay.forEach((item) => {
    // Laporan setelah hari ini tidak dihitung.
    if (item.report_date > today) return;

    // Visual: per km. Marking: jumlah pairs LANGSUNG menjadi poin (tidak x 1,11).
    const markingPairs = meterToMarkingPairs(item.marking_length);
    item.marking_pairs = markingPairs;

    item.other_points = item.visual_km * VISUAL_POINT_PER_KM + markingPairs;
  });

  /* ---------------- D. PARTISIPASI PERSONEL ---------------- */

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
    addParticipation(item.report_date, item.batch_pmcow, item.batch_pmcow);
  });

  // Crew diidentifikasi langsung dengan employees.no_batch melalui crew_batches.
  // Satu pekerja hanya dihitung sekali per tanggal dan PMCoW, meskipun
  // namanya muncul di beberapa baris segment pada laporan yang sama.
  safeReports.forEach((report) => {
    const date = getDateOnly(report.report_date);
    const pmcow = String(report.batch_pmcow ?? "").trim();

    if (!date || !pmcow) return;

    getCrewBatches(report).forEach((crewBatch) => {
      addParticipation(date, crewBatch, pmcow);
    });
  });

  /* ---------------- E. JOB, TABUNGAN & POIN PER PERSONEL PER HARI ---------------- */

  const personDay = new Map();

  participation.forEach((item) => {
    const date = item.report_date;
    const person = item.person_batch;

    // Jangan menghitung laporan setelah tanggal hari ini.
    if (date > today) return;

    const pmcow = pmcowDay.get(makeKey(date, item.via_pmcow));

    if (!pmcow) return;

    const key = makeKey(date, person);

    if (!personDay.has(key)) {
      personDay.set(key, {
        person_batch: person,
        report_date: date,
        period: getMonthKey(date),
        // Lembur = Sabtu, Minggu, atau tanggal merah.
        is_overtime: isNonWorkingDay(date, holidaySet),
        jobs: 0, // job yang diterima orang ini hari itu (dari PMCoW yang mengajak)
        other_points: 0,
        points: 0,
        visual_km: 0,
        marking_pairs: 0,
        savings_earned: 0, // JOB
        savings_used: 0, // JOB
        pmcows: new Set(),
      });
    }

    // Crew menerima job yang sama dengan PMCoW yang mengajaknya.
    // Jika ikut beberapa PMCoW di hari yang sama, job dijumlahkan.
    const record = personDay.get(key);
    record.jobs += pmcow.jobs;
    record.other_points += pmcow.other_points;
    record.visual_km += pmcow.visual_km;
    record.marking_pairs += pmcow.marking_pairs;
    record.pmcows.add(item.via_pmcow);
  });

  // Tabungan JOB per ORANG (PMCoW maupun crew), berurutan per tanggal.
  // Contoh crew: hari 1 ikut PMCoW A (100 job) -> dihitung 90, tabungan +10.
  // Hari 2 ikut PMCoW B (95 job) -> dihitung 90, tabungan +5 (saldo 15).
  const savingsLedger = new Map(); // person -> [{ date, balance }]
  const savingsBalance = new Map();

  Array.from(personDay.values())
    .sort((a, b) => a.report_date.localeCompare(b.report_date))
    .forEach((item) => {
      const previous = savingsBalance.get(item.person_batch) ?? 0;

      const { effectiveJobs, earned, used } = applyJobSavings(
        item.jobs,
        previous,
      );

      const balance = round2(previous + earned - used);
      savingsBalance.set(item.person_batch, balance);

      if (!savingsLedger.has(item.person_batch)) {
        savingsLedger.set(item.person_batch, []);
      }
      savingsLedger
        .get(item.person_batch)
        .push({ date: item.report_date, balance });

      item.savings_earned = earned;
      item.savings_used = used;

      // POINT_PER_JOB hanya untuk poin, tidak untuk tabungan.
      item.points =
        effectiveJobs * POINT_PER_JOB +
        item.other_points +
        (item.is_overtime ? OVERTIME_BONUS_POINTS : 0);
    });

  // Saldo tabungan (JOB) seseorang pada tanggal tertentu.
  const getSavingsBalanceAt = (person, asOf) => {
    const ledger = savingsLedger.get(person) ?? [];
    let balance = 0;

    for (const entry of ledger) {
      if (entry.date <= asOf) balance = entry.balance;
      else break;
    }

    return balance;
  };

  /* ---------------- E2. PENGURANGAN POIN KENDALA LAPANGAN ---------------- */

  const obstacleDeductions = new Map();
  const processedObstacles = new Set();

  safeObstacles.forEach((obstacle) => {
    if (obstacle.field_obstacle !== true) return;

    const adminBatch = String(obstacle.no_batch ?? "").trim();
    const spkNumber = String(obstacle.spk_number ?? "").trim();
    const workOrder = String(obstacle.work_order ?? "").trim();

    if (!adminBatch || !spkNumber || !workOrder) {
      return;
    }

    // Cari PMCoW yang ditugaskan kepada admin tersebut.
    const assignedPmcows = safeEmployees
      .filter(
        (employee) =>
          String(employee.admin_batch ?? "").trim() === adminBatch,
      )
      .map((employee) => String(employee.no_batch ?? "").trim())
      .filter(Boolean);

    // Cari laporan lapangan pada segment yang sama
    // (PMCoW, SPK, dan Work Order). On Plot tidak punya work_order,
    // sehingga otomatis tidak terkena pengurangan kendala.
    const relatedReports = safeReports.filter(
      (report) =>
        assignedPmcows.includes(String(report.batch_pmcow ?? "").trim()) &&
        String(report.spk_no ?? "").trim() === spkNumber &&
        String(report.work_order ?? "").trim() === workOrder,
    );

    // PMCoW dan crew yang terlibat beserta tanggal laporan terakhirnya.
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

    // Pengurangan dicatat di bulan saat personel mengerjakan segment.
    affectedPeople.forEach((workDate, personBatch) => {
      const obstacleKey = [spkNumber, workOrder, personBatch].join("|");

      // Satu segment hanya mengurangi satu kali per personel.
      if (processedObstacles.has(obstacleKey)) return;

      processedObstacles.add(obstacleKey);

      const monthlyKey = `${personBatch}|${getMonthKey(workDate)}`;

      obstacleDeductions.set(
        monthlyKey,
        (obstacleDeductions.get(monthlyKey) ?? 0) + FIELD_OBSTACLE_PENALTY,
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
        visual_km: 0,
        marking_pairs: 0,
        savings_earned: 0,
        savings_used: 0,
        pmcows: new Set(),
        as_of: asOf,
      });
    }

    const record = monthly.get(key);

    // Total poin termasuk bonus lembur.
    record.total_points += item.points;
    record.visual_km += item.visual_km;
    record.marking_pairs += item.marking_pairs;
    record.savings_earned += item.savings_earned;
    record.savings_used += item.savings_used;
    item.pmcows.forEach((p) => record.pmcows.add(p));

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
    item.total_points = Math.max(0, item.total_points - deduction);
  });

  /* ---------------- G. NILAI AKHIR ---------------- */

  const results = [];

  monthly.forEach((item) => {
    // Total hari kerja satu bulan penuh.
    const weekdays = getWorkingDaysInMonth(item.period, holidaySet);

    const monthStart = `${item.period}-01`;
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
        ? Math.min(item.weekdays_present / workingDaysAsOf, 1) * 100
        : 0;

    // Target poin tetap berdasarkan satu bulan penuh.
    const monthlyPointTarget =
      TARGET_DAILY_JOBS * POINT_PER_JOB * weekdays;

    // Persentase poin tidak dibatasi 100%.
    const pointsPct =
      monthlyPointTarget > 0
        ? (item.total_points / monthlyPointTarget) * 100
        : 0;

    // Nilai akhir: 30% kehadiran + 70% poin.
    const performanceScore =
      attendancePct * WEIGHT_FIELD_ATTENDANCE +
      pointsPct * WEIGHT_FIELD_POINTS;

    const employee = safeEmployees.find(
      (e) => String(e.no_batch) === String(item.person_batch),
    );

    // Saldo tabungan akhir periode (JOB) milik orang ini sendiri.
    const savingsBalanceEnd = getSavingsBalanceAt(item.person_batch, asOf);

    results.push({
      person_batch: item.person_batch,
      employee_name: employee?.employee_name ?? null,
      employee_position: employee?.employee_position ?? null,

      period: item.period,
      as_of: asOf,

      total_points: round2(item.total_points),

      // Informasi pengurangan kendala.
      obstacle_deduction: round2(item.obstacle_deduction ?? 0),

      // Visual & tabungan job (satuan JOB).
      visual_km: round2(item.visual_km),
      marking_pairs: item.marking_pairs,
      savings_earned: round2(item.savings_earned),
      savings_used: round2(item.savings_used),
      savings_balance: round2(savingsBalanceEnd),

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
export function calculateCumulativePerformance(monthlyPerformance = []) {
  const safePerformance = Array.isArray(monthlyPerformance)
    ? monthlyPerformance
    : [];

  const cumulative = new Map();

  safePerformance.forEach((item) => {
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

    employee.total_performance += Number(item.performance_score ?? 0);
    employee.total_months += 1;

    employee.monthly_details.push({
      period: item.period,
      performance_score: Number(item.performance_score ?? 0),
    });
  });

  return Array.from(cumulative.values())
    .map((item) => ({
      ...item,
      total_performance: round2(item.total_performance),
      monthly_details: item.monthly_details.sort((a, b) =>
        a.period.localeCompare(b.period),
      ),
    }))
    .sort((a, b) => {
      if (b.total_performance !== a.total_performance) {
        return b.total_performance - a.total_performance;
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
   SINKRON HARI LIBUR DARI API
   ===================================================================== */

export async function syncHolidays(year) {
  const targetYear = Number(year);

  if (!Number.isInteger(targetYear)) {
    throw new Error("Tahun libur tidak valid");
  }

  const response = await fetch(`${HOLIDAY_API_URL}?year=${targetYear}`);

  if (!response.ok) {
    throw new Error(`API hari libur gagal: HTTP ${response.status}`);
  }

  const data = await response.json();

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(
      `Data hari libur tahun ${targetYear} belum tersedia di API`,
    );
  }

  const rows = data
    .filter((item) => item.is_national_holiday === true)
    .map((item) => ({
      holiday_date: normalizeDate(item.holiday_date),
      holiday_name: String(item.holiday_name ?? "").trim(),
      type: "nasional",
      source: "api",
    }))
    .filter((row) => row.holiday_date && row.holiday_name);

  if (rows.length === 0) {
    throw new Error(
      `Tidak ada libur nasional untuk tahun ${targetYear} pada respons API`,
    );
  }

  const { error } = await supabase.from("holidays").upsert(rows, {
    onConflict: "holiday_date",
    ignoreDuplicates: true,
  });

  if (error) {
    throw new Error(`Gagal menyimpan hari libur: ${error.message}`);
  }

  return rows.length;
}

/* =====================================================================
   AMBIL DATA SUPABASE
   ===================================================================== */

// Mengambil data langsung dari Supabase.
export async function calculateFieldPerformance() {
  const [fieldResult, employeeResult, holidayResult, obstacleResult] =
    await Promise.all([
      supabase
        .from("field_daily_reports")
        .select(
          "report_date, batch_pmcow, job, crew_batches, spk_no, work_order, work_type, total_length",
        ),

      supabase
        .from("employees")
        .select(`
    no_batch,
    created_at,
    employee_name,
    employee_position,
    user_id,
    email,
    admin_batch,
    drafter_batch,
    is_drafter,
    is_admin,
    is_active
  `)
        .order("employee_name", { ascending: true }),

      supabase.from("holidays").select("holiday_date"),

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
    holidays.map((h) => normalizeDate(h.holiday_date).slice(0, 4)),
  );

  const reportYears = new Set(
    fieldReports
      .map((r) => getDateOnly(r.report_date).slice(0, 4))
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
  const monthlyPerformance = await calculateFieldPerformance();

  return calculateCumulativePerformance(monthlyPerformance);
}

/* =====================================================================
   SALDO TABUNGAN JOB PMCoW (untuk form daily report)
   ===================================================================== */

// Mengambil saldo tabungan SEBELUM tanggal laporan untuk satu orang
// (PMCoW), beserta total job pada tanggal tersebut. Hari di mana orang ini
// ikut sebagai crew PMCoW lain juga dihitung, karena tabungan melekat ke
// orang. Semua angka dalam satuan JOB.
export async function fetchPmcowSavings(
  pmcowBatch,
  reportDate = formatISODate(new Date()),
) {
  const batch = String(pmcowBatch ?? "").trim();

  if (!batch) return { balanceBefore: 0, jobsOnDate: 0 };

  // Langkah 1: laporan di mana orang ini PMCoW atau ikut sebagai crew.
  const { data: mine, error } = await supabase
    .from("field_daily_reports")
    .select("report_date, batch_pmcow, crew_batches")
    .or(`batch_pmcow.eq.${batch},crew_batches.cs.{${batch}}`);

  if (error) {
    throw new Error(`Gagal mengambil data tabungan: ${error.message}`);
  }

  // Pasangan tanggal + PMCoW yang diikuti orang ini.
  const joined = new Set();
  const pmcows = new Set();

  (mine ?? []).forEach((row) => {
    const date = getDateOnly(row.report_date);
    const pmcow = String(row.batch_pmcow ?? "").trim();

    if (!date || !pmcow) return;

    joined.add(makeKey(date, pmcow));
    pmcows.add(pmcow);
  });

  if (pmcows.size === 0) return { balanceBefore: 0, jobsOnDate: 0 };

  // Langkah 2: total job (UTM / On Plot) PMCoW tersebut pada hari itu.
  const { data, error: jobError } = await supabase
    .from("field_daily_reports")
    .select("report_date, batch_pmcow, job, work_type")
    .in("batch_pmcow", Array.from(pmcows));

  if (jobError) {
    throw new Error(`Gagal mengambil data tabungan: ${jobError.message}`);
  }

  const perDay = new Map();

  (data ?? []).forEach((row) => {
    if (getWorkCategory(row.work_type) !== "job") return;

    const date = getDateOnly(row.report_date);
    const pmcow = String(row.batch_pmcow ?? "").trim();

    if (!date || !joined.has(makeKey(date, pmcow))) return;

    perDay.set(date, (perDay.get(date) ?? 0) + parseJob(row.job));
  });

  // Hitung saldo berurutan sampai sebelum tanggal laporan.
  let balance = 0;

  Array.from(perDay.keys())
    .sort()
    .forEach((date) => {
      if (date >= reportDate) return;

      const { earned, used } = applyJobSavings(perDay.get(date), balance);

      balance = round2(balance + earned - used);
    });

  return {
    balanceBefore: balance,
    jobsOnDate: perDay.get(reportDate) ?? 0,
  };
}