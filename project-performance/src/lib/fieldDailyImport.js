
/* =====================================================================
   LOGIKA IMPORT DAILY REPORT LAPANGAN
   Pencarian batch PMCOW dan CREW otomatis dari tabel employees.
   ===================================================================== */

import {
  getWorkCategory,
  parseJob,
} from "./PerformanceField";

export const TEMPLATE_SHEET = "field_daily_reports";
export const ALIAS_SHEET = "alias_nama";

export const REQUIRED_HEADERS = [
  "report_date",
  "crew",
  "spk_no",
  "work_type",
  "segment",
  "status",
];

export const WORK_TYPES = [
  "UTM",
  "On Plot",
  "Visual",
  "Marking Sleeve",
];

export const STATUS_LIST = [
  "Finish",
  "Continue",
  "Revisi",
];

/* ---------------- TEKS & ANGKA ---------------- */

export const cleanText = (v) =>
  v === null || v === undefined
    ? ""
    : String(v).replace(/\s+/g, " ").trim();

export const isEmpty = (v) => cleanText(v) === "";

export const normName = (v) =>
  cleanText(v)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const normSegment = (v) =>
  cleanText(v)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, "")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]|''/g, '"')
    .replace(/\s+/g, "");

export function parseNumber(value) {
  if (isEmpty(value)) return null;

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  let text = cleanText(value).replace(/\s/g, "");

  if (text.includes(",") && text.includes(".")) {
    text =
      text.lastIndexOf(",") > text.lastIndexOf(".")
        ? text.replace(/\./g, "").replace(",", ".")
        : text.replace(/,/g, "");
  } else if (text.includes(",")) {
    text = text.replace(",", ".");
  }

  const n = Number(text);

  return Number.isFinite(n) ? n : null;
}

const pad2 = (n) => String(n).padStart(2, "0");

export function parseDate(value) {
  if (isEmpty(value)) return null;

  if (
    value instanceof Date &&
    !Number.isNaN(value.getTime())
  ) {
    return `${value.getFullYear()}-${pad2(
      value.getMonth() + 1
    )}-${pad2(value.getDate())}`;
  }

  if (typeof value === "number") {
    const d = new Date(
      Date.UTC(1899, 11, 30) +
        Math.floor(value) * 86400000
    );

    return `${d.getUTCFullYear()}-${pad2(
      d.getUTCMonth() + 1
    )}-${pad2(d.getUTCDate())}`;
  }

  const text = cleanText(value);

  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    return text.slice(0, 10);
  }

  const m = text.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/
  );

  if (m) {
    const [, d, mo, y] = m;

    const date = new Date(
      Number(y),
      Number(mo) - 1,
      Number(d)
    );

    if (
      date.getFullYear() !== Number(y) ||
      date.getMonth() !== Number(mo) - 1 ||
      date.getDate() !== Number(d)
    ) {
      return null;
    }

    return `${y}-${pad2(mo)}-${pad2(d)}`;
  }

  return null;
}

export function parseTime(value) {
  if (isEmpty(value)) return null;

  if (typeof value === "number") {
    const total = Math.round((value % 1) * 86400);

    return `${pad2(Math.floor(total / 3600) % 24)}:${pad2(
      Math.floor((total % 3600) / 60)
    )}:${pad2(total % 60)}`;
  }

  const m = cleanText(value).match(
    /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/
  );

  if (!m) return null;

  const [h, mi, s] = [
    Number(m[1]),
    Number(m[2]),
    Number(m[3] ?? 0),
  ];

  if (h > 23 || mi > 59 || s > 59) return null;

  return `${pad2(h)}:${pad2(mi)}:${pad2(s)}`;
}

export const isWeekend = (iso) => {
  const day = new Date(`${iso}T12:00:00`).getDay();

  return day === 0 || day === 6;
};

/* ---------------- NAMA PERSONEL ---------------- */

