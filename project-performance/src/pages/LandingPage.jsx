import Header from "../components/header";
import Footer from "../components/footer";

function LandingPage() {
  return (
    <div className="index-page">
      <Header />

      <main className="main">
        {/* Hero Section */}
        <section id="hero" className="hero section">
          <div
            className="container"
            data-aos="fade-up"
            data-aos-delay="100"
          >
            <div className="row align-items-center">
              {/* Hero Content */}
              <div className="col-lg-6">
                <div
                  className="hero-content"
                  style={{ paddingTop: "40px" }}
                >

                  <div
                    className="trust-badges mb-4"
                    data-aos="fade-right"
                    data-aos-delay="200"
                    style={{ marginTop: "30px" }}
                  >
                    <span className="badge bg-light text-primary">
                      <i className="bi bi-shield-check me-2"></i>
                      Joint Inspection Program (JIP) Duri
                    </span>
                  </div>

                  <h1 data-aos="fade-right" data-aos-delay="300">
                    Ensuring{" "}
                    <span className="highlight">Asset Integrity</span>{" "}
                    Through Reliable Inspection
                  </h1>

                  <p
                    className="hero-description"
                    data-aos="fade-right"
                    data-aos-delay="400"
                  >
                    PT Sucofindo melalui Joint Inspection Program (JIP)
                    Duri mendukung keselamatan dan keandalan industri
                    minyak dan gas bumi melalui inspeksi teknis,
                    pengelolaan data aset, serta pemantauan kinerja
                    pekerja lapangan dan admin secara terintegrasi.
                  </p>

                  {/* Service Highlights */}
                  <div
                    className="hero-stats mb-4"
                    data-aos="fade-right"
                    data-aos-delay="500"
                  >
                    <div className="stat-item">
                      <h3>
                        <i className="bi bi-search"></i>
                      </h3>
                      <p>Inspeksi Teknis</p>
                    </div>

                    <div className="stat-item">
                      <h3>
                        <i className="bi bi-gear-wide-connected"></i>
                      </h3>
                      <p>Integritas Aset</p>
                    </div>

                    <div className="stat-item">
                      <h3>
                        <i className="bi bi-graph-up-arrow"></i>
                      </h3>
                      <p>Monitoring Kinerja</p>
                    </div>
                  </div>

                  {/* Daily Report Button */}
                  <div
                    className="hero-actions"
                    data-aos="fade-right"
                    data-aos-delay="600"
                  >
                    <a href="/login" className="btn btn-primary">
                      <i className="bi bi-box-arrow-in-right me-2"></i>
                      Daily Report
                    </a>
                  </div>
                </div>
              </div>

              {/* Hero Image */}
              <div className="col-lg-6">
                <div
                  className="hero-visual"
                  data-aos="fade-left"
                  data-aos-delay="400"
                >
                  <div className="main-image">
                    <img
                      src="/assets/img/landingPage/foto_inspeksi.jpg"
                      alt="Kegiatan inspeksi teknis JIP Duri PT Sucofindo"
                      className="img-fluid"
                    />

                    {/* Floating Card */}
                    <div className="floating-card">
                      <div className="card-content">
                        <div className="icon">
                          <i className="bi bi-shield-check"></i>
                        </div>

                        <div className="card-text">
                          <h4>Safety & Quality</h4>
                          <p>
                            Mendukung keselamatan kerja dan keandalan
                            aset industri migas.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* JIP Badge */}
                    <div className="experience-badge">
                      <div className="badge-content">
                        <span className="years">JIP</span>
                        <span className="text">
                          Joint Inspection Program
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Background Elements */}
                  <div className="background-elements">
                    <div className="element element-1"></div>
                    <div className="element element-2"></div>
                    <div className="element element-3"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        {/* /Hero Section */}
      </main>

      <Footer />

      {/* Scroll Top */}
      <a
        href="#!"
        id="scroll-top"
        className="scroll-top d-flex align-items-center justify-content-center"
        aria-label="Kembali ke atas"
      >
        <i className="bi bi-arrow-up-short"></i>
      </a>
    </div>
  );
}

export default LandingPage;
