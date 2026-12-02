const userModel = require('../models/user.model');

async function getUsers() {
    return await userModel.getAllUsers();
}

async function getUserById(id) {
    return await userModel.getUserById(id);
}

async function createUser(data) {
    const existingUser = await userModel.findUserByEmail(data.email);

    if (existingUser) {
        throw new Error('Email sudah terdaftar');
    }

    return await userModel.createUser(data);
}

async function updateUser(id, data) {
    const existingUser = await userModel.getUserById(id);

    if (!existingUser) {
        throw new Error('User tidak ditemukan');
    }

    return await userModel.updateUser(id, data);
}

async function deleteUser(id) {
    const existingUser = await userModel.getUserById(id);

    if (!existingUser) {
        throw new Error('User tidak ditemukan');
    }

    return await userModel.deleteUser(id);
}

module.exports = {
    getUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser
};