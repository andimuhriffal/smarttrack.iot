const { pool } = require('../config/database');

async function getAllRooms() {
    const [rows] = await pool.execute(
        `SELECT id, asset_code, room_name, location, capacity, facilities, status, created_at, updated_at
         FROM rooms ORDER BY room_name`
    );
    return rows;
}

async function getRoomById(id) {
    const [rows] = await pool.execute(
        `SELECT id, asset_code, room_name, location, capacity, facilities, status
         FROM rooms WHERE id = ? LIMIT 1`,
        [id]
    );
    return rows[0] || null;
}

async function createRoom({ room_name, location, capacity, facilities }) {
    const connection = await pool.getConnection();
    let roomId;
    try {
        await connection.beginTransaction();
        const [result] = await connection.execute(
            `INSERT INTO rooms (room_name, location, capacity, facilities)
             VALUES (?, ?, ?, ?)`,
            [room_name, location, capacity, facilities]
        );
        roomId = result.insertId;
        const assetCode = `AST-RNG-${String(roomId).padStart(4, '0')}`;
        await connection.execute(
            'UPDATE rooms SET asset_code = ? WHERE id = ?',
            [assetCode, roomId]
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

async function updateRoom(id, { room_name, location, capacity, facilities }) {
    await pool.execute(
        `UPDATE rooms
         SET room_name = ?, location = ?, capacity = ?, facilities = ?
         WHERE id = ?`,
        [room_name, location, capacity, facilities, id]
    );
    return getRoomById(id);
}

async function deleteRoom(id) {
    const [result] = await pool.execute(
        `DELETE FROM rooms WHERE id = ? AND status = 'tersedia'
         AND NOT EXISTS (SELECT 1 FROM room_requests WHERE room_id = ?)
         AND NOT EXISTS (
             SELECT 1 FROM assets WHERE assets.room = rooms.room_name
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

async function createRequest({
    room_id, requested_by, event_name, purpose, valid_from, valid_until
}) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [rooms] = await connection.execute(
            'SELECT id, status FROM rooms WHERE id = ? FOR UPDATE',
            [room_id]
        );
        if (!rooms.length) {
            const error = new Error('Ruangan tidak ditemukan');
            error.code = 'ROOM_NOT_FOUND';
            throw error;
        }
        if (rooms[0].status !== 'tersedia') {
            const error = new Error('Ruangan sedang terpakai');
            error.code = 'ROOM_NOT_AVAILABLE';
            throw error;
        }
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
            'SELECT id, room_id, status FROM room_requests WHERE id = ? FOR UPDATE',
            [id]
        );
        if (!requests.length) {
            const error = new Error('Permintaan ruangan tidak ditemukan');
            error.code = 'ROOM_REQUEST_NOT_FOUND';
            throw error;
        }
        if (requests[0].status !== 'pending') {
            const error = new Error('Permintaan ini sudah diproses');
            error.code = 'ROOM_REQUEST_NOT_PENDING';
            throw error;
        }
        if (decision === 'approved') {
            const [rooms] = await connection.execute(
                'SELECT status FROM rooms WHERE id = ? FOR UPDATE',
                [requests[0].room_id]
            );
            if (rooms[0]?.status !== 'tersedia') {
                const error = new Error('Ruangan sudah terpakai oleh permintaan lain');
                error.code = 'ROOM_NOT_AVAILABLE';
                throw error;
            }
            await connection.execute(
                "UPDATE rooms SET status = 'terpakai' WHERE id = ?",
                [requests[0].room_id]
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
            const error = new Error('Permintaan ruangan tidak ditemukan');
            error.code = 'ROOM_REQUEST_NOT_FOUND';
            throw error;
        }
        if (requests[0].status !== 'approved') {
            const error = new Error('Hanya permintaan yang disetujui yang dapat diselesaikan');
            error.code = 'ROOM_REQUEST_NOT_APPROVED';
            throw error;
        }
        await connection.execute(
            "UPDATE room_requests SET status = 'completed' WHERE id = ?",
            [id]
        );
        await connection.execute(
            "UPDATE rooms SET status = 'tersedia' WHERE id = ?",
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
    createRoom,
    updateRoom,
    deleteRoom,
    getRequests,
    createRequest,
    decideRequest,
    completeRequest
};
