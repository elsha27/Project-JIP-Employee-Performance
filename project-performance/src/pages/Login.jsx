import Header from "../components/header";
import Footer from "../components/footer";
import { useNavigate } from "react-router-dom";

function Login() {
  const navigate = useNavigate();
  return (
    <div className="login-page">
      <Header />

      <main className="main">
        {/* Hero Section */}
        <section id="hero" className="hero section">
          <div className="container" data-aos="fade-up" data-aos-delay="100">
            <div className="row align-items-center">
              <div className="col-lg-6 d-flex justify-content-center">
                <div
                  className="hero-visual"
                  data-aos="fade-left"
                  data-aos-delay="400"
                >
                  <div className="login-card">
                    <div className="login-wrapper">
                      <div className="login-header text-center">
                        <h2>LOGIN</h2>
                      </div>
                      <div
                        className="login-form"
                        data-aos="fade-up"
                        data-aos-delay="400"
                      >
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            navigate("/form-daily-office");
                          }}
                          className="php-email-form"
                        >
                          <div className="row gy-4">
                            <input
                              type="text"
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

                            <div className="col-12 text-center">
                              <div className="loading">Loading</div>

                              <button type="submit" className="btn-book">
                                LOGIN
                              </button>
                            </div>
                          </div>
                        </form>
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
            </div>
          </div>
        </section>
        {/* /Hero Section */}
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
