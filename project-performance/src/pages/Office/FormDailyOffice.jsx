import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/header";
import Footer from "../../components/footer";
import { supabase } from "../../lib/supabase";
import { calculateAndSaveAdminPerformance } from "../../lib/adminPerformanceCalculation";
import { calculateAndSaveDrafterPerformance } from "../../lib/drafterPerformanceCalculation";
import "../../../public/assets/css/main.css";

const STATUS_LIST = ["Finish", "Continue"];

// Nilai tetap kolom other_activities supaya baris kegiatan lain tetap dikenali
// (isi kegiatannya ada di notes_other_activities)

const emptySegment = () => ({
  segmentId: "",
  status: "",
  jointDari: "",
  jointSampai: "",
  progress: "",
  catatan: "",
  kendala: "tidak", // "ya" | "tidak" -> kendala dari lapangan
  kendalaKet: "",
});

// Satu blok SPK bisa berisi beberapa segment
const emptySpk = () => ({ spkId: "", segments: [emptySegment()] });

const pad = (n) => String(n + 1).padStart(2, "0");

// Progress kumulatif: rentang joint dari daily sebelumnya ikut dihitung.
// Ubah ke false kalau progress hanya boleh dihitung dari rentang joint pada entri yang sedang diisi.
const PROGRESS_KUMULATIF = true;

// kunci pencocokan admin <-> lapangan: SPK + work order
const fieldKey = (spk, wo) => `${spk}|${wo}`;

