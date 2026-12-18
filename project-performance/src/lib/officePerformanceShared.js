import { supabase } from "./supabase";

/* =====================================================================
   BERKAS BERSAMA PERFORMANCE KANTOR (netral, TANPA parameter peran)

   ATURAN PENILAIAN (versi 2)
   - Admin  : volume kerja = JOINT yang dikerjakan.
     Drafter: volume kerja = LENGTH yang dikerjakan.
     Joint dihitung dari rentang joint (dari-sampai) tiap input daily, dijumlah per hari.
     Length = joint x (total length segment / total joint segment) dari laporan lapangan.
   - Poin bulanan = volume x 70% + skor kehadiran x 30%
       skor kehadiran = hari hadir / hari kerja x 100  + 5 per hari lembur
   - Hari kerja = seluruh hari kerja bulan itu (kalau bulan berjalan: sampai hari ini),
     jadi hari tidak masuk tetap ikut sebagai pembagi.
   - Standar PER BULAN (per peran) = rata-rata seluruh orang di peran itu dari
       volume / hari kerja   (joint atau length per hari)
       segment / hari kerja  (jumlah segment yang dikerjakan per hari)
   - Yang volume per harinya di bawah standar ditandai "Di bawah standar".
   - Karyawan berperan ganda: kehadirannya dihitung dari daily di peran mana pun.
     Bulan tanpa daily di suatu peran hanya menampilkan kehadiran (tidak masuk standar).
   ===================================================================== */

/* ---------- konfigurasi ---------- */
export const WEIGHT_VOLUME = 0.7;
export const WEIGHT_ATTENDANCE = 0.3;
export const OVERTIME_ATTENDANCE_BONUS = 5; // ditambah ke skor kehadiran (skala 0-100) per hari lembur
export const SUPABASE_PAGE_SIZE = 1000;

/* ---------- helper tanggal (format YYYY-MM-DD, zona waktu lokal) ---------- */
const padTwoDigits = (n) => String(n).padStart(2, "0");
export const formatISODate = (date) =>
  `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}`;
export const parseISODate = (text) => {
  const [year, month, day] = String(text).slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
};
export const sliceDay = (text) => String(text).slice(0, 10);
export const lastDayOfMonth = (monthKey) => {
  const [year, month] = monthKey.split("-").map(Number);
  return formatISODate(new Date(year, month, 0));
};
export const firstDayOfMonthShifted = (monthKey, deltaMonths) => {
  const [year, month] = monthKey.split("-").map(Number);
  return formatISODate(new Date(year, month - 1 + deltaMonths, 1));
};
// pembulatan ke atas untuk angka per hari dan standar (tanpa koma)
export const roundUpWhole = (n) => (n == null ? null : Math.ceil(Number(n) - 1e-9));
export const roundTwoDecimals = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const makeSegmentKey = (spkNumber, workOrder) => `${spkNumber}|${workOrder}`;

// hari kerja = Senin-Jumat yang bukan hari libur
const isWorkingDate = (date, holidays) => {
  const weekday = date.getDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(formatISODate(date));
};
export const isWorkingISO = (iso, holidays) => isWorkingDate(parseISODate(iso), holidays);

// jumlah hari kerja SETELAH start sampai DENGAN end (hari start tidak dihitung)
export const workingDaysBetween = (start, end, holidays) => {
  if (end <= start) return 0;
  const cursor = parseISODate(start);
  const stop = parseISODate(end);
  let count = 0;
  while (cursor < stop) {
    cursor.setDate(cursor.getDate() + 1);
    if (isWorkingDate(cursor, holidays)) count += 1;
  }
  return count;
};

