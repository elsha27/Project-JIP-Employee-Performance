import { useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import DataTable, { toLocalDate, fmtDate, fmtDateTime } from "./SpvDataTable";

/* ---------- modal sederhana ---------- */
function Modal({ title, onClose, children }) {
  return (
    <div className="sp-modal-backdrop" onMouseDown={onClose}>
      <div className="sp-modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="sp-modal-head">
          <h5>{title}</h5>
          <button type="button" className="sp-modal-close" onClick={onClose} aria-label="Tutup">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- form tambah SPK ---------- */
function SpkForm({ onClose, onSaved }) {
  const [f, setF] = useState({ spk_number: "", open_spk: "", close_spk: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (e) => setF((s) => ({ ...s, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (f.open_spk && f.close_spk && f.close_spk < f.open_spk) {
      setError("Close SPK tidak boleh lebih awal dari Open SPK.");
      return;
    }
    setSaving(true);
    const { error: insertError } = await supabase.from("spk").insert([
      {
        spk_number: Number(f.spk_number),
        open_spk: f.open_spk || null,
        close_spk: f.close_spk || null,
      },
    ]);
    setSaving(false);
    if (insertError) {
      setError(
        insertError.code === "23505"
          ? "Nomor SPK sudah terdaftar."
          : "Gagal menyimpan SPK: " + insertError.message,
      );
      return;
    }
    onSaved("SPK berhasil ditambahkan.");
  };

  return (
    <form onSubmit={submit}>
      <div className="sp-modal-body">
        <label className="sp-field">
          <span>Nomor SPK *</span>
          <input type="number" name="spk_number" value={f.spk_number} onChange={set} required />
        </label>
        <div className="sp-form-grid">
          <label className="sp-field">
            <span>Open SPK</span>
            <input type="date" name="open_spk" value={f.open_spk} onChange={set} />
          </label>
          <label className="sp-field">
            <span>Close SPK</span>
            <input type="date" name="close_spk" value={f.close_spk} onChange={set} />
          </label>
        </div>
        {error && <div className="sp-alert sp-alert-error">{error}</div>}
      </div>
      <div className="sp-modal-foot">
        <button type="button" className="sp-btn sp-btn-outline" onClick={onClose}>
          Batal
        </button>
        <button type="submit" className="sp-btn sp-btn-primary" disabled={saving}>
          {saving ? "Menyimpan..." : "Simpan SPK"}
        </button>
      </div>
    </form>
  );
}

/* ---------- form tambah segment ---------- */
function SegmentForm({ spkRecords, segments, onClose, onSaved }) {
  const [f, setF] = useState({
    spk_number: "",
    work_order: "",
    no_segment: "",
    segment_desc: "",
    location: "",
    status: "ON GOING",
    risk_category: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const statusOptions = useMemo(
    () => [...new Set(["ON GOING", ...segments.map((s) => s.status).filter(Boolean)])],
    [segments],
  );
  const riskOptions = useMemo(
    () => [
      ...new Set(["HIGH", "MEDIUM", "LOW", ...segments.map((s) => s.risk_category).filter(Boolean)]),
    ],
    [segments],
  );

  const set = (e) => setF((s) => ({ ...s, [e.target.name]: e.target.value }));

  // pilih SPK -> nomor segment otomatis (terakhir + 1), masih bisa diubah
  const onSpkChange = (e) => {
    const spk = e.target.value;
    const last = segments
      .filter((s) => String(s.spk_number) === spk)
      .reduce((max, s) => Math.max(max, Number(s.no_segment) || 0), 0);
    setF((s) => ({ ...s, spk_number: spk, no_segment: spk ? String(last + 1) : "" }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    const { error: insertError } = await supabase.from("segments").insert([
      {
        work_order: Number(f.work_order),
        spk_number: Number(f.spk_number),
        no_segment: Number(f.no_segment),
        segment_desc: f.segment_desc.trim(),
        location: f.location.trim() || null,
        status: f.status.trim().toUpperCase() || null,
        risk_category: f.risk_category.trim().toUpperCase() || null,
      },
    ]);
    setSaving(false);
    if (insertError) {
      setError(
        insertError.code === "23505"
          ? "Work order tersebut sudah terdaftar."
          : "Gagal menyimpan segment: " + insertError.message,
      );
      return;
    }
    onSaved("Segment berhasil ditambahkan.");
  };

  return (
    <form onSubmit={submit}>
      <div className="sp-modal-body">
        <label className="sp-field">
          <span>Nomor SPK *</span>
          <select name="spk_number" value={f.spk_number} onChange={onSpkChange} required>
            <option value="">Pilih SPK</option>
            {spkRecords.map((s) => (
              <option key={s.spk_number} value={s.spk_number}>
                {s.spk_number}
              </option>
            ))}
          </select>
        </label>
        <div className="sp-form-grid">
          <label className="sp-field">
            <span>Work order *</span>
            <input type="number" name="work_order" value={f.work_order} onChange={set} required />
          </label>
          <label className="sp-field">
            <span>No. segment *</span>
            <input type="number" name="no_segment" min="1" value={f.no_segment} onChange={set} required />
          </label>
        </div>
        <label className="sp-field">
          <span>Deskripsi segment *</span>
          <input type="text" name="segment_desc" value={f.segment_desc} onChange={set} required />
        </label>
        <label className="sp-field">
          <span>Lokasi</span>
          <input type="text" name="location" value={f.location} onChange={set} />
        </label>
        <div className="sp-form-grid">
          <label className="sp-field">
            <span>Status</span>
            <input type="text" name="status" list="sp-status-list" value={f.status} onChange={set} />
            <datalist id="sp-status-list">
              {statusOptions.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </label>
          <label className="sp-field">
            <span>Kategori risiko</span>
            <input
              type="text"
              name="risk_category"
              list="sp-risk-list"
              value={f.risk_category}
              onChange={set}
            />
            <datalist id="sp-risk-list">
              {riskOptions.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </label>
        </div>
        {error && <div className="sp-alert sp-alert-error">{error}</div>}
      </div>
      <div className="sp-modal-foot">
        <button type="button" className="sp-btn sp-btn-outline" onClick={onClose}>
          Batal
        </button>
        <button type="submit" className="sp-btn sp-btn-primary" disabled={saving}>
          {saving ? "Menyimpan..." : "Simpan segment"}
        </button>
      </div>
    </form>
  );
}

/* ---------- panel ---------- */
export default function SpvSpkSegment({ spkRecords, segments, onChanged }) {
  const [modal, setModal] = useState(null); // "spk" | "segment" | null
  const [flash, setFlash] = useState("");

  const segBySpk = useMemo(() => {
    const map = {};
    segments.forEach((s) => {
      const k = String(s.spk_number);
      (map[k] = map[k] || []).push(s);
    });
    Object.values(map).forEach((arr) =>
      arr.sort((a, b) => Number(a.no_segment) - Number(b.no_segment)),
    );
    return map;
  }, [segments]);

  const columns = useMemo(
    () => [
      { key: "spk_number", label: "No. SPK", type: "text", get: (r) => r.spk_number ?? "" },
      {
        key: "open_spk",
        label: "Open SPK",
        type: "date",
        single: true,
        get: (r) => (r.open_spk ? String(r.open_spk).slice(0, 10) : ""),
        render: (r) => fmtDate(r.open_spk),
      },
      {
        key: "close_spk",
        label: "Close SPK",
        type: "date",
        single: true,
        get: (r) => (r.close_spk ? String(r.close_spk).slice(0, 10) : ""),
        render: (r) => fmtDate(r.close_spk),
      },
      {
        key: "segment_count",
        label: "Jumlah segment",
        type: "number",
        get: (r) => (segBySpk[String(r.spk_number)] || []).length,
      },
      {
        key: "created_at",
        label: "Dibuat pada",
        type: "date",
        filter: false,
        get: (r) => toLocalDate(r.created_at),
        render: (r) => fmtDateTime(r.created_at),
      },
    ],
    [segBySpk],
  );

  const renderDetail = (spk) => {
    const list = segBySpk[String(spk.spk_number)] || [];
    if (list.length === 0) {
      return <p className="sp-detail-empty">Belum ada segment pada SPK ini.</p>;
    }
    return (
      <div className="sp-table-scroll sp-inner">
        <table className="sp-table sp-table-sm">
          <thead>
            <tr>
              <th>No</th>
              <th>Work order</th>
              <th>Deskripsi segment</th>
              <th>Lokasi</th>
              <th>Status</th>
              <th>Kategori risiko</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.work_order}>
                <td>{s.no_segment ?? "-"}</td>
                <td>{s.work_order}</td>
                <td>{s.segment_desc || "-"}</td>
                <td>{s.location || "-"}</td>
                <td>{s.status || "-"}</td>
                <td>{s.risk_category || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const saved = (msg) => {
    setModal(null);
    setFlash(msg);
    onChanged();
  };

  return (
    <>
      <div className="sp-page-head">
        <div>
          <h1 className="sp-title">Daftar SPK & Segment</h1>
          <p className="sp-sub">Klik tanda panah di baris SPK untuk melihat segment di dalamnya</p>
        </div>
        <div className="sp-head-actions">
          <button type="button" className="sp-btn sp-btn-primary" onClick={() => setModal("spk")}>
            <i className="bi bi-plus-lg" /> Tambah SPK
          </button>
          <button
            type="button"
            className="sp-btn sp-btn-outline"
            onClick={() => setModal("segment")}
            disabled={spkRecords.length === 0}
            title={spkRecords.length === 0 ? "Tambah SPK terlebih dahulu" : ""}
          >
            <i className="bi bi-plus-lg" /> Tambah Segment
          </button>
        </div>
      </div>

      {flash && <div className="sp-alert sp-alert-ok">{flash}</div>}

      <div className="sp-card">
        <DataTable
          columns={columns}
          rows={spkRecords}
          rowKey={(r) => r.spk_number}
          renderDetail={renderDetail}
          emptyText="Belum ada data SPK."
        />
      </div>

      {modal === "spk" && (
        <Modal title="Tambah SPK" onClose={() => setModal(null)}>
          <SpkForm onClose={() => setModal(null)} onSaved={saved} />
        </Modal>
      )}
      {modal === "segment" && (
        <Modal title="Tambah Segment" onClose={() => setModal(null)}>
          <SegmentForm
            spkRecords={spkRecords}
            segments={segments}
            onClose={() => setModal(null)}
            onSaved={saved}
          />
        </Modal>
      )}
    </>
  );
}
