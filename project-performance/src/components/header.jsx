import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { supabase } from "../lib/supabase";

/* ===== ATUR UKURAN LOGO DI SINI (tinggi dalam px) ===== */
const LOGO_DANANTARA_HEIGHT = 25; // logo Danantara
const LOGO_SUCOFINDO_HEIGHT = 52; // logo Sucofindo
const LOGO_GAP = 14; // jarak antar logo
const LOGO_SHIFT_LEFT = 75; // geser kedua logo ke KIRI (px); 0 = posisi awal, makin besar makin ke kiri
/* Tinggi header tetap selama tinggi logo tidak lebih dari ±52px.
   Kalau logo dibesarkan lagi, kurangi padding pada .header .branding di bagian style. */

function Header() {
  // nama karyawan yang sedang login (null = belum login)
  const [userName, setUserName] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let active = true;

    const loadName = async (user) => {
      if (!user) {
        if (active) {
          setUserName(null);
          setAuthChecked(true);
        }
        return;
      }
      const { data } = await supabase
        .from("employees")
        .select("employee_name")
        .eq("user_id", user.id)
        .maybeSingle();
      if (active) {
        // cadangan: bagian depan email kalau data karyawan tidak ditemukan
        setUserName(data?.employee_name || user.email?.split("@")[0] || "User");
        setAuthChecked(true);
      }
    };

    supabase.auth.getSession().then(({ data }) => loadName(data?.session?.user));

    // berganti otomatis saat login / logout
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      loadName(session?.user);
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  return (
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
      {/* End Top Bar */}

      <div className="branding d-flex align-items-cente">
        <div className="container position-relative d-flex align-items-center justify-content-between">
          <a href="index.html" className="logo d-flex align-items-center header-logos">
            <img
              src="assets/img/logodanantara.png"
              alt="Danantara"
              className="header-logo-danantara"
            />
            <img
              src="assets/img/LogoSucofindo.png"
              alt="Sucofindo"
              className="header-logo-sucofindo"
            />
          </a>

          <nav id="navmenu" className="navmenu">
            <ul>
              {/* <li>
                <NavLink to="/" end>
                  Home
                </NavLink>
              </li>
              <li>
                <NavLink to="/about">About</NavLink>
              </li>

              <li>
                <NavLink to="/services">Services</NavLink>
              </li>

              <li>
                <NavLink to="/contact">Contact</NavLink>
              </li> */}
              {authChecked && (
                <li>
                  {userName ? (
                    <span className="login-link header-welcome">
                      Welcome, {userName}!
                    </span>
                  ) : (
                    <NavLink to="/login" className="login-link">
                      Login
                    </NavLink>
                  )}
                </li>
              )}
            </ul>
            <i className="mobile-nav-toggle d-xl-none bi bi-list"></i>
          </nav>
        </div>
      </div>

      {/* Logo diperbesar, tinggi header tetap (padding atas-bawah dikurangi) */}
      <style>{`
        .header .branding {
          padding-top: 4px;
          padding-bottom: 4px;
        }

        .header .header-welcome {
          cursor: default;
          white-space: nowrap;
        }

        .header .header-logos {
          gap: ${LOGO_GAP}px;
          margin-left: -${LOGO_SHIFT_LEFT}px;
        }

        .header .header-logos img {
          width: auto;
          margin-right: 0;
        }

        .header .header-logos .header-logo-danantara {
          max-height: ${LOGO_DANANTARA_HEIGHT}px;
        }

        .header .header-logos .header-logo-sucofindo {
          max-height: ${LOGO_SUCOFINDO_HEIGHT}px;
        }

        /* layar HP: logo diperkecil supaya muat */
        @media (max-width: 575px) {
          .header .header-logos {
            gap: 8px;
            margin-left: 0;
          }

          .header .header-logos .header-logo-danantara {
            max-height: ${Math.round(LOGO_DANANTARA_HEIGHT * 0.77)}px;
          }

          .header .header-logos .header-logo-sucofindo {
            max-height: ${Math.round(LOGO_SUCOFINDO_HEIGHT * 0.77)}px;
          }
        }
      `}</style>
    </header>
  );
}

export default Header;