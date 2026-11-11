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