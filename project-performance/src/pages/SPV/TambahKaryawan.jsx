import { useState } from "react";
import { supabase } from "../../lib/supabase";

const POSITIONS = ["ADMIN", "SUPERVISOR", "PMCOW", "DRAFTER", "CREW"];

const posOf = (e) => String(e?.employee_position ?? "").trim().toUpperCase();
const isActive = (e) => e?.is_active !== false;
const optionLabel = (e) => `${e.employee_name} (${e.no_batch})`;

/* ---------- dropdown admin & drafter (khusus posisi PMCOW) ---------- */
function RelasiPmcow({ employees, adminBatch, drafterBatch, onChange }) {
  // hanya yang aktif; yang sedang terpilih tetap tampil walau sudah nonaktif
  const admins = employees.filter(
    (e) => posOf(e) === "ADMIN" && (isActive(e) || e.no_batch === adminBatch),
  );
  const drafters = employees.filter(
    (e) => posOf(e) === "DRAFTER" && (isActive(e) || e.no_batch === drafterBatch),
  );

  return (
    <>
      <div className="mb-3">
        <label className="form-label">
          Admin yang memegang <span className="text-danger">*</span>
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
            </option>
          ))}
        </select>
        {admins.length === 0 && (
          <small className="text-muted">Belum ada karyawan berposisi ADMIN yang aktif.</small>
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
            </option>
          ))}
        </select>
        {drafters.length === 0 && (
          <small className="text-muted">Belum ada karyawan berposisi DRAFTER yang aktif.</small>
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
   No. batch & email tidak bisa diubah (terkait akun login).
   props: employee (baris yang diedit), employees, onSuccess, onCancel
   ===================================================================== */
export function EditKaryawan({ employee, employees = [], onSuccess, onCancel }) {
  const currentPos = posOf(employee);
  const [form, setForm] = useState({
    employee_name: employee.employee_name ?? "",
    employee_position: POSITIONS.includes(currentPos) ? currentPos : employee.employee_position ?? "",
    admin_batch: employee.admin_batch ?? "",
    drafter_batch: employee.drafter_batch ?? "",
    is_active: employee.is_active !== false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const patch = (p) => setForm((prev) => ({ ...prev, ...p }));
  const isPmcow = form.employee_position === "PMCOW";

  // berapa PMCOW aktif yang masih dipegang karyawan ini (kalau admin/drafter)
  const held = employees.filter(
    (e) =>
      isActive(e) &&
      e.no_batch !== employee.no_batch &&
      ((currentPos === "ADMIN" && e.admin_batch === employee.no_batch) ||
        (currentPos === "DRAFTER" && e.drafter_batch === employee.no_batch)),
  ).length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { data, error: updateError } = await supabase
        .from("employees")
        .update({
          employee_name: form.employee_name.trim(),
          employee_position: form.employee_position,
          admin_batch: isPmcow ? form.admin_batch || null : null,
          drafter_batch: isPmcow ? form.drafter_batch || null : null,
          is_active: form.is_active,
        })
        .eq("no_batch", employee.no_batch)
        .select("no_batch");

      if (updateError) throw updateError;
      // RLS yang menolak UPDATE tidak memberi error, hanya 0 baris berubah
      if (!data || data.length === 0) {
        throw new Error("Perubahan tidak tersimpan. Periksa policy UPDATE pada tabel employees.");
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
          <label className="form-label">Email</label>
          <input type="text" className="form-control" value={employee.email ?? "-"} disabled />
          <small className="text-muted">Email terhubung ke akun login, jadi tidak diubah di sini.</small>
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
          {!form.is_active && held > 0 && (
            <small className="text-danger">
              Karyawan ini masih memegang {held} PMCOW aktif. Ubah penugasan PMCOW tersebut setelah ini.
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