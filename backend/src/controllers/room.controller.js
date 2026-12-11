const roomModel = require('../models/room.model');
const { pool } = require('../config/database');

const ROOM_TYPES = ['operasional', 'bersama'];
const ROOM_STATUSES = ['available', 'occupied', 'reserved', 'maintenance', 'restricted'];

function roomPayload(body) {
    const roomType = ROOM_TYPES.includes(body.room_type) ? body.room_type : 'bersama';
    // Ruangan operasional tetap tidak pernah dapat dipinjam.
    const isBookable = roomType === 'operasional'
        ? 0
        : (body.is_bookable === undefined ? 1 : (body.is_bookable ? 1 : 0));
    return {
        room_code: String(body.room_code || '').trim() || null,
        room_name: String(body.room_name || '').trim(),
        building: String(body.building || '').trim() || null,
        floor: String(body.floor || '').trim() || null,
        location: String(body.location || '').trim() || null,
        room_type: roomType,
        description: String(body.description || '').trim() || null,
        is_bookable: isBookable,
        capacity: Number(body.capacity),
        facilities: String(body.facilities || '').trim() || null,
        status: ROOM_STATUSES.includes(body.status) ? body.status : 'available'
    };
}

function validRoom(room) {
    return room.room_name && Number.isInteger(room.capacity) && room.capacity >= 0;
}

async function getRooms(req, res) {
    try {
        const rooms = await roomModel.getAllRooms();
        return res.status(200).json({ success: true, data: rooms });
    } catch (error) {
        console.error('Get rooms error:', error);
        return res.status(500).json({ success: false, message: 'Gagal mengambil data ruangan' });
    }
}

async function getRoomDetail(req, res) {
    try {
        const room = await roomModel.getRoomById(req.params.id);
        if (!room) {
            return res.status(404).json({ success: false, message: 'Ruangan tidak ditemukan' });
        }
        const assets = await roomModel.getRoomAssets(req.params.id);
        return res.status(200).json({ success: true, data: { ...room, assets } });
    } catch (error) {
        console.error('Get room detail error:', error);
        return res.status(500).json({ success: false, message: 'Gagal mengambil detail ruangan' });
    }
}

async function createRoom(req, res) {
    const room = roomPayload(req.body);
    if (!validRoom(room)) {
        return res.status(400).json({
            success: false,
            message: 'Nama ruangan wajib diisi dan kapasitas harus berupa angka nol atau lebih'
        });
    }
    try {
        const created = await roomModel.createRoom(room);
        return res.status(201).json({ success: true, data: created });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ success: false, message: 'Nama atau kode ruangan sudah terdaftar' });
        }
        console.error('Create room error:', error);
        return res.status(500).json({ success: false, message: 'Gagal menambahkan ruangan' });
    }
}

async function updateRoom(req, res) {
    const room = roomPayload(req.body);
    if (!validRoom(room)) {
        return res.status(400).json({
            success: false,
            message: 'Nama ruangan wajib diisi dan kapasitas harus berupa angka nol atau lebih'
        });
    }
    try {
        const existing = await roomModel.getRoomById(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Ruangan tidak ditemukan' });
        }
        const updated = await roomModel.updateRoom(req.params.id, room);
        return res.status(200).json({ success: true, data: updated });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ success: false, message: 'Nama atau kode ruangan sudah terdaftar' });
        }
        console.error('Update room error:', error);
        return res.status(500).json({ success: false, message: 'Gagal memperbarui ruangan' });
    }
}

async function deleteRoom(req, res) {
    try {
        const deleted = await roomModel.deleteRoom(req.params.id);
        if (!deleted) {
            return res.status(409).json({
                success: false,
                message: 'Ruangan tidak ditemukan, sedang terpakai, memiliki riwayat permintaan, atau masih digunakan sebagai lokasi aset'
            });
        }
        return res.status(200).json({ success: true, message: 'Ruangan berhasil dihapus' });
    } catch (error) {
        console.error('Delete room error:', error);
        return res.status(500).json({ success: false, message: 'Gagal menghapus ruangan' });
    }
}

async function getRequests(req, res) {
    try {
        const requesterId = req.user.role === 'admin' ? null : req.user.id;
        const requests = await roomModel.getRequests(requesterId);
        return res.status(200).json({ success: true, data: requests });
    } catch (error) {
        console.error('Get room requests error:', error);
        return res.status(500).json({ success: false, message: 'Gagal mengambil permintaan ruangan' });
    }
}

