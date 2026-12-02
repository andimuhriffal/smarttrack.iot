const assetPermissionModel =
    require('../models/assetPermission.model');

async function getAssetPermissions() {
    return await assetPermissionModel.getAllAssetPermissions();
}

async function getAssetPermissionById(id) {
    return await assetPermissionModel.getAssetPermissionById(id);
}

async function createAssetPermission(data) {
    return await assetPermissionModel.createAssetPermission(data);
}

async function updateAssetPermission(id, data) {
    const existingPermission =
        await assetPermissionModel.getAssetPermissionById(id);

    if (!existingPermission) {
        throw new Error('Asset permission tidak ditemukan');
    }

    return await assetPermissionModel.updateAssetPermission(
        id,
        data
    );
}

async function deleteAssetPermission(id) {
    const existingPermission =
        await assetPermissionModel.getAssetPermissionById(id);

    if (!existingPermission) {
        throw new Error('Asset permission tidak ditemukan');
    }

    return await assetPermissionModel.deleteAssetPermission(id);
}

module.exports = {
    getAssetPermissions,
    getAssetPermissionById,
    createAssetPermission,
    updateAssetPermission,
    deleteAssetPermission
};