// jumlah hari kerja dari first sampai last (keduanya dihitung)
export const workingDaysInRange = (first, last, holidays) => {
  if (last < first) return 0;
  const cursor = parseISODate(first);
  const stop = parseISODate(last);
  let count = 0;
  while (cursor <= stop) {
    if (isWorkingDate(cursor, holidays)) count += 1;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
};

// hari pengerjaan: hari kerja setelah start sampai end. Kalau end jatuh di
// Sabtu/Minggu/tanggal merah, hari end itu tetap dihitung 1 hari.
export const processingDays = (start, end, holidays) => {
  if (end <= start) return 0;
  return workingDaysBetween(start, end, holidays) + (isWorkingISO(end, holidays) ? 0 : 1);
};

/* ---------- akses data Supabase yang netral ---------- */

// membaca semua halaman (batas bawaan Supabase 1000 baris per permintaan)
// buildQuery harus mengembalikan query BARU dengan order yang pasti
export async function fetchAllPages(buildQuery) {
  const rows = [];
  for (let from = 0; ; from += SUPABASE_PAGE_SIZE) {
    const { data, error } = await buildQuery().range(from, from + SUPABASE_PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < SUPABASE_PAGE_SIZE) break;
  }
  return rows;
}

// kalau tabel holidays belum bisa dibaca, hanya Sabtu/Minggu yang dilewati
export async function fetchHolidayDateSet() {
  const { data, error } = await supabase.from("holidays").select("holiday_date");
  if (error) {
    console.warn("Tabel holidays belum bisa dibaca:", error.message);
    return new Set();
  }
  return new Set((data ?? []).map((row) => sliceDay(row.holiday_date)));
}

export const MARKING_SLEEVE_POINTS = 5; // poin Admin per SPOT marking sleeve (tanpa joint)
export const LATE_SEGMENT_PENALTY = 10; // pengurangan per segment yang diinput lewat tanggal close SPK

// tanggal close SPK: { [spk_number]: "YYYY-MM-DD" | null }
export async function fetchSpkCloseDates(spkNumbers) {
  const unique = [...new Set(spkNumbers.filter((value) => value != null))];
  const result = {};
  for (let start = 0; start < unique.length; start += 100) {
    const chunk = unique.slice(start, start + 100);
    const { data, error } = await supabase.from("spk").select("spk_number, close_spk").in("spk_number", chunk);
    if (error) {
      console.warn("Tanggal close SPK belum bisa dibaca:", error.message);
      return result;
    }
    (data ?? []).forEach((row) => {
      result[String(row.spk_number)] = row.close_spk ? sliceDay(row.close_spk) : null;
    });
  }
  return result;
}

// semua laporan lapangan (status apa pun) untuk daftar SPK, dipecah per 100 SPK
export async function fetchFieldRowsBySpk(spkNumbers) {
  const uniqueSpkNumbers = [...new Set(spkNumbers.filter((value) => value != null))];
  const rows = [];
  for (let start = 0; start < uniqueSpkNumbers.length; start += 100) {
    const chunk = uniqueSpkNumbers.slice(start, start + 100);
    const chunkRows = await fetchAllPages(() =>
      supabase
        .from("field_daily_reports")
        .select("id, report_date, spk_no, work_order, work_type, status, total_joints, total_length, end_joint")
        .in("spk_no", chunk)
        .order("report_date", { ascending: true })
        .order("id", { ascending: true }),
    );
    rows.push(...chunkRows);
  }
  return rows;
}

/* ---------- length dan tanggal Finish lapangan per segment ---------- */

// per (SPK + work order) dari input lapangan:
// - totalJoints = NOMOR JOINT TERAKHIR (end_joint) pada laporan yang berstatus Finish;
//   kalau belum ada yang Finish, end_joint tertinggi sejauh ini; kalau end_joint tidak terisi,
//   jumlah total_joints (cadangan). Segment yang dikerjakan beberapa hari (Continue lalu Finish)
//   tidak dijumlah dobel.
// - totalLength = jumlah total_length per jenis kerja (UTM / Visual), diambil yang terbesar
//   supaya laporan UTM dan Visual untuk segment yang sama tidak dihitung dua kali.
// - fieldFinishDate = tanggal Finish lapangan TERAKHIR
export const buildFieldSegmentInfo = (fieldRows) => {
  const infoBySegment = {};
  fieldRows.forEach((row) => {
    if (row.spk_no == null || row.work_order == null) return;
    const segmentKey = makeSegmentKey(row.spk_no, row.work_order);
    if (!infoBySegment[segmentKey]) {
      infoBySegment[segmentKey] = {
        fieldFinishDate: null,
        totalJoints: 0,
        totalLength: 0,
        lengthPerJoint: 0,
        finishEndJoint: 0,
        anyEndJoint: 0,
        summedJoints: 0,
        lengthByWorkType: {},
        isMarkingSleeve: false,
      };
    }
    const entry = infoBySegment[segmentKey];
    const endJoint = Number(row.end_joint) || 0;
    entry.anyEndJoint = Math.max(entry.anyEndJoint, endJoint);
    entry.summedJoints += Number(row.total_joints) || 0;
    const workType = String(row.work_type ?? "");
    if (workType.toLowerCase().includes("marking")) entry.isMarkingSleeve = true;
    entry.lengthByWorkType[workType] = (entry.lengthByWorkType[workType] ?? 0) + (Number(row.total_length) || 0);
    if (String(row.status ?? "").trim().toLowerCase() === "finish") {
      entry.finishEndJoint = Math.max(entry.finishEndJoint, endJoint);
      const date = sliceDay(row.report_date);
      if (!entry.fieldFinishDate || date > entry.fieldFinishDate) entry.fieldFinishDate = date;
    }
  });
  Object.values(infoBySegment).forEach((entry) => {
    entry.totalJoints = entry.finishEndJoint || entry.anyEndJoint || entry.summedJoints;
    entry.totalLength = Math.max(0, ...Object.values(entry.lengthByWorkType));
    entry.lengthPerJoint = entry.totalJoints > 0 ? entry.totalLength / entry.totalJoints : 0;
  });
  return infoBySegment;
};

// semua daily kantor (semua peran) pada satu bulan sampai tanggal akhir hitung
export async function fetchMonthDailyRows(monthKey, lastDate) {
  return fetchAllPages(() =>
    supabase
      .from("daily_report_office")
      .select(
        "daily_admin_id, no_batch, report_date, report_role, spk_number, work_order, start_joint, end_joint, status_report, spot_names",
      )
      .gte("report_date", `${monthKey}-01`)
      .lte("report_date", lastDate)
      .order("report_date", { ascending: true })
      .order("daily_admin_id", { ascending: true }),
  );
}

// karyawan yang memiliki suatu peran (posisi utama atau peran tambahan)
export async function fetchBatchesWithRole(roleName) {
  const { data, error } = await supabase
    .from("employees")
    .select("no_batch, employee_position, is_admin, is_drafter");
  if (error) throw error;
  return new Set(
    (data ?? [])
      .filter((row) => {
        const position = String(row.employee_position ?? "").trim().toUpperCase();
        const flag = roleName === "ADMIN" ? row.is_admin : row.is_drafter;
        return position === roleName || flag === true;
      })
      .map((row) => row.no_batch),
  );
}

// tanggal akhir hitung: bulan berjalan sampai hari ini, bulan lalu sampai akhir bulan
export const lastCalculationDate = (monthKey, today) => {
  const monthEnd = lastDayOfMonth(monthKey);
  return today < monthEnd ? today : monthEnd;
};

/* =====================================================================
   VOLUME KERJA PER HARI PER SEGMENT
   Joint UNIK yang dikerjakan tiap orang (joint yang sudah pernah diinput orang
   yang sama pada segment yang sama, misalnya revisi, tidak dihitung dua kali).
   ===================================================================== */
const MAXIMUM_JOINT_RANGE_SIZE = 100000;
export function buildWorkItems({ dailyRows, fieldSegmentInfo, spkCloseDates = {}, unit = "joint" }) {
  const isLate = (spkNumber, date) => {
    const closeDate = spkCloseDates?.[String(spkNumber)];
    return Boolean(closeDate) && date > closeDate;
  };
  const isMarkingRow = (row) =>
    unit === "joint" &&
    row.spk_number &&
    row.work_order &&
    fieldSegmentInfo?.[makeSegmentKey(row.spk_number, row.work_order)]?.isMarkingSleeve === true;

  const markingRows = dailyRows.filter(isMarkingRow);
  const jointRows = dailyRows.filter((row) => !isMarkingRow(row));
  const usableRows = jointRows
    .filter(
      (row) =>
        row.spk_number &&
        row.work_order &&
        row.start_joint != null &&
        row.end_joint != null &&
        Number(row.end_joint) >= Number(row.start_joint) &&
        Number(row.end_joint) - Number(row.start_joint) < MAXIMUM_JOINT_RANGE_SIZE,
    )
    .sort(
      (a, b) =>
        sliceDay(a.report_date).localeCompare(sliceDay(b.report_date)) ||
        String(a.daily_admin_id).localeCompare(String(b.daily_admin_id)),
    );

  const coveredJointsByPersonSegment = {};
  const itemsByKey = {};

  usableRows.forEach((row) => {
    const segmentKey = makeSegmentKey(row.spk_number, row.work_order);
    const personSegmentKey = `${row.no_batch}|${segmentKey}`;
    if (!coveredJointsByPersonSegment[personSegmentKey]) {
      coveredJointsByPersonSegment[personSegmentKey] = new Set();
    }
    const coveredJoints = coveredJointsByPersonSegment[personSegmentKey];

    let newJoints = 0;
    for (let joint = Number(row.start_joint); joint <= Number(row.end_joint); joint += 1) {
      if (!coveredJoints.has(joint)) {
        coveredJoints.add(joint);
        newJoints += 1;
      }
    }
    if (newJoints === 0) return;

    const date = sliceDay(row.report_date);
    const itemKey = `${personSegmentKey}|${date}`;
    const lengthPerJoint = fieldSegmentInfo?.[segmentKey]?.lengthPerJoint ?? 0;
    if (!itemsByKey[itemKey]) {
      itemsByKey[itemKey] = {
        noBatch: row.no_batch,
        date,
        spkNumber: Number(row.spk_number),
        workOrder: Number(row.work_order),
        jointsWorked: 0,
        lengthWorked: 0,
        lengthMissing: lengthPerJoint <= 0,
        ranges: [],
        status: null,
        late: isLate(row.spk_number, date),
        marking: false,
      };
    }
    const item = itemsByKey[itemKey];
    item.jointsWorked += newJoints;
    item.lengthWorked += newJoints * lengthPerJoint;
    item.ranges.push(`${row.start_joint}-${row.end_joint}`);
    item.status = row.status_report ?? item.status;
  });

  // Admin + segment marking sleeve: tanpa joint, 5 poin per SPOT unik (per orang per segment)
  const coveredSpotsByPersonSegment = {};
  markingRows
    .sort(
      (a, b) =>
        sliceDay(a.report_date).localeCompare(sliceDay(b.report_date)) ||
        String(a.daily_admin_id).localeCompare(String(b.daily_admin_id)),
    )
    .forEach((row) => {
      const segmentKey = makeSegmentKey(row.spk_number, row.work_order);
      const personSegmentKey = `${row.no_batch}|${segmentKey}`;
      const date = sliceDay(row.report_date);
      const late = isLate(row.spk_number, date);
      const itemKey = `${personSegmentKey}|${date}|marking`;
      if (!coveredSpotsByPersonSegment[personSegmentKey]) coveredSpotsByPersonSegment[personSegmentKey] = new Set();
      const covered = coveredSpotsByPersonSegment[personSegmentKey];

      const names = Array.isArray(row.spot_names) ? row.spot_names : [];
      const newSpots = [];
      names.forEach((rawName) => {
        const name = String(rawName ?? "").trim();
        const key = name.toLowerCase();
        if (!name || covered.has(key)) return;
        covered.add(key);
        newSpots.push(name);
      });

      if (!itemsByKey[itemKey]) {
        itemsByKey[itemKey] = {
          noBatch: row.no_batch,
          segmentKey,
          date,
          spkNumber: Number(row.spk_number),
          workOrder: Number(row.work_order),
          jointsWorked: 0,
          lengthWorked: 0,
          lengthMissing: false,
          ranges: [],
          spots: [],
          status: row.status_report ?? null,
          late,
          marking: true,
        };
      }
      const item = itemsByKey[itemKey];
      item.status = row.status_report ?? item.status;
      item.spots.push(...newSpots);
      if (!late) item.jointsWorked += newSpots.length * MARKING_SLEEVE_POINTS;
    });

  return Object.values(itemsByKey);
}

/* =====================================================================
   RUMUS MURNI: hasil satu peran untuk satu bulan, SEMUA orang sekaligus
   (standar berasal dari rata-rata seluruh orang, jadi harus dihitung bersama)

   unit: "joint" (Admin) atau "length" (Drafter)
   roleRows: daily peran ini pada bulan itu (semua orang)
   allRows : daily semua peran pada bulan itu (untuk kehadiran lintas peran)
   extraBatches: orang yang harus ikut dihitung walau tidak punya daily di peran ini
   ===================================================================== */
export function calculateRoleMonth({
  unit,
  monthKey,
  today,
  holidays,
  roleRows,
  allRows,
  fieldSegmentInfo = {},
  spkCloseDates = {},
  extraBatches = [],
}) {
  const lastDate = lastCalculationDate(monthKey, today);
  const workingDays = workingDaysInRange(`${monthKey}-01`, lastDate, holidays);
  const toUnits = (item) => (unit === "length" ? item.lengthWorked : item.jointsWorked);

  const workItems = buildWorkItems({ dailyRows: roleRows, fieldSegmentInfo, spkCloseDates, unit });

  const roleDatesByBatch = {};
  roleRows.forEach((row) => {
    if (!roleDatesByBatch[row.no_batch]) roleDatesByBatch[row.no_batch] = new Set();
    roleDatesByBatch[row.no_batch].add(sliceDay(row.report_date));
  });
  const anyRoleDatesByBatch = {};
  allRows.forEach((row) => {
    if (!anyRoleDatesByBatch[row.no_batch]) anyRoleDatesByBatch[row.no_batch] = new Set();
    anyRoleDatesByBatch[row.no_batch].add(sliceDay(row.report_date));
  });

  const batches = [...new Set([...Object.keys(roleDatesByBatch), ...extraBatches])];

  const people = batches.map((noBatch) => {
    const roleDates = roleDatesByBatch[noBatch] ?? new Set();
    const hasRoleData = roleDates.size > 0;
    const attendanceDates = [...(anyRoleDatesByBatch[noBatch] ?? new Set())].sort();
    const ownItems = workItems.filter((item) => item.noBatch === noBatch);

    let daysPresent = 0;
    let overtimeDays = 0;
    const dailies = attendanceDates.map((date) => {
      const working = isWorkingISO(date, holidays);
      const crossRole = !roleDates.has(date);
      const items = ownItems.filter((item) => item.date === date);
      const countedItems = items.filter((item) => !item.late);
      const lateCount = items.length - countedItems.length;
      const penalty = lateCount * LATE_SEGMENT_PENALTY;
      const units = countedItems.reduce((sum, item) => sum + toUnits(item), 0);
      const overtime = !working;
      if (working) daysPresent += 1;
      else if (!crossRole) overtimeDays += 1;

      // poin harian BELUM berbobot: bobot 70% / 30% baru diterapkan setelah sebulan
      const volumePoints = units;
      const attendanceScoreOfDay = working
        ? workingDays > 0
          ? 100 / workingDays
          : 0
        : crossRole
          ? 0
          : OVERTIME_ATTENDANCE_BONUS;
      const attendancePoints = attendanceScoreOfDay;
      return {
        date,
        overtime,
        cross_role: crossRole,
        units,
        segments: countedItems.length,
        late_segments: lateCount,
        penalty_points: penalty,
        volume_points: roundTwoDecimals(volumePoints),
        attendance_points: roundTwoDecimals(attendancePoints),
        total_points: roundTwoDecimals(volumePoints + attendancePoints - penalty),
        works: items.map((item) => ({
          spk_number: item.spkNumber,
          work_order: item.workOrder,
          joint_ranges: item.ranges.join(", "),
          joints_worked: item.jointsWorked,
          length_worked: roundTwoDecimals(item.lengthWorked),
          length_missing: unit === "length" && item.lengthMissing,
          status: item.status,
          marking_sleeve: item.marking,
          spots: item.spots ?? [],
          late: item.late,
          penalty: item.late ? LATE_SEGMENT_PENALTY : 0,
        })),
      };
    });

    const countedOwnItems = ownItems.filter((item) => !item.late);
    const lateSegmentCount = ownItems.length - countedOwnItems.length;
    const markingSleeveCount = countedOwnItems
      .filter((item) => item.marking)
      .reduce((sum, item) => sum + (item.spots?.length ?? 0), 0); // jumlah spot yang dihargai
    const penaltyPoints = lateSegmentCount * LATE_SEGMENT_PENALTY;
    const totalUnits = countedOwnItems.reduce((sum, item) => sum + toUnits(item), 0);
    const totalSegments = countedOwnItems.length; // segment per hari dijumlah selama sebulan
    const attendanceScore =
      (workingDays > 0 ? (daysPresent / workingDays) * 100 : 0) + OVERTIME_ATTENDANCE_BONUS * overtimeDays;
    const volumePoints = hasRoleData ? totalUnits * WEIGHT_VOLUME : 0;
    const attendancePoints = attendanceScore * WEIGHT_ATTENDANCE;

    return {
      noBatch,
      periodMonth: monthKey,
      hasRoleData,
      workingDays,
      daysPresent,
      overtimeDays,
      attendanceScore,
      totalUnits,
      totalSegments,
      volumePoints,
      attendancePoints,
      penaltyPoints,
      lateSegmentCount,
      markingSleeveCount,
      monthlyTotalPoints: volumePoints + attendancePoints - penaltyPoints,
      unitsPerDay: hasRoleData && workingDays > 0 ? roundUpWhole(totalUnits / workingDays) : null,
      segmentsPerDay: hasRoleData && workingDays > 0 ? roundUpWhole(totalSegments / workingDays) : null,
      dailies,
    };
  });

  // standar bulan ini = rata-rata orang yang punya daily di peran ini
  const sample = people.filter((person) => person.hasRoleData && person.unitsPerDay != null);
  const average = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
  // rata-rata dihitung dari angka asli (belum dibulatkan), hasil standar dibulatkan ke atas
  const rawUnitsPerDay = (person) => (person.workingDays > 0 ? person.totalUnits / person.workingDays : 0);
  const rawSegmentsPerDay = (person) => (person.workingDays > 0 ? person.totalSegments / person.workingDays : 0);
  const standardUnitsPerDay = roundUpWhole(average(sample.map(rawUnitsPerDay)));
  const standardSegmentsPerDay = roundUpWhole(average(sample.map(rawSegmentsPerDay)));

  return people.map((person) => ({
    ...person,
    standardUnitsPerDay,
    standardSegmentsPerDay,
    standardSamplePeople: sample.length,
    belowStandard:
      person.hasRoleData && person.unitsPerDay != null && standardUnitsPerDay != null
        ? person.unitsPerDay < standardUnitsPerDay - 1e-9
        : null,
  }));
}

// baris yang disimpan ke tabel riwayat (nama tabel dipilih oleh pemanggil)
export const buildPerformanceRecord = (triggerDate, result) => ({
  no_batch: result.noBatch,
  period_month: result.periodMonth,
  trigger_report_date: triggerDate,
  attendance_only: !result.hasRoleData,
  total_work_units: roundTwoDecimals(result.totalUnits),
  total_segments: result.totalSegments,
  volume_points: roundTwoDecimals(result.volumePoints),
  attendance_score: roundTwoDecimals(result.attendanceScore),
  attendance_points: roundTwoDecimals(result.attendancePoints),
  penalty_points: roundTwoDecimals(result.penaltyPoints ?? 0),
  late_segment_count: result.lateSegmentCount ?? 0,
  marking_sleeve_count: result.markingSleeveCount ?? 0,
  monthly_total_points: roundTwoDecimals(result.monthlyTotalPoints),
  units_per_day: result.unitsPerDay,
  segments_per_day: result.segmentsPerDay,
  standard_units_per_day: result.standardUnitsPerDay,
  standard_segments_per_day: result.standardSegmentsPerDay,
  standard_sample_people: result.standardSamplePeople,
  below_standard: result.belowStandard,
  days_present: result.daysPresent,
  working_days: result.workingDays,
  overtime_days_worked: result.overtimeDays,
  details: result.dailies,
});

/* =====================================================================
   HELPER TAMPILAN (dipakai AdminPerformance dan DrafterPerformance)
   ===================================================================== */

export const formatNumber = (n, digits = 1) =>
  n == null || n === ""
    ? "-"
    : Number(n).toLocaleString("id-ID", { maximumFractionDigits: digits });

export const formatDate = (iso) =>
  iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "-";

export const formatDateTime = (timestamp) =>
  timestamp
    ? new Date(timestamp).toLocaleString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

export const monthLabelOf = (monthKey) => {
  if (!monthKey) return "-";
  const [year, month] = String(monthKey).split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

export const dayNameOf = (iso) =>
  iso
    ? new Date(`${String(iso).slice(0, 10)}T12:00:00`).toLocaleDateString("id-ID", { weekday: "long" })
    : "-";

// warna chip: sesuai kategori; kosong = abu-abu
// warna status: di bawah standar = merah, selebihnya hijau, kosong = abu-abu
export const statusToneOf = (belowStandard) => {
  if (belowStandard == null) return { background: "#eef1f5", color: "#5b6573" };
  return belowStandard
    ? { background: "#fdecec", color: "#b42318" }
    : { background: "#e8f6ee", color: "#14663a" };
};

export const OFFICE_PERFORMANCE_STYLES = `
  .sp-perf-head { display:flex; justify-content:space-between; gap:16px; flex-wrap:wrap; margin-bottom:16px; }
  .sp-perf-head h3 { margin:0 0 4px; }
  .sp-perf-head p { margin:0; font-size:13px; color:#5b6573; max-width:680px; line-height:1.5; }
  .sp-perf-recalc { padding:7px 14px; border:1px solid #cfd5de; border-radius:6px; background:#fff; font-size:13px; font-weight:600; cursor:pointer; }
  .sp-perf-recalc:disabled { opacity:.6; cursor:wait; }
  .sp-perf-tools { display:flex; gap:8px; align-items:flex-start; flex-wrap:wrap; }
  .sp-perf-tools select, .sp-perf-tools input { padding:6px 10px; border:1px solid #cfd5de; border-radius:6px; font-size:13px; }
  .sp-perf-tabs { display:flex; gap:8px; border-bottom:1px solid #e1e5ee; margin-bottom:16px; }
  .sp-perf-tabs button { border:0; background:transparent; padding:11px 15px; cursor:pointer; color:#64748b; font-size:13px; font-weight:600; border-bottom:3px solid transparent; }
  .sp-perf-tabs button.active { color:#2563eb; border-bottom-color:#2563eb; }
  .sp-perf-filter { margin-bottom:16px; }
  .sp-perf-summary { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:12px; margin-bottom:16px; }
  .sp-perf-summary > div { border:1px solid #e1e5ee; border-radius:10px; padding:12px 14px; }
  .sp-perf-summary small { display:block; color:#5b6573; font-size:12px; }
  .sp-perf-summary strong { font-size:18px; overflow-wrap:anywhere; }
  .sp-perf-note { color:#64748b; font-size:12px; margin-bottom:12px; line-height:1.5; }
  .sp-perf-warning { background:#fff8e6; border:1px solid #f3d58a; color:#7a4a00; border-radius:8px; padding:10px 12px; font-size:12px; margin-bottom:12px; line-height:1.5; }
  .sp-perf-scroll { overflow-x:auto; border:1px solid #d9dee5; border-radius:8px; }
  .sp-perf-table { width:100%; border-collapse:collapse; font-size:13px; }
  .sp-perf-table th, .sp-perf-table td { padding:8px 10px; border-bottom:1px solid #e8ebf0; text-align:left; white-space:nowrap; }
  .sp-perf-table thead th { background:#f5f7fa; font-weight:600; }
  .sp-perf-table .sp-muted { color:#8a94a3; font-size:12px; }
  .sp-perf-seg-row > td { padding:0 0 0 24px; background:#fafbfd; white-space:normal; }
  .sp-perf-subtable { font-size:12px; }
  .sp-perf-subtable thead th { background:#f0f3f8; }
  .sp-perf-badge { display:inline-block; padding:2px 8px; border-radius:99px; font-size:12px; background:#eef1f5; color:#3b4557; }
  .sp-perf-badge-ot { background:#fff3dc; color:#9a5b00; }
  .sp-perf-badge-evaluation { background:#fdecec; color:#b42318; margin-left:6px; }
  .sp-perf-expand { border:0; background:transparent; cursor:pointer; font-size:14px; color:#64748b; padding:0 4px; }
  .sp-perf-detail-row > td { white-space:normal; background:#f8fafc; padding:14px; }
  .sp-perf-bar { width:90px; height:6px; background:#eef1f5; border-radius:99px; overflow:hidden; display:inline-block; vertical-align:middle; margin-right:8px; }
  .sp-perf-bar span { display:block; height:100%; background:#0d6efd; }
  .sp-perf-bar span.sp-perf-bar-over { background:#14a05a; }
  .sp-perf-empty { text-align:center !important; padding:24px !important; color:#8a94a3; }
  .sp-perf-month-details { margin-top:22px; }
  .sp-perf-month-details h4 { font-size:15px; margin-bottom:12px; }
  .sp-perf-month-details details { border:1px solid #e1e5ee; border-radius:8px; margin-bottom:8px; overflow:hidden; }
  .sp-perf-month-details summary { cursor:pointer; padding:12px; font-size:13px; font-weight:600; background:#f8fafc; }
  .sp-perf-month-details .sp-perf-scroll { border:0; border-radius:0; }
  @media(max-width:600px) {
    .sp-perf-tabs button { padding:10px 8px; font-size:12px; }
    .sp-perf-summary { grid-template-columns:1fr; }
  }
`;