async function createRequest(req, res) {
    const { room_id, event_name, purpose, valid_from, valid_until } = req.body;
    if (!room_id || !String(event_name || '').trim() ||
        !String(purpose || '').trim() || !valid_from || !valid_until) {
        return res.status(400).json({
            success: false,
            message: 'Ruangan, nama kegiatan, keperluan, dan jadwal wajib diisi'
        });
    }
    if (Number.isNaN(Date.parse(valid_from)) || Number.isNaN(Date.parse(valid_until)) ||
        new Date(valid_until) <= new Date(valid_from)) {
        return res.status(400).json({
            success: false,
            message: 'Tanggal selesai harus setelah tanggal mulai'
        });
    }
    try {
        const id = await roomModel.createRequest({
            room_id,
            requested_by: req.user.id,
            event_name: String(event_name).trim(),
            purpose: String(purpose).trim(),
            valid_from,
            valid_until
        });
        return res.status(201).json({ success: true, data: { id } });
    } catch (error) {
        if (error.code === 'ROOM_NOT_FOUND') {
            return res.status(404).json({ success: false, message: error.message });
        }
        if (['ROOM_NOT_AVAILABLE', 'ROOM_NOT_BOOKABLE', 'ROOM_SCHEDULE_CONFLICT'].includes(error.code)) {
            return res.status(409).json({ success: false, message: error.message });
        }
        console.error('Create room request error:', error);
        return res.status(500).json({ success: false, message: 'Gagal mengajukan ruangan' });
    }
}

async function decideRequest(req, res) {
    const decision = req.params.decision;
    if (decision !== 'approve' && decision !== 'reject') {
        return res.status(404).json({ success: false, message: 'Aksi tidak ditemukan' });
    }
    const rejectReason = String(req.body?.reason || '').trim();
    if (decision === 'reject' && !rejectReason) {
        return res.status(400).json({ success: false, message: 'Alasan penolakan wajib diisi' });
    }
    try {
        await roomModel.decideRequest(
            req.params.id,
            req.user.id,
            decision === 'approve' ? 'approved' : 'rejected',
            rejectReason || null
        );
        return res.status(200).json({ success: true, message: 'Permintaan berhasil diproses' });
    } catch (error) {
        if (['ROOM_REQUEST_NOT_FOUND', 'ROOM_REQUEST_NOT_PENDING', 'ROOM_NOT_AVAILABLE', 'ROOM_NOT_BOOKABLE', 'ROOM_SCHEDULE_CONFLICT'].includes(error.code)) {
            const status = error.code === 'ROOM_REQUEST_NOT_FOUND' ? 404 : 409;
            return res.status(status).json({ success: false, message: error.message });
        }
        console.error('Decide room request error:', error);
        return res.status(500).json({ success: false, message: 'Gagal memproses permintaan ruangan' });
    }
}

async function completeRequest(req, res) {
    try {
        await roomModel.completeRequest(req.params.id);
        return res.status(200).json({ success: true, message: 'Pemakaian ruangan selesai' });
    } catch (error) {
        if (['ROOM_REQUEST_NOT_FOUND', 'ROOM_REQUEST_NOT_APPROVED'].includes(error.code)) {
            const status = error.code === 'ROOM_REQUEST_NOT_FOUND' ? 404 : 409;
            return res.status(status).json({ success: false, message: error.message });
        }
        console.error('Complete room request error:', error);
        return res.status(500).json({ success: false, message: 'Gagal menyelesaikan pemakaian ruangan' });
    }
}


async function clearAllRequests(req, res) {
    try {
        const [result] = await pool.execute('DELETE FROM room_requests');
        return res.status(200).json({
            success: true,
            message: 'Permintaan ruangan berhasil dibersihkan',
            data: { deleted: result.affectedRows }
        });
    } catch (error) {
        console.error('Clear room requests error:', error);
        return res.status(500).json({ success: false, message: 'Gagal membersihkan permintaan ruangan' });
    }
}

module.exports = {
    getRooms,
    getRoomDetail,
    createRoom,
    updateRoom,
    deleteRoom,
    getRequests,
    createRequest,
    decideRequest,
    completeRequest,
    clearAllRequests
};
