import { NavLink } from "react-router-dom";
const contacts = [
  {
    icon: "bi-geo-alt",
    text: "Jl. Contoh Raya No. 123, Jakarta Selatan 12345",
  },
  { icon: "bi-telephone", text: "+62 21 1234 5678" },
  { icon: "bi-envelope", text: "info@sucofindo.example" },
];

const navColumns = [
  {
    title: "Perusahaan",
    links: ["Tentang Kami", "Visi & Misi", "Karier", "Berita", "Penghargaan"],
  },
  {
    title: "Layanan",
    links: [
      "Inspeksi",
      "Pengujian Laboratorium",
      "Sertifikasi",
      "Survei & Verifikasi",
      "Konsultasi",
    ],
  },
  {
    title: "Sumber Daya",
    links: ["Publikasi", "Panduan Layanan", "Unduhan", "FAQ", "Pusat Bantuan"],
  },
  {
    title: "Hubungi",
    links: [
      "Ajukan Permintaan",
      "Jadwalkan Konsultasi",
      "Kantor Cabang",
      "Kemitraan",
      "Pengaduan",
    ],
  },
];

const socials = [
  { icon: "bi-facebook", label: "Facebook" },
  { icon: "bi-instagram", label: "Instagram" },
  { icon: "bi-linkedin", label: "LinkedIn" },
  { icon: "bi-youtube", label: "YouTube" },
];

function Footer() {
  const handleSubscribe = (e) => {
    e.preventDefault();
    // TODO: hubungkan ke API newsletter
  };

  return (
    <footer id="footer" className="footer-16 footer position-relative">
      <div className="footer-glow" aria-hidden="true"></div>

      <div className="container">
        <div className="footer-main" data-aos="fade-up" data-aos-delay="100">
          <div className="row align-items-start gy-5">
            {/* Brand */}
            <div className="col-lg-5">
              <div className="brand-section">
                <a href="index.html" className="logo d-flex align-items-center mb-3">
                  <span className="sitename">Sucofindo</span>
                </a>
                <p className="brand-description">
                  Mitra terpercaya untuk layanan inspeksi, pengujian, dan
                  sertifikasi dengan standar mutu tinggi yang membantu bisnis
                  Anda tumbuh dengan percaya diri.
                </p>

                <ul className="contact-info list-unstyled mt-4">
                  {contacts.map((c) => (
                    <li className="contact-item" key={c.icon}>
                      <span className="contact-icon">
                        <i className={`bi ${c.icon}`}></i>
                      </span>
                      <span>{c.text}</span>
                    </li>
                  ))}
                </ul>

                <div className="social-links">
                  {socials.map((s) => (
                    <a href="#!" key={s.label} aria-label={s.label}>
                      <i className={`bi ${s.icon}`}></i>
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* Navigation */}
            <div className="col-lg-7">
              <div className="footer-nav-wrapper">
                <div className="row gy-4">
                  {navColumns.map((col) => (
                    <div className="col-6 col-lg-3" key={col.title}>
                      <div className="nav-column">
                        <h6>{col.title}</h6>
                        <nav className="footer-nav">
                          {col.links.map((link) => (
                            <a href="#!" key={link}>
                              {link}
                            </a>
                          ))}
                        </nav>
                      </div>
                    </div>
                  ))}
                </div>

                <form className="newsletter" onSubmit={handleSubscribe}>
                  <div className="newsletter-text">
                    <h6>Dapatkan kabar terbaru</h6>
                    <p>Info layanan dan regulasi terkini, langsung ke email Anda.</p>
                  </div>
                  <div className="newsletter-input">
                    <input
                      type="email"
                      placeholder="Alamat email Anda"
                      aria-label="Alamat email"
                      required
                    />
                    <button type="submit">
                      Berlangganan <i className="bi bi-arrow-right"></i>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container">
          <div className="bottom-content" data-aos="fade-up" data-aos-delay="300">
            <div className="row align-items-center gy-3">
              <div className="col-lg-5">
                <div className="copyright">
                  <p>
                    © {new Date().getFullYear()}{" "}
                    <span className="sitename">Sucofindo</span>. All rights
                    reserved.
                  </p>
                </div>
              </div>

              <div className="col-lg-7">
                <div className="legal-links">
                  <a href="#!">Kebijakan Privasi</a>
                  <a href="#!">Syarat & Ketentuan</a>
                  <a href="#!">Kebijakan Cookie</a>
                  <div className="credits">
                    {/* All the links in the footer should remain intact. */}
                    {/* You can delete the links only if you've purchased the pro version. */}
                    {/* Licensing information: https://bootstrapmade.com/license/ */}
                    {/* Purchase the pro version with working PHP/AJAX contact form: [buy-url] */}
                    Designed by <a href="https://bootstrapmade.com/">BootstrapMade</a>.
                    Distributed by{" "}
                    <a href="https://themewagon.com" target="_blank" rel="noreferrer">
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
  );
}

export default Footer;
