const deviceModel = require('../models/device.model');

async function getDevices() {
    return await deviceModel.getAllDevices();
}

async function getDeviceById(id) {
    return await deviceModel.getDeviceById(id);
}

async function createDevice(data) {
    return await deviceModel.createDevice(data);
}

async function updateDevice(id, data) {
    const existingDevice = await deviceModel.getDeviceById(id);

    if (!existingDevice) {
        throw new Error('Device tidak ditemukan');
    }

    return await deviceModel.updateDevice(id, data);
}

async function deleteDevice(id) {
    const existingDevice = await deviceModel.getDeviceById(id);

    if (!existingDevice) {
        throw new Error('Device tidak ditemukan');
    }

    return await deviceModel.deleteDevice(id);
}

module.exports = {
    getDevices,
    getDeviceById,
    createDevice,
    updateDevice,
    deleteDevice
};