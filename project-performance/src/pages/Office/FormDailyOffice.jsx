import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/header";
import Footer from "../../components/footer";
import { supabase } from "../../lib/supabase";
import { calculateAndSaveAdminPerformance } from "../../lib/adminPerformance";
import "../../../public/assets/css/main.css";

const STATUS_LIST = ["Finish", "Continue", "Partial", "Revisi"];
const KATEGORI_LAIN = [
  "Copy data tim lapangan",
  "Copy data logger",
  "Sosialisasi",
  "Lainnya",
];

const emptySegment = () => ({
  segmentId: "",
  status: "",
  jointDari: "",
  jointSampai: "",
  catatan: "",
  kendala: "tidak", // "ya" | "tidak" -> kendala dari lapangan
  kendalaKet: "",
});

// Satu blok SPK bisa berisi beberapa segment
const emptySpk = () => ({ spkId: "", segments: [emptySegment()] });

const emptyKegiatan = () => ({ kategori: "", keterangan: "" });

const pad = (n) => String(n + 1).padStart(2, "0");

// Kunci pencocokan admin <-> lapangan: SPK + work order.
const fieldKey = (spk, wo) => `${spk}|${wo}`;

// Gabungkan rentang joint lapangan agar joint yang tercatat berulang
// tidak dihitung dua kali. Contoh: 1-30 dan 20-67 menjadi 1-67.
const buildJointRanges = (rows) => {
  const grouped = {};

  (rows ?? []).forEach((row) => {
    if (row.spk_no == null || row.work_order == null) return;
    if (row.start_joint == null || row.end_joint == null) return;

    const start = Number(row.start_joint);
    const end = Number(row.end_joint);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return;

    const key = fieldKey(row.spk_no, row.work_order);
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push([start, end]);
  });

  const result = {};
  Object.entries(grouped).forEach(([key, ranges]) => {
    const sorted = ranges.sort((a, b) => a[0] - b[0]);
    const merged = [];

    sorted.forEach(([start, end]) => {
      const last = merged[merged.length - 1];
      if (!last || start > last[1] + 1) {
        merged.push([start, end]);
      } else {
        last[1] = Math.max(last[1], end);
      }
    });

    result[key] = merged;
  });

  return result;
};

const countJoints = (ranges) =>
  (ranges ?? []).reduce((total, [start, end]) => total + end - start + 1, 0);

const maxJoint = (ranges) =>
  ranges?.length ? Math.max(...ranges.map((range) => range[1])) : undefined;

// Menghitung jumlah joint pada rentang admin yang benar-benar tercatat
// di laporan lapangan, lalu dibandingkan dengan total joint unik segment.
const calculateProgress = (ranges, startValue, endValue) => {
  if (!ranges?.length || startValue === "" || endValue === "") return "";

  const start = Number(startValue);
  const end = Number(endValue);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return "";

  const total = countJoints(ranges);
  if (!total) return "";

  const completed = ranges.reduce((sum, [rangeStart, rangeEnd]) => {
    const overlapStart = Math.max(start, rangeStart);
    const overlapEnd = Math.min(end, rangeEnd);
    return sum + Math.max(0, overlapEnd - overlapStart + 1);
  }, 0);

  return ((completed / total) * 100).toFixed(2);
};

