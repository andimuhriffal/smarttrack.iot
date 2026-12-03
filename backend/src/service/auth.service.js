const userModel = require('../models/user.model');
const { comparePassword } = require('../utils/hash');

async function login(email, password) {
    const user = await userModel.findUserByEmail(email);

    if (!user || !(await comparePassword(password, user.password))) {
        return null;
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