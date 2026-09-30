import Header from "../components/header";
import Footer from "../components/footer";

function LandingPage() {
  return (
    <div className="index-page">
      <Header />

      <main className="main">
        {/* Hero Section */}
        <section id="hero" className="hero section">
          <div className="container" data-aos="fade-up" data-aos-delay="100">
            <div className="row align-items-center">
              <div className="col-lg-6">
                <div className="hero-content">
                  <div
                    className="trust-badges mb-5"
                    data-aos="fade-right"
                    data-aos-delay="200"
                  ></div>

                  <h1 data-aos="fade-right" data-aos-delay="300">
                    Ensuring <span className="highlight">Quality</span>{" "}
                    Protecting Trust
                  </h1>

                  <p
                    className="hero-description"
                    data-aos="fade-right"
                    data-aos-delay="400"
                  >
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed
                    do eiusmod tempor incididunt ut labore et dolore magna
                    aliqua. Ut enim ad minim veniam, quis nostrud exercitation.
                  </p>

                  <div
                    className="hero-stats mb-4"
                    data-aos="fade-right"
                    data-aos-delay="500"
                  >
                    <div className="stat-item">
                      <h3>
                        <span
                          data-purecounter-start="0"
                          data-purecounter-end="15"
                          data-purecounter-duration="2"
                          className="purecounter"
                        ></span>
                        +
                      </h3>
                      <p>Years Experience</p>
                    </div>
                    <div className="stat-item">
                      <h3>
                        <span
                          data-purecounter-start="0"
                          data-purecounter-end="5000"
                          data-purecounter-duration="2"
                          className="purecounter"
                        ></span>
                        +
                      </h3>
                      <p>Patients Treated</p>
                    </div>
                    <div className="stat-item">
                      <h3>
                        <span
                          data-purecounter-start="0"
                          data-purecounter-end="50"
                          data-purecounter-duration="2"
                          className="purecounter"
                        ></span>
                        +
                      </h3>
                      <p>Medical Experts</p>
                    </div>
                  </div>

                  <div
                    className="hero-actions"
                    data-aos="fade-right"
                    data-aos-delay="600"
                  >
                    <a href="/form-daily-office" className="btn btn-primary">
                      Daily Report
                    </a>
                  </div>
                </div>
              </div>

              <div className="col-lg-6">
                <div
                  className="hero-visual"
                  data-aos="fade-left"
                  data-aos-delay="400"
                >
                  <div className="main-image">
                    <img
                      src="assets/img/landingPage/foto_inspeksi.jpg"
                      alt="Foto Inspeksi"
                      className="img-fluid"
                    />

                    <div className="floating-card">
                      <div className="card-content">
                        <div className="icon">
                          <i className="bi bi-heart-pulse"></i>
                        </div>
                        <div className="card-text">
                          <h4>24/7 Emergency Care</h4>
                          <p>Always here when you need us most</p>
                        </div>
                      </div>
                    </div>
                    <div className="experience-badge">
                      <div className="badge-content">
                        <span className="years">25+</span>
                        <span className="text">Years of Trusted Care</span>
                      </div>
                    </div>
                  </div>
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
      >
        <i className="bi bi-arrow-up-short"></i>
      </a>
    </div>
  );
}

export default LandingPage;
