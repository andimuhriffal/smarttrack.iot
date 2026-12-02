const { pool } = require('../config/database');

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

async function findUserById(id) {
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

async function createUser({
    name,
    email,
    password,
    role = 'user'
}) {
    const [result] = await pool.execute(
        `
        INSERT INTO users
            (name, email, password, role)
        VALUES
            (?, ?, ?, ?)
        `,
        [
            name,
            email,
            password,
            role
        ]
    );

    return result.insertId;
}

module.exports = {
    findUserByEmail,
    findUserById,
    createUser
};