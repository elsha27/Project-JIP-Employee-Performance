import { useState } from "react";
import Header from "../../components/header";
import Footer from "../../components/footer";

// TODO: ganti dengan data dari database / API
const SPK_LIST = [
  { id: "20260901117", nama: "UTM WTH" },
  { id: "20260901158", nama: "UTM ONPLOT" },
  { id: "20260900958", nama: "UTM WALKTROUGH AREA 4" },
  { id: "20260901640", nama: "UTM PARTIAL/50" },
];

// TODO: ganti dengan data dari database / API (difilter berdasarkan spkId)
const SEGMENT_LIST = [
  { id: 1, spkId: "20260901117", no: 19, nama: "8209NE-XXX-4''-3N28B" },
  { id: 2, spkId: "20260901158", no: 1, nama: "PF-391-3''-C1" },
  { id: 3, spkId: "20260900958", no: 4, nama: "824NC-PF-XXX-3''-C1-4N13D" },
  { id: 4, spkId: "20260900958", no: 6, nama: "824NC-PF-XXX-4''-C1-4N12D" },
];

const JENIS_PEKERJAAN = ["Reporting", "Drawing", "Marking Sleeve", "Print Close Report"];
const STATUS_LIST = ["Finish", "Continue", "Partial", "Revisi"];
const KATEGORI_LAIN = [
  "Copy data tim lapangan",
  "Copy data logger",
  "Sosialisasi",
  "Lainnya",
];

const emptyPekerjaan = () => ({
  jenis: "",
  spkId: "",
  segmentId: "",
  jointDari: "",
  jointSampai: "",
  status: "",
  progress: "",
  catatan: "",
});

const emptyKegiatan = () => ({ kategori: "", keterangan: "" });

