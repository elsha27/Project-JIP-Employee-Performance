import { useState } from "react";
import { supabase } from "../../lib/supabase";

const POSITIONS = ["ADMIN", "SUPERVISOR", "PMCOW", "DRAFTER", "CREW", "REVIEWER"];

const posOf = (e) => String(e?.employee_position ?? "").trim().toUpperCase();
const isActive = (e) => e?.is_active !== false;
// drafter = berposisi DRAFTER, atau karyawan (mis. ADMIN) yang ditandai juga bertugas sebagai drafter
const isDrafterRole = (e) => posOf(e) === "DRAFTER" || e?.is_drafter === true;
// admin = berposisi ADMIN, atau karyawan (mis. DRAFTER) yang ditandai juga bertugas sebagai admin
const isAdminRole = (e) => posOf(e) === "ADMIN" || e?.is_admin === true;
const optionLabel = (e) => `${e.employee_name} (${e.no_batch})`;

/* ---------- centang "juga drafter" (untuk posisi ADMIN) ---------- */
function DrafterCheck({ checked, onChange }) {
  return (
    <div className="mb-3 form-check">
      <input
        type="checkbox"
        className="form-check-input"
        id="chk-juga-drafter"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <label className="form-check-label" htmlFor="chk-juga-drafter">
        Juga bertugas sebagai drafter
      </label>
      <div>
        <small className="text-muted">
          Karyawan ini akan muncul di pilihan drafter saat mengatur PMCOW.
        </small>
      </div>
    </div>
  );
}

/* ---------- centang "juga admin" (untuk posisi DRAFTER) ---------- */
function AdminCheck({ checked, onChange }) {
  return (
    <div className="mb-3 form-check">
      <input
        type="checkbox"
        className="form-check-input"
        id="chk-juga-admin"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <label className="form-check-label" htmlFor="chk-juga-admin">
        Juga bertugas sebagai admin
      </label>
      <div>
        <small className="text-muted">
          Karyawan ini akan muncul di pilihan admin saat mengatur PMCOW. Login memakai posisi utama, dan
          posisi DRAFTER belum punya halaman web. Pilih ADMIN sebagai posisi utama kalau orang ini perlu
          mengisi daily admin.
        </small>
      </div>
    </div>
  );
}

/* ---------- dropdown admin & drafter (khusus posisi PMCOW) ---------- */
function RelasiPmcow({ employees, adminBatch, drafterBatch, onChange }) {
  // hanya yang aktif; yang sedang terpilih tetap tampil walau sudah nonaktif
  const admins = employees.filter(
    (e) => isAdminRole(e) && (isActive(e) || e.no_batch === adminBatch),
  );
  const drafters = employees.filter(
    (e) => isDrafterRole(e) && (isActive(e) || e.no_batch === drafterBatch),
  );

  return (
    <>
      <div className="mb-3">
        <label className="form-label">
          Admin<span className="text-danger">*</span>
        </label>
        <select
          className="form-select"
          value={adminBatch}
          onChange={(e) => onChange({ admin_batch: e.target.value })}
          required
        >
          <option value="">Pilih admin</option>
          {admins.map((a) => (
            <option key={a.no_batch} value={a.no_batch}>
              {optionLabel(a)}
              {posOf(a) === "DRAFTER" ? " - Drafter" : ""}
            </option>
          ))}
        </select>
        {admins.length === 0 && (
          <small className="text-muted">Belum ada karyawan aktif yang berperan sebagai admin.</small>
        )}
      </div>

      <div className="mb-3">
        <label className="form-label">Drafter</label>
        <select
          className="form-select"
          value={drafterBatch}
          onChange={(e) => onChange({ drafter_batch: e.target.value })}
        >
          <option value="">Tanpa drafter</option>
          {drafters.map((d) => (
            <option key={d.no_batch} value={d.no_batch}>
              {optionLabel(d)}
              {posOf(d) === "ADMIN" ? " " : ""}
            </option>
          ))}
        </select>
        {drafters.length === 0 && (
          <small className="text-muted">Belum ada karyawan aktif yang berperan sebagai drafter.</small>
        )}
      </div>
    </>
  );
}

/* =====================================================================
   TAMBAH KARYAWAN
   props: employees (daftar karyawan untuk dropdown), onSuccess, onCancel
   ===================================================================== */
