const { pool } = require('../config/database');
const { hashPassword } = require('../utils/hash');

async function findUserByEmail(email) {
    const [rows] = await pool.execute(
        `
        SELECT
            id,
            name,
            email,
            password,
            role,
            created_at,
            updated_at
        FROM users
        WHERE email = ?
        LIMIT 1
        `,
        [email]
    );

    return rows[0] || null;
}

async function findUserByUsername(username) {
    const [rows] = await pool.execute(
        `
        SELECT
            id,
            name,
            username,
            email,
            password,
            role,
            created_at,
            updated_at
        FROM users
        WHERE username = ?
        LIMIT 1
        `,
        [username]
    );

    return rows[0] || null;
}

async function getAllUsers() {
    const [rows] = await pool.execute(
        `
        SELECT
            id,
            name,
            username,
            email,
            role,
            created_at,
            updated_at
        FROM users
        ORDER BY id DESC
        `
    );

    return rows;
}

async function getUserById(id) {
    const [rows] = await pool.execute(
        `
        SELECT
            id,
            name,
            username,
            email,
            role,
            created_at,
            updated_at
        FROM users
        WHERE id = ?
        LIMIT 1
        `,
        [id]
    );

    return rows[0] || null;
}

async function createUser({ name, username, email, password, role }) {
    const hashedPassword = await hashPassword(password);

    const [result] = await pool.execute(
        `
        INSERT INTO users
            (name, username, email, password, role)
        VALUES
            (?, ?, ?, ?, ?)
        `,
        [name, username, email || null, hashedPassword, role]
    );

    return getUserById(result.insertId);
}

async function updateUser(id, { name, username, email, role }) {
    await pool.execute(
        `
        UPDATE users
        SET
            name = ?,
            username = ?,
            email = ?,
            role = ?
        WHERE id = ?
        `,
        [name, username, email || null, role, id]
    );

    return getUserById(id);
}

async function deleteUser(id) {
    const [result] = await pool.execute(
        `
        DELETE FROM users
        WHERE id = ?
        `,
        [id]
    );

    return result.affectedRows > 0;
}

module.exports = {
    findUserByEmail,
    findUserByUsername,
    getAllUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser
};