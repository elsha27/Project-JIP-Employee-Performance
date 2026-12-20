import { useState, useMemo } from "react";

export const PAGE_SIZE = 10;

/* ---------- helper format ---------- */
export const toLocalDate = (ts) => (ts ? new Date(ts).toLocaleDateString("en-CA") : ""); // YYYY-MM-DD
export const fmtDate = (iso) => {
  if (!iso) return "-";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};
export const fmtDateTime = (ts) =>
  ts
    ? new Date(ts).toLocaleString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";
export const hhmm = (t) => (t ? String(t).slice(0, 5) : "");

/* ---------- logika filter ----------
   Definisi kolom:
   {
     key, label,
     type: "text" | "select" | "number" | "date" | "time",
     get(row)      -> nilai untuk filter & sort
     render(row)   -> tampilan sel (opsional)
     single: true  -> (date) filter satu tanggal, bukan rentang
     filter: false -> tanpa filter
     sortable: false
     options: [...] -> opsi dropdown tetap (type select)
   }                                                               */
const isEmptyFilter = (f) =>
  f === undefined || f === "" || (typeof f === "object" && !f.from && !f.to);

const matches = (col, row, f) => {
  if (isEmptyFilter(f)) return true;
  const v = col.get(row);
  switch (col.type) {
    case "text":
      return String(v ?? "").toLowerCase().includes(f.toLowerCase());
    case "select":
      return String(v ?? "") === f;
    case "number": {
      if (v === "" || v == null) return false;
      const n = Number(v);
      if (f.from !== "" && f.from != null && n < Number(f.from)) return false;
      if (f.to !== "" && f.to != null && n > Number(f.to)) return false;
      return true;
    }
    case "date":
    case "time": {
      if (!v) return false;
      if (col.single) return v === f;
      if (f.from && v < f.from) return false;
      if (f.to && v > f.to) return false;
      return true;
    }
    default:
      return true;
  }
};

