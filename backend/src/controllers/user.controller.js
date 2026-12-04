const userModel = require('../models/user.model');

async function getUsers(req, res) {
    try {
        const users = await userModel.getAllUsers();

        return res.status(200).json({
            success: true,
            message: 'Data user berhasil diambil',
            data: users
        });

    } catch (error) {
        console.error('Get users error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data user'
        });
    }
}

async function getUserById(req, res) {
    try {
        const { id } = req.params;

        const user = await userModel.getUserById(id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User tidak ditemukan'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Data user berhasil diambil',
            data: user
        });

    } catch (error) {
        console.error('Get user by id error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data user'
        });
    }
}

async function createUser(req, res) {
    try {
        const { name, username, email, password, role } = req.body || {};

        if (!name || !username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Nama, username, dan password wajib diisi'
            });
        }

        const existingUser = await userModel.findUserByUsername(username.trim());

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'Username sudah terdaftar'
            });
        }
        if (email && typeof email === 'string' && email.trim()) {
            const emailTaken = await userModel.findUserByEmail(email.trim());
            if (emailTaken) {
                return res.status(409).json({
                    success: false,
                    message: 'Email sudah terdaftar'
                });
            }
        }

        const user = await userModel.createUser({
            name: name.trim(),
            username: username.trim(),
            email: email && typeof email === 'string' ? email.trim() || null : null,
            password,
            role: role === 'admin' ? 'admin' : 'user'
        });

        return res.status(201).json({
            success: true,
            message: 'User berhasil ditambahkan',
            data: user
        });

    } catch (error) {
        console.error('Create user error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal menambahkan user'
        });
    }
}

async function updateUser(req, res) {
    try {
        const { id } = req.params;
        const { name, username, email, role } = req.body || {};

        const existingUser = await userModel.getUserById(id);

        if (!existingUser) {
            return res.status(404).json({
                success: false,
                message: 'User tidak ditemukan'
            });
        }
        if (username && username.trim() !== existingUser.username) {
            const taken = await userModel.findUserByUsername(username.trim());
            if (taken) {
                return res.status(409).json({
                    success: false,
                    message: 'Username sudah terdaftar'
                });
            }
        }

        const user = await userModel.updateUser(id, {
            name: name || existingUser.name,
            username: username ? username.trim() : existingUser.username,
            email: email !== undefined ? (email || null) : existingUser.email,
            role: role || existingUser.role
        });

        return res.status(200).json({
            success: true,
            message: 'User berhasil diperbarui',
            data: user
        });

    } catch (error) {
        console.error('Update user error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal memperbarui user'
        });
    }
}

async function deleteUser(req, res) {
    try {
        const { id } = req.params;

        const existingUser = await userModel.getUserById(id);

        if (!existingUser) {
            return res.status(404).json({
                success: false,
                message: 'User tidak ditemukan'
            });
        }

        await userModel.deleteUser(id);

        return res.status(200).json({
            success: true,
            message: 'User berhasil dihapus'
        });

    } catch (error) {
        console.error('Delete user error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal menghapus user'
        });
    }
}

module.exports = {
    getUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser
};