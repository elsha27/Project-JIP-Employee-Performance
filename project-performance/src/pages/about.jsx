function About() {
  return (
    <div className="about-page">
      <header id="header" className="header fixed-top">
        <div className="topbar d-flex align-items-center dark-background">
          <div className="container d-flex justify-content-center justify-content-md-between">
            <div className="contact-info d-flex align-items-center">
              <i className="bi bi-envelope d-flex align-items-center">
                <a href="mailto:contact@example.com">contact@example.com</a>
              </i>

              <i className="bi bi-phone d-flex align-items-center ms-4">
                <span>+1 5589 55488 55</span>
              </i>
            </div>

            <div className="social-links d-none d-md-flex align-items-center">
              <a href="#!" className="twitter">
                <i className="bi bi-twitter-x"></i>
              </a>
              <a href="#!" className="facebook">
                <i className="bi bi-facebook"></i>
              </a>
              <a href="#!" className="instagram">
                <i className="bi bi-instagram"></i>
              </a>
              <a href="#!" className="linkedin">
                <i className="bi bi-linkedin"></i>
              </a>
            </div>
          </div>
        </div>

        <div className="branding d-flex align-items-cente">
          <div className="container position-relative d-flex align-items-center justify-content-between">
            <a href="index.html" className="logo d-flex align-items-center">
              {/* Uncomment the line below if you also wish to use an image logo */}
              {/* <img src="assets/img/logo.webp" alt="" /> */}
              <h1 className="sitename">Clinic</h1>
            </a>

            <nav id="navmenu" className="navmenu">
              <ul>
                <li>
                  <a href="index.html">Home</a>
                </li>

                <li>
                  <a href="about.html" className="active">
                    About
                  </a>
                </li>

                <li>
                  <a href="departments.html">Departments</a>
                </li>

                <li>
                  <a href="services.html">Services</a>
                </li>

                <li>
                  <a href="doctors.html">Doctors</a>
                </li>

                <li className="dropdown">
                  <a href="#">
                    <span>More Pages</span>
                    <i className="bi bi-chevron-down toggle-dropdown"></i>
                  </a>

                  <ul>
                    <li>
                      <a href="department-details.html">Department Details</a>
                    </li>
                    <li>
                      <a href="service-details.html">Service Details</a>
                    </li>
                    <li>
                      <a href="appointment.html">Appointment</a>
                    </li>
                    <li>
                      <a href="testimonials.html">Testimonials</a>
                    </li>
                    <li>
                      <a href="faq.html">Frequently Asked Questions</a>
                    </li>
                    <li>
                      <a href="gallery.html">Gallery</a>
                    </li>
                    <li>
                      <a href="terms.html">Terms</a>
                    </li>
                    <li>
                      <a href="privacy.html">Privacy</a>
                    </li>
                    <li>
                      <a href="404.html">404</a>
                    </li>
                  </ul>
                </li>

                <li className="dropdown">
                  <a href="#">
                    <span>Dropdown</span>
                    <i className="bi bi-chevron-down toggle-dropdown"></i>
                  </a>

                  <ul>
                    <li>
                      <a href="#">Dropdown 1</a>
                    </li>

                    <li className="dropdown">
                      <a href="#">
                        <span>Deep Dropdown</span>
                        <i className="bi bi-chevron-down toggle-dropdown"></i>
                      </a>

                      <ul>
                        <li>
                          <a href="#">Deep Dropdown 1</a>
                        </li>
                        <li>
                          <a href="#">Deep Dropdown 2</a>
                        </li>
                        <li>
                          <a href="#">Deep Dropdown 3</a>
                        </li>
                        <li>
                          <a href="#">Deep Dropdown 4</a>
                        </li>
                        <li>
                          <a href="#">Deep Dropdown 5</a>
                        </li>
                      </ul>
                    </li>

                    <li>
                      <a href="#">Dropdown 2</a>
                    </li>
                    <li>
                      <a href="#">Dropdown 3</a>
                    </li>
                    <li>
                      <a href="#">Dropdown 4</a>
                    </li>
                  </ul>
                </li>

                <li>
                  <a href="contact.html">Contact</a>
                </li>
              </ul>

              <i className="mobile-nav-toggle d-xl-none bi bi-list"></i>
            </nav>
          </div>
        </div>
      </header>

      <main className="main">
        {/* Page Title */}
        <div className="page-title">
          <div className="heading">
            <div className="container">
              <div className="row d-flex justify-content-center text-center">
                <div className="col-lg-8">
                  <h1 className="heading-title">About</h1>

                  <p className="mb-0">
                    Odio et unde deleniti. Deserunt numquam exercitationem.
                    Officiis quo odio sint voluptas consequatur ut a odio
                    voluptatem. Sit dolorum debitis veritatis natus dolores.
                    Quasi ratione sint. Sit quaerat ipsum dolorem.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <nav className="breadcrumbs">
            <div className="container">
              <ol>
                <li>
                  <a href="index.html">Home</a>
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
                  <h2>Compassionate Care for Every Family</h2>

                  <p className="lead">
                    For over two decades, we have been dedicated to providing
                    exceptional healthcare services to our community. Our
                    commitment goes beyond medical treatment—we believe in
                    building lasting relationships with our patients and their
                    families.
                  </p>

                  <p>
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed
                    do eiusmod tempor incididunt ut labore et dolore magna
                    aliqua. Ut enim ad minim veniam, quis nostrud exercitation
                    ullamco laboris nisi ut aliquip ex ea commodo consequat.
                  </p>

                  <div className="stats-grid">
                    <div className="stat-item">
                      <span
                        className="stat-number"
                        data-purecounter-start="0"
                        data-purecounter-end="15000"
                        data-purecounter-duration="2"
                      >
                        15000
                      </span>

                      <span className="stat-label">Patients Treated</span>
                    </div>

                    <div className="stat-item">
                      <span
                        className="stat-number"
                        data-purecounter-start="0"
                        data-purecounter-end="25"
                        data-purecounter-duration="2"
                      >
                        25
                      </span>

                      <span className="stat-label">Years Experience</span>
                    </div>

                    <div className="stat-item">
                      <span
                        className="stat-number"
                        data-purecounter-start="0"
                        data-purecounter-end="50"
                        data-purecounter-duration="2"
                      >
                        50
                      </span>

                      <span className="stat-label">Medical Specialists</span>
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
                  <img
                    src="assets/img/health/facilities-6.webp"
                    className="img-fluid main-image"
                    alt="Healthcare facility"
                  />

                  <div
                    className="floating-image"
                    data-aos="zoom-in"
                    data-aos-delay="400"
                  >
                    <img
                      src="assets/img/health/staff-8.webp"
                      className="img-fluid"
                      alt="Medical team"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div
              className="values-section"
              data-aos="fade-up"
              data-aos-delay="300"
            >
              <div className="row">
                <div className="col-lg-12 text-center">
                  <h3>Our Core Values</h3>

                  <p className="section-description">
                    These principles guide everything we do in our commitment to
                    exceptional healthcare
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
                      <i className="bi bi-heart-pulse"></i>
                    </div>

                    <h4>Compassion</h4>

                    <p>
                      Providing care with empathy and understanding for every
                      patient's unique needs and circumstances.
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
                      <i className="bi bi-shield-check"></i>
                    </div>

                    <h4>Excellence</h4>

                    <p>
                      Maintaining the highest standards of medical care through
                      continuous learning and innovation.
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
                      <i className="bi bi-people"></i>
                    </div>

                    <h4>Integrity</h4>

                    <p>
                      Building trust through honest communication and ethical
                      practices in all our interactions.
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
                      <i className="bi bi-lightbulb"></i>
                    </div>

                    <h4>Innovation</h4>

                    <p>
                      Embracing cutting-edge technology and treatments to
                      improve patient outcomes.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="certifications-section"
              data-aos="fade-up"
              data-aos-delay="400"
            >
              <div className="row">
                <div className="col-lg-12 text-center">
                  <h3>Accreditations &amp; Certifications</h3>

                  <p className="section-description">
                    Recognized by leading healthcare organizations for our
                    commitment to quality care
                  </p>
                </div>
              </div>

              <div className="row justify-content-center">
                <div
                  className="col-lg-2 col-md-3 col-sm-4 col-6"
                  data-aos="zoom-in"
                  data-aos-delay="100"
                >
                  <div className="certification-item">
                    <img
                      src="assets/img/clients/clients-1.webp"
                      className="img-fluid"
                      alt="Healthcare certification"
                    />
                  </div>
                </div>

                <div
                  className="col-lg-2 col-md-3 col-sm-4 col-6"
                  data-aos="zoom-in"
                  data-aos-delay="200"
                >
                  <div className="certification-item">
                    <img
                      src="assets/img/clients/clients-2.webp"
                      className="img-fluid"
                      alt="Medical accreditation"
                    />
                  </div>
                </div>

                <div
                  className="col-lg-2 col-md-3 col-sm-4 col-6"
                  data-aos="zoom-in"
                  data-aos-delay="300"
                >
                  <div className="certification-item">
                    <img
                      src="assets/img/clients/clients-3.webp"
                      className="img-fluid"
                      alt="Healthcare certification"
                    />
                  </div>
                </div>

                <div
                  className="col-lg-2 col-md-3 col-sm-4 col-6"
                  data-aos="zoom-in"
                  data-aos-delay="400"
                >
                  <div className="certification-item">
                    <img
                      src="assets/img/clients/clients-4.webp"
                      className="img-fluid"
                      alt="Medical certification"
                    />
                  </div>
                </div>

                <div
                  className="col-lg-2 col-md-3 col-sm-4 col-6"
                  data-aos="zoom-in"
                  data-aos-delay="500"
                >
                  <div className="certification-item">
                    <img
                      src="assets/img/clients/clients-5.webp"
                      className="img-fluid"
                      alt="Healthcare accreditation"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer id="footer" className="footer-16 footer position-relative">
        <div className="container">
          <div className="footer-main" data-aos="fade-up" data-aos-delay="100">
            <div className="row align-items-start">
              <div className="col-lg-5">
                <div className="brand-section">
                  <a
                    href="index.html"
                    className="logo d-flex align-items-center mb-4"
                  >
                    <span className="sitename">Clinic</span>
                  </a>

                  <p className="brand-description">
                    Crafting exceptional digital experiences through thoughtful
                    design and innovative solutions that elevate your brand
                    presence.
                  </p>

                  <div className="contact-info mt-5">
                    <div className="contact-item">
                      <i className="bi bi-geo-alt"></i>
                      <span>
                        123 Creative Boulevard, Design District, NY 10012
                      </span>
                    </div>

                    <div className="contact-item">
                      <i className="bi bi-telephone"></i>
                      <span>+1 (555) 987-6543</span>
                    </div>

                    <div className="contact-item">
                      <i className="bi bi-envelope"></i>
                      <span>hello@designstudio.com</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-lg-7">
                <div className="footer-nav-wrapper">
                  <div className="row">
                    <div className="col-6 col-lg-3">
                      <div className="nav-column">
                        <h6>Studio</h6>

                        <nav className="footer-nav">
                          <a href="#!">Our Story</a>
                          <a href="#!">Design Process</a>
                          <a href="#!">Portfolio</a>
                          <a href="#!">Case Studies</a>
                          <a href="#!">Awards</a>
                        </nav>
                      </div>
                    </div>

                    <div className="col-6 col-lg-3">
                      <div className="nav-column">
                        <h6>Services</h6>

                        <nav className="footer-nav">
                          <a href="#!">Brand Identity</a>
                          <a href="#!">Web Design</a>
                          <a href="#!">Mobile Apps</a>
                          <a href="#!">Digital Strategy</a>
                          <a href="#!">Consultation</a>
                        </nav>
                      </div>
                    </div>

                    <div className="col-6 col-lg-3">
                      <div className="nav-column">
                        <h6>Resources</h6>

                        <nav className="footer-nav">
                          <a href="#!">Design Blog</a>
                          <a href="#!">Style Guide</a>
                          <a href="#!">Free Assets</a>
                          <a href="#!">Tutorials</a>
                          <a href="#!">Inspiration</a>
                        </nav>
                      </div>
                    </div>

                    <div className="col-6 col-lg-3">
                      <div className="nav-column">
                        <h6>Connect</h6>

                        <nav className="footer-nav">
                          <a href="#!">Start Project</a>
                          <a href="#!">Schedule Call</a>
                          <a href="#!">Join Newsletter</a>
                          <a href="#!">Follow Updates</a>
                          <a href="#!">Partnership</a>
                        </nav>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="container">
            <div
              className="bottom-content"
              data-aos="fade-up"
              data-aos-delay="300"
            >
              <div className="row align-items-center">
                <div className="col-lg-6">
                  <div className="copyright">
                    <p>
                      © <span className="sitename">Clinic</span>. All rights
                      reserved.
                    </p>
                  </div>
                </div>

                <div className="col-lg-6">
                  <div className="legal-links">
                    <a href="#!">Privacy Policy</a>
                    <a href="#!">Terms of Service</a>
                    <a href="#!">Cookie Policy</a>

                    <div className="credits">
                      {/* All the links in the footer should remain intact. */}
                      {/* You can delete the links only if you've purchased the pro version. */}
                      {/* Licensing information: https://bootstrapmade.com/license/ */}
                      {/* Purchase the pro version with working PHP/AJAX contact form: [buy-url] */}
                      Designed by{" "}
                      <a href="https://bootstrapmade.com/">BootstrapMade</a>.
                      Distributed by{" "}
                      <a
                        href="https://themewagon.com"
                        target="_blank"
                        rel="noreferrer"
                      >
                        ThemeWagon
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Scroll Top */}
      <a
        href="#!"
        id="scroll-top"
        className="scroll-top d-flex align-items-center justify-content-center"
      >
        <i className="bi bi-arrow-up-short"></i>
      </a>

      {/* Preloader */}
      <div id="preloader"></div>
    </div>
  );
}

export default About;
