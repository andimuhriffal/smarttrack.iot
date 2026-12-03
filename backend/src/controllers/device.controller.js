const deviceModel = require('../models/device.model');

async function getDevices(req, res) {
    try {
        const devices = await deviceModel.getAllDevices();

        return res.status(200).json({
            success: true,
            message: 'Data device berhasil diambil',
            data: devices
        });

    } catch (error) {
        console.error('Get devices error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data device'
        });
    }
}

async function getDeviceById(req, res) {
    try {
        const { id } = req.params;

        const device = await deviceModel.getDeviceById(id);

        if (!device) {
            return res.status(404).json({
                success: false,
                message: 'Device tidak ditemukan'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Data device berhasil diambil',
            data: device
        });

    } catch (error) {
        console.error('Get device by id error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data device'
        });
    }
}

async function createDevice(req, res) {
    try {
        const deviceData = req.body;
        if (!deviceData?.device_code || !deviceData?.location) {
            return res.status(400).json({
                success: false,
                message: 'Kode dan lokasi perangkat wajib diisi'
            });
        }

        const created = await deviceModel.createDevice({
            device_code: String(deviceData.device_code).trim(),
            location: String(deviceData.location).trim()
        });

        return res.status(201).json({
            success: true,
            message: 'Device berhasil ditambahkan',
            data: {
                device: created.device,
                api_key: created.apiKey
            }
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Kode perangkat sudah terdaftar'
            });
        }
        console.error('Create device error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal menambahkan device'
        });
    }
}

async function updateDevice(req, res) {
    try {
        const { id } = req.params;
        const deviceData = req.body;

        const existingDevice = await deviceModel.getDeviceById(id);

        if (!existingDevice) {
            return res.status(404).json({
                success: false,
                message: 'Device tidak ditemukan'
            });
        }

        const device = await deviceModel.updateDevice(id, deviceData);

        return res.status(200).json({
            success: true,
            message: 'Device berhasil diperbarui',
            data: device
        });

    } catch (error) {
        console.error('Update device error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal memperbarui device'
        });
    }
}

async function deleteDevice(req, res) {
    try {
        const { id } = req.params;

        const existingDevice = await deviceModel.getDeviceById(id);

        if (!existingDevice) {
            return res.status(404).json({
                success: false,
                message: 'Device tidak ditemukan'
            });
        }

        await deviceModel.deleteDevice(id);

        return res.status(200).json({
            success: true,
            message: 'Device berhasil dihapus'
        });

    } catch (error) {
        console.error('Delete device error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal menghapus device'
        });
    }
}

module.exports = {
    getDevices,
    getDeviceById,
    createDevice,
    updateDevice,
    deleteDevice
};