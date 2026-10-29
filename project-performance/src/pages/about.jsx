import React from "react";
import Header from "../components/header";
import Footer from "../components/footer";

function About() {
  return (
    <div className="about-page">
      <Header />

      <main className="main">
        {/* Page Title */}
        <div className="page-title">
          <div className="heading">
            <div className="container">
              <div className="row d-flex justify-content-center text-center">
                <div className="col-lg-8">
                  <h1 className="heading-title">Tentang Proyek JIP Duri & Minas</h1>

                  <p className="mb-0">
                    Proyek Joint Inspection Program (JIP) Duri & Minas merupakan bagian dari komitmen PT Sucofindo dalam mendukung keandalan operasional, integritas aset, serta keselamatan kerja di industri Upstream Minyak dan Gas Bumi (Migas) Indonesia.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <nav className="breadcrumbs">
            <div className="container">
              <ol>
                <li>
                  <a href="/">Home</a>
                </li>
                <li className="current">About</li>
              </ol>
            </div>
          </nav>
        </div>

        {/* About Section */}
        <section id="about" className="about section">
          <div className="container" data-aos="fade-up" data-aos-delay="100">
            <div className="row align-items-center">
              <div
                className="col-lg-6"
                data-aos="fade-right"
                data-aos-delay="100"
              >
                <div className="about-content">
                  <h2>Penjaminan Mutu & Integritas Aset Sektor Migas</h2>

                  <p className="lead">
                    PT Sucofindo adalah salah satu Badan Usaha Milik Negara (BUMN) tertua di Indonesia yang berfokus pada industri TIC (Testing, Inspection, Certification) untuk penjaminan mutu, keselamatan, dan kelaikan operasional.
                  </p>

                  <p>
                    Dalam Proyek JIP Duri & Minas, operasional difokuskan secara spesifik pada inspeksi teknik, Non-Destructive Testing (NDT), kalibrasi instrumen, manajemen data berbasis Field Engineering, dan pembaruan cetak biru (as-built drawing) guna menjaga keandalan fasilitas produksi migas secara berkelanjutan.
                  </p>

                  <div className="stats-grid">
                    <div className="stat-item">
                      <span
                        className="stat-number"
                        data-purecounter-start="0"
                        data-purecounter-end="100"
                        data-purecounter-duration="2"
                      >
                        100%
                      </span>

                      <span className="stat-label">Standar K3 & Regulasi</span>
                    </div>

                    <div className="stat-item">
                      <span
                        className="stat-number"
                        data-purecounter-start="0"
                        data-purecounter-end="1956"
                        data-purecounter-duration="2"
                      >
                        1956
                      </span>

                      <span className="stat-label">Tahun Berdiri BUMN</span>
                    </div>

                    <div className="stat-item">
                      <span
                        className="stat-number"
                        data-purecounter-start="0"
                        data-purecounter-end="4"
                        data-purecounter-duration="2"
                      >
                        4+
                      </span>

                      <span className="stat-label">Fokus Layanan Utama</span>
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="col-lg-6"
                data-aos="fade-left"
                data-aos-delay="200"
              >
                <div className="image-wrapper">
                  {/* Gambar Utama: Kilang & Fasilitas Migas */}
                  <img
                    src="https://cdn0-production-images-kly.akamaized.net/1tPJ51KRc6DYM7RUqMLE0RQ_ZRA=/1280x720/smart/filters:quality(75):strip_icc():format(webp)/kly-media-production/medias/4522180/original/090765800_1690894473-dc38b149-832e-499f-bc1f-4520d4b6fe14.jpeg?q=80&w=800&auto=format&fit=crop"
                    className="img-fluid main-image"
                    alt="Fasilitas Inspeksi Migas PT Sucofindo"
                  />

                  {/* Gambar Melayang: Inspeksi Teknik Lapangan */}
                  <div
                    className="floating-image"
                    data-aos="zoom-in"
                    data-aos-delay="400"
                  >
                    <img
                      src="https://st-wp.cerehub.id/jadibumn.id/2026/09/0efcafa0-40.png"
                      className="img-fluid"
                      alt="Tim Field Engineering Sucofindo"
                      
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Values / Service Section */}
            <div
              className="values-section"
              data-aos="fade-up"
              data-aos-delay="300"
            >
              <div className="row">
                <div className="col-lg-12 text-center">
                  <h3>Layanan & Kompetensi Utama</h3>

                  <p className="section-description">
                    Pilar operasional PT Sucofindo JIP Duri & Minas untuk menjamin keselamatan dan keandalan operasional migas
                  </p>
                </div>
              </div>

              <div className="row">
                <div
                  className="col-lg-3 col-md-6"
                  data-aos="fade-up"
                  data-aos-delay="100"
                >
                  <div className="value-item">
                    <div className="value-icon">
                      <i className="bi bi-shield-check"></i>
                    </div>

                    <h4>Inspeksi Teknik & NDT</h4>

                    <p>
                      Pemeriksaan pipa penyalur, bejana tekan, tangki penyimpanan, dan pengujian material tanpa merusak (NDT) untuk mendeteksi korosi/keretakan.
                    </p>
                  </div>
                </div>

                <div
                  className="col-lg-3 col-md-6"
                  data-aos="fade-up"
                  data-aos-delay="200"
                >
                  <div className="value-item">
                    <div className="value-icon">
                      <i className="bi bi-file-earmark-code"></i>
                    </div>

                    <h4>Field Engineering & Drafting</h4>

                    <p>
                      Penyusunan dan updating cetak biru (as-built drawing) serta pengelolaan basis data teknis komponen lapangan minyak.
                    </p>
                  </div>
                </div>

                <div
                  className="col-lg-3 col-md-6"
                  data-aos="fade-up"
                  data-aos-delay="300"
                >
                  <div className="value-item">
                    <div className="value-icon">
                      <i className="bi bi-speedometer2"></i>
                    </div>

                    <h4>Pengujian & Kalibrasi</h4>

                    <p>
                      Kalibrasi instrumen pengukur tekanan, suhu, dan volume agar beroperasi dengan presisi tinggi sesuai standar ISO/SNI.
                    </p>
                  </div>
                </div>

                <div
                  className="col-lg-3 col-md-6"
                  data-aos="fade-up"
                  data-aos-delay="400"
                >
                  <div className="value-item">
                    <div className="value-icon">
                      <i className="bi bi-award"></i>
                    </div>

                    <h4>Sertifikasi Kelaikan</h4>

                    <p>
                      Penerbitan rekomendasi dan sertifikasi kelayakan pakai peralatan mekanikal & elektrikal sesuai ketentuan keselamatan kerja K3.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Certifications Section */}
            <div
              className="certifications-section"
              data-aos="fade-up"
              data-aos-delay="400"
            >
              <div className="row">
                <div className="col-lg-12 text-center">
                  <h3>Akreditasi &amp; Sertifikasi (Nasional &amp; Internasional)</h3>

                  <p className="section-description">
                    Diakui oleh otoritas keselamatan kerja nasional serta lembaga standardisasi internasional untuk menjamin mutu dan keandalan operasional migas
                  </p>
                </div>
              </div>

              <div className="row justify-content-center align-items-center">
                {/* ISO 9001 */}
                <div
                  className="col-lg-2 col-md-3 col-sm-4 col-6"
                  data-aos="zoom-in"
                  data-aos-delay="100"
                >
                  <div className="certification-item flex-column justify-content-center p-3">
                    <img
                      src="https://img.icons8.com/color/96/iso.png"
                      className="img-fluid mb-2"
                      style={{ maxHeight: "45px" }}
                      alt="ISO 9001 Certification"
                    />
                    <span style={{ fontSize: "0.8rem", fontWeight: "600" }}>
                      ISO 9001 Certification
                    </span>
                  </div>
                </div>

                {/* ISO 17020 */}
                <div
                  className="col-lg-2 col-md-3 col-sm-4 col-6"
                  data-aos="zoom-in"
                  data-aos-delay="200"
                >
                  <div className="certification-item flex-column justify-content-center p-3">
                    <img
                      src="https://img.icons8.com/color/96/diploma.png"
                      className="img-fluid mb-2"
                      style={{ maxHeight: "45px" }}
                      alt="ISO 17020 Inspection Body"
                    />
                    <span style={{ fontSize: "0.8rem", fontWeight: "600" }}>
                      ISO 17020 Inspection Body
                    </span>
                  </div>
                </div>

                {/* ISO 17025 */}
                <div
                  className="col-lg-2 col-md-3 col-sm-4 col-6"
                  data-aos="zoom-in"
                  data-aos-delay="300"
                >
                  <div className="certification-item flex-column justify-content-center p-3">
                    <img
                      src="https://img.icons8.com/color/96/passed-check.png"
                      className="img-fluid mb-2"
                      style={{ maxHeight: "45px" }}
                      alt="ISO 17025 Calibration Standard"
                    />
                    <span style={{ fontSize: "0.8rem", fontWeight: "600" }}>
                      ISO 17025 Calibration Standard
                    </span>
                  </div>
                </div>

                {/* ISO 45001 */}
                <div
                  className="col-lg-2 col-md-3 col-sm-4 col-6"
                  data-aos="zoom-in"
                  data-aos-delay="400"
                >
                  <div className="certification-item flex-column justify-content-center p-3">
                    <img
                      src="https://img.icons8.com/color/96/guarantee.png"
                      className="img-fluid mb-2"
                      style={{ maxHeight: "45px" }}
                      alt="ISO 45001 K3 Standard"
                    />
                    <span style={{ fontSize: "0.8rem", fontWeight: "600" }}>
                      ISO 45001 K3 Standard
                    </span>
                  </div>
                </div>

                {/* Akreditasi KAN */}
                <div
                  className="col-lg-2 col-md-3 col-sm-4 col-6"
                  data-aos="zoom-in"
                  data-aos-delay="500"
                >
                  <div className="certification-item flex-column justify-content-center p-3">
                    <img
                      src="https://img.icons8.com/color/96/verified-account.png"
                      className="img-fluid mb-2"
                      style={{ maxHeight: "45px" }}
                      alt="Akreditasi KAN"
                    />
                    <span style={{ fontSize: "0.8rem", fontWeight: "600" }}>
                      Akreditasi KAN
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* Scroll Top */}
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

export default About;