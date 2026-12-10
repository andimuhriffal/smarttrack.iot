const { pool } = require('../config/database');

const ROOM_SELECT = `r.id, r.asset_code, r.room_code, r.room_name, r.building, r.floor,
    r.location, r.room_type, r.description, r.is_bookable, r.capacity,
    r.facilities, r.status, r.created_at, r.updated_at,
    (SELECT COUNT(*) FROM assets a WHERE a.room_id = r.id OR a.room = r.room_name) AS asset_count`;

async function getAllRooms() {
    const [rows] = await pool.execute(
        `SELECT ${ROOM_SELECT} FROM rooms r ORDER BY r.room_name`
    );
    return rows;
}

async function getRoomById(id) {
    const [rows] = await pool.execute(
        `SELECT ${ROOM_SELECT} FROM rooms r WHERE r.id = ? LIMIT 1`,
        [id]
    );
    return rows[0] || null;
}

async function getRoomAssets(id) {
    const [rows] = await pool.execute(
        `SELECT a.id, a.asset_code, a.asset_name, a.category, a.room, a.status, a.\`condition\`
         FROM assets a JOIN rooms r ON r.id = ?
         WHERE a.room_id = r.id OR a.room = r.room_name
         ORDER BY a.asset_code`,
        [id]
    );
    return rows;
}

