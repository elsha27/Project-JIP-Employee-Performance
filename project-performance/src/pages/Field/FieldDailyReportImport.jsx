
import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "../../lib/supabase";
import { calculateFieldPerformance } from "../../lib/PerformanceField";

import {
  ALIAS_SHEET,
  REQUIRED_HEADERS,
  TEMPLATE_SHEET,
  buildPeopleIndex,
  buildSegmentIndex,
  cleanText,
  convertRow,
  duplicateKey,
  filterAgainstExisting,
  parseNumber,
} from "../../lib/fieldDailyImport";

/* =========================================================
   KONFIGURASI
========================================================= */

const TABLE_NAME = "field_daily_reports";
const PAGE_SIZE = 1000;
const INSERT_BATCH_SIZE = 200;
const MAX_ERRORS_SHOWN = 300;
const AUTO_WO_START = 3854;

const KEY_COLUMNS =
  "report_date, batch_pmcow, spk_no, work_order, work_type, job, start_joint, end_joint, total_length, status";

const normalizeHeader = (v) =>
  String(v ?? "").trim().toLowerCase().replace(/\s+/g, "_");

/* =========================================================
   DETEKSI ERROR FOREIGN KEY SPK
========================================================= */

function isSpkForeignKeyError(error) {
  const message = [
    error?.message,
    error?.details,
    error?.hint,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    error?.code === "23503" &&
    message.includes("segments_spk_number_fkey")
  );
}

/* =========================================================
   BACA EXCEL
========================================================= */

function readWorkbook(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () =>
      reject(new Error("Gagal membaca file Excel."));

    reader.onload = (event) => {
      try {
        const wb = XLSX.read(event.target.result, {
          type: "array",
        });

        if (!wb.SheetNames.includes(TEMPLATE_SHEET)) {
          throw new Error(
            `Sheet "${TEMPLATE_SHEET}" tidak ditemukan.`,
          );
        }

        const toRows = (name) =>
          XLSX.utils
            .sheet_to_json(wb.Sheets[name], {
              defval: null,
              raw: true,
            })
            .map((row) => {
              const out = {};

              Object.entries(row).forEach(([k, v]) => {
                out[normalizeHeader(k)] = v;
              });

              return out;
            });

        const rows = toRows(TEMPLATE_SHEET);

        if (!rows.length) {
          throw new Error(
            `Sheet ${TEMPLATE_SHEET} kosong.`,
          );
        }

        const missing = REQUIRED_HEADERS.filter(
          (h) => !(h in rows[0]),
        );

        if (missing.length) {
          throw new Error(
            `Kolom Excel tidak lengkap: ${missing.join(", ")}`,
          );
        }

        const aliasRows = wb.SheetNames.includes(ALIAS_SHEET)
          ? toRows(ALIAS_SHEET)
          : [];

        resolve({ rows, aliasRows });
      } catch (error) {
        reject(error);
      }
    };

    reader.readAsArrayBuffer(file);
  });
}

/* =========================================================
   DATA DATABASE
========================================================= */

async function fetchAll(table, select, build = (q) => q) {
  const all = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await build(
      supabase.from(table).select(select),
    ).range(from, from + PAGE_SIZE - 1);

    if (error) {
      throw new Error(
        `Gagal mengambil ${table}: ${error.message}`,
      );
    }

    all.push(...(data ?? []));

    if ((data ?? []).length < PAGE_SIZE) break;
  }

  return all;
}

const fetchEmployees = () =>
  fetchAll(
    "employees",
    "no_batch, employee_name, employee_position",
    (q) => q.order("no_batch"),
  );

const fetchSegments = () =>
  fetchAll(
    "segments",
    "work_order, spk_number, no_segment, segment_desc, location",
    (q) => q.order("work_order"),
  );

const fetchExistingKeys = async (minDate, maxDate) =>
  (
    await fetchAll(TABLE_NAME, KEY_COLUMNS, (q) =>
      q
        .gte("report_date", minDate)
        .lte("report_date", maxDate)
        .order("report_date"),
    )
  ).map(duplicateKey);

