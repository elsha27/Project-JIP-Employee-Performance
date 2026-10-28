import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function TambahKaryawan({ onSuccess, onCancel }) {
  const [newEmployee, setNewEmployee] = useState({
    no_batch: "",
    employee_name: "",
    email: "",
    employee_position: "CREW",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleGeneratePassword = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$!";
    let pass = "JIP@";
    for (let i = 0; i < 6; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    pass += "2026!";
    setNewEmployee((prev) => ({ ...prev, password: pass }));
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
        },
      ]);

      if (insertError) throw insertError;

      setSuccessMsg("Karyawan berhasil didaftarkan dan langsung bisa digunakan!");
      setNewEmployee({
        no_batch: "",
        employee_name: "",
        email: "",
        employee_position: "CREW",
        password: "",
      });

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
            onChange={(e) => setNewEmployee({ ...newEmployee, no_batch: e.target.value })}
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
            onChange={(e) => setNewEmployee({ ...newEmployee, employee_name: e.target.value })}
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
            onChange={(e) => setNewEmployee({ ...newEmployee, email: e.target.value })}
            required
          />
          <small className="text-muted">Masukkan email aktif milik karyawan.</small>
        </div>

        <div className="mb-3">
          <label className="form-label">Posisi <span className="text-danger">*</span></label>
          <select
            className="form-select"
            value={newEmployee.employee_position}
            onChange={(e) => setNewEmployee({ ...newEmployee, employee_position: e.target.value })}
            required
          >
            <option value="ADMIN">ADMIN</option>
            <option value="SUPERVISOR">SUPERVISOR</option>
            <option value="PMCOW">PMCOW</option>
            <option value="CREW">CREW</option>
          </select>
        </div>

        <div className="mb-3">
          <label className="form-label">Password <span className="text-danger">*</span></label>
          <div className="input-group">
            <input
              type="text"
              className="form-control"
              placeholder="Ketik password atau klik Generate"
              value={newEmployee.password}
              onChange={(e) => setNewEmployee({ ...newEmployee, password: e.target.value })}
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