async function createRoom(room) {
    const connection = await pool.getConnection();
    let roomId;
    try {
        await connection.beginTransaction();
        const [result] = await connection.execute(
            `INSERT INTO rooms (room_code, room_name, building, floor, location,
                room_type, description, is_bookable, capacity, facilities, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [room.room_code, room.room_name, room.building, room.floor, room.location,
             room.room_type, room.description, room.is_bookable, room.capacity,
             room.facilities, room.status]
        );
        roomId = result.insertId;
        const assetCode = `AST-RNG-${String(roomId).padStart(4, '0')}`;
        await connection.execute(
            'UPDATE rooms SET asset_code = ?, room_code = COALESCE(room_code, ?) WHERE id = ?',
            [assetCode, assetCode, roomId]
        );
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
    return getRoomById(roomId);
}

async function updateRoom(id, room) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [existing] = await connection.execute(
            'SELECT room_name FROM rooms WHERE id = ? FOR UPDATE', [id]
        );
        if (!existing.length) {
            await connection.rollback();
            return null;
        }
        await connection.execute(
            `UPDATE rooms
             SET room_code = ?, room_name = ?, building = ?, floor = ?, location = ?,
                 room_type = ?, description = ?, is_bookable = ?, capacity = ?,
                 facilities = ?, status = ?
             WHERE id = ?`,
            [room.room_code, room.room_name, room.building, room.floor, room.location,
             room.room_type, room.description, room.is_bookable, room.capacity,
             room.facilities, room.status, id]
        );
        // Nama ruangan berubah: lokasi aset di dalamnya ikut diperbarui.
        if (existing[0].room_name !== room.room_name) {
            await connection.execute(
                'UPDATE assets SET room = ? WHERE room_id = ? OR room = ?',
                [room.room_name, id, existing[0].room_name]
            );
        }
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
    return getRoomById(id);
}

async function deleteRoom(id) {
    const [result] = await pool.execute(
        `DELETE FROM rooms WHERE id = ? AND status != 'occupied'
         AND NOT EXISTS (SELECT 1 FROM room_requests WHERE room_id = ?)
         AND NOT EXISTS (
             SELECT 1 FROM assets WHERE assets.room_id = rooms.id OR assets.room = rooms.room_name
         )`,
        [id, id]
    );
    return result.affectedRows > 0;
}

async function getRequests(requesterId = null) {
    const filter = requesterId === null ? '' : 'WHERE rr.requested_by = ?';
    const params = requesterId === null ? [] : [requesterId];
    const [rows] = await pool.execute(
        `SELECT rr.id, rr.room_id, r.room_name, r.location, rr.requested_by,
                u.name AS requester_name, rr.event_name, rr.purpose,
                rr.valid_from, rr.valid_until, rr.status, rr.approved_by,
                approver.name AS approver_name, rr.reject_reason, rr.created_at
         FROM room_requests rr
         JOIN rooms r ON r.id = rr.room_id
         JOIN users u ON u.id = rr.requested_by
         LEFT JOIN users approver ON approver.id = rr.approved_by
         ${filter}
         ORDER BY FIELD(rr.status, 'pending', 'approved', 'rejected', 'completed'),
                  rr.created_at DESC`,
        params
    );
    return rows;
}

function roomError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
}

// Ruangan hanya boleh diajukan bila bookable dan tidak maintenance/
// restricted/occupied. Status dan izin pinjam adalah dua hal berbeda.
function assertBookable(room) {
    if (!room.is_bookable || room.room_type === 'operasional' || room.status === 'restricted') {
        throw roomError('ROOM_NOT_BOOKABLE', 'Ruangan ini tidak dapat dipinjam');
    }
    if (room.status === 'maintenance') {
        throw roomError('ROOM_NOT_AVAILABLE', 'Ruangan sedang dalam perbaikan (maintenance)');
    }
    if (room.status === 'occupied') {
        throw roomError('ROOM_NOT_AVAILABLE', 'Ruangan sedang digunakan');
    }
}

async function assertNoOverlap(connection, roomId, validFrom, validUntil, excludeId = null) {
    const [rows] = await connection.execute(
        `SELECT id FROM room_requests
         WHERE room_id = ? AND status = 'approved'
           AND valid_from < ? AND valid_until > ?
           AND (? IS NULL OR id != ?)
         LIMIT 1`,
        [roomId, validUntil, validFrom, excludeId, excludeId]
    );
    if (rows.length) {
        throw roomError('ROOM_SCHEDULE_CONFLICT', 'Jadwal bertabrakan dengan pemakaian ruangan yang sudah disetujui');
    }
}

async function createRequest({
    room_id, requested_by, event_name, purpose, valid_from, valid_until
}) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [rooms] = await connection.execute(
            'SELECT id, status, is_bookable, room_type FROM rooms WHERE id = ? FOR UPDATE',
            [room_id]
        );
        if (!rooms.length) {
            throw roomError('ROOM_NOT_FOUND', 'Ruangan tidak ditemukan');
        }
        assertBookable(rooms[0]);
        await assertNoOverlap(connection, room_id, valid_from, valid_until);
        const [result] = await connection.execute(
            `INSERT INTO room_requests
                (room_id, requested_by, event_name, purpose, valid_from, valid_until)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [room_id, requested_by, event_name, purpose, valid_from, valid_until]
        );
        await connection.commit();
        return result.insertId;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function decideRequest(id, adminId, decision, rejectReason = null) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [requests] = await connection.execute(
            'SELECT id, room_id, status, valid_from, valid_until FROM room_requests WHERE id = ? FOR UPDATE',
            [id]
        );
        if (!requests.length) {
            throw roomError('ROOM_REQUEST_NOT_FOUND', 'Permintaan ruangan tidak ditemukan');
        }
        if (requests[0].status !== 'pending') {
            throw roomError('ROOM_REQUEST_NOT_PENDING', 'Permintaan ini sudah diproses');
        }
        if (decision === 'approved') {
            const [rooms] = await connection.execute(
                'SELECT status, is_bookable, room_type FROM rooms WHERE id = ? FOR UPDATE',
                [requests[0].room_id]
            );
            assertBookable(rooms[0]);
            await assertNoOverlap(
                connection, requests[0].room_id,
                requests[0].valid_from, requests[0].valid_until, id
            );
            const now = new Date();
            const nextStatus = new Date(requests[0].valid_from) <= now ? 'occupied' : 'reserved';
            await connection.execute(
                'UPDATE rooms SET status = ? WHERE id = ?',
                [nextStatus, requests[0].room_id]
            );
        }
        await connection.execute(
            `UPDATE room_requests
             SET status = ?, approved_by = ?, reject_reason = ?
             WHERE id = ?`,
            [decision, adminId, decision === 'rejected' ? rejectReason : null, id]
        );
        await connection.commit();
        return true;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function completeRequest(id) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [requests] = await connection.execute(
            'SELECT room_id, status FROM room_requests WHERE id = ? FOR UPDATE',
            [id]
        );
        if (!requests.length) {
            throw roomError('ROOM_REQUEST_NOT_FOUND', 'Permintaan ruangan tidak ditemukan');
        }
        if (requests[0].status !== 'approved') {
            throw roomError('ROOM_REQUEST_NOT_APPROVED', 'Hanya permintaan yang disetujui yang dapat diselesaikan');
        }
        await connection.execute(
            "UPDATE room_requests SET status = 'completed' WHERE id = ?",
            [id]
        );
        await connection.execute(
            `UPDATE rooms SET status = 'available'
             WHERE id = ? AND status IN ('occupied', 'reserved')`,
            [requests[0].room_id]
        );
        await connection.commit();
        return true;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = {
    getAllRooms,
    getRoomById,
    getRoomAssets,
    createRoom,
    updateRoom,
    deleteRoom,
    getRequests,
    createRequest,
    decideRequest,
    completeRequest
};