export function splitNames(value) {
  const seen = new Set();
  const result = [];

  cleanText(String(value ?? "").replace(/[\n;]/g, ","))
    .split(",")
    .map(cleanText)
    .filter(Boolean)
    .forEach((name) => {
      const key = normName(name);

      if (!key || seen.has(key)) return;

      seen.add(key);
      result.push(name);
    });

  return result;
}

/* ---------------- INDEX KARYAWAN ---------------- */

export function buildPeopleIndex(
  employees,
  aliasRows = []
) {
  const alias = new Map();

  aliasRows.forEach((row) => {
    const from = normName(row.nama_di_excel);
    const to = normName(row.nama_di_database);

    if (from && to) {
      alias.set(from, to);
    }
  });

  const list = employees
    .filter(
      (e) =>
        cleanText(e.employee_name) &&
        cleanText(e.no_batch)
    )
    .map((e) => ({
      no_batch: cleanText(e.no_batch),
      employee_name: cleanText(e.employee_name),
      employee_position: cleanText(
        e.employee_position
      ).toUpperCase(),
      norm: normName(e.employee_name),
      words: normName(e.employee_name).split(" "),
    }));

  return {
    alias,
    list,
    cache: new Map(),
  };
}

/* ---------------- RESOLVE PERSON ---------------- */

export function resolvePerson(
  index,
  rawName,
  { pmcow = false } = {}
) {
  const cacheKey = `${pmcow ? "P" : "C"}|${normName(
    rawName
  )}`;

  if (index.cache.has(cacheKey)) {
    return index.cache.get(cacheKey);
  }

  const result = (() => {
    const query =
      index.alias.get(normName(rawName)) ??
      normName(rawName);

    if (!query) {
      return { error: "nama kosong" };
    }

    const preferred = index.list.filter((e) =>
      pmcow
        ? e.employee_position === "PMCOW"
        : ["CREW", "PMCOW"].includes(
            e.employee_position
          )
    );

    const exact = (pool) =>
      pool.filter((e) => e.norm === query);

    const loose = (pool) => {
      const words = query.split(" ");

      return pool.filter((e) =>
        words.every((w) =>
          e.words.some((ew) => ew.startsWith(w))
        )
      );
    };

    for (const pool of [preferred, index.list]) {
      const matches = exact(pool);

      if (matches.length === 1) {
        return { employee: matches[0] };
      }

      if (matches.length > 1) {
        return {
          error: `${rawName} (ganda: ${matches
            .map((e) => e.employee_name)
            .join(" / ")})`,
        };
      }
    }

    for (const pool of [preferred, index.list]) {
      const matches = loose(pool);

      if (matches.length === 1) {
        return { employee: matches[0] };
      }

      if (matches.length > 1) {
        return {
          error: `${rawName} (ambigu: ${matches
            .slice(0, 4)
            .map((e) => e.employee_name)
            .join(" / ")}) -> isi sheet alias_nama`,
        };
      }
    }

    return {
      error: `${rawName} (tidak ada di tabel employees) -> isi sheet alias_nama`,
    };
  })();

  index.cache.set(cacheKey, result);

  return result;
}

/* ---------------- SEGMENT ---------------- */

export function buildSegmentIndex(segments) {
  const bySpk = new Map();
  const byWo = new Map();

  segments.forEach((s) => {
    const spk = String(s.spk_number);

    if (!bySpk.has(spk)) {
      bySpk.set(spk, []);
    }

    bySpk.get(spk).push(s);
    byWo.set(String(s.work_order), s);
  });

  return {
    bySpk,
    byWo,
    pending: new Map(),
  };
}

export function resolveSegment(
  index,
  { spk, name, workOrder, area, autoCreate }
) {
  const list = index.bySpk.get(String(spk)) ?? [];
  const wanted = normSegment(name);

  const byName = wanted
    ? list.find(
        (s) =>
          normSegment(s.segment_desc) === wanted
      )
    : null;

  if (byName) {
    return { segment: byName };
  }

  if (workOrder) {
    const byWo = index.byWo.get(String(workOrder));

    if (
      byWo &&
      String(byWo.spk_number) === String(spk)
    ) {
      return { segment: byWo };
    }
  }

  if (!wanted) {
    return { error: "segment kosong" };
  }

  if (!autoCreate) {
    return {
      error: `Segment "${cleanText(
        name
      )}" tidak ditemukan pada SPK ${spk}`,
    };
  }

  const key = `${spk}|${wanted}`;

  if (!index.pending.has(key)) {
    index.pending.set(key, {
      spk_number: Number(spk),
      segment_desc: cleanText(name),
      location: cleanText(area) || null,
    });
  }

  return { pendingKey: key };
}

