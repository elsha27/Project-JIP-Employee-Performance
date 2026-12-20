function Footer() {

  return (
    <footer id="footer" className="footer-16 footer position-relative">
      <div className="footer-glow" aria-hidden="true"></div>

      <div className="container">
        <div className="footer-main" data-aos="fade-up" data-aos-delay="100">
          <div className="row align-items-start gy-5">
  

            {/* Navigation */}
            <div className="col-lg-7">
              <div className="footer-nav-wrapper">
                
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
                {/* <div className="legal-links">
                  <a href="#!">Kebijakan Privasi</a>
                  <a href="#!">Syarat & Ketentuan</a>
                  <a href="#!">Kebijakan Cookie</a>
                </div> */}
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