// jumlah joint UNIK dari beberapa rentang [awal, akhir] (rentang yang tumpang tindih tidak dihitung dua kali)
const countJoints = (ranges) => {
  const valid = ranges
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b >= a)
    .sort((x, y) => x[0] - y[0]);
  let total = 0;
  let curStart = null;
  let curEnd = null;
  for (const [a, b] of valid) {
    if (curEnd === null || a > curEnd + 1) {
      if (curEnd !== null) total += curEnd - curStart + 1;
      curStart = a;
      curEnd = b;
    } else {
      curEnd = Math.max(curEnd, b);
    }
  }
  if (curEnd !== null) total += curEnd - curStart + 1;
  return total;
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
  // total joint yang sudah diinput lapangan per (SPK + work order)
  const [fieldJoints, setFieldJoints] = useState({});
  // true kalau lapangan sudah menginput status Finish pada (SPK + work order)
  const [fieldFinished, setFieldFinished] = useState({});
  // peran yang dimiliki user: ADMIN dan/atau DRAFTER (daily disimpan di tabel yang sama)
  const [myRoles, setMyRoles] = useState(["ADMIN"]);
  const [reportRole, setReportRole] = useState("ADMIN");
  // rentang joint yang sudah pernah diinput orang ini per (SPK + work order)
  const [myRanges, setMyRanges] = useState({});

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

      // Mengambil joint & status yang sudah diinput lapangan (batas untuk admin)
      const { data: fieldData, error: fieldError } = await supabase
        .from("field_daily_reports")
        .select("spk_no, work_order, total_joints, status");

      if (fieldError) {
        console.error("Gagal mengambil data lapangan:", fieldError.message);
      } else {
        const map = {};
        const finished = {};
        (fieldData ?? []).forEach((r) => {
          if (!r.spk_no || !r.work_order) return;
          const k = fieldKey(r.spk_no, r.work_order);
          map[k] = (map[k] ?? 0) + (Number(r.total_joints) || 0);
          if (String(r.status ?? "").trim().toLowerCase() === "finish") {
            finished[k] = true;
          }
        });
        setFieldJoints(map);
        setFieldFinished(finished);
      }

      // Mengambil data karyawan yang sedang login
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: emp, error: empError } = await supabase
          .from("employees")
          .select("no_batch, employee_name, employee_position, is_drafter, is_admin")
          .eq("user_id", user.id)
          .maybeSingle();

        if (empError) {
          console.error("Gagal mengambil data karyawan:", empError.message);
        } else if (emp) {
          setEmployeeNoBatch(emp.no_batch);

          // peran: posisi utama + peran tambahan (admin yang juga drafter, atau sebaliknya)
          const pos = String(emp.employee_position ?? "").trim().toUpperCase();
          const roles = [];
          if (pos === "ADMIN" || emp.is_admin === true) roles.push("ADMIN");
          if (pos === "DRAFTER" || emp.is_drafter === true) roles.push("DRAFTER");
          const finalRoles = roles.length ? roles : ["ADMIN"];
          setMyRoles(finalRoles);
          // posisi utama jadi pilihan awal
          setReportRole(finalRoles.includes(pos) ? pos : finalRoles[0]);
          setHeader((h) => ({
            ...h,
            nama: emp.employee_name,
            posisi: emp.employee_position,
          }));

          // rentang joint yang sudah pernah diinput (dasar progress kumulatif)
          const { data: mine, error: mineError } = await supabase
            .from("daily_report_office")
            .select("spk_number, work_order, start_joint, end_joint")
            .eq("no_batch", emp.no_batch)
            .not("work_order", "is", null);

          if (mineError) {
            console.error("Gagal mengambil riwayat joint:", mineError.message);
          } else {
            const rangeMap = {};
            (mine ?? []).forEach((r) => {
              if (r.start_joint == null || r.end_joint == null) return;
              const k = fieldKey(r.spk_number, r.work_order);
              if (!rangeMap[k]) rangeMap[k] = [];
              rangeMap[k].push([Number(r.start_joint), Number(r.end_joint)]);
            });
            setMyRanges(rangeMap);
          }
        }
      }
    };

    fetchData();
  }, []);

  const [spkBlocks, setSpkBlocks] = useState([emptySpk()]);
  // keterangan kegiatan di luar pekerjaan SPK
  const [kegiatanLain, setKegiatanLain] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [perfWarning, setPerfWarning] = useState("");
  const navigate = useNavigate();

  // Hanya blok yang nomor SPK-nya dipilih yang dianggap pekerjaan SPK.
  // Blok dengan SPK kosong diabaikan (tidak wajib & tidak disimpan).
  const activeBlocks = spkBlocks.filter((b) => b.spkId);

  const onHeader = (e) =>
    setHeader({ ...header, [e.target.name]: e.target.value });

  /* ---------- Progress otomatis ----------
     progress = joint unik yang sudah dikerjakan / total joint dari lapangan.
     Kumulatif: rentang dari daily sebelumnya + yang sedang diisi (segment sama).
     Semua joint terpenuhi = 100%, kalau belum maka sebanding. */
  const progressOf = (spkId, segmentId) => {
    if (!spkId || !segmentId) return null;
    const key = fieldKey(spkId, segmentId);
    const max = fieldJoints[key];
    if (!max) return null;

    const ranges = PROGRESS_KUMULATIF ? [...(myRanges[key] ?? [])] : [];
    spkBlocks.forEach((b) =>
      b.segments.forEach((s) => {
        if (fieldKey(b.spkId, s.segmentId) !== key) return;
        if (s.jointDari === "" || s.jointSampai === "") return;
        ranges.push([Number(s.jointDari), Number(s.jointSampai)]);
      }),
    );
    if (ranges.length === 0) return null;

    return Math.min(100, Math.round((countJoints(ranges) / max) * 100));
  };

  // joint yang sudah dikerjakan di daily-daily sebelumnya (untuk keterangan di bawah kolom progress)
  const doneBefore = (spkId, segmentId) =>
    PROGRESS_KUMULATIF && spkId && segmentId
      ? countJoints(myRanges[fieldKey(spkId, segmentId)] ?? [])
      : 0;

  // Admin hanya boleh memilih status Finish kalau lapangan sudah Finish di segment itu.
  // Peran DRAFTER tidak dibatasi di sini.
  const canFinish = (spkId, segmentId) =>
    reportRole !== "ADMIN" || fieldFinished[fieldKey(spkId, segmentId)] === true;

  /* ---------- SPK & segment ---------- */
  const updateSpk = (i, spkId) =>
    setSpkBlocks((blocks) =>
      blocks.map((b, idx) =>
        idx !== i
          ? b
          : {
              ...b,
              spkId,
              segments: spkId
                ? // reset segment (dan joint-nya) saat SPK berubah
                  b.segments.map((s) => ({
                    ...s,
                    segmentId: "",
                    jointDari: "",
                    jointSampai: "",
                    // Finish tidak boleh tertinggal saat segment direset
                    status: s.status === "Finish" ? "" : s.status,
                  }))
                : // SPK dikosongkan -> detail segment ikut dikosongkan
                  [emptySegment()],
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
      const spkId = spkBlocks[i].spkId;
      const currentStatus = spkBlocks[i].segments[j].status;
      const max = value ? fieldJoints[fieldKey(spkId, value)] : undefined;
      patchSegment(i, j, {
        segmentId: value,
        jointDari: max ? "1" : "",
        jointSampai: max ? String(max) : "",
        // kalau segment baru belum Finish di lapangan, status Finish dikosongkan
        status:
          currentStatus === "Finish" && !canFinish(spkId, value) ? "" : currentStatus,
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

  /* ---------- Validasi & kirim ---------- */
  const validate = () => {
    if (header.jamPulang <= header.jamMasuk) {
      return "Jam selesai harus lebih besar dari jam mulai.";
    }

    // Harus ada isi: minimal satu SPK atau keterangan kegiatan lain
    if (activeBlocks.length === 0 && !kegiatanLain.trim()) {
      return "Pilih nomor SPK, atau isi keterangan kegiatan lain jika hari ini tidak mengerjakan SPK.";
    }

    // SPK yang dipilih -> segment, status, dan joint wajib benar
    for (const b of activeBlocks) {
      for (const s of b.segments) {
        if (!s.segmentId) {
          return "Pilih segment pada setiap SPK yang diisi.";
        }
        if (!s.status) {
          return "Pilih status pada setiap segment.";
        }

        const max = fieldJoints[fieldKey(b.spkId, s.segmentId)];

        if (max === undefined) {
          return "Segment yang dipilih belum diinput oleh lapangan.";
        }
        if (s.status === "Finish" && !canFinish(b.spkId, s.segmentId)) {
          return "Status Finish tidak bisa dipilih karena lapangan belum Finish di segment ini.";
        }
        if (
          s.jointDari &&
          s.jointSampai &&
          Number(s.jointSampai) < Number(s.jointDari)
        ) {
          return "Joint akhir tidak boleh lebih kecil dari joint awal.";
        }
        if (
          (s.jointDari && Number(s.jointDari) > max) ||
          (s.jointSampai && Number(s.jointSampai) > max)
        ) {
          return `Joint melebihi data lapangan (maksimal ${max}).`;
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
    setPerfWarning("");

    const msg = validate();
    setError(msg);
    if (msg) return;

    if (!employeeNoBatch) {
      setError("Data karyawan belum termuat. Coba login ulang.");
      return;
    }

    // Satu baris database per segment (hanya dari blok yang SPK-nya dipilih)
    const rowsPekerjaan = activeBlocks.flatMap((b) =>
      b.segments.map((s) => ({
        no_batch: employeeNoBatch,
        report_role: reportRole,
        report_date: header.tanggal,
        clock_in: header.jamMasuk,
        clock_out: header.jamPulang,
        spk_number: Number(b.spkId),
        work_order: Number(s.segmentId),
        start_joint: s.jointDari === "" ? null : Number(s.jointDari),
        end_joint: s.jointSampai === "" ? null : Number(s.jointSampai),
        notes_report: s.catatan || null,
        status_report: s.status,
        progress: progressOf(b.spkId, s.segmentId),
        notes_other_activities: null,
        field_obstacle: s.kendala === "ya",
        field_obstacle_note: s.kendala === "ya" ? s.kendalaKet.trim() : null,
      })),
    );

    // Satu baris untuk kegiatan lain (jika keterangannya diisi)
    const rowsKegiatan = [kegiatanLain.trim()]
      .filter(Boolean)
      .map((keterangan) => ({
        no_batch: employeeNoBatch,
        report_role: reportRole,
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
        notes_other_activities: keterangan,
        field_obstacle: false,
        field_obstacle_note: null,
      }));

    setSaving(true);
    try {
      // 1. Simpan laporan daily admin
      const { error: insertError } = await supabase
        .from("daily_report_office")
        .insert([...rowsPekerjaan, ...rowsKegiatan]);

      if (insertError) throw insertError;

      // 2. Hitung & simpan performance admin (riwayat; yang terbaru = nilai saat ini).
      //    Kehadiran dihitung dari tanggal daily yang diinput.
      //    Kalau gagal, daily tetap tersimpan.
      try {
        // peran yang dipilih dinilai penuh; peran lain milik orang yang sama
        // (karyawan berperan ganda) ikut dihitung ulang supaya mendapat kehadiran
        if (reportRole === "DRAFTER") {
          await calculateAndSaveDrafterPerformance(employeeNoBatch, header.tanggal);
          if (myRoles.includes("ADMIN")) {
            await calculateAndSaveAdminPerformance(employeeNoBatch, header.tanggal);
          }
        } else {
          await calculateAndSaveAdminPerformance(employeeNoBatch, header.tanggal);
          if (myRoles.includes("DRAFTER")) {
            await calculateAndSaveDrafterPerformance(employeeNoBatch, header.tanggal);
          }
        }
      } catch (perfErr) {
        console.error("Gagal menghitung performance:", perfErr);
        setPerfWarning(
          "Daily tersimpan, tetapi performance gagal dihitung: " +
            (perfErr?.message || "kesalahan tidak diketahui") +
            (perfErr?.details ? " (" + perfErr.details + ")" : ""),
        );
      }

      // perbarui riwayat rentang joint supaya progress submit berikutnya benar
      setMyRanges((prev) => {
        const next = { ...prev };
        rowsPekerjaan.forEach((r) => {
          if (r.start_joint == null || r.end_joint == null) return;
          const k = fieldKey(r.spk_number, r.work_order);
          next[k] = [...(next[k] ?? []), [r.start_joint, r.end_joint]];
        });
        return next;
      });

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
      setKegiatanLain("");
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
                  {myRoles.length > 1 ? (
                    // karyawan berperan ganda: posisi bisa dipilih (menentukan peran daily ini)
                    <select
                      name="posisi"
                      value={reportRole}
                      onChange={(e) => setReportRole(e.target.value)}
                      required
                    >
                      {myRoles.map((roleOption) => (
                        <option key={roleOption} value={roleOption}>
                          {roleOption}
                        </option>
                      ))}
                    </select>
                  ) : (
                    // karyawan satu peran: posisi tetap dan tidak bisa diubah
                    <input
                      type="text"
                      name="posisi"
                      placeholder="Posisi"
                      value={header.posisi}
                      readOnly
                      required
                    />
                  )}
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
                // SPK dipilih -> segment & detail di bawahnya wajib.
                // SPK kosong -> detail dinonaktifkan dan tidak disimpan.
                const spkChosen = Boolean(block.spkId);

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
                      <span>Nomor SPK</span>
                      <select
                        value={block.spkId}
                        onChange={(e) => updateSpk(i, e.target.value)}
                      >
                        <option value="">Pilih SPK</option>
                        {spkList.map((spk) => (
                          <option key={spk.spk_number} value={spk.spk_number}>
                            {spk.spk_number}
                          </option>
                        ))}
                      </select>
                      {!spkChosen && (
                        <small
                          style={{ display: "block", marginTop: 4, opacity: 0.75 }}
                        >
                          Kosongkan jika hari ini tidak mengerjakan SPK, lalu isi
                          Kegiatan lain di bawah.
                        </small>
                      )}
                    </label>

                    <div className="df-subhead">
                      <div>
                        <strong>Detail segment</strong>
                      </div>
                      <button
                        type="button"
                        className="df-btn-outline"
                        onClick={() => addSegment(i)}
                        disabled={!spkChosen}
                      >
                        + Tambah segment
                      </button>
                    </div>

                    {block.segments.map((seg, j) => {
                      // joint maksimal sesuai input lapangan (undefined = lapangan belum input)
                      const fieldMax = seg.segmentId
                        ? fieldJoints[fieldKey(block.spkId, seg.segmentId)]
                        : undefined;
                      const progress = progressOf(block.spkId, seg.segmentId);
                      const before = doneBefore(block.spkId, seg.segmentId);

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
                                {spkChosen && <span className="df-req">*</span>}
                              </span>
                              <select
                                name="segmentId"
                                value={seg.segmentId}
                                onChange={(e) => updateSegment(i, j, e)}
                                required={spkChosen}
                                disabled={!spkChosen}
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
                                  {fieldMax === undefined
                                    ? "Lapangan belum menginput segment ini."
                                    : `Joint dari lapangan: 1 - ${fieldMax} (boleh dikurangi, tidak boleh melebihi).`}
                                </small>
                              )}
                            </label>

                            <label className="df-field">
                              <span>
                                Status{" "}
                                {spkChosen && <span className="df-req">*</span>}
                              </span>
                              <select
                                name="status"
                                value={seg.status}
                                onChange={(e) => updateSegment(i, j, e)}
                                required={spkChosen}
                                disabled={!spkChosen}
                              >
                                <option value="">Pilih status</option>
                                {STATUS_LIST.map((s) => (
                                  <option
                                    key={s}
                                    value={s}
                                    disabled={
                                      s === "Finish" &&
                                      !canFinish(block.spkId, seg.segmentId)
                                    }
                                  >
                                    {s}
                                  </option>
                                ))}
                              </select>
                              {seg.segmentId &&
                                !canFinish(block.spkId, seg.segmentId) && (
                                  <small
                                    style={{
                                      display: "block",
                                      marginTop: 4,
                                      opacity: 0.75,
                                    }}
                                  >
                                    Tim lapangan belum Finish di segment ini.
                                  </small>
                                )}
                            </label>

                            <label className="df-field">
                              <span>Progress % (otomatis dari joint)</span>
                              <input
                                type="text"
                                name="progress"
                                placeholder="Otomatis dari joint"
                                value={progress == null ? "" : `${progress}%`}
                                readOnly
                              />
                              {before > 0 && (
                                <small
                                  style={{
                                    display: "block",
                                    marginTop: 4,
                                    opacity: 0.75,
                                  }}
                                >
                                  Sudah dikerjakan di daily sebelumnya: {before}
                                  {fieldMax ? ` dari ${fieldMax}` : ""} joint.
                                </small>
                              )}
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
                                disabled={!spkChosen}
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
                                disabled={!spkChosen}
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
                                disabled={!spkChosen}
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
                                      cursor: spkChosen ? "pointer" : "not-allowed",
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
                                      disabled={!spkChosen}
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
                  <p>
                    {activeBlocks.length > 0
                      ? "Opsional. Isi jika ada kegiatan di luar pekerjaan SPK."
                      : "Wajib diisi karena nomor SPK belum dipilih."}
                  </p>
                </div>
              </div>

              <div className="df-grid">
                <label className="df-field df-full">
                  <span>
                    Keterangan kegiatan{" "}
                    {activeBlocks.length === 0 && <span className="df-req">*</span>}
                  </span>
                  <input
                    type="text"
                    name="kegiatanLain"
                    placeholder="Contoh: copy data tim lapangan"
                    value={kegiatanLain}
                    onChange={(e) => setKegiatanLain(e.target.value)}
                    required={activeBlocks.length === 0}
                  />
                </label>
              </div>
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
                    placeholder="....."
                    value={header.catatan}
                    onChange={onHeader}
                  ></textarea>
                </label>
              </div>
            </section>

            {error && <div className="df-alert df-alert-error">{error}</div>}
            {perfWarning && <div className="df-alert df-alert-error">{perfWarning}</div>}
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