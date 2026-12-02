const assetModel = require('../models/asset.model');

async function getAssets() {
    return await assetModel.getAllAssets();
}

async function getAssetById(id) {
    return await assetModel.getAssetById(id);
}

async function createAsset(data) {
    return await assetModel.createAsset(data);
}

async function updateAsset(id, data) {
    const existingAsset = await assetModel.getAssetById(id);

    if (!existingAsset) {
        throw new Error('Asset tidak ditemukan');
    }

    return await assetModel.updateAsset(id, data);
}

async function deleteAsset(id) {
    const existingAsset = await assetModel.getAssetById(id);

    if (!existingAsset) {
        throw new Error('Asset tidak ditemukan');
    }

    return await assetModel.deleteAsset(id);
}

module.exports = {
    getAssets,
    getAssetById,
    createAsset,
    updateAsset,
    deleteAsset
};