const { pool } = require('../config/database');

// Notifikasi gabungan: peminjaman, permintaan ruangan, kerusakan,
// dan alarm pelanggaran. Admin melihat semua, pemohon hanya miliknya.
async function getNotifications(req, res) {
    const isAdmin = req.user.role === 'admin';
    const items = [];
    try {
        const [permissions] = await pool.execute(
            `SELECT p.id, p.status, p.created_at, p.returned_at, p.return_condition,
                    a.asset_code, u.name AS requester_name
             FROM asset_permissions p
             JOIN assets a ON a.id = p.asset_id
             JOIN users u ON u.id = p.requested_by
             ${isAdmin ? '' : 'WHERE p.requested_by = ?'}
             ORDER BY p.id DESC LIMIT 15`,
            isAdmin ? [] : [req.user.id]
        );
        for (const p of permissions) {
            if (p.returned_at) {
                items.push({
                    id: `perm-return-${p.id}`, type: 'pengembalian',
                    title: `Aset ${p.asset_code} dikembalikan`,
                    description: `${p.requester_name} · kondisi ${p.return_condition || '-'}`,
                    at: p.returned_at, link: '/permissions'
                });
            }
            items.push({
                id: `perm-${p.id}`, type: 'peminjaman',
                title: isAdmin
                    ? `Permohonan pinjam ${p.asset_code}`
                    : `Peminjaman ${p.asset_code}: ${p.status}`,
                description: isAdmin ? `${p.requester_name} · status ${p.status}` : `Status ${p.status}`,
                at: p.created_at, link: '/permissions'
            });
        }

        const [roomRequests] = await pool.execute(
            `SELECT rr.id, rr.status, rr.event_name, rr.created_at,
                    r.room_name, u.name AS requester_name
             FROM room_requests rr
             JOIN rooms r ON r.id = rr.room_id
             JOIN users u ON u.id = rr.requested_by
             ${isAdmin ? '' : 'WHERE rr.requested_by = ?'}
             ORDER BY rr.id DESC LIMIT 15`,
            isAdmin ? [] : [req.user.id]
        );
        for (const rr of roomRequests) {
            items.push({
                id: `room-${rr.id}`, type: 'ruangan',
                title: `Permintaan ${rr.room_name}`,
                description: `${rr.event_name} · ${rr.requester_name} · ${rr.status}`,
                at: rr.created_at, link: '/room-requests'
            });
        }

        if (isAdmin) {
            const [damages] = await pool.execute(
                `SELECT d.id, d.damage_description, d.reported_at, a.asset_code
                 FROM asset_damages d JOIN assets a ON a.id = d.asset_id
                 ORDER BY d.id DESC LIMIT 10`
            );
            for (const d of damages) {
                items.push({
                    id: `damage-${d.id}`, type: 'kerusakan',
                    title: `Kerusakan aset ${d.asset_code}`,
                    description: d.damage_description || 'Tanpa deskripsi',
                    at: d.reported_at, link: '/damages'
                });
            }
            const [violations] = await pool.execute(
                `SELECT l.id, l.scanned_at, l.reason, a.asset_code
                 FROM asset_logs l LEFT JOIN assets a ON a.id = l.asset_id
                 WHERE l.result = 'ditolak'
                 ORDER BY l.id DESC LIMIT 10`
            );
            for (const v of violations) {
                items.push({
                    id: `alarm-${v.id}`, type: 'alarm',
                    title: `Alarm: ${v.asset_code || 'aset tidak dikenal'} ditolak di gerbang`,
                    description: v.reason || 'Tanpa izin peminjaman aktif',
                    at: v.scanned_at, link: '/alarms'
                });
            }
        }

        items.sort((a, b) => new Date(b.at) - new Date(a.at));
        return res.status(200).json({
            success: true,
            message: 'Notifikasi berhasil diambil',
            data: items.slice(0, 30)
        });
    } catch (error) {
        console.error('Notifications error:', error);
        return res.status(500).json({ success: false, message: 'Gagal mengambil notifikasi' });
    }
}

module.exports = { getNotifications };
