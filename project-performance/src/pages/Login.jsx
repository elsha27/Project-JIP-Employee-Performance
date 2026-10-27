import { useState, useEffect } from "react";
import Header from "../components/header";
import Footer from "../components/footer";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

const ROUTE_BY_POSITION = {
  admin: "/formDailyOffice",
  teknisi: "/formDailyTeknisi",
  supervisor: "/DashboardSPV",
};

// "#SCIJIP309" → scijip309@batch.example.com
const toEmail = (noBatch) =>
  `${noBatch.trim().toLowerCase().replace(/[^a-z0-9]/g, "")}@batch.example.com`;

function Login() {
  const navigate = useNavigate();

  const [mode, setMode] = useState("login"); // "login" | "ganti"
  const [noBatch, setNoBatch] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // kalau sudah login, langsung arahkan ke halaman sesuai posisi
  useEffect(() => {
    const redirectIfLoggedIn = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      const { data: employee } = await supabase
        .from("employees")
        .select("employee_position")
        .eq("user_id", session.user.id)
        .maybeSingle();

      const position = (employee?.employee_position || "").trim().toLowerCase();
      const target = ROUTE_BY_POSITION[position];
      if (target) navigate(target, { replace: true });
    };

    redirectIfLoggedIn();
  }, [navigate]);

  const switchMode = (next) => {
    setMode(next);
    setErrorMessage("");
    setSuccessMessage("");
    setPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: toEmail(noBatch),
        password,
      });
      if (error) throw error;

      // ambil data karyawan yang login
      const { data: employee, error: empError } = await supabase
        .from("employees")
        .select("*")
        .eq("user_id", data.user.id)
        .maybeSingle();

      if (empError || !employee) {
        await supabase.auth.signOut();
        throw new Error("Data karyawan tidak ditemukan");
      }

      const position = (employee.employee_position || "").trim().toLowerCase();
      const target = ROUTE_BY_POSITION[position];

      if (!target) {
        await supabase.auth.signOut();
        throw new Error(`Posisi tidak dikenali: ${employee.employee_position}`);
      }

      navigate(target, { replace: true });
    } catch (err) {
      console.error(err);
      setErrorMessage("Login gagal. Periksa No. Batch dan password kamu.");
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (newPassword.length < 6) {
      setErrorMessage("Password baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("Konfirmasi password baru tidak sama.");
      return;
    }
    if (newPassword === password) {
      setErrorMessage("Password baru harus berbeda dari password lama.");
      return;
    }

    setLoading(true);
    try {
      // 1. verifikasi No. Batch + password lama
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: toEmail(noBatch),
        password,
      });
      if (signInError) {
        setErrorMessage("No. Batch atau password lama salah.");
        return;
      }

      // 2. ganti password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      // 3. keluar dulu supaya user login ulang dengan password baru
      await supabase.auth.signOut();

      if (updateError) {
        console.error(updateError);
        setErrorMessage("Gagal mengganti password. Coba lagi.");
        return;
      }

      switchMode("login");
      setSuccessMessage(
        "Password berhasil diganti. Silakan login dengan password baru.",
      );
    } catch (err) {
      console.error(err);
      setErrorMessage("Terjadi kesalahan. Coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const isLogin = mode === "login";

  return (
    <div className="login-page">
      <Header />

      <main className="main">
        <section id="hero" className="hero section">
          <div className="container" data-aos="fade-up" data-aos-delay="100">
            <div className="row align-items-center">
              <div className="col-lg-6 d-flex justify-content-center">
                <div className="hero-visual">
                  <div className="login-card">
                    <div className="login-wrapper">
                      <div className="login-header text-center">
                        <h2>{isLogin ? "LOGIN" : "GANTI PASSWORD"}</h2>
                      </div>

                      <div className="login-form">
                        <form
                          onSubmit={isLogin ? handleLogin : handleChangePassword}
                          className="php-email-form"
                        >
                          <div className="row gy-4">
                            <div className="col-12">
                              <input
                                type="text"
                                name="no_batch"
                                className="form-control"
                                placeholder="No. Batch"
                                value={noBatch}
                                onChange={(e) => setNoBatch(e.target.value)}
                                required
                              />
                            </div>

                            <div className="col-12">
                              <input
                                type="password"
                                name="password"
                                className="form-control"
                                placeholder={isLogin ? "Password" : "Password lama"}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                required
                              />
                            </div>

                            {!isLogin && (
                              <>
                                <div className="col-12">
                                  <input
                                    type="password"
                                    name="new_password"
                                    className="form-control"
                                    placeholder="Password baru"
                                    value={newPassword}
                                    onChange={(e) =>
                                      setNewPassword(e.target.value)
                                    }
                                    autoComplete="new-password"
                                    minLength={6}
                                    required
                                  />
                                </div>
                                <div className="col-12">
                                  <input
                                    type="password"
                                    name="confirm_password"
                                    className="form-control"
                                    placeholder="Konfirmasi password baru"
                                    value={confirmPassword}
                                    onChange={(e) =>
                                      setConfirmPassword(e.target.value)
                                    }
                                    autoComplete="new-password"
                                    minLength={6}
                                    required
                                  />
                                </div>
                              </>
                            )}

                            {errorMessage && (
                              <div className="col-12">
                                <p role="alert" className="text-danger">
                                  {errorMessage}
                                </p>
                              </div>
                            )}

                            {successMessage && (
                              <div className="col-12">
                                <p role="status" className="text-success">
                                  {successMessage}
                                </p>
                              </div>
                            )}

                            <div className="col-12 text-center">
                              <button
                                type="submit"
                                className="btn-book"
                                disabled={loading}
                              >
                                {loading
                                  ? "Loading..."
                                  : isLogin
                                    ? "LOGIN"
                                    : "SIMPAN PASSWORD"}
                              </button>
                            </div>

                            <div className="col-12 text-center">
                              <button
                                type="button"
                                className="btn btn-link p-0"
                                onClick={() =>
                                  switchMode(isLogin ? "ganti" : "login")
                                }
                              >
                                {isLogin
                                  ? "Ubah password"
                                  : "Kembali ke login"}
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
      </main>

      <Footer />
    </div>
  );
}

export default Login;