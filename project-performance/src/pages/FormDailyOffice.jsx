function FormDailyOffice() {
  return (
    <div className="appointment-page">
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

        <div className="branding d-flex align-items-center">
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
                  <a href="about.html">About</a>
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
                    <span>More Pages</span>{" "}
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
                      <a href="appointment.html" className="active">
                        Appointment
                      </a>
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
                    <span>Dropdown</span>{" "}
                    <i className="bi bi-chevron-down toggle-dropdown"></i>
                  </a>
                  <ul>
                    <li>
                      <a href="#">Dropdown 1</a>
                    </li>
                    <li className="dropdown">
                      <a href="#">
                        <span>Deep Dropdown</span>{" "}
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
        <div className="page-title">
          <div className="heading">
            <div className="container">
              <div className="row d-flex justify-content-center text-center">
                <div className="col-lg-8">
                  <h1 className="heading-title">Appointment</h1>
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
                <li className="current">Appointment</li>
              </ol>
            </div>
          </nav>
        </div>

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
                    <h2>Schedule Your Appointment</h2>
                    <p>
                      Book your medical appointment in just a few simple steps.
                      Our experienced healthcare professionals are ready to
                      provide you with the best care possible.
                    </p>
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
                        <h4>Select Service</h4>
                        <p>Choose the medical service you need</p>
                      </div>
                    </div>
                    <div className="step">
                      <div className="step-icon">
                        <i className="bi bi-clock"></i>
                      </div>
                      <div className="step-content">
                        <h4>Pick Date &amp; Time</h4>
                        <p>Select your preferred appointment slot</p>
                      </div>
                    </div>
                    <div className="step">
                      <div className="step-icon">
                        <i className="bi bi-person-check"></i>
                      </div>
                      <div className="step-content">
                        <h4>Confirm Details</h4>
                        <p>Provide your information and confirm</p>
                      </div>
                    </div>
                  </div>

                  <div
                    className="appointment-form"
                    data-aos="fade-up"
                    data-aos-delay="400"
                  >
                    <form
                      action="forms/book-appointment.php"
                      method="post"
                      className="php-email-form"
                    >
                      <div className="row gy-4">
                        <div className="col-md-6">
                          <input
                            type="text"
                            name="name"
                            className="form-control"
                            placeholder="Full Name"
                            required
                          />
                        </div>
                        <div className="col-md-6">
                          <input
                            type="email"
                            name="email"
                            className="form-control"
                            placeholder="Email Address"
                            required
                          />
                        </div>
                        <div className="col-md-6">
                          <input
                            type="tel"
                            name="phone"
                            className="form-control"
                            placeholder="Phone Number"
                            required
                          />
                        </div>
                        <div className="col-md-6">
                          <select
                            name="department"
                            className="form-select"
                            required
                          >
                            <option value="">Select Department</option>
                            <option value="general">
                              General Consultation
                            </option>
                            <option value="cardiology">Cardiology</option>
                            <option value="neurology">Neurology</option>
                            <option value="orthopedics">Orthopedics</option>
                            <option value="pediatrics">Pediatrics</option>
                            <option value="dermatology">Dermatology</option>
                            <option value="oncology">Oncology</option>
                          </select>
                        </div>
                        <div className="col-md-6">
                          <input
                            type="date"
                            name="date"
                            className="form-control"
                            required
                          />
                        </div>
                        <div className="col-md-6">
                          <select
                            name="doctor"
                            className="form-select"
                            required
                          >
                            <option value="">Select Doctor</option>
                            <option value="dr-sarah-johnson">
                              Dr. Sarah Johnson
                            </option>
                            <option value="dr-michael-chen">
                              Dr. Michael Chen
                            </option>
                            <option value="dr-emily-davis">
                              Dr. Emily Davis
                            </option>
                            <option value="dr-robert-smith">
                              Dr. Robert Smith
                            </option>
                            <option value="dr-lisa-brown">
                              Dr. Lisa Brown
                            </option>
                            <option value="dr-david-wilson">
                              Dr. David Wilson
                            </option>
                            <option value="dr-maria-rodriguez">
                              Dr. Maria Rodriguez
                            </option>
                          </select>
                        </div>
                        <div className="col-12">
                          <textarea
                            name="message"
                            className="form-control"
                            rows="4"
                            placeholder="Additional notes or symptoms (optional)"
                          ></textarea>
                        </div>
                        <div className="col-12">
                          <div className="loading">Loading</div>
                          <div className="error-message"></div>
                          <div className="sent-message">
                            Your appointment has been scheduled. Thank you!
                          </div>
                          <button type="submit" className="btn-book">
                            Book Appointment Now
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>

                  <div
                    className="emergency-info"
                    data-aos="fade-up"
                    data-aos-delay="500"
                  >
                    <p>
                      <i className="bi bi-exclamation-triangle"></i> For medical
                      emergencies, please call <strong>911</strong>
                      or go to the nearest emergency room.
                    </p>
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
                      <a href="https://themewagon.com" target="_blank">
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

      <a
        href="#!"
        id="scroll-top"
        className="scroll-top d-flex align-items-center justify-content-center"
      >
        <i className="bi bi-arrow-up-short"></i>
      </a>

      <div id="preloader"></div>
    </div>
  );
}

export default FormDailyOffice;
