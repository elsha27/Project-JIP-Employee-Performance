
import { Link } from "react-router-dom";
import Header from "../components/header";
import Footer from "../components/footer";

const servicesData = [
  {
    icon: "bi-clipboard-data",
    title: "Laporan Harian",
    description:
      "Mencatat aktivitas dan hasil pekerjaan harian pekerja lapangan maupun admin JIP.",
  },
  {
    icon: "bi-people",
    title: "Monitoring Kinerja Tim",
    description:
      "Memantau aktivitas dan hasil pekerjaan tim dengan mempertimbangkan beban kerja.",
  },
  {
    icon: "bi-file-earmark-check",
    title: "Data Inspeksi",
    description:
      "Mengelola informasi SPK, segment, dan hasil pekerjaan inspeksi secara terstruktur.",
  },
  {
    icon: "bi-person-workspace",
    title: "Aktivitas Admin",
    description:
      "Mencatat dan mengelola aktivitas administrasi yang berkaitan dengan pekerjaan JIP.",
  },
  {
    icon: "bi-shield-check",
    title: "Verifikasi Laporan",
    description:
      "Mendukung pemeriksaan laporan sebelum digunakan dalam rekapitulasi dan evaluasi.",
  },
  {
    icon: "bi-graph-up-arrow",
    title: "Dashboard Supervisor",
    description:
      "Menampilkan ringkasan laporan dan informasi kinerja untuk membantu pemantauan pekerjaan.",
  },
];

function Services() {
  return (
    <div className="services-page">
      <Header />

      <main className="main">
        {/* Page Title */}
        <div className="page-title">
          <div className="heading">
            <div className="container">
              <div className="row justify-content-center text-center">
                <div className="col-lg-9">
                  <h1 className="heading-title">Layanan Sistem</h1>

                  <p className="mb-0">
                    Employee Performance Monitoring mendukung pengelolaan
                    laporan harian, pemantauan aktivitas, dan evaluasi
                    kinerja pekerja lapangan serta admin pada Jasa
                    Inspeksi Peralatan (JIP) PT Sucofindo Duri.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <nav className="breadcrumbs">
            <div className="container">
              <ol>
                <li>
                  <Link to="/">Beranda</Link>
                </li>
                <li className="current">Layanan</li>
              </ol>
            </div>
          </nav>
        </div>

        {/* Services Section */}
        <section id="services" className="services section">
          <div className="container" data-aos="fade-up">
            <div className="text-center mb-5">
              <h2>Fitur Utama Sistem</h2>
              <p>
                Fitur untuk membantu proses pelaporan dan pemantauan
                pekerjaan secara lebih terstruktur.
              </p>
            </div>

            <div className="row gy-4">
              {servicesData.map((service, index) => (
                <div
                  className="col-lg-4 col-md-6"
                  key={service.title}
                  data-aos="fade-up"
                  data-aos-delay={index * 100}
                >
                  <div className="service-item h-100">
                    <div className="service-content">
                      <div className="service-icon mb-3">
                        <i className={`bi ${service.icon}`}></i>
                      </div>

                      <h3>{service.title}</h3>
                      <p>{service.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Call to Action */}
            <div className="text-center mt-5" data-aos="fade-up">
              <h3>Mulai Gunakan Sistem</h3>

              <p>
                Masuk untuk mengakses fitur sesuai dengan hak akses akun Anda.
              </p>

              <Link to="/login" className="btn btn-primary mt-2">
                <i className="bi bi-box-arrow-in-right me-2"></i>
                Masuk ke Sistem
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* Scroll Top */}
      <a
        href="#top"
        id="scroll-top"
        className="scroll-top d-flex align-items-center justify-content-center"
        aria-label="Kembali ke atas"
        onClick={(event) => {
          event.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      >
        <i className="bi bi-arrow-up-short"></i>
      </a>
    </div>
  );
}

export default Services;
