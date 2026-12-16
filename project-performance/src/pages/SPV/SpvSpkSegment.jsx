import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import DataTable, { fmtDate } from "./SpvDataTable";

const STATUS_SEGMENT = ["ON GOING", "FINISH", "ON HOLD"];
const STATUS_IMPORT = "ON GOING";

const KOLOM_EXCEL = {
  no_segment: "B",
  work_order: "H",
  segment_desc: "L",
  location: "N",
  spk_number: "P",
};

/* =====================================================
   HELPER
===================================================== */

function keAngka(nilai) {
  if (nilai === null || nilai === undefined) return null;

  const teks = String(nilai).trim();

  if (!/^\d+$/.test(teks)) return null;

  const angka = Number(teks);

  return Number.isSafeInteger(angka) ? angka : null;
}

function keTeks(nilai) {
  if (nilai === null || nilai === undefined) return "";
  return String(nilai).trim();
}

function normalisasiSPK(nilai) {
  if (nilai === null || nilai === undefined) return "";

  const teks = String(nilai).trim();

  if (!teks) return "";

  if (/^\d+(\.0+)?$/.test(teks)) {
    return teks
      .replace(/\.0+$/, "")
      .replace(/^0+(?=\d)/, "");
  }

  return teks;
}

function normalisasiNamaSegment(nama) {
  return String(nama ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function kunciSegment(spk, nama) {
  return `${normalisasiSPK(spk)}|${normalisasiNamaSegment(nama)}`;
}

/* =====================================================
   AMBIL SEMUA SEGMENT (per 1000 baris)
===================================================== */

async function ambilSemuaSegment() {
  const rows = [];

  while (true) {
    const { data, error } = await supabase
      .from("segments")
      .select(
        "work_order, spk_number, no_segment, segment_desc, location, status"
      )
      .order("work_order")
      .range(rows.length, rows.length + 999);

    if (error) throw error;
    if (!data.length) return rows;

    rows.push(...data);
  }
}

/* =====================================================
   BACA EXCEL SEGMENT
===================================================== */

async function bacaExcelSegment(file, spkRecords, segments) {
  const XLSX = await import("xlsx");

  const workbook = XLSX.read(await file.arrayBuffer(), {
    type: "array",
  });

  const sheet = workbook.Sheets[workbook.SheetNames[0]];

  if (!sheet || !sheet["!ref"]) {
    throw new Error("Sheet kosong");
  }

  const range = XLSX.utils.decode_range(sheet["!ref"]);

  const cell = (kolom, baris) => sheet[`${kolom}${baris}`]?.v;

  const spkTerdaftar = new Set(
    spkRecords.map((s) => normalisasiSPK(s.spk_number))
  );

  const workOrderAda = new Set(
    segments.map((s) => normalisasiSPK(s.work_order))
  );

  const workOrderFile = new Set();

  const namaSegmentAda = new Set(
    segments.map((s) => kunciSegment(s.spk_number, s.segment_desc))
  );

  const namaSegmentFile = new Set();

  const nomorTerakhir = {};

  segments.forEach((s) => {
    const key = normalisasiSPK(s.spk_number);

    nomorTerakhir[key] = Math.max(
      nomorTerakhir[key] || 0,
      Number(s.no_segment) || 0
    );
  });

  const valid = [];
  const dilewati = [];

  for (let baris = range.s.r + 1; baris <= range.e.r + 1; baris++) {
    const mentah = {
      no_segment: cell(KOLOM_EXCEL.no_segment, baris),
      work_order: cell(KOLOM_EXCEL.work_order, baris),
      segment_desc: cell(KOLOM_EXCEL.segment_desc, baris),
      location: cell(KOLOM_EXCEL.location, baris),
      spk_number: cell(KOLOM_EXCEL.spk_number, baris),
    };

    const kosong = Object.values(mentah).every((v) => keTeks(v) === "");

    const barisJudul =
      keTeks(mentah.work_order).toLowerCase() === "work order";

    if (kosong || barisJudul) continue;

    const workOrder = keAngka(mentah.work_order);
    const spk = keAngka(mentah.spk_number);
    const deskripsi = keTeks(mentah.segment_desc);

    const tolak = (alasan) =>
      dilewati.push({
        baris,
        work_order: keTeks(mentah.work_order),
        spk_number: keTeks(mentah.spk_number),
        segment_desc: deskripsi,
        alasan,
      });

    if (workOrder === null) {
      tolak("Work order kosong atau bukan angka");
      continue;
    }

    if (spk === null) {
      tolak("Nomor SPK kosong atau bukan angka");
      continue;
    }

    if (!spkTerdaftar.has(normalisasiSPK(spk))) {
      tolak(`SPK ${spk} belum terdaftar`);
      continue;
    }

    if (!deskripsi) {
      tolak("Deskripsi segment kosong");
      continue;
    }

    const keyNama = kunciSegment(spk, deskripsi);

    if (namaSegmentAda.has(keyNama)) {
      tolak(`Nama segment "${deskripsi}" sudah terdaftar pada SPK ${spk}`);
      continue;
    }

    if (namaSegmentFile.has(keyNama)) {
      tolak(
        `Nama segment "${deskripsi}" duplikat dalam file Excel pada SPK ${spk}`
      );
      continue;
    }

    const keyWO = normalisasiSPK(workOrder);

    if (workOrderFile.has(keyWO)) {
      tolak("Work order duplikat dalam file Excel");
      continue;
    }

    if (workOrderAda.has(keyWO)) {
      tolak("Work order sudah terdaftar di database");
      continue;
    }

    const keySPK = normalisasiSPK(spk);

    const noSegment =
      keAngka(mentah.no_segment) ?? (nomorTerakhir[keySPK] || 0) + 1;

    workOrderFile.add(keyWO);
    namaSegmentFile.add(keyNama);

    nomorTerakhir[keySPK] = Math.max(
      nomorTerakhir[keySPK] || 0,
      noSegment
    );

    valid.push({
      work_order: workOrder,
      spk_number: spk,
      no_segment: noSegment,
      segment_desc: deskripsi,
      location: keTeks(mentah.location) || null,
      status: STATUS_IMPORT,
    });
  }

  return { valid, dilewati };
}

/* =====================================================
   MODAL
===================================================== */

function Modal({ title, onClose, children }) {
  return (
    <div className="sp-modal-backdrop" onMouseDown={onClose}>
      <div className="sp-modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="sp-modal-head">
          <h5>{title}</h5>

          <button
            type="button"
            className="sp-modal-close"
            onClick={onClose}
            aria-label="Tutup"
          >
            ×
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

/* =====================================================
   FORM TAMBAH SPK
===================================================== */

function SpkForm({ onClose, onSaved }) {
  const [f, setF] = useState({
    spk_number: "",
    open_spk: "",
    close_spk: "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (e) =>
    setF((s) => ({ ...s, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (!keAngka(f.spk_number)) {
      setError("Nomor SPK harus berupa angka yang valid.");
      return;
    }

    if (f.open_spk && f.close_spk && f.close_spk < f.open_spk) {
      setError("Close SPK tidak boleh lebih awal dari Open SPK.");
      return;
    }

    setSaving(true);

    const { error: insertError } = await supabase.from("spk").insert([
      {
        spk_number: Number(f.spk_number),
        open_spk: f.open_spk || null,
        close_spk: f.close_spk || null,
      },
    ]);

    setSaving(false);

    if (insertError) {
      setError(
        insertError.code === "23505"
          ? "Nomor SPK sudah terdaftar."
          : "Gagal menyimpan SPK: " + insertError.message
      );
      return;
    }

    onSaved("SPK berhasil ditambahkan.");
  };

  return (
    <form onSubmit={submit}>
      <div className="sp-modal-body">
        <label className="sp-field">
          <span>Nomor SPK *</span>
          <input
            type="number"
            name="spk_number"
            value={f.spk_number}
            onChange={set}
            required
          />
        </label>

        <div className="sp-form-grid">
          <label className="sp-field">
            <span>Open SPK</span>
            <input
              type="date"
              name="open_spk"
              value={f.open_spk}
              onChange={set}
            />
          </label>

          <label className="sp-field">
            <span>Close SPK</span>
            <input
              type="date"
              name="close_spk"
              value={f.close_spk}
              onChange={set}
            />
          </label>
        </div>

        {error && <div className="sp-alert sp-alert-error">{error}</div>}
      </div>

      <div className="sp-modal-foot">
        <button
          type="button"
          className="sp-btn sp-btn-outline"
          onClick={onClose}
        >
          Batal
        </button>

        <button
          type="submit"
          className="sp-btn sp-btn-primary"
          disabled={saving}
        >
          {saving ? "Menyimpan..." : "Simpan SPK"}
        </button>
      </div>
    </form>
  );
}

/* =====================================================
   FORM TAMBAH SEGMENT
===================================================== */

function SegmentForm({ spkRecords, segments, onClose, onSaved }) {
  const [f, setF] = useState({
    spk_number: "",
    work_order: "",
    no_segment: "",
    segment_desc: "",
    location: "",
    status: "ON GOING",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (e) =>
    setF((s) => ({ ...s, [e.target.name]: e.target.value }));

  const onSpkChange = (e) => {
    const spk = e.target.value;
    const keySPK = normalisasiSPK(spk);

    const last = segments
      .filter((s) => normalisasiSPK(s.spk_number) === keySPK)
      .reduce((max, s) => Math.max(max, Number(s.no_segment) || 0), 0);

    setF((s) => ({
      ...s,
      spk_number: spk,
      no_segment: spk ? String(last + 1) : "",
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    const deskripsi = String(f.segment_desc).trim();

    if (!f.spk_number) {
      setError("Pilih nomor SPK terlebih dahulu.");
      return;
    }

    if (!deskripsi) {
      setError("Deskripsi segment wajib diisi.");
      return;
    }

    if (!keAngka(f.work_order)) {
      setError("Work order harus berupa angka yang valid.");
      return;
    }

    if (!keAngka(f.no_segment)) {
      setError("Nomor segment harus berupa angka yang valid.");
      return;
    }

    const namaDuplikat = segments.some(
      (s) =>
        kunciSegment(s.spk_number, s.segment_desc) ===
        kunciSegment(f.spk_number, deskripsi)
    );

    if (namaDuplikat) {
      setError(
        `Nama segment "${deskripsi}" sudah terdaftar pada SPK ${f.spk_number}.`
      );
      return;
    }

    const workOrderDuplikat = segments.some(
      (s) => normalisasiSPK(s.work_order) === normalisasiSPK(f.work_order)
    );

    if (workOrderDuplikat) {
      setError(`Work order ${f.work_order} sudah terdaftar di database.`);
      return;
    }

    setSaving(true);

    const { error: insertError } = await supabase.from("segments").insert([
      {
        work_order: Number(f.work_order),
        spk_number: Number(f.spk_number),
        no_segment: Number(f.no_segment),
        segment_desc: deskripsi,
        location: f.location.trim() || null,
        status: f.status,
      },
    ]);

    setSaving(false);

    if (insertError) {
      setError(
        insertError.code === "23505"
          ? "Work Order atau nama segment pada SPK yang sama sudah terdaftar."
          : "Gagal menyimpan segment: " + insertError.message
      );
      return;
    }

    onSaved("Segment berhasil ditambahkan.");
  };

  return (
    <form onSubmit={submit}>
      <div className="sp-modal-body">
        <label className="sp-field">
          <span>Nomor SPK *</span>
          <select
            name="spk_number"
            value={f.spk_number}
            onChange={onSpkChange}
            required
          >
            <option value="">Pilih SPK</option>

            {spkRecords.map((s) => (
              <option key={s.spk_number} value={s.spk_number}>
                {s.spk_number}
              </option>
            ))}
          </select>
        </label>

        <div className="sp-form-grid">
          <label className="sp-field">
            <span>Work order *</span>
            <input
              type="number"
              name="work_order"
              value={f.work_order}
              onChange={set}
              required
            />
          </label>

          <label className="sp-field">
            <span>No. segment *</span>
            <input
              type="number"
              name="no_segment"
              min="1"
              value={f.no_segment}
              onChange={set}
              required
            />
          </label>
        </div>

        <label className="sp-field">
          <span>Deskripsi segment *</span>
          <input
            type="text"
            name="segment_desc"
            value={f.segment_desc}
            onChange={set}
            required
          />
        </label>

        <label className="sp-field">
          <span>Lokasi</span>
          <input
            type="text"
            name="location"
            value={f.location}
            onChange={set}
          />
        </label>

        <label className="sp-field">
          <span>Status *</span>
          <select name="status" value={f.status} onChange={set} required>
            {STATUS_SEGMENT.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>

        {error && <div className="sp-alert sp-alert-error">{error}</div>}
      </div>

      <div className="sp-modal-foot">
        <button
          type="button"
          className="sp-btn sp-btn-outline"
          onClick={onClose}
        >
          Batal
        </button>

        <button
          type="submit"
          className="sp-btn sp-btn-primary"
          disabled={saving}
        >
          {saving ? "Menyimpan..." : "Simpan segment"}
        </button>
      </div>
    </form>
  );
}

/* =====================================================
   FORM IMPORT EXCEL
===================================================== */

function ImportSegmentForm({ spkRecords, segments, onClose, onSaved }) {
  const [namaFile, setNamaFile] = useState("");
  const [hasil, setHasil] = useState(null);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const pilihFile = async (e) => {
    const file = e.target.files?.[0];

    setHasil(null);
    setError("");
    setNamaFile("");

    if (!file) return;

    setNamaFile(file.name);
    setReading(true);

    try {
      setHasil(await bacaExcelSegment(file, spkRecords, segments));
    } catch (err) {
      console.error(err);
      setError(
        "File tidak bisa dibaca. Pastikan file berformat .xlsx atau .xls dan sheet pertama berisi data."
      );
    } finally {
      setReading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();

    if (!hasil || hasil.valid.length === 0) {
      setError("Tidak ada data valid untuk diimpor.");
      return;
    }

    setSaving(true);
    setError("");

    const berhasil = [];
    const dilewati = [...(hasil.dilewati || [])];
    const gagal = [];

    try {
      const spkNumbers = [
        ...new Set(hasil.valid.map((item) => item.spk_number)),
      ];

      const workOrders = [
        ...new Set(hasil.valid.map((item) => item.work_order)),
      ];

      const [spkResult, woResult] = await Promise.all([
        supabase
          .from("segments")
          .select("spk_number, segment_desc, work_order")
          .in("spk_number", spkNumbers),

        supabase
          .from("segments")
          .select("spk_number, segment_desc, work_order")
          .in("work_order", workOrders),
      ]);

      if (spkResult.error) throw spkResult.error;
      if (woResult.error) throw woResult.error;

      const dataDatabase = [
        ...(spkResult.data || []),
        ...(woResult.data || []),
      ];

      const daftarWO = new Set();
      const daftarNamaSegment = new Set();

      dataDatabase.forEach((item) => {
        daftarWO.add(normalisasiSPK(item.work_order));
        daftarNamaSegment.add(
          kunciSegment(item.spk_number, item.segment_desc)
        );
      });

      const siapInsert = [];

      for (const item of hasil.valid) {
        const wo = normalisasiSPK(item.work_order);
        const keyNama = kunciSegment(item.spk_number, item.segment_desc);

        if (daftarWO.has(wo)) {
          dilewati.push({
            ...item,
            alasan: "Work Order sudah terdaftar di database.",
          });
          continue;
        }

        if (daftarNamaSegment.has(keyNama)) {
          dilewati.push({
            ...item,
            alasan: "Nama segment sudah terdaftar pada SPK yang sama.",
          });
          continue;
        }

        siapInsert.push(item);
        daftarWO.add(wo);
        daftarNamaSegment.add(keyNama);
      }

      for (const item of siapInsert) {
        const { error: insertError } = await supabase
          .from("segments")
          .insert([item]);

        if (!insertError) {
          berhasil.push(item);
          continue;
        }

        if (insertError.code === "23505") {
          dilewati.push({
            ...item,
            alasan: "Data duplikat terdeteksi oleh constraint database.",
          });
          continue;
        }

        gagal.push({ ...item, alasan: insertError.message });
      }

      const ringkasan = [
        "IMPORT SELESAI!",
        "",
        `File: ${namaFile}`,
        `Berhasil diimpor: ${berhasil.length} data`,
        `Dilewati: ${dilewati.length} data`,
        `Gagal diimpor: ${gagal.length} data`,
      ];

      if (berhasil.length > 0) {
        ringkasan.push(
          "",
          `${berhasil.length} segment berhasil disimpan ke database.`
        );
      }

      if (berhasil.length === 0 && gagal.length === 0) {
        ringkasan.push(
          "",
          "Tidak ada data baru yang diimpor karena seluruh data dilewati."
        );
      }

      if (dilewati.length > 0) {
        ringkasan.push("", "DAFTAR DATA YANG DILEWATI:");

        dilewati.slice(0, 20).forEach((item) => {
          ringkasan.push(
            `WO ${item.work_order} | SPK ${item.spk_number} | ${item.segment_desc} | ${item.alasan || "Duplikat."}`
          );
        });

        if (dilewati.length > 20) {
          ringkasan.push(`Dan ${dilewati.length - 20} data lainnya.`);
        }
      }

      if (gagal.length > 0) {
        ringkasan.push("", "DAFTAR DATA YANG GAGAL:");

        gagal.slice(0, 10).forEach((item) => {
          ringkasan.push(
            `WO ${item.work_order} | SPK ${item.spk_number} | ${item.alasan}`
          );
        });

        if (gagal.length > 10) {
          ringkasan.push(`Dan ${gagal.length - 10} data lainnya.`);
        }
      }

      onSaved(
        ringkasan.join("\n"),
        gagal.length > 0 ? "error" : "success"
      );
    } catch (err) {
      console.error(err);
      setError("Gagal mengimpor data: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const jumlahValid = hasil?.valid?.length || 0;
  const jumlahDilewati = hasil?.dilewati?.length || 0;

  return (
    <form onSubmit={submit}>
      <div className="sp-modal-body">
        <label className="sp-field">
          <span>File Excel (.xlsx / .xls)</span>
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={pilihFile}
            disabled={saving || reading}
          />
        </label>

        <p style={{ fontSize: 13, opacity: 0.75, margin: 0 }}>
          Nama segment yang sudah terdaftar pada SPK yang sama dan Work
          Order yang sudah terdaftar otomatis dilewati.
        </p>

        {reading && <p style={{ margin: 0 }}>Membaca file...</p>}

        {hasil && (
          <>
            <div
              className={`sp-alert ${
                jumlahValid > 0 ? "sp-alert-ok" : "sp-alert-error"
              }`}
            >
              <strong>{namaFile}</strong>
              <br />
              {jumlahValid + jumlahDilewati} baris data terbaca.
              <br />
              {jumlahValid} data siap diimpor.
              <br />
              {jumlahDilewati} data dilewati saat pemeriksaan.
            </div>

            {jumlahValid > 0 && (
              <div className="sp-table-scroll sp-inner">
                <table className="sp-table sp-table-sm">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Work order</th>
                      <th>SPK</th>
                      <th>Deskripsi segment</th>
                      <th>Lokasi</th>
                    </tr>
                  </thead>

                  <tbody>
                    {hasil.valid.slice(0, 10).map((s, i) => (
                      <tr key={`${s.spk_number}-${s.work_order}-${i}`}>
                        <td>{s.no_segment}</td>
                        <td>{s.work_order}</td>
                        <td>{s.spk_number}</td>
                        <td>{s.segment_desc}</td>
                        <td>{s.location || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {jumlahValid > 10 && (
                  <p
                    style={{
                      fontSize: 13,
                      opacity: 0.75,
                      margin: "6px 0 0",
                    }}
                  >
                    ...dan {jumlahValid - 10} baris lainnya.
                  </p>
                )}
              </div>
            )}

            {jumlahDilewati > 0 && (
              <div
                className="sp-alert sp-alert-error"
                style={{ maxHeight: 160, overflowY: "auto" }}
              >
                <strong>Data yang dilewati:</strong>
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {hasil.dilewati.slice(0, 20).map((d, i) => (
                    <li key={`${d.baris ?? d.work_order}-${i}`}>
                      Baris {d.baris ?? "-"}
                      {d.work_order ? ` (WO ${d.work_order})` : ""}
                      {d.spk_number ? ` | SPK ${d.spk_number}` : ""}
                      {d.segment_desc ? ` | ${d.segment_desc}` : ""}:{" "}
                      {d.alasan}
                    </li>
                  ))}
                </ul>

                {jumlahDilewati > 20 && (
                  <div>...dan {jumlahDilewati - 20} baris lainnya.</div>
                )}
              </div>
            )}
          </>
        )}

        {error && (
          <div
            className="sp-alert sp-alert-error"
            style={{ whiteSpace: "pre-wrap" }}
          >
            {error}
          </div>
        )}
      </div>

      <div className="sp-modal-foot">
        <button
          type="button"
          className="sp-btn sp-btn-outline"
          onClick={onClose}
          disabled={saving}
        >
          Batal
        </button>

        <button
          type="submit"
          className="sp-btn sp-btn-primary"
          disabled={saving || reading || jumlahValid === 0}
        >
          {saving ? "Mengimpor..." : `Import ${jumlahValid} segment`}
        </button>
      </div>
    </form>
  );
}

/* =====================================================
   FORM EDIT SPK
===================================================== */

function EditSpkForm({ spk, onClose, onSaved }) {
  const [f, setF] = useState({
    open_spk: spk.open_spk ? String(spk.open_spk).slice(0, 10) : "",
    close_spk: spk.close_spk ? String(spk.close_spk).slice(0, 10) : "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (e) =>
    setF((s) => ({ ...s, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (f.open_spk && f.close_spk && f.close_spk < f.open_spk) {
      setError("Close SPK tidak boleh lebih awal dari Open SPK.");
      return;
    }

    setSaving(true);

    const { data, error: updateError } = await supabase
      .from("spk")
      .update({
        open_spk: f.open_spk || null,
        close_spk: f.close_spk || null,
      })
      .eq("spk_number", spk.spk_number)
      .select("spk_number");

    setSaving(false);

    if (updateError) {
      setError("Gagal menyimpan perubahan: " + updateError.message);
      return;
    }

    if (!data || data.length === 0) {
      setError(
        "Perubahan tidak tersimpan. Periksa policy UPDATE pada tabel spk."
      );
      return;
    }

    onSaved(`SPK ${spk.spk_number} berhasil diperbarui.`);
  };

  return (
    <form onSubmit={submit}>
      <div className="sp-modal-body">
        <label className="sp-field">
          <span>Nomor SPK</span>
          <input type="text" value={spk.spk_number} disabled />
        </label>

        <div className="sp-form-grid">
          <label className="sp-field">
            <span>Open SPK</span>
            <input
              type="date"
              name="open_spk"
              value={f.open_spk}
              onChange={set}
            />
          </label>

          <label className="sp-field">
            <span>Close SPK</span>
            <input
              type="date"
              name="close_spk"
              value={f.close_spk}
              onChange={set}
            />
          </label>
        </div>

        {error && <div className="sp-alert sp-alert-error">{error}</div>}
      </div>

      <div className="sp-modal-foot">
        <button
          type="button"
          className="sp-btn sp-btn-outline"
          onClick={onClose}
        >
          Batal
        </button>

        <button
          type="submit"
          className="sp-btn sp-btn-primary"
          disabled={saving}
        >
          {saving ? "Menyimpan..." : "Simpan perubahan"}
        </button>
      </div>
    </form>
  );
}

/* =====================================================
   FORM EDIT SEGMENT
===================================================== */

function EditSegmentForm({ segment, onClose, onSaved }) {
  const [f, setF] = useState({
    no_segment: segment.no_segment ?? "",
    segment_desc: segment.segment_desc ?? "",
    location: segment.location ?? "",
    status: segment.status ?? "ON GOING",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const statusOptions = STATUS_SEGMENT.includes(f.status)
    ? STATUS_SEGMENT
    : [f.status, ...STATUS_SEGMENT];

  const set = (e) =>
    setF((s) => ({ ...s, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    const deskripsi = String(f.segment_desc).trim();

    if (!deskripsi) {
      setError("Deskripsi segment wajib diisi.");
      return;
    }

    if (!keAngka(f.no_segment)) {
      setError("Nomor segment harus berupa angka yang valid.");
      return;
    }

    setSaving(true);

    const { data: existing, error: checkError } = await supabase
      .from("segments")
      .select("work_order, segment_desc")
      .eq("spk_number", segment.spk_number);

    if (checkError) {
      setSaving(false);
      setError("Gagal memeriksa nama segment: " + checkError.message);
      return;
    }

    const duplicate = (existing || []).some(
      (s) =>
        normalisasiSPK(s.work_order) !==
          normalisasiSPK(segment.work_order) &&
        normalisasiNamaSegment(s.segment_desc) ===
          normalisasiNamaSegment(deskripsi)
    );

    if (duplicate) {
      setSaving(false);
      setError(
        `Nama segment "${deskripsi}" sudah terdaftar pada SPK ${segment.spk_number}.`
      );
      return;
    }

    const { data, error: updateError } = await supabase
      .from("segments")
      .update({
        no_segment: Number(f.no_segment),
        segment_desc: deskripsi,
        location: String(f.location).trim() || null,
        status: f.status,
      })
      .eq("work_order", segment.work_order)
      .select("work_order");

    setSaving(false);

    if (updateError) {
      setError("Gagal menyimpan perubahan: " + updateError.message);
      return;
    }

    if (!data || data.length === 0) {
      setError(
        "Perubahan tidak tersimpan. Periksa policy UPDATE pada tabel segments."
      );
      return;
    }

    onSaved(`Segment ${segment.work_order} berhasil diperbarui.`);
  };

  return (
    <form onSubmit={submit}>
      <div className="sp-modal-body">
        <div className="sp-form-grid">
          <label className="sp-field">
            <span>Nomor SPK</span>
            <input type="text" value={segment.spk_number} disabled />
          </label>

          <label className="sp-field">
            <span>Work order</span>
            <input type="text" value={segment.work_order} disabled />
          </label>
        </div>

        <label className="sp-field">
          <span>No. segment *</span>
          <input
            type="number"
            name="no_segment"
            min="1"
            value={f.no_segment}
            onChange={set}
            required
          />
        </label>

        <label className="sp-field">
          <span>Deskripsi segment *</span>
          <input
            type="text"
            name="segment_desc"
            value={f.segment_desc}
            onChange={set}
            required
          />
        </label>

        <label className="sp-field">
          <span>Lokasi</span>
          <input
            type="text"
            name="location"
            value={f.location}
            onChange={set}
          />
        </label>

        <label className="sp-field">
          <span>Status *</span>
          <select name="status" value={f.status} onChange={set} required>
            {statusOptions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>

        {error && <div className="sp-alert sp-alert-error">{error}</div>}
      </div>

      <div className="sp-modal-foot">
        <button
          type="button"
          className="sp-btn sp-btn-outline"
          onClick={onClose}
        >
          Batal
        </button>

        <button
          type="submit"
          className="sp-btn sp-btn-primary"
          disabled={saving}
        >
          {saving ? "Menyimpan..." : "Simpan perubahan"}
        </button>
      </div>
    </form>
  );
}

/* =====================================================
   PANEL UTAMA
===================================================== */

export default function SpvSpkSegment({ spkRecords = [], onChanged }) {
  /* Segment diambil langsung di sini, tidak dari DashboardSPV */
  const [segments, setSegments] = useState([]);
  const [loadInfo, setLoadInfo] = useState("Memuat segment...");
  const [reloadKey, setReloadKey] = useState(0);

  const [modal, setModal] = useState(null);
  const [editSpk, setEditSpk] = useState(null);
  const [editSegment, setEditSegment] = useState(null);

  const [flash, setFlash] = useState("");
  const [flashType, setFlashType] = useState("ok");
  const [deleting, setDeleting] = useState("");

  useEffect(() => {
    let active = true;

    ambilSemuaSegment()
      .then((rows) => {
        if (!active) return;

        setSegments(rows);
        setLoadInfo(`Segment dimuat: ${rows.length}`);
      })
      .catch((err) => {
        if (active) {
          setLoadInfo("Gagal memuat segment: " + err.message);
        }
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const reload = () => {
    setReloadKey((v) => v + 1);
    onChanged?.();
  };

  const showMessage = (message, type = "ok") => {
    setFlash(message);
    setFlashType(type);
  };

  /* =====================================================
     KELOMPOKKAN SEGMENT BERDASARKAN SPK
  ===================================================== */

  const segBySpk = useMemo(() => {
    const map = new Map();

    segments.forEach((segment) => {
      const key = normalisasiSPK(segment.spk_number);

      if (!key) return;

      if (!map.has(key)) {
        map.set(key, []);
      }

      map.get(key).push(segment);
    });

    map.forEach((list) => {
      list.sort(
        (a, b) => Number(a.no_segment || 0) - Number(b.no_segment || 0)
      );
    });

    return map;
  }, [segments]);

  const getSegmentsBySpk = (spkNumber) =>
    segBySpk.get(normalisasiSPK(spkNumber)) ?? [];

  /* =====================================================
     HAPUS SPK
  ===================================================== */

  const handleDeleteSpk = async (spk) => {
    const nomor = spk.spk_number;

    const konfirmasi = window.confirm(
      `Yakin ingin menghapus SPK ${nomor}?\n\nSPK yang masih digunakan oleh segment atau laporan mungkin tidak bisa dihapus.`
    );

    if (!konfirmasi) return;

    setDeleting(`spk-${nomor}`);
    setFlash("");

    const { data, error } = await supabase
      .from("spk")
      .delete()
      .eq("spk_number", nomor)
      .select("spk_number");

    setDeleting("");

    if (error) {
      showMessage(
        `Gagal menghapus SPK ${nomor}. SPK mungkin masih digunakan oleh segment atau laporan. Detail: ${error.message}`,
        "error"
      );
      return;
    }

    if (!data || data.length === 0) {
      showMessage(
        "SPK tidak terhapus. Periksa policy DELETE pada tabel spk di Supabase.",
        "error"
      );
      return;
    }

    showMessage(`SPK ${nomor} berhasil dihapus.`);
    reload();
  };

  /* =====================================================
     HAPUS SEGMENT
  ===================================================== */

  const handleDeleteSegment = async (segment) => {
    const workOrder = segment.work_order;

    const konfirmasi = window.confirm(
      `Yakin ingin menghapus segment ini?\n\nSPK: ${segment.spk_number}\nWork order: ${workOrder}\nDeskripsi: ${segment.segment_desc || "-"}`
    );

    if (!konfirmasi) return;

    setDeleting(`segment-${workOrder}`);
    setFlash("");

    const { data, error } = await supabase
      .from("segments")
      .delete()
      .eq("work_order", workOrder)
      .select("work_order");

    setDeleting("");

    if (error) {
      showMessage(
        `Gagal menghapus segment ${workOrder}. Segment mungkin masih digunakan oleh laporan. Detail: ${error.message}`,
        "error"
      );
      return;
    }

    if (!data || data.length === 0) {
      showMessage(
        "Segment tidak terhapus. Periksa policy DELETE pada tabel segments di Supabase.",
        "error"
      );
      return;
    }

    showMessage(`Segment dengan work order ${workOrder} berhasil dihapus.`);
    reload();
  };

  /* =====================================================
     KOLOM TABEL SPK
  ===================================================== */

  const columns = useMemo(
    () => [
      {
        key: "spk_number",
        label: "No. SPK",
        type: "text",
        get: (r) => r.spk_number ?? "",
      },
      {
        key: "open_spk",
        label: "Open SPK",
        type: "date",
        single: true,
        get: (r) => (r.open_spk ? String(r.open_spk).slice(0, 10) : ""),
        render: (r) => fmtDate(r.open_spk),
      },
      {
        key: "close_spk",
        label: "Close SPK",
        type: "date",
        single: true,
        get: (r) => (r.close_spk ? String(r.close_spk).slice(0, 10) : ""),
        render: (r) => fmtDate(r.close_spk),
      },
      {
        key: "segment_count",
        label: "Jumlah segment",
        type: "number",
        get: (r) => getSegmentsBySpk(r.spk_number).length,
      },
      {
        key: "aksi",
        label: "Aksi",
        type: "text",
        filter: false,
        sortable: false,
        get: () => "",
        render: (r) => (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button
              type="button"
              className="sp-btn sp-btn-outline sp-btn-sm"
              onClick={() => setEditSpk(r)}
            >
              <i className="bi bi-pencil" /> Edit
            </button>

            <button
              type="button"
              className="sp-btn sp-btn-outline sp-btn-sm"
              style={{ color: "#dc3545", borderColor: "#dc3545" }}
              disabled={deleting === `spk-${r.spk_number}`}
              onClick={() => handleDeleteSpk(r)}
            >
              <i className="bi bi-trash" />
              {deleting === `spk-${r.spk_number}`
                ? " Menghapus..."
                : " Hapus"}
            </button>
          </div>
        ),
      },
    ],
    [segBySpk, deleting]
  );

  /* =====================================================
     DETAIL SEGMENT PER SPK
  ===================================================== */

  const renderDetail = (spk) => {
    const list = getSegmentsBySpk(spk.spk_number);

    return (
      <div className="sp-inner">

        {list.length === 0 ? (
          <p className="sp-detail-empty">Belum ada segment pada SPK ini.</p>
        ) : (
          <div className="sp-table-scroll">
            <table className="sp-table sp-table-sm">
              <thead>
                <tr>
                  <th>No. Segment</th>
                  <th>Work Order</th>
                  <th>Deskripsi Segment</th>
                  <th>Lokasi</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {list.map((s) => (
                  <tr key={s.work_order}>
                    <td>{s.no_segment ?? "-"}</td>
                    <td>{s.work_order ?? "-"}</td>
                    <td>{s.segment_desc || "-"}</td>
                    <td>{s.location || "-"}</td>
                    <td>{s.status || "-"}</td>
                    <td>
                      <div
                        style={{
                          display: "flex",
                          gap: 6,
                          flexWrap: "wrap",
                        }}
                      >
                        <button
                          type="button"
                          className="sp-btn sp-btn-outline sp-btn-sm"
                          onClick={() => setEditSegment(s)}
                        >
                          <i className="bi bi-pencil" /> Edit
                        </button>

                        <button
                          type="button"
                          className="sp-btn sp-btn-outline sp-btn-sm"
                          style={{
                            color: "#dc3545",
                            borderColor: "#dc3545",
                          }}
                          disabled={deleting === `segment-${s.work_order}`}
                          onClick={() => handleDeleteSegment(s)}
                        >
                          <i className="bi bi-trash" />
                          {deleting === `segment-${s.work_order}`
                            ? " Menghapus..."
                            : " Hapus"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  /* =====================================================
     CALLBACK SIMPAN
  ===================================================== */

  const saved = (msg, type = "ok") => {
    setModal(null);
    setEditSpk(null);
    setEditSegment(null);

    showMessage(msg, type);
    reload();
  };

  /* =====================================================
     TAMPILAN
  ===================================================== */

  return (
    <>
      <div className="sp-page-head">
        <div>
          <h1 className="sp-title">Daftar SPK & Segment</h1>
          <p className="sp-sub">{loadInfo}</p>
        </div>

        <div className="sp-head-actions">
          <button
            type="button"
            className="sp-btn sp-btn-primary"
            onClick={() => setModal("spk")}
          >
            <i className="bi bi-plus-lg" /> Tambah SPK
          </button>

          <button
            type="button"
            className="sp-btn sp-btn-outline"
            onClick={() => setModal("segment")}
            disabled={spkRecords.length === 0}
          >
            <i className="bi bi-plus-lg" /> Tambah Segment
          </button>

          <button
            type="button"
            className="sp-btn sp-btn-outline"
            onClick={() => setModal("import")}
            disabled={spkRecords.length === 0}
          >
            <i className="bi bi-file-earmark-excel" /> Input Excel Segment
          </button>
        </div>
      </div>

      {flash && (
        <div
          className={`sp-alert ${
            flashType === "error" ? "sp-alert-error" : "sp-alert-ok"
          }`}
          style={{ whiteSpace: "pre-wrap" }}
        >
          {flash}
        </div>
      )}

      <div className="sp-card">
        <DataTable
          columns={columns}
          rows={spkRecords}
          rowKey={(r) => normalisasiSPK(r.spk_number)}
          renderDetail={renderDetail}
          emptyText="Belum ada data SPK."
        />
      </div>

      {modal === "spk" && (
        <Modal title="Tambah SPK" onClose={() => setModal(null)}>
          <SpkForm onClose={() => setModal(null)} onSaved={saved} />
        </Modal>
      )}

      {modal === "segment" && (
        <Modal title="Tambah Segment" onClose={() => setModal(null)}>
          <SegmentForm
            spkRecords={spkRecords}
            segments={segments}
            onClose={() => setModal(null)}
            onSaved={saved}
          />
        </Modal>
      )}

      {modal === "import" && (
        <Modal title="Input Excel Segment" onClose={() => setModal(null)}>
          <ImportSegmentForm
            spkRecords={spkRecords}
            segments={segments}
            onClose={() => setModal(null)}
            onSaved={saved}
          />
        </Modal>
      )}

      {editSpk && (
        <Modal title="Edit SPK" onClose={() => setEditSpk(null)}>
          <EditSpkForm
            spk={editSpk}
            onClose={() => setEditSpk(null)}
            onSaved={saved}
          />
        </Modal>
      )}

      {editSegment && (
        <Modal title="Edit Segment" onClose={() => setEditSegment(null)}>
          <EditSegmentForm
            segment={editSegment}
            onClose={() => setEditSegment(null)}
            onSaved={saved}
          />
        </Modal>
      )}
    </>
  );
}