/* ---------------- CONVERT ROW ---------------- */

export function convertRow(
  row,
  {
    people,
    segments,
    onPlotAutoCreate,
    autoCreate,
  }
) {
  const errors = [];
  const warnings = [];

  const reportDate = parseDate(row.report_date);

  if (!reportDate) {
    errors.push("Tanggal tidak valid");
  }

  /* --- PMCoW dan CREW --- */

  const names = splitNames(row.crew);

  let pmcow = null;

  const crewNames = [];
  const crewBatches = [];

  if (names.length === 0) {
    errors.push(
      "Kolom crew kosong (nama pertama = PMCoW)"
    );
  } else {
    const lead = resolvePerson(
      people,
      names[0],
      { pmcow: true }
    );

    if (lead.error) {
      errors.push(`PMCoW: ${lead.error}`);
    } else {
      pmcow = lead.employee;

      if (pmcow.employee_position !== "PMCOW") {
        warnings.push(
          `PMCoW "${pmcow.employee_name}" berposisi ${pmcow.employee_position || "-"} di tabel employees`
        );
      }
    }

    const unknown = [];

    names.slice(1).forEach((name) => {
      const person = resolvePerson(
        people,
        name,
        { pmcow: false }
      );

      if (person.error) {
        unknown.push(person.error);
        return;
      }

      const employee = person.employee;

      // PMCOW tidak dimasukkan sebagai anggota crew kedua kali.
      if (
        pmcow &&
        employee.no_batch === pmcow.no_batch
      ) {
        return;
      }

      // Nama dan batch harus tetap berpasangan.
      if (!crewBatches.includes(employee.no_batch)) {
        crewNames.push(employee.employee_name);
        crewBatches.push(employee.no_batch);
      }
    });

    if (unknown.length) {
      errors.push(`Crew: ${unknown.join("; ")}`);
    }
  }

  /* --- JENIS PEKERJAAN --- */

  const workType = WORK_TYPES.find(
    (t) => normName(t) === normName(row.work_type)
  );

  if (!workType) {
    errors.push(
      `work_type tidak valid: "${cleanText(
        row.work_type
      )}"`
    );
  }

  const category = getWorkCategory(workType);

  const isOnPlot = workType === "On Plot";

  const isJobType =
    workType === "UTM" ||
    workType === "On Plot";

  /* --- SPK --- */

  const spk = parseNumber(row.spk_no);

  if (spk === null) {
    errors.push("spk_no kosong / bukan angka");
  }

  /* --- STATUS --- */

  const rawStatus = normName(row.status);

  const statusMap = {
    finish: "Finish",
    continue: "Continue",
    revisi: "Revisi",
    next: "Continue",
  };

  const status = statusMap[rawStatus] ?? null;

  if (!status) {
    errors.push(
      `status tidak valid: "${cleanText(row.status)}"`
    );
  }

  /* --- ANGKA --- */

  const job = isJobType
    ? parseNumber(row.job)
    : null;

  if (
    isJobType &&
    !isEmpty(row.job) &&
    job === null
  ) {
    errors.push("job bukan angka");
  }

  if (job !== null && job < 0) {
    errors.push("job negatif");
  }

  const startJoint = parseNumber(row.start_joint);
  const endJoint = parseNumber(row.end_joint);

  if (
    startJoint !== null &&
    endJoint !== null &&
    endJoint < startJoint
  ) {
    errors.push(
      "joint akhir lebih kecil dari joint awal"
    );
  }

  const length = parseNumber(row.total_length) ?? 0;

  if (length < 0) {
    errors.push("total_length negatif");
  }

  if (
    (category === "visual" ||
      category === "marking") &&
    !(length > 0)
  ) {
    warnings.push(
      "Panjang kosong: poin Visual / Marking Sleeve = 0"
    );
  }

  /* --- WAKTU --- */

  const workStart = parseTime(row.work_start);
  const workEnd = parseTime(row.work_end);

  if (!isEmpty(row.work_start) && !workStart) {
    errors.push("work_start tidak valid");
  }

  if (!isEmpty(row.work_end) && !workEnd) {
    errors.push("work_end tidak valid");
  }

  if (
    workStart &&
    workEnd &&
    workEnd <= workStart
  ) {
    errors.push(
      "work_end harus lebih besar dari work_start"
    );
  }

  /* --- SEGMENT --- */

  let segment = null;
  let pendingKey = null;

  if (spk !== null && workType) {
    const found = resolveSegment(segments, {
      spk,
      name: row.segment,
      workOrder: parseNumber(row.work_order),
      area: row.area,
      autoCreate: isOnPlot
        ? onPlotAutoCreate
        : autoCreate,
    });

    if (found.error) {
      errors.push(found.error);
    } else if (found.segment) {
      segment = found.segment;
    } else {
      pendingKey = found.pendingKey;
    }
  }

  const areaInput = cleanText(row.area);

  const area = isOnPlot
    ? areaInput || segment?.location || "-"
    : cleanText(segment?.location) ||
      areaInput ||
      "-";

  /* --- PAYLOAD --- */

  const payload = {
    report_date: reportDate,

    batch_pmcow: pmcow?.no_batch ?? null,

    crew_code: isEmpty(row.crew_code)
      ? null
      : cleanText(row.crew_code),

    permit_no: isEmpty(row.permit_no)
      ? null
      : cleanText(row.permit_no),

    work_order: segment
      ? Number(segment.work_order)
      : null,

    area,
    spk_no: spk,
    work_type: workType ?? null,
    work_start: workStart,
    work_end: workEnd,

    overtime: reportDate
      ? isWeekend(reportDate)
      : false,

    notes: isEmpty(row.notes)
      ? null
      : cleanText(row.notes),

    // Nama anggota crew.
    crew_names: crewNames,

    // Batch dicari otomatis dari employees.
    // Urutan harus sama dengan crew_names.
    crew_batches: crewBatches,

    job: isJobType ? job : null,

    start_joint: startJoint,
    end_joint: endJoint,

    total_joints:
      isJobType &&
      startJoint !== null &&
      endJoint !== null
        ? Math.max(
            0,
            endJoint - startJoint + 1
          )
        : 0,

    total_length: Number(length.toFixed(2)),

    status,
  };

  return {
    payload,
    errors,
    warnings,
    pendingKey,
  };
}

/* ---------------- DUPLIKAT ---------------- */

export const duplicateKey = (p) =>
  JSON.stringify([
    String(p.report_date ?? "").slice(0, 10),
    cleanText(p.batch_pmcow),
    Number(p.spk_no) || 0,
    Number(p.work_order) || 0,
    normName(p.work_type),
    Number(p.job) || 0,
    p.start_joint === null ||
    p.start_joint === undefined
      ? null
      : Number(p.start_joint),
    p.end_joint === null ||
    p.end_joint === undefined
      ? null
      : Number(p.end_joint),
    Number(Number(p.total_length || 0).toFixed(2)),
    normName(p.status),
  ]);

export function filterAgainstExisting(
  rows,
  existingKeys
) {
  const existing = new Map();

  existingKeys.forEach((k) => {
    existing.set(
      k,
      (existing.get(k) ?? 0) + 1
    );
  });

  const fresh = [];
  let skipped = 0;

  rows.forEach((row) => {
    const key = duplicateKey(row.payload);
    const left = existing.get(key) ?? 0;

    if (left > 0) {
      existing.set(key, left - 1);
      skipped += 1;
      return;
    }

    fresh.push(row);
  });

  return {
    fresh,
    skipped,
  };
}

export { parseJob };