function FormDailyOffice() {
  const [header, setHeader] = useState({
    nama: "", // diisi otomatis dari data karyawan yang login
    posisi: "", // diisi otomatis dari data karyawan yang login
    tanggal: "",
    jamMasuk: "",
    jamPulang: "",
    catatan: "",
  });

  const [employeeNoBatch, setEmployeeNoBatch] = useState("");
  const [spkList, setSpkList] = useState([]);
  const [segmentList, setSegmentList] = useState([]);
  // Rentang joint unik yang sudah tercatat di lapangan per (SPK + work order)
  const [fieldJoints, setFieldJoints] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      // Mengambil data SPK
      const { data: spkData, error: spkError } = await supabase
        .from("spk")
        .select("spk_number")
        .order("spk_number");

      if (spkError) {
        console.error("Gagal mengambil SPK:", spkError.message);
      } else {
        setSpkList(spkData ?? []);
      }

      // Mengambil data segmen
      const { data: segmentData, error: segmentError } = await supabase
        .from("segments")
        .select("work_order, spk_number, no_segment, segment_desc");

      if (segmentError) {
        console.error("Gagal mengambil segmen:", segmentError.message);
      } else {
        setSegmentList(segmentData ?? []);
      }

      // Ambil rentang joint dari laporan lapangan.
      // start_joint dan end_joint dipakai agar rentang yang berulang
      // tidak menyebabkan total joint segment terhitung ganda.
      const { data: fieldData, error: fieldError } = await supabase
        .from("field_daily_reports")
        .select("spk_no, work_order, start_joint, end_joint");

      if (fieldError) {
        console.error("Gagal mengambil data lapangan:", fieldError.message);
      } else {
        setFieldJoints(buildJointRanges(fieldData));
      }

      // Mengambil data karyawan yang sedang login
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: emp, error: empError } = await supabase
          .from("employees")
          .select("no_batch, employee_name, employee_position")
          .eq("user_id", user.id)
          .maybeSingle();

        if (empError) {
          console.error("Gagal mengambil data karyawan:", empError.message);
        } else if (emp) {
          setEmployeeNoBatch(emp.no_batch);
          setHeader((h) => ({
            ...h,
            nama: emp.employee_name,
            posisi: emp.employee_position,
          }));
        }
      }
    };

    fetchData();
  }, []);

  const [spkBlocks, setSpkBlocks] = useState([emptySpk()]);
  const [kegiatan, setKegiatan] = useState([emptyKegiatan()]);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const onHeader = (e) =>
    setHeader({ ...header, [e.target.name]: e.target.value });

  /* ---------- SPK & segment ---------- */
  const updateSpk = (i, spkId) =>
    setSpkBlocks((blocks) =>
      blocks.map((b, idx) =>
        idx !== i
          ? b
          : {
              ...b,
              spkId,
              // reset segment (dan joint-nya) saat SPK berubah
              segments: b.segments.map((s) => ({
                ...s,
                segmentId: "",
                jointDari: "",
                jointSampai: "",
              })),
            },
      ),
    );

  // ubah beberapa field sekaligus pada satu segment
  const patchSegment = (i, j, patch) =>
    setSpkBlocks((blocks) =>
      blocks.map((b, bi) =>
        bi !== i
          ? b
          : {
              ...b,
              segments: b.segments.map((s, si) =>
                si === j ? { ...s, ...patch } : s,
              ),
            },
      ),
    );

  const updateSegment = (i, j, e) => {
    const { name, value } = e.target;

    // pilih segment -> rentang joint dari lapangan langsung ditampilkan
    // (admin boleh menguranginya, tidak boleh melebihinya)
    if (name === "segmentId") {
      const ranges = value
        ? fieldJoints[fieldKey(spkBlocks[i].spkId, value)]
        : undefined;
      const firstJoint = ranges?.length ? String(ranges[0][0]) : "";
      const lastJoint = ranges?.length ? String(maxJoint(ranges)) : "";

      patchSegment(i, j, {
        segmentId: value,
        jointDari: firstJoint,
        jointSampai: lastJoint,
      });
      return;
    }

    patchSegment(i, j, { [name]: value });
  };

  const addSegment = (i) =>
    setSpkBlocks((blocks) =>
      blocks.map((b, bi) =>
        bi === i ? { ...b, segments: [...b.segments, emptySegment()] } : b,
      ),
    );

  const removeSegment = (i, j) =>
    setSpkBlocks((blocks) =>
      blocks.map((b, bi) =>
        bi === i
          ? { ...b, segments: b.segments.filter((_, si) => si !== j) }
          : b,
      ),
    );

  const addSpk = () => setSpkBlocks((blocks) => [...blocks, emptySpk()]);

  const removeSpk = (i) =>
    setSpkBlocks((blocks) => blocks.filter((_, idx) => idx !== i));

  /* ---------- Kegiatan lain ---------- */
  const onKegiatan = (i, e) => {
    const { name, value } = e.target;
    setKegiatan((rows) =>
      rows.map((r, idx) => (idx === i ? { ...r, [name]: value } : r)),
    );
  };

  /* ---------- Validasi & kirim ---------- */
  const validate = () => {
    if (header.jamPulang <= header.jamMasuk) {
      return "Jam selesai harus lebih besar dari jam mulai.";
    }
    for (const b of spkBlocks) {
      for (const s of b.segments) {
        const ranges = fieldJoints[fieldKey(b.spkId, s.segmentId)];

        if (!ranges?.length) {
          return "Segment yang dipilih belum memiliki rentang joint dari laporan lapangan.";
        }
        if (!s.jointDari || !s.jointSampai) {
          return "Isi joint awal dan joint akhir agar progress dapat dihitung otomatis.";
        }
        if (Number(s.jointSampai) < Number(s.jointDari)) {
          return "Joint akhir tidak boleh lebih kecil dari joint awal.";
        }

        const start = Number(s.jointDari);
        const end = Number(s.jointSampai);
        const covered = ranges.reduce((sum, [rangeStart, rangeEnd]) => {
          const overlapStart = Math.max(start, rangeStart);
          const overlapEnd = Math.min(end, rangeEnd);
          return sum + Math.max(0, overlapEnd - overlapStart + 1);
        }, 0);
        const requestedCount = end - start + 1;

        if (covered !== requestedCount) {
          return "Rentang joint admin harus berada dalam rentang joint yang sudah diinput lapangan.";
        }
        if (s.kendala === "ya" && !s.kendalaKet.trim()) {
          return "Isi keterangan kendala lapangan.";
        }
      }
    }
    return "";
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSent(false);

    const msg = validate();
    setError(msg);
    if (msg) return;

    if (!employeeNoBatch) {
      setError("Data karyawan belum termuat. Coba login ulang.");
      return;
    }

    // Satu baris database per segment
    const rowsPekerjaan = spkBlocks.flatMap((b) =>
      b.segments.map((s) => ({
        no_batch: employeeNoBatch,
        report_date: header.tanggal,
        clock_in: header.jamMasuk,
        clock_out: header.jamPulang,
        spk_number: Number(b.spkId),
        work_order: Number(s.segmentId),
        start_joint: s.jointDari === "" ? null : Number(s.jointDari),
        end_joint: s.jointSampai === "" ? null : Number(s.jointSampai),
        notes_report: s.catatan || null,
        status_report: s.status,
        progress: (() => {
          const calculated = calculateProgress(
            fieldJoints[fieldKey(b.spkId, s.segmentId)],
            s.jointDari,
            s.jointSampai,
          );
          return calculated === "" ? null : Number(calculated);
        })(),
        other_activities: null,
        notes_other_activities: null,
        field_obstacle: s.kendala === "ya",
        field_obstacle_note: s.kendala === "ya" ? s.kendalaKet.trim() : null,
      })),
    );

    // Satu baris database per kegiatan lain (yang kategorinya diisi)
    const rowsKegiatan = kegiatan
      .filter((k) => k.kategori)
      .map((k) => ({
        no_batch: employeeNoBatch,
        report_date: header.tanggal,
        clock_in: header.jamMasuk,
        clock_out: header.jamPulang,
        spk_number: null,
        work_order: null,
        start_joint: null,
        end_joint: null,
        notes_report: null,
        status_report: null,
        progress: null,
        other_activities: k.kategori,
        notes_other_activities: k.keterangan || null,
        field_obstacle: false,
        field_obstacle_note: null,
      }));

    setSaving(true);
    try {
      // 1. Simpan laporan daily admin
      const { error: insertError } = await supabase
        .from("daily_report_admin")
        .insert([...rowsPekerjaan, ...rowsKegiatan]);

      if (insertError) throw insertError;

      // Hitung & simpan performance admin (riwayat; yang terbaru = nilai saat ini).
      // Kalau gagal, daily tetap tersimpan.
      try {
        await calculateAndSaveAdminPerformance(employeeNoBatch, header.tanggal);
      } catch (perfErr) {
        console.error("Gagal menghitung performance:", perfErr);
      }

      setSent(true);

      // Kosongkan form (nama & posisi tetap)
      setHeader((h) => ({
        ...h,
        tanggal: "",
        jamMasuk: "",
        jamPulang: "",
        catatan: "",
      }));
      setSpkBlocks([emptySpk()]);
      setKegiatan([emptyKegiatan()]);
    } catch (err) {
      console.error(err);
      setError("Gagal menyimpan daily: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };

  return (
    <div className="appointment-page df-page">
      <Header />

      <main className="main">
        <div className="page-title"></div>
        <p></p>
        <div className="df-wrap">
          <div className="df-title">
            <h1>Submit Your Daily</h1>
          </div>

          <form onSubmit={onSubmit}>
            {/* ===== 01 INFORMASI KARYAWAN ===== */}
            <section className="df-card">
              <div className="df-card-head">
                <span className="df-badge">01</span>
                <div>
                  <h3>Informasi karyawan</h3>
                </div>
              </div>

              {/* Baris 1: nama & posisi */}
              <div className="df-grid">
                <label className="df-field">
                  <span>Nama karyawan</span>
                  <input
                    type="text"
                    name="nama"
                    placeholder="Nama Karyawan"
                    value={header.nama}
                    readOnly
                    required
                  />
                </label>
                <label className="df-field">
                  <span>Posisi</span>
                  <input
                    type="text"
                    name="posisi"
                    placeholder="Posisi"
                    value={header.posisi}
                    readOnly
                    required
                  />
                </label>
              </div>

              {/* Baris 2: tanggal, jam mulai, jam selesai */}
              <div className="df-grid df-grid-3">
                <label className="df-field">
                  <span>
                    Tanggal laporan <span className="df-req">*</span>
                  </span>
                  <input
                    type="date"
                    name="tanggal"
                    value={header.tanggal}
                    onChange={onHeader}
                    required
                  />
                </label>
                <label className="df-field">
                  <span>
                    Jam Datang <span className="df-req">*</span>
                  </span>
                  <input
                    type="time"
                    name="jamMasuk"
                    value={header.jamMasuk}
                    onChange={onHeader}
                    required
                  />
                </label>
                <label className="df-field">
                  <span>
                    Jam Pulang <span className="df-req">*</span>
                  </span>
                  <input
                    type="time"
                    name="jamPulang"
                    value={header.jamPulang}
                    onChange={onHeader}
                    required
                  />
                </label>
              </div>
            </section>

            {/* ===== 02 SPK DAN HASIL PEKERJAAN ===== */}
            <section className="df-card">
              <div className="df-card-head">
                <span className="df-badge">02</span>
                <div>
                  <h3>Daily Report</h3>
                </div>
              </div>

              {spkBlocks.map((block, i) => {
                const segmentOptions = segmentList.filter(
                  (segment) =>
                    String(segment.spk_number) === String(block.spkId),
                );

                return (
                  <div className="df-spk" key={i}>
                    {spkBlocks.length > 1 && (
                      <div className="df-spk-head">
                        <span>SPK {pad(i)}</span>
                        <button
                          type="button"
                          className="df-btn-danger"
                          onClick={() => removeSpk(i)}
                        >
                          Hapus SPK
                        </button>
                      </div>
                    )}

                    <label className="df-field">
                      <span>
                        Nomor SPK <span className="df-req">*</span>
                      </span>
                      <select
                        value={block.spkId}
                        onChange={(e) => updateSpk(i, e.target.value)}
                        required
                      >
                        <option value="">Pilih SPK</option>
                        {spkList.map((spk) => (
                          <option key={spk.spk_number} value={spk.spk_number}>
                            {spk.spk_number}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="df-subhead">
                      <div>
                        <strong>Detail segment</strong>
                      </div>
                      <button
                        type="button"
                        className="df-btn-outline"
                        onClick={() => addSegment(i)}
                      >
                        + Tambah segment
                      </button>
                    </div>

                    {block.segments.map((seg, j) => {
                      // Rentang joint unik yang sudah diinput lapangan.
                      const fieldRanges = seg.segmentId
                        ? fieldJoints[fieldKey(block.spkId, seg.segmentId)]
                        : undefined;
                      const fieldMax = maxJoint(fieldRanges);
                      const fieldTotal = countJoints(fieldRanges);
                      const progressValue = calculateProgress(
                        fieldRanges,
                        seg.jointDari,
                        seg.jointSampai,
                      );

                      return (
                        <div className="df-segment" key={j}>
                          <div className="df-segment-title">
                            <span>
                              <span className="df-segment-no">{pad(j)}</span>
                              Segment pekerjaan
                            </span>
                            {block.segments.length > 1 && (
                              <button
                                type="button"
                                className="df-btn-danger"
                                onClick={() => removeSegment(i, j)}
                              >
                                Hapus
                              </button>
                            )}
                          </div>

                          <div className="df-grid">
                            <label className="df-field df-full">
                              <span>
                                Kode segment / line number{" "}
                                <span className="df-req">*</span>
                              </span>
                              <select
                                name="segmentId"
                                value={seg.segmentId}
                                onChange={(e) => updateSegment(i, j, e)}
                                required
                                disabled={!block.spkId}
                              >
                                <option value="">Pilih Segment</option>
                                {segmentOptions.map((segment) => (
                                  <option
                                    key={segment.work_order}
                                    value={segment.work_order}
                                  >
                                    {segment.no_segment}. {segment.segment_desc}
                                  </option>
                                ))}
                              </select>
                              {seg.segmentId && (
                                <small
                                  style={{
                                    display: "block",
                                    marginTop: 4,
                                    opacity: 0.75,
                                  }}
                                >
                                  {!fieldRanges?.length
                                    ? "Lapangan belum menginput rentang joint untuk segment ini."
                                    : `Rentang joint lapangan: ${fieldRanges.map(([a, b]) => `${a}-${b}`).join(", ")} | Total joint unik: ${fieldTotal}.`}
                                </small>
                              )}
                            </label>

                            <label className="df-field">
                              <span>
                                Status <span className="df-req">*</span>
                              </span>
                              <select
                                name="status"
                                value={seg.status}
                                onChange={(e) => updateSegment(i, j, e)}
                                required
                              >
                                <option value="">Pilih status</option>
                                {STATUS_LIST.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="df-field">
                              <span>Progress % (otomatis)</span>
                              <input
                                type="number"
                                placeholder="Dihitung dari rentang joint"
                                min="0"
                                max="100"
                                step="0.01"
                                value={progressValue}
                                readOnly
                              />
                              <small style={{ display: "block", marginTop: 4, opacity: 0.75 }}>
                                {progressValue === ""
                                  ? "Isi joint awal dan joint akhir untuk menghitung progress."
                                  : `${progressValue}% dari ${fieldTotal} joint segment.`}
                              </small>
                            </label>

                            <label className="df-field">
                              <span>Joint awal</span>
                              <input
                                type="number"
                                name="jointDari"
                                placeholder="Joint awal"
                                min="1"
                                max={fieldMax || undefined}
                                value={seg.jointDari}
                                onChange={(e) => updateSegment(i, j, e)}
                              />
                            </label>

                            <label className="df-field">
                              <span>Joint akhir</span>
                              <input
                                type="number"
                                name="jointSampai"
                                placeholder="Joint akhir"
                                min="1"
                                max={fieldMax || undefined}
                                value={seg.jointSampai}
                                onChange={(e) => updateSegment(i, j, e)}
                              />
                            </label>

                            <label className="df-field df-full">
                              <span>Catatan segment (opsional)</span>
                              <input
                                type="text"
                                name="catatan"
                                placeholder="Contoh: foto mid pkm"
                                value={seg.catatan}
                                onChange={(e) => updateSegment(i, j, e)}
                              />
                            </label>

                            {/* Kendala dari lapangan */}
                            <div className="df-field df-full">
                              <span>Terkendala dari lapangan?</span>
                              <div style={{ display: "flex", gap: 20, marginTop: 6 }}>
                                {[
                                  ["tidak", "Tidak"],
                                  ["ya", "Ya"],
                                ].map(([val, label]) => (
                                  <label
                                    key={val}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 6,
                                      cursor: "pointer",
                                    }}
                                  >
                                    <input
                                      type="radio"
                                      name={`kendala-${i}-${j}`}
                                      value={val}
                                      checked={seg.kendala === val}
                                      onChange={() =>
                                        patchSegment(i, j, {
                                          kendala: val,
                                          kendalaKet: val === "ya" ? seg.kendalaKet : "",
                                        })
                                      }
                                      style={{ width: "auto" }}
                                    />
                                    {label}
                                  </label>
                                ))}
                              </div>
                            </div>

                            {seg.kendala === "ya" && (
                              <label className="df-field df-full">
                                <span>
                                  Keterangan kendala lapangan{" "}
                                  <span className="df-req">*</span>
                                </span>
                                <input
                                  type="text"
                                  name="kendalaKet"
                                  placeholder="Contoh: data dari lapangan belum lengkap"
                                  value={seg.kendalaKet}
                                  onChange={(e) => updateSegment(i, j, e)}
                                  required
                                />
                              </label>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              <button type="button" className="df-btn-dashed" onClick={addSpk}>
                + Tambah SPK
              </button>
            </section>

            {/* ===== 03 KEGIATAN LAIN ===== */}
            <section className="df-card">
              <div className="df-card-head">
                <span className="df-badge">03</span>
                <div>
                  <h3>Kegiatan lain</h3>
                  <p>Opsional. Isi jika ada kegiatan di luar pekerjaan SPK.</p>
                </div>
              </div>

              {kegiatan.map((row, i) => (
                <div className="df-kegiatan" key={i}>
                  <div className="df-grid">
                    <label className="df-field">
                      <span>Kategori kegiatan</span>
                      <select
                        name="kategori"
                        value={row.kategori}
                        onChange={(e) => onKegiatan(i, e)}
                      >
                        <option value="">Pilih Kategori Kegiatan</option>
                        {KATEGORI_LAIN.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="df-field">
                      <span>Keterangan (opsional)</span>
                      <input
                        type="text"
                        name="keterangan"
                        placeholder="Keterangan"
                        value={row.keterangan}
                        onChange={(e) => onKegiatan(i, e)}
                      />
                    </label>
                  </div>
                  {kegiatan.length > 1 && (
                    <div className="df-kegiatan-remove">
                      <button
                        type="button"
                        className="df-btn-danger"
                        onClick={() =>
                          setKegiatan(kegiatan.filter((_, idx) => idx !== i))
                        }
                      >
                        Hapus kegiatan
                      </button>
                    </div>
                  )}
                </div>
              ))}

              <button
                type="button"
                className="df-btn-dashed"
                onClick={() => setKegiatan([...kegiatan, emptyKegiatan()])}
              >
                + Tambah kegiatan
              </button>
            </section>

            {/* ===== 04 JAM KERJA DAN CATATAN ===== */}
            <section className="df-card">
              <div className="df-card-head">
                <span className="df-badge">04</span>
                <div>
                  <h3>Catatan</h3>
                </div>
              </div>

              <div className="df-grid">
                <label className="df-field df-full">
                  <textarea
                    name="catatan"
                    rows="4"
                    placeholder="Contoh: kendala akses area, pekerjaan tertunda, atau catatan penting lainnya."
                    value={header.catatan}
                    onChange={onHeader}
                  ></textarea>
                </label>
              </div>
            </section>

            {error && <div className="df-alert df-alert-error">{error}</div>}
            {sent && (
              <div className="df-alert df-alert-ok">
                Daily berhasil dikirim. Terima kasih!
              </div>
            )}

            {/* ===== KIRIM ===== */}
            <div className="df-actions">
              <button
                type="submit"
                className="df-btn-primary"
                disabled={saving}
              >
                {saving ? "Menyimpan..." : "Kirim Daily Report →"}
              </button>

              <button
                type="button"
                className="df-btn-logout"
                onClick={handleLogout}
              >
                <i className="bi bi-box-arrow-right" /> Logout
              </button>
            </div>
          </form>
        </div>
      </main>

      <Footer />

      <a
        href="#!"
        id="scroll-top"
        className="scroll-top d-flex align-items-center justify-content-center"
      >
        <i className="bi bi-arrow-up-short"></i>
      </a>
    </div>
  );
}

export default FormDailyOffice;