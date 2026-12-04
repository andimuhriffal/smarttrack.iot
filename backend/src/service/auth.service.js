const userModel = require('../models/user.model');
const { comparePassword } = require('../utils/hash');

async function login(username, password) {
    const user = await userModel.findUserByUsername(username);

    if (!user || !(await comparePassword(password, user.password))) {
        return null;
    }

    return {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role
    };
}

module.exports = {
    login
};