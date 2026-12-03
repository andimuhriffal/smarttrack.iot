const { pool } = require('../src/config/database');
const { hashPassword } = require('../src/utils/hash');

async function migratePlaintextPasswords() {
    let connection;

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [users] = await connection.query(
            'SELECT id, password FROM users FOR UPDATE'
        );

        let migratedCount = 0;

        for (const user of users) {
            if (/^\$2[aby]\$\d{2}\$/.test(user.password)) {
                continue;
            }

            if (typeof user.password !== 'string' || user.password.length === 0) {
                throw new Error(`User ${user.id} has an empty or invalid password.`);
            }

            await connection.execute(
                'UPDATE users SET password = ? WHERE id = ?',
                [await hashPassword(user.password), user.id]
            );
            migratedCount += 1;
        }

        await connection.commit();
        console.log(`Migrated ${migratedCount} plaintext password(s).`);
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
        await pool.end();
    }
}

migratePlaintextPasswords().catch((error) => {
    console.error('Password migration failed:', error.message);
    process.exitCode = 1;
});
