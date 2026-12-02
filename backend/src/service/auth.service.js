const userModel = require('../models/user.model');

async function login(email, password) {
    const user = await userModel.findUserByEmail(email);

    if (!user) {
        throw new Error('Email atau password salah');
    }

    if (password !== user.password) {
        throw new Error('Email atau password salah');
    }

    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    };
}

module.exports = {
    login
};