/* =========================================================
   NOMOR WORK ORDER SEGMENT BARU
========================================================= */

function assignWorkOrders(pendingKeys, segments) {
  const used = new Set(segments.byWo.keys());
  const result = new Map();

  // Gunakan WO dari Excel jika tersedia dan belum dipakai.
  pendingKeys.forEach((key) => {
    const wo = segments.pending.get(key).work_order;

    if (wo && !used.has(String(wo))) {
      result.set(key, wo);
      used.add(String(wo));
    }
  });

  let autoWo = AUTO_WO_START;

  pendingKeys.forEach((key) => {
    if (result.has(key)) return;

    while (used.has(String(autoWo))) {
      autoWo += 1;
    }

    result.set(key, autoWo);
    used.add(String(autoWo));
  });

  return result;
}

/* =========================================================
   KOMPONEN
========================================================= */

export default function FieldDailyReportImport({
  onImported,
  onClose,
}) {
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [autoCreate, setAutoCreate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");

  const [result, setResult] = useState(null);
  const [errors, setErrors] = useState([]);
  const [segmentErrors, setSegmentErrors] = useState([]);
  const [skippedRows, setSkippedRows] = useState([]);
  const [performance, setPerformance] = useState([]);

  /* -------------------------------------------------------
     RESET SAAT FILE BERUBAH
  ------------------------------------------------------- */

  const handleFileChange = (event) => {
    setFile(event.target.files?.[0] ?? null);

    setResult(null);
    setErrors([]);
    setSegmentErrors([]);
    setSkippedRows([]);
    setPerformance([]);
    setProgress("");
  };

  /* -------------------------------------------------------
     DOWNLOAD SEMUA ERROR
  ------------------------------------------------------- */

  const downloadAllErrors = () => {
    const wb = XLSX.utils.book_new();

    const invalidData = errors.flatMap((item) =>
      item.errors.map((message) => ({
        baris_excel: item.row,
        masalah: message,
      })),
    );

    if (invalidData.length) {
      const sheet = XLSX.utils.json_to_sheet(invalidData);

      XLSX.utils.book_append_sheet(
        wb,
        sheet,
        "Data Tidak Valid",
      );
    }

    if (segmentErrors.length) {
      const sheet = XLSX.utils.json_to_sheet(segmentErrors);

      XLSX.utils.book_append_sheet(
        wb,
        sheet,
        "Segment Error",
      );
    }

    if (skippedRows.length) {
      const sheet = XLSX.utils.json_to_sheet(skippedRows);

      XLSX.utils.book_append_sheet(
        wb,
        sheet,
        "Daily Dilewati",
      );
    }

    if (!wb.SheetNames.length) {
      alert("Tidak ada error untuk diunduh.");
      return;
    }

    XLSX.writeFile(
      wb,
      "laporan_error_import_daily.xlsx",
    );
  };

  /* -------------------------------------------------------
     PROSES UTAMA
     dryRun = true -> hanya pemeriksaan
  ------------------------------------------------------- */

  async function run(dryRun) {
    if (!file) {
      alert("Pilih file Excel terlebih dahulu.");
      return;
    }

    setLoading(true);
    setResult(null);
    setErrors([]);
    setSegmentErrors([]);
    setSkippedRows([]);
    setPerformance([]);

    // Penampung lokal agar hasil tidak bergantung pada
    // asynchronous setState React.
    const invalid = [];
    const segmentErrorList = [];
    const skippedRowList = [];

    try {
      /* ---- BACA FILE ---- */

      setProgress("Membaca file Excel...");

      const { rows, aliasRows } = await readWorkbook(file);

      /* ---- AMBIL DATABASE ---- */

      setProgress(
        "Mengambil data karyawan dan segment...",
      );

      const [employees, segmentRows] = await Promise.all([
        fetchEmployees(),
        fetchSegments(),
      ]);

      const people = buildPeopleIndex(
        employees,
        aliasRows,
      );

      const segments = buildSegmentIndex(segmentRows);

      /* ---- VALIDASI ---- */

      setProgress("Memvalidasi dan menghitung data...");

      const valid = [];
      let warningCount = 0;

      rows.forEach((row, index) => {
        // Lewati baris yang benar-benar kosong.
        if (
          Object.values(row).every(
            (v) => cleanText(v) === "",
          )
        ) {
          return;
        }

        const converted = convertRow(row, {
          people,
          segments,
          autoCreate,
          onPlotAutoCreate: true,
        });

        warningCount += converted.warnings.length;

        if (converted.errors.length) {
          invalid.push({
            row: index + 2,
            errors: converted.errors,
          });

          return;
        }

        // Simpan nomor baris Excel.
        if (converted.pendingKey) {
          const spec = segments.pending.get(
            converted.pendingKey,
          );

          const wo = parseNumber(row.work_order);

          if (wo && !spec.work_order) {
            spec.work_order = wo;
          }
        }

        valid.push({
          ...converted,
          excelRow: index + 2,
        });
      });

      setErrors([...invalid]);

      /* ---- CEK DUPLIKAT ---- */

      let fresh = valid;
      let skippedDuplicate = 0;

      if (valid.length) {
        setProgress(
          "Memeriksa data yang sudah ada di database...",
        );

        const dates = valid
          .map((v) => v.payload.report_date)
          .sort();

        const existing = await fetchExistingKeys(
          dates[0],
          dates[dates.length - 1],
        );

        const filtered = filterAgainstExisting(
          valid,
          existing,
        );

        fresh = filtered.fresh;
        skippedDuplicate = filtered.skipped;
      }

      /* ---- SEGMENT BARU ---- */

      const pendingKeys = [
        ...new Set(
          fresh
            .map((r) => r.pendingKey)
            .filter(Boolean),
        ),
      ];

      const summary = {
        totalExcel: rows.length,
        valid: valid.length,
        toImport: fresh.length,
        duplicateInDatabase: skippedDuplicate,
        invalid: invalid.length,
        warnings: warningCount,
        newSegments: pendingKeys.length,
        imported: 0,
        failedSegments: 0,
        skippedSegmentRows: 0,
        dryRun,
      };

      if (dryRun || fresh.length === 0) {
        setResult(summary);

        setProgress(
          dryRun
            ? "Pemeriksaan selesai. Belum ada data yang ditulis ke database."
            : "Tidak ada data baru untuk diimpor.",
        );

        return;
      }

      /* ---- BUAT SEGMENT ---- */

      const createdWo = new Map();
      const failedSegmentKeys = new Set();

      const workOrders = assignWorkOrders(
        pendingKeys,
        segments,
      );

      for (const [i, key] of pendingKeys.entries()) {
        setProgress(
          `Membuat segment baru ${i + 1} dari ${pendingKeys.length}...`,
        );

        const spec = segments.pending.get(key);

        const list =
          segments.bySpk.get(String(spec.spk_number)) ?? [];

        const nextNo =
          list.reduce(
            (max, s) =>
              Math.max(max, Number(s.no_segment) || 0),
            0,
          ) + 1;

        const { data, error } = await supabase
          .from("segments")
          .insert({
            ...spec,
            work_order: workOrders.get(key),
            no_segment: nextNo,
          })
          .select(
            "work_order, spk_number, no_segment, segment_desc, location",
          )
          .single();

        if (error) {
          // KHUSUS FK SPK:
          // Lewati segment dan lanjutkan proses berikutnya.
          if (isSpkForeignKeyError(error)) {
            failedSegmentKeys.add(key);

            segmentErrorList.push({
              spk: spec.spk_number,
              segment: spec.segment_desc,
              masalah: error.message,
              kode_error: error.code,
              penyebab:
                "Nomor SPK tidak ditemukan di tabel spk.",
              tindakan:
                "Segment dilewati. Daily report terkait juga dilewati.",
            });

            continue;
          }

          // Error lain tidak boleh diabaikan.
          throw new Error(
            `Gagal membuat segment "${spec.segment_desc}": ${error.message}`,
          );
        }

        list.push(data);

        segments.bySpk.set(
          String(spec.spk_number),
          list,
        );

        segments.byWo.set(
          String(data.work_order),
          data,
        );

        createdWo.set(
          key,
          Number(data.work_order),
        );
      }

      /* ---- PISAHKAN DAILY REPORT ---- */

      const validPayloadRows = fresh.filter(
        (r) =>
          !r.pendingKey ||
          !failedSegmentKeys.has(r.pendingKey),
      );

      const failedPayloadRows = fresh.filter(
        (r) =>
          r.pendingKey &&
          failedSegmentKeys.has(r.pendingKey),
      );

      // Catat setiap baris Excel yang ikut dilewati.
      failedPayloadRows.forEach((r) => {
        const spec = segments.pending.get(r.pendingKey);

        skippedRowList.push({
          baris_excel: r.excelRow,
          tanggal: r.payload.report_date,
          spk: r.payload.spk_no,
          segment: spec?.segment_desc ?? "-",
          pmcow: r.payload.batch_pmcow,
          jenis_pekerjaan: r.payload.work_type,
          masalah:
            "Daily report dilewati karena segment gagal dibuat.",
        });
      });

      /* ---- BENTUK PAYLOAD ---- */

      const payloads = validPayloadRows.map((r) => ({
        ...r.payload,
        work_order: r.pendingKey
          ? createdWo.get(r.pendingKey)
          : r.payload.work_order,
      }));

      // Pastikan tidak ada WO kosong untuk segment baru.
      const missingWo = payloads.filter(
        (p) => p.work_order === null || p.work_order === undefined,
      );

      if (missingWo.length) {
        throw new Error(
          `${missingWo.length} data memiliki work_order kosong. Import dihentikan untuk mencegah data tidak valid.`,
        );
      }

      /* ---- SIMPAN LAPORAN ERROR ---- */

      setSegmentErrors([...segmentErrorList]);
      setSkippedRows([...skippedRowList]);

      /* ---- IMPORT DAILY REPORT ---- */

      let imported = 0;

      for (
        let i = 0;
        i < payloads.length;
        i += INSERT_BATCH_SIZE
      ) {
        const batch = payloads.slice(
          i,
          i + INSERT_BATCH_SIZE,
        );

        setProgress(
          `Mengimpor ${Math.min(
            i + batch.length,
            payloads.length,
          )} dari ${payloads.length} data...`,
        );

        const { error } = await supabase
          .from(TABLE_NAME)
          .insert(batch);

        if (error) {
          throw new Error(
            `Gagal mengimpor kelompok ${
              Math.floor(i / INSERT_BATCH_SIZE) + 1
            }: ${error.message}. ${imported} data sebelumnya sudah masuk; import ulang aman karena duplikat dilewati.`,
          );
        }

        imported += batch.length;
      }

      /* ---- HITUNG PERFORMANCE ---- */

      if (payloads.length > 0) {
        setProgress(
          "Menghitung performance lapangan...",
        );

        const periods = new Set(
          payloads.map((p) =>
            p.report_date.slice(0, 7),
          ),
        );

        const batches = new Set(
          payloads.map((p) => p.batch_pmcow),
        );

        const all = await calculateFieldPerformance();

        const crewNames = new Set(
          payloads.flatMap((p) => p.crew_names ?? []),
        );

        setPerformance(
          all
            .filter(
              (r) =>
                periods.has(r.period) &&
                (
                  batches.has(r.person_batch) ||
                  crewNames.has(r.employee_name)
                ),
            )
            .sort(
              (a, b) =>
                a.period.localeCompare(b.period) ||
                b.performance_score - a.performance_score,
            ),
        );
      }

      /* ---- HASIL AKHIR ---- */

      setResult({
        ...summary,
        toImport: fresh.length,
        imported,
        failedSegments: segmentErrorList.length,
        skippedSegmentRows: skippedRowList.length,
      });

      setProgress(
        payloads.length > 0
          ? "Import dan perhitungan selesai."
          : "Import selesai. Semua daily report terkait segment gagal telah dilewati.",
      );

      if (typeof onImported === "function") {
        await onImported();
      }
    } catch (error) {
      console.error("Import error:", error);

      // Pertahankan laporan error walaupun proses berikutnya gagal.
      setErrors([...invalid]);
      setSegmentErrors([...segmentErrorList]);
      setSkippedRows([...skippedRowList]);

      setProgress(
        error.message || "Terjadi kesalahan saat import.",
      );
    } finally {
      setLoading(false);
    }
  }

  /* =========================================================
     TAMPILAN
  ========================================================= */

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2>Import Daily Report Lapangan</h2>

        <p>
          Import Excel ke tabel field_daily_reports.
          Nama pertama pada kolom <b>crew</b> adalah PMCoW.
          Poin, tabungan job, dan nilai performance
          dihitung otomatis setelah import.
        </p>
      </div>

      <div style={styles.panel}>
        <label style={styles.label}>
          Pilih file Excel
        </label>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          onChange={handleFileChange}
          disabled={loading}
          style={styles.input}
        />

        {file && (
          <div style={styles.fileInfo}>
            <strong>File:</strong> {file.name}
          </div>
        )}

        <label style={styles.checkRow}>
          <input
            type="checkbox"
            checked={autoCreate}
            onChange={(e) =>
              setAutoCreate(e.target.checked)
            }
            disabled={loading}
          />

          <span>
            Buat segment baru otomatis jika segment
            (UTM / Visual / Marking Sleeve) tidak
            ditemukan pada SPK. On Plot selalu membuat
            segment baru jika belum ada, sama seperti form.
          </span>
        </label>

        <div style={styles.note}>
          Sheet <b>{TEMPLATE_SHEET}</b> wajib ada.
          Sheet <b>{ALIAS_SHEET}</b> (opsional)
          memetakan nama di Excel ke employee_name
          di database.

          <br />

          Klik <b>Periksa</b> dulu untuk melihat error
          tanpa menulis ke database.

          <br />

          Jika SPK tidak ditemukan saat membuat segment,
          segment dan daily report terkait akan dilewati.
          Import data lainnya tetap dilanjutkan.
        </div>

        <div style={styles.buttonGroup}>
          <button
            type="button"
            onClick={() => run(true)}
            disabled={!file || loading}
            style={{
              ...styles.closeButton,
              opacity: !file || loading ? 0.6 : 1,
            }}
          >
            Periksa
          </button>

          <button
            type="button"
            onClick={() => run(false)}
            disabled={!file || loading}
            style={{
              ...styles.button,
              opacity: !file || loading ? 0.6 : 1,
            }}
          >
            {loading ? "Memproses..." : "Import & Hitung"}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              style={{
                ...styles.closeButton,
                opacity: loading ? 0.6 : 1,
              }}
            >
              Tutup
            </button>
          )}
        </div>

        {progress && (
          <div style={styles.progress}>
            {loading && <span>⏳ </span>}
            {progress}
          </div>
        )}
      </div>

      {/* HASIL IMPORT */}

      {result && (
        <div style={styles.resultPanel}>
          <h3>
            {result.dryRun
              ? "Hasil Pemeriksaan"
              : "Hasil Import"}
          </h3>

          <div style={styles.grid}>
            <ResultCard
              title="Baris Excel"
              value={result.totalExcel}
            />

            <ResultCard
              title="Valid"
              value={result.valid}
            />

            <ResultCard
              title={
                result.dryRun
                  ? "Akan Diimport"
                  : "Berhasil Diimport"
              }
              value={
                result.dryRun
                  ? result.toImport
                  : result.imported
              }
            />

            <ResultCard
              title="Sudah Ada di Database"
              value={result.duplicateInDatabase}
            />

            <ResultCard
              title="Tidak Valid"
              value={result.invalid}
            />

            <ResultCard
              title="Peringatan"
              value={result.warnings}
            />

            <ResultCard
              title="Segment Baru"
              value={result.newSegments}
            />

            {!result.dryRun && (
              <>
                <ResultCard
                  title="Segment Gagal"
                  value={result.failedSegments}
                />

                <ResultCard
                  title="Daily Dilewati"
                  value={result.skippedSegmentRows}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* ERROR DAN DATA DILEWATI */}

      {(errors.length > 0 ||
        segmentErrors.length > 0 ||
        skippedRows.length > 0) && (
        <div style={styles.errorPanel}>
          <h3>
            Laporan Error Import
          </h3>

          <p>
            Berikut data yang tidak dapat diimpor
            atau dilewati selama proses import.
          </p>

          <div style={styles.grid}>
            <ResultCard
              title="Data Tidak Valid"
              value={errors.length}
            />

            <ResultCard
              title="Segment Gagal"
              value={segmentErrors.length}
            />

            <ResultCard
              title="Daily Dilewati"
              value={skippedRows.length}
            />
          </div>

          <button
            type="button"
            onClick={downloadAllErrors}
            style={styles.downloadButton}
          >
            Unduh Laporan Error Excel
          </button>

          {/* ERROR SEGMENT */}

          {segmentErrors.length > 0 && (
            <>
              <h4>Segment Gagal Dibuat</h4>

              {segmentErrors
                .slice(0, MAX_ERRORS_SHOWN)
                .map((item, index) => (
                  <div
                    key={index}
                    style={styles.errorItem}
                  >
                    <strong>
                      SPK: {item.spk}
                    </strong>

                    <p>
                      Segment: {item.segment}
                    </p>

                    <p>
                      Penyebab: {item.penyebab}
                    </p>

                    <p>
                      Kode: {item.kode_error}
                    </p>

                    <p style={styles.errorMessage}>
                      {item.masalah}
                    </p>
                  </div>
                ))}
            </>
          )}

          {/* DAILY REPORT DILEWATI */}

          {skippedRows.length > 0 && (
            <>
              <h4>Daily Report yang Dilewati</h4>

              {skippedRows
                .slice(0, MAX_ERRORS_SHOWN)
                .map((item, index) => (
                  <div
                    key={`${item.baris_excel}-${index}`}
                    style={styles.errorItem}
                  >
                    <strong>
                      Baris Excel {item.baris_excel}
                    </strong>

                    <p>
                      Tanggal: {item.tanggal}
                    </p>

                    <p>
                      SPK: {item.spk}
                    </p>

                    <p>
                      Segment: {item.segment}
                    </p>

                    <p>
                      PMCoW: {item.pmcow}
                    </p>

                    <p>
                      Jenis pekerjaan: {item.jenis_pekerjaan}
                    </p>

                    <p>
                      {item.masalah}
                    </p>
                  </div>
                ))}
            </>
          )}

          {/* DATA TIDAK VALID */}

          {errors.length > 0 && (
            <>
              <h4>
                Data Tidak Valid ({errors.length})
              </h4>

              {errors
                .slice(0, MAX_ERRORS_SHOWN)
                .map((item) => (
                  <div
                    key={item.row}
                    style={styles.errorItem}
                  >
                    <strong>
                      Baris Excel {item.row}
                    </strong>

                    <ul>
                      {item.errors.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  </div>
                ))}
            </>
          )}

          {(errors.length > MAX_ERRORS_SHOWN ||
            segmentErrors.length > MAX_ERRORS_SHOWN ||
            skippedRows.length > MAX_ERRORS_SHOWN) && (
            <p>
              Sebagian detail tidak ditampilkan di layar.
              Semua detail tersedia di file Excel.
            </p>
          )}
        </div>
      )}

      {/* PERFORMANCE */}

      {performance.length > 0 && (
        <div style={styles.resultPanel}>
          <h3>
            Perhitungan Performance (otomatis)
          </h3>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {[
                    "Periode",
                    "Nama",
                    "Poin",
                    "Hadir",
                    "Lembur",
                    "Kehadiran %",
                    "Poin %",
                    "Tabungan",
                    "Nilai",
                  ].map((h) => (
                    <th key={h} style={styles.th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {performance.map((r) => (
                  <tr
                    key={`${r.person_batch}-${r.period}`}
                  >
                    <td style={styles.td}>
                      {r.period}
                    </td>

                    <td style={styles.td}>
                      {r.employee_name ?? r.person_batch}
                    </td>

                    <td style={styles.td}>
                      {r.total_points}
                    </td>

                    <td style={styles.td}>
                      {r.weekdays_present}/
                      {r.working_days_as_of}
                    </td>

                    <td style={styles.td}>
                      {r.overtime_days}
                    </td>

                    <td style={styles.td}>
                      {r.attendance_pct}
                    </td>

                    <td style={styles.td}>
                      {r.points_pct}
                    </td>

                    <td style={styles.td}>
                      {r.savings_balance}
                    </td>

                    <td
                      style={{
                        ...styles.td,
                        fontWeight: 700,
                      }}
                    >
                      {r.performance_score}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   RESULT CARD
========================================================= */

function ResultCard({ title, value }) {
  return (
    <div style={styles.resultCard}>
      <span>{title}</span>
      <strong>{value}</strong>
    </div>
  );
}

/* =========================================================
   STYLE
========================================================= */

const styles = {
  container: {
    width: "100%",
    maxWidth: "1100px",
    margin: "0 auto",
    padding: "24px",
    color: "#1f2937",
    boxSizing: "border-box",
  },

  header: {
    marginBottom: "24px",
  },

  panel: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "24px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
  },

  label: {
    display: "block",
    fontWeight: "600",
    marginBottom: "10px",
  },

  input: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    marginBottom: "16px",
  },

  fileInfo: {
    padding: "10px 12px",
    background: "#f3f4f6",
    borderRadius: "8px",
    marginBottom: "16px",
    fontSize: "14px",
  },

  checkRow: {
    display: "flex",
    gap: "10px",
    alignItems: "flex-start",
    fontSize: "14px",
    lineHeight: 1.5,
    marginBottom: "16px",
  },

  note: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    padding: "14px",
    fontSize: "14px",
    marginBottom: "20px",
    lineHeight: "1.6",
  },

  buttonGroup: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },

  button: {
    background: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    padding: "12px 22px",
    fontWeight: "600",
    fontSize: "14px",
    cursor: "pointer",
  },

  closeButton: {
    background: "#fff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    padding: "12px 22px",
    fontWeight: "600",
    fontSize: "14px",
    cursor: "pointer",
  },

  downloadButton: {
    background: "#15803d",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    padding: "12px 20px",
    fontWeight: "600",
    fontSize: "14px",
    cursor: "pointer",
    marginTop: "16px",
  },

  progress: {
    marginTop: "18px",
    padding: "12px",
    background: "#eff6ff",
    borderRadius: "8px",
    color: "#1d4ed8",
    fontSize: "14px",
    lineHeight: "1.5",
  },

  resultPanel: {
    marginTop: "24px",
    padding: "22px",
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
    gap: "12px",
    marginTop: "18px",
  },

  resultCard: {
    background: "#f8fafc",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    padding: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },

  tableWrap: {
    maxHeight: "420px",
    overflow: "auto",
    marginTop: "14px",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "13px",
  },

  th: {
    position: "sticky",
    top: 0,
    background: "#f1f5f9",
    textAlign: "left",
    padding: "8px 10px",
    borderBottom: "1px solid #e2e8f0",
  },

  td: {
    padding: "7px 10px",
    borderBottom: "1px solid #f1f5f9",
  },

  errorPanel: {
    marginTop: "24px",
    padding: "22px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    borderRadius: "12px",
  },

  errorItem: {
    padding: "12px",
    marginTop: "10px",
    background: "#fff",
    border: "1px solid #fed7aa",
    borderRadius: "8px",
    fontSize: "13px",
    overflowWrap: "anywhere",
  },

  errorMessage: {
    color: "#b91c1c",
    fontSize: "12px",
  },
};