export default function TambahKaryawan({ employees = [], onSuccess, onCancel }) {
  const emptyForm = {
    no_batch: "",
    employee_name: "",
    email: "",
    employee_position: "CREW",
    password: "",
    admin_batch: "",
    drafter_batch: "",
    is_drafter: false,
    is_admin: false,
  };

  const [newEmployee, setNewEmployee] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const isPmcow = newEmployee.employee_position === "PMCOW";

  const patch = (p) => setNewEmployee((prev) => ({ ...prev, ...p }));

  const handleGeneratePassword = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$!";
    let pass = "JIP@";
    for (let i = 0; i < 6; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    pass += "2026!";
    patch({ password: pass });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccessMsg("");

    try {
      // 1. Daftarkan akun ke Supabase Authentication menggunakan email asli yang diinput
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: newEmployee.email.trim(),
        password: newEmployee.password.trim(),
      });

      if (authError) throw authError;

      const userId = authData?.user?.id;

      // 2. Simpan detail data ke tabel employees beserta user_id dan email asli
      const { error: insertError } = await supabase.from("employees").insert([
        {
          user_id: userId,
          no_batch: newEmployee.no_batch.trim(),
          employee_name: newEmployee.employee_name.trim(),
          email: newEmployee.email.trim(),
          employee_position: newEmployee.employee_position,
          password: newEmployee.password.trim(),
          // admin & drafter hanya berlaku untuk PMCOW
          admin_batch: isPmcow ? newEmployee.admin_batch || null : null,
          drafter_batch: isPmcow ? newEmployee.drafter_batch || null : null,
          is_drafter: newEmployee.employee_position === "ADMIN" && newEmployee.is_drafter,
          is_admin: newEmployee.employee_position === "DRAFTER" && newEmployee.is_admin,
          is_active: true,
        },
      ]);

      if (insertError) throw insertError;

      setSuccessMsg("Karyawan berhasil didaftarkan dan langsung bisa digunakan!");
      setNewEmployee(emptyForm);

      if (onSuccess) onSuccess();
    } catch (err) {
      console.error("Detail Error:", err);
      setError(err?.message || "Gagal menambahkan karyawan baru.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card shadow-sm p-4">
      <h4 className="mb-3">Tambah Karyawan Baru</h4>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {successMsg && <div className="alert alert-success" role="alert">{successMsg}</div>}

      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label">No Batch <span className="text-danger">*</span></label>
          <input
            type="text"
            className="form-control"
            placeholder="Contoh: #SCIJIP311"
            value={newEmployee.no_batch}
            onChange={(e) => patch({ no_batch: e.target.value })}
            required
          />
        </div>

        <div className="mb-3">
          <label className="form-label">Nama Karyawan <span className="text-danger">*</span></label>
          <input
            type="text"
            className="form-control"
            placeholder="Nama lengkap"
            value={newEmployee.employee_name}
            onChange={(e) => patch({ employee_name: e.target.value })}
            required
          />
        </div>

        <div className="mb-3">
          <label className="form-label">Email / Gmail Asli <span className="text-danger">*</span></label>
          <input
            type="email"
            className="form-control"
            placeholder="karyawan@gmail.com"
            value={newEmployee.email}
            onChange={(e) => patch({ email: e.target.value })}
            required
          />
          <small className="text-muted">Masukkan email aktif milik karyawan.</small>
        </div>

        <div className="mb-3">
          <label className="form-label">Posisi <span className="text-danger">*</span></label>
          <select
            className="form-select"
            value={newEmployee.employee_position}
            onChange={(e) =>
              patch({
                employee_position: e.target.value,
                // pindah dari PMCOW -> kosongkan admin & drafter
                ...(e.target.value === "PMCOW" ? {} : { admin_batch: "", drafter_batch: "" }),
                ...(e.target.value === "ADMIN" ? {} : { is_drafter: false }),
                ...(e.target.value === "DRAFTER" ? {} : { is_admin: false }),
              })
            }
            required
          >
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {newEmployee.employee_position === "ADMIN" && (
          <DrafterCheck
            checked={newEmployee.is_drafter}
            onChange={(v) => patch({ is_drafter: v })}
          />
        )}

        {newEmployee.employee_position === "DRAFTER" && (
          <AdminCheck
            checked={newEmployee.is_admin}
            onChange={(v) => patch({ is_admin: v })}
          />
        )}

        {isPmcow && (
          <RelasiPmcow
            employees={employees}
            adminBatch={newEmployee.admin_batch}
            drafterBatch={newEmployee.drafter_batch}
            onChange={patch}
          />
        )}

        <div className="mb-3">
          <label className="form-label">Password <span className="text-danger">*</span></label>
          <div className="input-group">
            <input
              type="text"
              className="form-control"
              placeholder="Ketik password atau klik Generate"
              value={newEmployee.password}
              onChange={(e) => patch({ password: e.target.value })}
              required
            />
            <button
              className="btn btn-outline-secondary"
              type="button"
              onClick={handleGeneratePassword}
            >
              Generate
            </button>
          </div>
        </div>

        <div className="d-flex justify-content-end gap-2">
          {onCancel && (
            <button type="button" className="btn btn-secondary" onClick={onCancel}>
              Batal
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? "Menyimpan..." : "Simpan & Daftarkan"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* =====================================================================
   EDIT KARYAWAN (per baris)
   No. batch tidak bisa diubah (terkait relasi data); email disinkronkan dengan akun login.
   props: employee (baris yang diedit), employees, onSuccess, onCancel
   ===================================================================== */
export function EditKaryawan({ employee, employees = [], onSuccess, onCancel }) {
  const currentPos = posOf(employee);
  const [form, setForm] = useState({
    employee_name: employee.employee_name ?? "",
    email: employee.email ?? "",
    new_password: "",
    employee_position: POSITIONS.includes(currentPos) ? currentPos : employee.employee_position ?? "",
    admin_batch: employee.admin_batch ?? "",
    drafter_batch: employee.drafter_batch ?? "",
    is_drafter: employee.is_drafter === true,
    is_admin: employee.is_admin === true,
    is_active: employee.is_active !== false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const patch = (p) => setForm((prev) => ({ ...prev, ...p }));
  const isPmcow = form.employee_position === "PMCOW";

  // PMCOW aktif yang masih dipegang karyawan ini sebagai admin / drafter
  const heldAdmin = employees.filter(
    (e) => isActive(e) && e.no_batch !== employee.no_batch && e.admin_batch === employee.no_batch,
  ).length;
  const heldDrafter = employees.filter(
    (e) => isActive(e) && e.no_batch !== employee.no_batch && e.drafter_batch === employee.no_batch,
  ).length;

  const stillAdmin =
    form.is_active &&
    (form.employee_position === "ADMIN" ||
      (form.employee_position === "DRAFTER" && form.is_admin));
  const stillDrafter =
    form.is_active &&
    (form.employee_position === "DRAFTER" ||
      (form.employee_position === "ADMIN" && form.is_drafter));

  const warnings = [];
  if (heldAdmin > 0 && !stillAdmin) warnings.push(`masih menjadi admin untuk ${heldAdmin} PMCOW aktif`);
  if (heldDrafter > 0 && !stillDrafter) warnings.push(`masih menjadi drafter untuk ${heldDrafter} PMCOW aktif`);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.new_password && form.new_password.length < 6) {
      setError("Password baru harus terdiri dari minimal 6 karakter.");
      return;
    }
    setLoading(true);
    try {
      const { data, error: updateError } = await supabase
        .from("employees")
        .update({
          employee_name: form.employee_name.trim(),
          employee_position: form.employee_position,
          admin_batch: isPmcow ? form.admin_batch || null : null,
          drafter_batch: isPmcow ? form.drafter_batch || null : null,
          is_drafter: form.employee_position === "ADMIN" && form.is_drafter,
          is_admin: form.employee_position === "DRAFTER" && form.is_admin,
          is_active: form.is_active,
        })
        .eq("no_batch", employee.no_batch)
        .select("no_batch");

      if (updateError) throw updateError;
      // RLS yang menolak UPDATE tidak memberi error, hanya 0 baris berubah
      if (!data || data.length === 0) {
        throw new Error("Perubahan tidak tersimpan. Periksa policy UPDATE pada tabel employees.");
      }

      const nextEmail = form.email.trim().toLowerCase();
      const currentEmail = String(employee.email ?? "").trim().toLowerCase();
      if (nextEmail !== currentEmail) {
        const { data: emailData, error: emailError } = await supabase.functions.invoke(
          "update-employee-email",
          { body: { no_batch: employee.no_batch, email: nextEmail } },
        );

        if (emailError) {
          let message = emailError.message;
          if (emailError.context instanceof Response) {
            const responseBody = await emailError.context.clone().json().catch(() => null);
            message = responseBody?.error || message;
          }
          throw new Error(`Data profil tersimpan, tetapi email belum diperbarui: ${message}`);
        }
        if (!emailData?.success) {
          throw new Error("Data profil tersimpan, tetapi fungsi pembaruan email tidak mengonfirmasi keberhasilan.");
        }
      }

      if (form.new_password) {
        const { data: passwordData, error: passwordError } = await supabase.functions.invoke(
          "update-employee-password",
          { body: { no_batch: employee.no_batch, password: form.new_password } },
        );

        if (passwordError) {
          let message = passwordError.message;
          if (passwordError.context instanceof Response) {
            const responseBody = await passwordError.context.clone().json().catch(() => null);
            message = responseBody?.error || message;
          }
          throw new Error(`Data profil tersimpan, tetapi password belum berhasil diganti: ${message}`);
        }
        if (!passwordData?.success) {
          throw new Error("Data profil tersimpan, tetapi fungsi pembaruan password tidak mengonfirmasi keberhasilan.");
        }
      }

      if (onSuccess) onSuccess();
    } catch (err) {
      console.error("Detail Error:", err);
      setError(err?.message || "Gagal menyimpan perubahan.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card shadow-sm p-4">
      <h4 className="mb-3">Edit Karyawan</h4>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label">No Batch</label>
          <input type="text" className="form-control" value={employee.no_batch} disabled />
        </div>

        <div className="mb-3">
          <label className="form-label">Nama Karyawan <span className="text-danger">*</span></label>
          <input
            type="text"
            className="form-control"
            value={form.employee_name}
            onChange={(e) => patch({ employee_name: e.target.value })}
            required
          />
        </div>

        <div className="mb-3">
          <label className="form-label">Email <span className="text-danger">*</span></label>
          <input
            type="email"
            className="form-control"
            value={form.email}
            onChange={(e) => patch({ email: e.target.value })}
            required
          />
          <small className="text-muted">Email ini juga menjadi email login karyawan.</small>
        </div>

        <div className="border rounded p-3 mb-3">
          <h5 className="h6">Ganti password</h5>
          <p className="small text-muted mb-2">
            Kosongkan jika tidak ingin mengganti password.
          </p>
          {employee.user_id ? (
            <>
              <label className="form-label" htmlFor="edit-employee-new-password">Password</label>
              <input
                id="edit-employee-new-password"
                type="password"
                className="form-control mb-2"
                autoComplete="new-password"
                minLength={6}
                value={form.new_password}
                onChange={(e) => patch({ new_password: e.target.value })}
              />
            </>
          ) : (
            <small className="text-muted">Akun login karyawan belum terhubung.</small>
          )}
        </div>

        <div className="mb-3">
          <label className="form-label">Posisi <span className="text-danger">*</span></label>
          <select
            className="form-select"
            value={form.employee_position}
            onChange={(e) =>
              patch({
                employee_position: e.target.value,
                ...(e.target.value === "PMCOW" ? {} : { admin_batch: "", drafter_batch: "" }),
                ...(e.target.value === "ADMIN" ? {} : { is_drafter: false }),
                ...(e.target.value === "DRAFTER" ? {} : { is_admin: false }),
              })
            }
            required
          >
            {!POSITIONS.includes(form.employee_position) && (
              <option value={form.employee_position}>{form.employee_position}</option>
            )}
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {form.employee_position === "ADMIN" && (
          <DrafterCheck
            checked={form.is_drafter}
            onChange={(v) => patch({ is_drafter: v })}
          />
        )}

        {form.employee_position === "DRAFTER" && (
          <AdminCheck
            checked={form.is_admin}
            onChange={(v) => patch({ is_admin: v })}
          />
        )}

        {isPmcow && (
          <RelasiPmcow
            employees={employees.filter((x) => x.no_batch !== employee.no_batch)}
            adminBatch={form.admin_batch}
            drafterBatch={form.drafter_batch}
            onChange={patch}
          />
        )}

        <div className="mb-3">
          <label className="form-label">Status karyawan</label>
          <select
            className="form-select"
            value={form.is_active ? "aktif" : "nonaktif"}
            onChange={(e) => patch({ is_active: e.target.value === "aktif" })}
          >
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
          {warnings.length > 0 && (
            <small className="text-danger d-block mt-1">
              Karyawan ini {warnings.join(" dan ")}. Ubah penugasan PMCOW tersebut setelah ini.
            </small>
          )}
        </div>

        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </form>
    </div>
  );
}