export default function DataTable({
  columns,
  rows,
  emptyText,
  rowKey,
  renderDetail,
  searchGet, // (row) => teks yang dicari oleh kotak pencarian di samping jumlah data
  searchPlaceholder = "Cari...",
}) {
  const [filters, setFilters] = useState({});
  const [sort, setSort] = useState({ key: null, dir: "asc" });
  const [page, setPage] = useState(1);
  const [openRows, setOpenRows] = useState({});
  const [search, setSearch] = useState("");

  const selectOptions = useMemo(() => {
    const out = {};
    columns
      .filter((c) => c.type === "select")
      .forEach((c) => {
        out[c.key] =
          c.options ?? [...new Set(rows.map((r) => c.get(r)).filter((v) => v !== ""))].sort();
      });
    return out;
  }, [columns, rows]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    let data = rows.filter(
      (r) =>
        columns.every((c) => matches(c, r, filters[c.key])) &&
        (!searchGet || !needle || searchGet(r).toLowerCase().includes(needle)),
    );
    if (sort.key) {
      const col = columns.find((c) => c.key === sort.key);
      const mult = sort.dir === "asc" ? 1 : -1;
      data = [...data].sort((a, b) => {
        const va = col.get(a);
        const vb = col.get(b);
        if (va === "" && vb === "") return 0;
        if (va === "") return 1; // kosong selalu di bawah
        if (vb === "") return -1;
        if (col.type === "number") return (Number(va) - Number(vb)) * mult;
        return String(va).localeCompare(String(vb), "id", { numeric: true }) * mult;
      });
    }
    return data;
  }, [rows, columns, filters, sort, search, searchGet]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const hasFilter = Object.values(filters).some((f) => !isEmptyFilter(f)) || search !== "";
  const extraCols = renderDetail ? 2 : 1; // kolom No (+ kolom expand)

  const setText = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };
  const setRange = (key, part, value) => {
    setFilters((f) => ({ ...f, [key]: { from: "", to: "", ...(f[key] || {}), [part]: value } }));
    setPage(1);
  };
  const toggleSort = (c) => {
    if (c.sortable === false) return;
    setSort((s) =>
      s.key !== c.key
        ? { key: c.key, dir: "asc" }
        : s.dir === "asc"
          ? { key: c.key, dir: "desc" }
          : { key: null, dir: "asc" },
    );
  };

  const renderFilter = (c) => {
    if (c.filter === false) return null;
    const f = filters[c.key];

    if (c.single)
      return (
        <input
          type="date"
          value={f ?? ""}
          onChange={(e) => setText(c.key, e.target.value)}
        />
      );

    switch (c.type) {
      case "text":
        return (
          <input
            type="text"
            placeholder="Cari..."
            value={f ?? ""}
            onChange={(e) => setText(c.key, e.target.value)}
          />
        );
      case "select":
        return (
          <select value={f ?? ""} onChange={(e) => setText(c.key, e.target.value)}>
            <option value="">Semua</option>
            {(selectOptions[c.key] ?? []).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        );
      
      case "date":
      case "time":
        return (
          <div className="sp-range">
            <input
              type={c.type}
              title="Dari"
              value={f?.from ?? ""}
              onChange={(e) => setRange(c.key, "from", e.target.value)}
            />
            <input
              type={c.type}
              title="Sampai"
              value={f?.to ?? ""}
              onChange={(e) => setRange(c.key, "to", e.target.value)}
            />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <div className="sp-table-toolbar">
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span>
            {filtered.length} dari {rows.length} data
          </span>
          {searchGet && (
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                minWidth: 260,
                padding: "5px 10px",
                border: "1px solid #cfd5de",
                borderRadius: 6,
                fontSize: 13,
              }}
            />
          )}
        </div>
        {hasFilter && (
          <button
            type="button"
            className="sp-btn sp-btn-outline sp-btn-sm"
            onClick={() => {
              setFilters({});
              setSearch("");
              setPage(1);
            }}
          >
            Reset filter
          </button>
        )}
      </div>

      <div className="sp-table-scroll">
        <table className="sp-table">
          <thead>
            <tr>
              <th className="sp-no">No</th>
              {renderDetail && <th className="sp-no" />}
              {columns.map((c) => (
                <th
                  key={c.key}
                  onClick={() => toggleSort(c)}
                  className={c.sortable === false ? "" : "sp-sortable"}
                >
                  {c.label}
                  <span className="sp-arrow">
                    {sort.key === c.key ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}
                  </span>
                </th>
              ))}
            </tr>
            <tr className="sp-filter-row">
              <th />
              {renderDetail && <th />}
              {columns.map((c) => (
                <th key={c.key}>{renderFilter(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + extraCols} className="sp-empty">
                  {rows.length === 0 ? emptyText : "Tidak ada data yang cocok dengan filter."}
                </td>
              </tr>
            ) : (
              pageRows.map((r, idx) => {
                const key = rowKey ? rowKey(r) : idx;
                const isOpen = !!openRows[key];
                return (
                  <FragmentRow key={key}>
                    <tr>
                      <td className="sp-no">{(current - 1) * PAGE_SIZE + idx + 1}</td>
                      {renderDetail && (
                        <td className="sp-no">
                          <button
                            type="button"
                            className="sp-expand"
                            aria-label={isOpen ? "Tutup detail" : "Buka detail"}
                            onClick={() => setOpenRows((o) => ({ ...o, [key]: !o[key] }))}
                          >
                            {isOpen ? "▾" : "▸"}
                          </button>
                        </td>
                      )}
                      {columns.map((c) => {
                        const v = c.render ? c.render(r) : c.get(r);
                        return <td key={c.key}>{v === "" || v == null ? "-" : v}</td>;
                      })}
                    </tr>
                    {renderDetail && isOpen && (
                      <tr className="sp-detail-row">
                        <td colSpan={columns.length + extraCols}>{renderDetail(r)}</td>
                      </tr>
                    )}
                  </FragmentRow>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="sp-pager">
        <button
          type="button"
          className="sp-btn sp-btn-outline sp-btn-sm"
          disabled={current <= 1}
          onClick={() => setPage(current - 1)}
        >
          ‹ Sebelumnya
        </button>
        <span>
          Halaman {current} / {totalPages}
        </span>
        <button
          type="button"
          className="sp-btn sp-btn-outline sp-btn-sm"
          disabled={current >= totalPages}
          onClick={() => setPage(current + 1)}
        >
          Berikutnya ›
        </button>
      </div>
    </>
  );
}

// Fragment kecil supaya <tr> detail bisa berpasangan dengan <tr> utama
function FragmentRow({ children }) {
  return <>{children}</>;
}