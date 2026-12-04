const userModel = require('../models/user.model');
const authService = require('../service/auth.service');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

async function register(req, res) {
    try {
        const { name, username, email, password } = req.body || {};

        if (
            typeof name !== 'string' ||
            typeof username !== 'string' ||
            typeof password !== 'string' ||
            !name.trim() ||
            !username.trim() ||
            !password
        ) {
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
            role: 'user'
        });
        const publicUser = {
            ...user,
            role: user.role === 'user' ? 'pemohon' : user.role
        };

        return res.status(201).json({
            success: true,
            message: 'Registrasi berhasil',
            data: publicUser
        });

    } catch (error) {
        console.error('Register error:', error);

        return res.status(500).json({
            success: false,
            message: 'Terjadi kesalahan pada server'
        });
    }
}

async function login(req, res) {
    try {
        const { username, password } = req.body || {};

        if (
            typeof username !== 'string' ||
            typeof password !== 'string' ||
            !username.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: 'Username dan password wajib diisi'
            });
        }

        const user = await authService.login(username.trim(), password);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Username atau password salah'
            });
        }

        const authUser = {
            ...user,
            role: user.role === 'user' ? 'pemohon' : user.role
        };
        const token = jwt.sign(authUser, env.jwt.secret, {
            expiresIn: env.jwt.expiresIn
        });

        return res.status(200).json({
            success: true,
            message: 'Login berhasil',
            token,
            user: authUser
        });

    } catch (error) {
        console.error('Login error:', error);

        return res.status(500).json({
            success: false,
            message: 'Terjadi kesalahan pada server'
        });
    }
}

function getCurrentUser(req, res) {
    const { id, name, username, email, role } = req.user;

    return res.status(200).json({
        success: true,
        data: { id, name, username, email, role: role === 'user' ? 'pemohon' : role }
    });
}

module.exports = {
    register,
    login,
    getCurrentUser
};