import { useRef, useState } from "react";
import emailjs from "@emailjs/browser";
import Header from "../components/header";
import Footer from "../components/footer";

const EMAILJS_SERVICE_ID = "YOUR_SERVICE_ID";
const EMAILJS_TEMPLATE_ID = "YOUR_TEMPLATE_ID";
const EMAILJS_PUBLIC_KEY = "YOUR_PUBLIC_KEY";

const CONTACT_EMAIL = "cikal23ti@mahasiswa.pcr.ac.id";

function Contact() {
  const formRef = useRef(null);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (sending) return;

    if (
      EMAILJS_SERVICE_ID === "YOUR_SERVICE_ID" ||
      EMAILJS_TEMPLATE_ID === "YOUR_TEMPLATE_ID" ||
      EMAILJS_PUBLIC_KEY === "YOUR_PUBLIC_KEY"
    ) {
      setStatus("Konfigurasi EmailJS belum diisi.");
      return;
    }

    setSending(true);
    setStatus("");

    try {
      await emailjs.sendForm(
        EMAILJS_SERVICE_ID,
        EMAILJS_TEMPLATE_ID,
        formRef.current,
        { publicKey: EMAILJS_PUBLIC_KEY }
      );

      setStatus("Pesan berhasil dikirim. Terima kasih!");
      formRef.current.reset();
    } catch (error) {
      console.error("Gagal mengirim pesan:", error);
      setStatus("Pesan gagal dikirim. Silakan coba kembali.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="contact-page">
      <Header />

      <main className="contact-main">
        <section className="contact-hero">
          <div className="container contact-hero-content">
            <h1>Hubungi Kami</h1>
            <p>
              Punya pertanyaan mengenai sistem Employee Performance
              Monitoring? Silakan kirim pesan melalui formulir berikut.
            </p>
          </div>
        </section>

        <section className="contact-content-section">
          <div className="container">
            <div className="row g-4">
              <div className="col-lg-4">
                <div className="contact-info-column">
                  <div className="contact-info-card">
                    <i className="bi bi-geo-alt" />
                    <h3>Lokasi</h3>
                    <p>PT Sucofindo JIP Duri</p>
                    <p>Gg. Ilham, Duri, Riau</p>
                    <a
                      href="https://maps.app.goo.gl/8fMgdKrsuqq7sZfd6"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Lihat lokasi
                    </a>
                  </div>

                  <div className="contact-info-card">
                    <i className="bi bi-envelope" />
                    <h3>Email</h3>
                    <p>{CONTACT_EMAIL}</p>
                    <a href={`mailto:${CONTACT_EMAIL}`}>
                      Kirim email
                    </a>
                  </div>

                  <div className="contact-info-card">
                    <i className="bi bi-clock" />
                    <h3>Jam Operasional</h3>
                    <p>Senin – Jumat</p>
                    <p>Mengikuti ketentuan operasional kantor.</p>
                  </div>
                </div>
              </div>

              <div className="col-lg-8">
                <div className="contact-form-card">
                  <h2>Kirim Pesan</h2>
                  <p>
                    Isi formulir berikut untuk menyampaikan pertanyaan
                    atau permintaan informasi.
                  </p>

                  <form
                    ref={formRef}
                    onSubmit={handleSubmit}
                    className="contact-modern-form"
                  >
                    <input
                      type="hidden"
                      name="to_email"
                      value={CONTACT_EMAIL}
                    />

                    <div className="row g-3">
                      <div className="col-md-6">
                        <label htmlFor="contact-name">
                          Nama Lengkap
                        </label>
                        <input
                          id="contact-name"
                          className="form-control"
                          type="text"
                          name="from_name"
                          placeholder="Masukkan nama"
                          maxLength={100}
                          required
                          disabled={sending}
                        />
                      </div>

                      <div className="col-md-6">
                        <label htmlFor="contact-email">
                          Alamat Email
                        </label>
                        <input
                          id="contact-email"
                          className="form-control"
                          type="email"
                          name="from_email"
                          placeholder="nama@email.com"
                          maxLength={254}
                          required
                          disabled={sending}
                        />
                      </div>

                      <div className="col-12">
                        <label htmlFor="contact-subject">
                          Subjek
                        </label>
                        <input
                          id="contact-subject"
                          className="form-control"
                          type="text"
                          name="subject"
                          placeholder="Subjek pesan"
                          maxLength={150}
                          required
                          disabled={sending}
                        />
                      </div>

                      <div className="col-12">
                        <label htmlFor="contact-message">
                          Isi Pesan
                        </label>
                        <textarea
                          id="contact-message"
                          className="form-control"
                          name="message"
                          rows={5}
                          maxLength={5000}
                          placeholder="Tuliskan pesan kamu..."
                          required
                          disabled={sending}
                        />
                      </div>

                      {status && (
                        <div className="col-12" role="status">
                          <p>{status}</p>
                        </div>
                      )}

                      <div className="col-12">
                        <button
                          type="submit"
                          className="contact-submit-btn"
                          disabled={sending}
                        >
                          {sending ? "Mengirim..." : "Kirim Pesan"}
                          {!sending && (
                            <i className="bi bi-arrow-right ms-2" />
                          )}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="contact-map-section">
          <div className="container">
            <h2>Lokasi Operasional</h2>
            <p>PT Sucofindo JIP Duri — Gg. Ilham, Duri, Riau</p>

            <div className="contact-map-frame">
              <iframe
                src="https://maps.google.com/maps?q=PT%20Sucofindo%20Duri&output=embed"
                title="Peta lokasi PT Sucofindo Duri"
                width="100%"
                height="350"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </section>
      </main>

      <Footer />

      <a
        href="#top"
        id="scroll-top"
        className="scroll-top d-flex align-items-center justify-content-center"
        aria-label="Kembali ke atas"
      >
        <i className="bi bi-arrow-up-short" />
      </a>
    </div>
  );
}

export default Contact;
