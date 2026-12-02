const assetLogModel = require('../models/assetLog.model');

async function getAssetLogs() {
    return await assetLogModel.getAllAssetLogs();
}

async function getAssetLogById(id) {
    return await assetLogModel.getAssetLogById(id);
}

async function createAssetLog(data) {
    return await assetLogModel.createAssetLog(data);
}

module.exports = {
    getAssetLogs,
    getAssetLogById,
    createAssetLog
};