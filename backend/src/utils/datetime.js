// MySQL DATETIME tidak menerima string ISO ('2026-12-03T11:00:27Z') -
// huruf T dan Z ditolak dalam strict mode (ER_TRUNCATED_WRONG_VALUE).
// Normalisasi ke 'YYYY-MM-DD HH:MM:SS' (waktu lokal server, sama
// seperti NOW()). Nilai kosong/tidak valid -> null.
function formatLocalDatetime(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function toMysqlDatetime(value) {
    if (!value) return null;
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : formatLocalDatetime(value);
    }
    const s = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return s;
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : formatLocalDatetime(d);
}

module.exports = {
    formatLocalDatetime,
    toMysqlDatetime
};