function FormDailyOffice() {
  const [header, setHeader] = useState({
    nama: "", // TODO: isi otomatis dari login
    posisi: "",
    tanggal: "",
    jamMasuk: "",
    jamPulang: "",
    catatan: "",
  });
  const [pekerjaan, setPekerjaan] = useState([emptyPekerjaan()]);
  const [kegiatan, setKegiatan] = useState([emptyKegiatan()]);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const onHeader = (e) =>
    setHeader({ ...header, [e.target.name]: e.target.value });

  const onPekerjaan = (i, e) => {
    const { name, value } = e.target;
    setPekerjaan((rows) =>
      rows.map((r, idx) => {
        if (idx !== i) return r;
        const next = { ...r, [name]: value };
        if (name === "spkId") next.segmentId = ""; // reset segment saat SPK berubah
        return next;
      })
    );
  };

  const onKegiatan = (i, e) => {
    const { name, value } = e.target;
    setKegiatan((rows) =>
      rows.map((r, idx) => (idx === i ? { ...r, [name]: value } : r))
    );
  };

  const validate = () => {
    if (header.jamPulang <= header.jamMasuk) {
      return "Jam pulang harus lebih besar dari jam masuk.";
    }
    for (const r of pekerjaan) {
      if (r.jointDari && r.jointSampai && Number(r.jointSampai) < Number(r.jointDari)) {
        return "Joint sampai tidak boleh lebih kecil dari joint dari.";
      }
    }
    return "";
  };

  const onSubmit = (e) => {
    e.preventDefault();
    setSent(false);
    const msg = validate();
    setError(msg);
    if (msg) return;

    const payload = { ...header, pekerjaan, kegiatan };
    console.log(payload); // TODO: kirim ke API
    setSent(true);
  };

  return (
    <div className="appointment-page">
      <Header />

      <main className="main">
        <div className="page-title"></div>

        <section id="appointmnet" className="appointmnet section">
          <div className="container" data-aos="fade-up" data-aos-delay="100">
            <div className="row">
              <div className="col-lg-8 mx-auto">
                <div className="booking-wrapper">
                  <div
                    className="booking-header text-center"
                    data-aos="fade-up"
                    data-aos-delay="200"
                  >
                    <h2>Submit Your Daily</h2>
                  </div>

                  <div
                    className="booking-steps"
                    data-aos="fade-up"
                    data-aos-delay="300"
                  >
                    <div className="step">
                      <div className="step-icon">
                        <i className="bi bi-calendar-check"></i>
                      </div>
                      <div className="step-content">
                        <h4>Data Harian</h4>
                        <p>Isi tanggal dan jam kerja</p>
                      </div>
                    </div>
                    <div className="step">
                      <div className="step-icon">
                        <i className="bi bi-clock"></i>
                      </div>
                      <div className="step-content">
                        <h4>Detail Pekerjaan</h4>
                        <p>Pilih SPK, segment, dan status</p>
                      </div>
                    </div>
                    <div className="step">
                      <div className="step-icon">
                        <i className="bi bi-person-check"></i>
                      </div>
                      <div className="step-content">
                        <h4>Kirim Daily</h4>
                        <p>Cek kembali lalu kirim laporan</p>
                      </div>
                    </div>
                  </div>

                  <div
                    className="appointment-form"
                    data-aos="fade-up"
                    data-aos-delay="400"
                  >
                    <form onSubmit={onSubmit} className="php-email-form">
                      <div className="row gy-4">
                        {/* ===== HEADER ===== */}
                        <div className="col-md-6">
                          <input
                            type="text"
                            name="nama"
                            className="form-control"
                            placeholder="Nama Karyawan"
                            value={header.nama}
                            onChange={onHeader}
                            required
                          />
                        </div>
                        <div className="col-md-6">
                          <select
                            name="posisi"
                            className="form-select"
                            value={header.posisi}
                            onChange={onHeader}
                            required
                          >
                            <option value="">Pilih Posisi</option>
                            <option value="reporting">Reporting / Admin</option>
                            <option value="drawing">Drawing</option>
                          </select>
                        </div>
                        <div className="col-md-6">
                          <input
                            type="date"
                            name="tanggal"
                            className="form-control"
                            value={header.tanggal}
                            onChange={onHeader}
                            required
                          />
                        </div>
                        <div className="col-md-3">
                          <input
                            type="time"
                            name="jamMasuk"
                            className="form-control"
                            title="Jam Masuk"
                            value={header.jamMasuk}
                            onChange={onHeader}
                            required
                          />
                        </div>
                        <div className="col-md-3">
                          <input
                            type="time"
                            name="jamPulang"
                            className="form-control"
                            title="Jam Pulang"
                            value={header.jamPulang}
                            onChange={onHeader}
                            required
                          />
                        </div>

                        {/* ===== DETAIL PEKERJAAN ===== */}
                        <div className="col-12">
                          <h4>Detail Pekerjaan</h4>
                        </div>

                        {pekerjaan.map((row, i) => (
                          <div className="col-12" key={i}>
                            <div className="row gy-4">
                              <div className="col-md-6">
                                <select
                                  name="jenis"
                                  className="form-select"
                                  value={row.jenis}
                                  onChange={(e) => onPekerjaan(i, e)}
                                  required
                                >
                                  <option value="">Pilih Jenis Pekerjaan</option>
                                  {JENIS_PEKERJAAN.map((j) => (
                                    <option key={j} value={j}>
                                      {j}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-md-6">
                                <select
                                  name="spkId"
                                  className="form-select"
                                  value={row.spkId}
                                  onChange={(e) => onPekerjaan(i, e)}
                                  required
                                >
                                  <option value="">Pilih SPK</option>
                                  {SPK_LIST.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.id} - {s.nama}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-md-12">
                                <select
                                  name="segmentId"
                                  className="form-select"
                                  value={row.segmentId}
                                  onChange={(e) => onPekerjaan(i, e)}
                                  disabled={!row.spkId}
                                  required
                                >
                                  <option value="">Pilih Segment</option>
                                  {SEGMENT_LIST.filter(
                                    (s) => s.spkId === row.spkId
                                  ).map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.no}. {s.nama}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-md-3">
                                <input
                                  type="number"
                                  name="jointDari"
                                  className="form-control"
                                  placeholder="Joint dari"
                                  min="1"
                                  value={row.jointDari}
                                  onChange={(e) => onPekerjaan(i, e)}
                                />
                              </div>
                              <div className="col-md-3">
                                <input
                                  type="number"
                                  name="jointSampai"
                                  className="form-control"
                                  placeholder="Joint sampai"
                                  min="1"
                                  value={row.jointSampai}
                                  onChange={(e) => onPekerjaan(i, e)}
                                />
                              </div>
                              <div className="col-md-3">
                                <select
                                  name="status"
                                  className="form-select"
                                  value={row.status}
                                  onChange={(e) => onPekerjaan(i, e)}
                                  required
                                >
                                  <option value="">Status</option>
                                  {STATUS_LIST.map((s) => (
                                    <option key={s} value={s}>
                                      {s}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-md-3">
                                <input
                                  type="number"
                                  name="progress"
                                  className="form-control"
                                  placeholder="Progress % (opsional)"
                                  min="0"
                                  max="100"
                                  value={row.progress}
                                  onChange={(e) => onPekerjaan(i, e)}
                                />
                              </div>
                              <div className="col-12">
                                <input
                                  type="text"
                                  name="catatan"
                                  className="form-control"
                                  placeholder="Catatan baris (opsional), contoh: foto mid pkm"
                                  value={row.catatan}
                                  onChange={(e) => onPekerjaan(i, e)}
                                />
                              </div>
                              {pekerjaan.length > 1 && (
                                <div className="col-12">
                                  <button
                                    type="button"
                                    className="btn-book"
                                    onClick={() =>
                                      setPekerjaan(
                                        pekerjaan.filter((_, idx) => idx !== i)
                                      )
                                    }
                                  >
                                    Hapus Baris
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}

                        <div className="col-12">
                          <button
                            type="button"
                            className="btn-book"
                            onClick={() =>
                              setPekerjaan([...pekerjaan, emptyPekerjaan()])
                            }
                          >
                            + Tambah Pekerjaan
                          </button>
                        </div>

                        {/* ===== KEGIATAN LAIN ===== */}
                        <div className="col-12">
                          <h4>Kegiatan Lain (non-SPK)</h4>
                        </div>

                        {kegiatan.map((row, i) => (
                          <div className="col-12" key={i}>
                            <div className="row gy-4">
                              <div className="col-md-6">
                                <select
                                  name="kategori"
                                  className="form-select"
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
                              </div>
                              <div className="col-md-6">
                                <input
                                  type="text"
                                  name="keterangan"
                                  className="form-control"
                                  placeholder="Keterangan (opsional)"
                                  value={row.keterangan}
                                  onChange={(e) => onKegiatan(i, e)}
                                />
                              </div>
                              {kegiatan.length > 1 && (
                                <div className="col-12">
                                  <button
                                    type="button"
                                    className="btn-book"
                                    onClick={() =>
                                      setKegiatan(
                                        kegiatan.filter((_, idx) => idx !== i)
                                      )
                                    }
                                  >
                                    Hapus Kegiatan
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}

                        <div className="col-12">
                          <button
                            type="button"
                            className="btn-book"
                            onClick={() =>
                              setKegiatan([...kegiatan, emptyKegiatan()])
                            }
                          >
                            + Tambah Kegiatan
                          </button>
                        </div>

                        {/* ===== CATATAN UMUM ===== */}
                        <div className="col-12">
                          <textarea
                            name="catatan"
                            className="form-control"
                            rows="4"
                            placeholder="Catatan harian (opsional)"
                            value={header.catatan}
                            onChange={onHeader}
                          ></textarea>
                        </div>

                        <div className="col-12">
                          {error && (
                            <div className="error-message" style={{ display: "block" }}>
                              {error}
                            </div>
                          )}
                          {sent && (
                            <div className="sent-message" style={{ display: "block" }}>
                              Daily berhasil dikirim. Terima kasih!
                            </div>
                          )}
                          <button type="submit" className="btn-book">
                            Kirim Daily
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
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