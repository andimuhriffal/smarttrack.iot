// UID RFID bisa datang dengan spasi ("FB 94 03 54"), titik dua
// ("FB:94:03:54", format isian Scan Kartu di form aset), atau rapat
// ("FB940354", seperti yang dikirim firmware). Normalisasi ke huruf
// besar tanpa pemisah supaya pencocokan saat scan dan saat daftar
// selalu sama. Kosong -> null.
function normalizeRfidUid(value) {
    if (value === null || value === undefined) return null;
    const s = String(value).replace(/[\s:\-]+/g, '').toUpperCase();
    return s || null;
}

module.exports = { normalizeRfidUid };
