import { Link } from "react-router-dom";

function Contact() {
  return (
    <div className="contact-page">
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
            <Link to="/" className="logo d-flex align-items-center">
              <h1 className="sitename">Clinic</h1>
            </Link>

            <nav id="navmenu" className="navmenu">
              <ul>
                <li>
                  <Link to="/">Home</Link>
                </li>

                <li>
                  <Link to="/about">About</Link>
                </li>

                <li>
                  <Link to="/departments">Departments</Link>
                </li>

                <li>
                  <Link to="/services">Services</Link>
                </li>

                <li>
                  <Link to="/doctors">Doctors</Link>
                </li>

                <li className="dropdown">
                  <a href="#">
                    <span>More Pages</span>
                    <i className="bi bi-chevron-down toggle-dropdown"></i>
                  </a>

                  <ul>
                    <li>
                      <Link to="/department-details">Department Details</Link>
                    </li>

                    <li>
                      <Link to="/service-details">Service Details</Link>
                    </li>

                    <li>
                      <Link to="/appointment">Appointment</Link>
                    </li>

                    <li>
                      <Link to="/testimonials">Testimonials</Link>
                    </li>

                    <li>
                      <Link to="/faq">Frequently Asked Questions</Link>
                    </li>

                    <li>
                      <Link to="/gallery">Gallery</Link>
                    </li>

                    <li>
                      <Link to="/terms">Terms</Link>
                    </li>

                    <li>
                      <Link to="/privacy">Privacy</Link>
                    </li>

                    <li>
                      <Link to="/404">404</Link>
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
                      <a href="#!">Dropdown 1</a>
                    </li>

                    <li className="dropdown">
                      <a href="#">
                        <span>Deep Dropdown</span>
                        <i className="bi bi-chevron-down toggle-dropdown"></i>
                      </a>

                      <ul>
                        <li>
                          <a href="#!">Deep Dropdown 1</a>
                        </li>
                        <li>
                          <a href="#!">Deep Dropdown 2</a>
                        </li>
                        <li>
                          <a href="#!">Deep Dropdown 3</a>
                        </li>
                        <li>
                          <a href="#!">Deep Dropdown 4</a>
                        </li>
                        <li>
                          <a href="#!">Deep Dropdown 5</a>
                        </li>
                      </ul>
                    </li>

                    <li>
                      <a href="#!">Dropdown 2</a>
                    </li>
                    <li>
                      <a href="#!">Dropdown 3</a>
                    </li>
                    <li>
                      <a href="#!">Dropdown 4</a>
                    </li>
                  </ul>
                </li>

                <li>
                  <Link to="/contact" className="active">
                    Contact
                  </Link>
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
                  <h1 className="heading-title">Contact</h1>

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
                  <Link to="/">Home</Link>
                </li>

                <li className="current">Contact</li>
              </ol>
            </div>
          </nav>
        </div>

        {/* Contact Section */}
        <section id="contact" className="contact section">
          <div className="container" data-aos="fade-up" data-aos-delay="100">
            <div className="row g-5">
              <div className="col-lg-5">
                <div className="contact-info-wrapper">
                  <div
                    className="contact-info-item"
                    data-aos="fade-up"
                    data-aos-delay="100"
                  >
                    <div className="info-icon">
                      <i className="bi bi-geo-alt"></i>
                    </div>

                    <div className="info-content">
                      <h3>Our Address</h3>
                      <p>1842 Maple Avenue, Portland, Oregon 97204</p>
                    </div>
                  </div>

                  <div
                    className="contact-info-item"
                    data-aos="fade-up"
                    data-aos-delay="200"
                  >
                    <div className="info-icon">
                      <i className="bi bi-envelope"></i>
                    </div>

                    <div className="info-content">
                      <h3>Email Address</h3>
                      <p>info@example.com</p>
                      <p>contact@example.com</p>
                    </div>
                  </div>

                  <div
                    className="contact-info-item"
                    data-aos="fade-up"
                    data-aos-delay="300"
                  >
                    <div className="info-icon">
                      <i className="bi bi-headset"></i>
                    </div>

                    <div className="info-content">
                      <h3>Hours of Operation</h3>
                      <p>Sunday-Fri: 9 AM - 6 PM</p>
                      <p>Saturday: 9 AM - 4 PM</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-lg-7">
                <div
                  className="contact-form-card"
                  data-aos="fade-up"
                  data-aos-delay="200"
                >
                  <h2>Send us a Message</h2>

                  <p className="mb-4">
                    Have questions or want to learn more? Reach out to us and
                    our team will get back to you shortly.
                  </p>

                  <form
                    action="forms/contact.php"
                    method="post"
                    className="php-email-form"
                  >
                    <div className="row g-4">
                      <div className="col-md-6">
                        <input
                          type="text"
                          className="form-control"
                          name="name"
                          id="name"
                          placeholder="Your Name"
                          required
                        />
                      </div>

                      <div className="col-md-6">
                        <input
                          type="email"
                          className="form-control"
                          name="email"
                          id="email"
                          placeholder="Your Email"
                          required
                        />
                      </div>

                      <div className="col-12">
                        <input
                          type="text"
                          className="form-control"
                          name="subject"
                          id="subject"
                          placeholder="Subject"
                          required
                        />
                      </div>

                      <div className="col-12">
                        <textarea
                          className="form-control"
                          name="message"
                          id="message"
                          placeholder="Your Message"
                          rows="6"
                          required
                        ></textarea>
                      </div>

                      <div className="col-12">
                        <div className="loading">Loading</div>

                        <div className="error-message"></div>

                        <div className="sent-message">
                          Your message has been sent. Thank you!
                        </div>
                      </div>

                      <div className="col-12">
                        <button type="submit" className="btn btn-submit">
                          Send Message
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>

          <div
            className="container-fluid map-container"
            data-aos="fade-up"
            data-aos-delay="200"
          >
            <div className="map-overlay"></div>

            <iframe
              src="https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d48389.78314118045!2d-74.006138!3d40.710059!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x89c25a22a3bda30d%3A0xb89d1fe6bc499443!2sDowntown%20Conference%20Center!5e0!3m2!1sen!2sus!4v1676961268712!5m2!1sen!2sus"
              width="100%"
              height="500"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="Location Map"
            ></iframe>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="footer" className="footer-16 footer position-relative">
        <div className="container">
          <div className="footer-main" data-aos="fade-up" data-aos-delay="100">
            <div className="row align-items-start">
              <div className="col-lg-5">
                <div className="brand-section">
                  <Link to="/" className="logo d-flex align-items-center mb-4">
                    <span className="sitename">Clinic</span>
                  </Link>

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

export default Contact;
