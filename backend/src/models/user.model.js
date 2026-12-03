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

async function getAllUsers() {
    const [rows] = await pool.execute(
        `
        SELECT
            id,
            name,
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

async function createUser({ name, email, password, role }) {
    const hashedPassword = await hashPassword(password);

    const [result] = await pool.execute(
        `
        INSERT INTO users
            (name, email, password, role)
        VALUES
            (?, ?, ?, ?)
        `,
        [name, email, hashedPassword, role]
    );

    return getUserById(result.insertId);
}

async function updateUser(id, { name, email, role }) {
    await pool.execute(
        `
        UPDATE users
        SET
            name = ?,
            email = ?,
            role = ?
        WHERE id = ?
        `,
        [name, email, role, id]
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
    getAllUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser
};