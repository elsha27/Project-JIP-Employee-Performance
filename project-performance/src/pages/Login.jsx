import Header from "../components/header";
import Footer from "../components/footer";

function Login() {
  return (
    <div className="login-page">
      <Header />

      <main className="main">
        <div className="page-title"></div>

        <section id="appointmnet" className="appointmnet section">
          <div className="container" data-aos="fade-up" data-aos-delay="100">
            <div className="row">
              <div className="col-lg-5 mx-auto">
                <div className="booking-wrapper">
                  <div
                    className="booking-header text-center"
                    data-aos="fade-up"
                    data-aos-delay="200"
                  >
                    <h2>LOGIN</h2>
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
                        <input
                          type="username"
                          name="username"
                          className="form-control"
                          placeholder="Username"
                          required
                        />

                        <input
                          type="password"
                          name="password"
                          className="form-control"
                          placeholder="Password"
                          required
                        />

                        <div className="col-5 ">
                          <div className="loading">Loading</div>
                          <div className="error-message"></div>
                          <div className="sent-message">
                            Your appointment has been scheduled. Thank you!
                          </div>
                          <button type="submit" className="btn-book">
                            LOGIN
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

export default Login;
