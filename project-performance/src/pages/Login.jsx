import { useState, useEffect } from "react";
import Header from "../components/header";
import Footer from "../components/footer";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

const ROUTE_BY_POSITION = {
  admin: "/DaftarDaily",
  pmcow: "/DaftarDaily",
  drafter: "/DaftarDaily", 
  supervisor: "/DashboardSPV",
  reviewer: "/Reviewer",
};

const normalizePosition = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");

const resolveRouteByPosition = (position) => {
  const normalized = normalizePosition(position);
  if (!normalized) return null;

  return ROUTE_BY_POSITION[normalized] ?? null;
};

export default function Login() {
  const navigate = useNavigate();

  const [mode, setMode] = useState("login");
  const [noBatch, setNoBatch] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const redirectIfLoggedIn = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      const { data: employee, error } = await supabase
        .from("employees")
        .select("employee_position, is_active")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (error) {
        await supabase.auth.signOut();
        return;
      }

      if (!employee || employee.is_active === false) {
        await supabase.auth.signOut();
        return;
      }

      const target = resolveRouteByPosition(employee.employee_position);
      if (target) navigate(target, { replace: true });
      else await supabase.auth.signOut();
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

  // Helper untuk mencari data karyawan secara aman melalui fungsi RPC Supabase
  const fetchEmployeeData = async (batchInput) => {
    const cleanBatch = batchInput.trim();
    if (!cleanBatch) return null;

    const { data, error } = await supabase.rpc("get_employee_for_login", {
      p_batch: cleanBatch,
    });

    if (error) throw error;
    return data && data.length > 0 ? data[0] : null;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      // 1. Cari data karyawan melalui fungsi RPC
      const employee = await fetchEmployeeData(noBatch);

      if (!employee || !employee.email) {
        throw new Error("NIP tidak ditemukan atau belum memiliki email terdaftar.");
      }

      // 2. Login ke Supabase Auth menggunakan email yang didapat dari database
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: employee.email,
        password,
      });

      if (authError) throw authError;

      const { data: authenticatedEmployee, error: employeeError } = await supabase
        .from("employees")
        .select("employee_position, is_active")
        .eq("user_id", authData.user.id)
        .maybeSingle();

      if (employeeError) {
        await supabase.auth.signOut();
        throw employeeError;
      }

      if (!authenticatedEmployee || authenticatedEmployee.is_active === false) {
        await supabase.auth.signOut();
        throw new Error("Akun karyawan tidak aktif. Hubungi supervisor.");
      }

      const target = resolveRouteByPosition(authenticatedEmployee?.employee_position);
      if (!target) {
        await supabase.auth.signOut();
        const message =
          normalizePosition(authenticatedEmployee?.employee_position) === "crew"
            ? "Akun crew tidak memiliki akses web."
            : "Posisi akun tidak valid atau tidak memiliki akses web.";
        throw new Error(message);
      }

      navigate(target, { replace: true });
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message || "Login gagal. Periksa NIP dan password kamu.");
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

    setLoading(true);
    try {
      const employee = await fetchEmployeeData(noBatch);
      if (!employee || !employee.email) {
        throw new Error("NIP tidak ditemukan atau belum memiliki email terdaftar.");
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: employee.email,
        password,
      });

      if (signInError) {
        throw new Error("NIP atau password lama salah.");
      }

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) {
        await supabase.auth.signOut();
        throw userError;
      }
      if (!user) {
        await supabase.auth.signOut();
        throw new Error("Sesi login tidak valid. Silakan coba kembali.");
      }

      const { data: authenticatedEmployee, error: employeeError } = await supabase
        .from("employees")
        .select("employee_position, is_active")
        .eq("user_id", user.id)
        .maybeSingle();

      if (employeeError) {
        await supabase.auth.signOut();
        throw employeeError;
      }
      if (!authenticatedEmployee || authenticatedEmployee.is_active === false) {
        await supabase.auth.signOut();
        throw new Error("Akun karyawan tidak aktif. Hubungi supervisor.");
      }
      if (!resolveRouteByPosition(authenticatedEmployee?.employee_position)) {
        await supabase.auth.signOut();
        throw new Error("Akun crew tidak memiliki akses web.");
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      await supabase.auth.signOut();

      if (updateError) throw updateError;

      switchMode("login");
      setSuccessMessage("Password berhasil diganti. Silakan login kembali.");
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message || "Terjadi kesalahan saat mengganti password.");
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
            <div className="row align-items-center justify-content-center">
              <div className="col-lg-6 d-flex justify-content-center">
                <div className="hero-visual w-100">
                  <div className="login-card">
                    <div className="login-wrapper">
                      <div className="login-header text-center mb-4">
                        <h2>{isLogin ? "LOGIN" : "GANTI PASSWORD"}</h2>
                      </div>

                      <div className="login-form">
                        <form
                          onSubmit={isLogin ? handleLogin : handleChangePassword}
                          className="php-email-form"
                        >
                          <div className="row gy-4">
                            <div className="col-12">
                              <label className="form-label">NIP</label>
                              <input
                                type="text"
                                name="no_batch"
                                className="form-control"
                                placeholder="Contoh: SCIJIP325 atau #SCIJIP325"
                                value={noBatch}
                                onChange={(e) => setNoBatch(e.target.value)}
                                required
                              />
                            </div>

                            <div className="col-12">
                              <label className="form-label">
                                {isLogin ? "Password" : "Password Lama"}
                              </label>
                              <input
                                type="password"
                                name="password"
                                className="form-control"
                                placeholder="Masukkan password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                required
                              />
                            </div>

                            {!isLogin && (
                              <>
                                <div className="col-12">
                                  <label className="form-label">Password Baru</label>
                                  <input
                                    type="password"
                                    name="new_password"
                                    className="form-control"
                                    placeholder="Minimal 6 karakter"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    autoComplete="new-password"
                                    minLength={6}
                                    required
                                  />
                                </div>
                                <div className="col-12">
                                  <label className="form-label">Konfirmasi Password Baru</label>
                                  <input
                                    type="password"
                                    name="confirm_password"
                                    className="form-control"
                                    placeholder="Ulangi password baru"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    autoComplete="new-password"
                                    minLength={6}
                                    required
                                  />
                                </div>
                              </>
                            )}

                            {errorMessage && (
                              <div className="col-12">
                                <div className="alert alert-danger py-2 mb-0" role="alert">
                                  {errorMessage}
                                </div>
                              </div>
                            )}

                            {successMessage && (
                              <div className="col-12">
                                <div className="alert alert-success py-2 mb-0" role="status">
                                  {successMessage}
                                </div>
                              </div>
                            )}

                            <div className="col-12 text-center mt-3">
                              <button
                                type="submit"
                                className="btn-book w-100 py-2"
                                disabled={loading}
                              >
                                {loading
                                  ? "Memproses..."
                                  : isLogin
                                    ? "LOGIN"
                                    : "SIMPAN PASSWORD"}
                              </button>
                            </div>

                            <div className="col-12 text-center mt-2">
                              <button
                                type="button"
                                className="btn btn-link p-0 text-decoration-none"
                                onClick={() =>
                                  switchMode(isLogin ? "ganti" : "login")
                                }
                              >
                                {isLogin
                                  ? "Ubah password akun?"
                                  : "Kembali ke halaman login"}
                              </button>
                            </div>
                          </div>
                        </form>
                      </div>

                      {/* Animasi latar belakang */}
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