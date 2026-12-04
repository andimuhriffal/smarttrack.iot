const mysql = require('mysql2/promise');
const env = require('./env');

const pool = mysql.createPool({
    host: env.database.host,
    port: env.database.port,
    user: env.database.user,
    password: env.database.password,
    database: env.database.database,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

async function testConnection() {
    const connection = await pool.getConnection();

    try {
        await connection.ping();
        console.log('MySQL connected successfully.');
    } finally {
        connection.release();
    }
}

async function initSchema() {
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            username VARCHAR(50) NOT NULL,
            email VARCHAR(150) NULL UNIQUE,
            password VARCHAR(255) NOT NULL,
            role ENUM('admin', 'user') NOT NULL DEFAULT 'user',
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uk_users_username (username)
        )
    `);
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS assets (
            id INT AUTO_INCREMENT PRIMARY KEY,
            asset_code VARCHAR(50) NOT NULL UNIQUE,
            asset_name VARCHAR(150) NOT NULL,
            category VARCHAR(100) NULL,
            description TEXT NULL,
            rfid_uid VARCHAR(50) NULL UNIQUE,
            \`condition\` VARCHAR(50) NULL,
            status ENUM('tersedia', 'keluar', 'rusak') NOT NULL DEFAULT 'tersedia',
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `);
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS devices (
            id INT AUTO_INCREMENT PRIMARY KEY,
            device_code VARCHAR(100) NOT NULL UNIQUE,
            location VARCHAR(255) NOT NULL,
            device_status VARCHAR(20) NOT NULL DEFAULT 'offline',
            last_seen DATETIME NULL,
            api_key_hash VARCHAR(64) NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `);
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS asset_permissions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            asset_id INT NOT NULL,
            requested_by INT NOT NULL,
            reason TEXT NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'pending',
            valid_from DATETIME NOT NULL,
            valid_until DATETIME NOT NULL,
            approved_by INT NULL,
            reject_reason TEXT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            CONSTRAINT fk_perm_asset FOREIGN KEY (asset_id) REFERENCES assets (id) ON DELETE CASCADE,
            CONSTRAINT fk_perm_requested_by FOREIGN KEY (requested_by) REFERENCES users (id) ON DELETE RESTRICT,
            CONSTRAINT fk_perm_approved_by FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL
        )
    `);
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS asset_logs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            rfid_uid VARCHAR(100) NOT NULL,
            asset_id INT NULL,
            device_id INT NULL,
            event_type VARCHAR(50) NOT NULL DEFAULT 'scan',
            result VARCHAR(30) NOT NULL,
            reason VARCHAR(100) NULL,
            scanned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            handled BOOLEAN NOT NULL DEFAULT FALSE,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_log_asset FOREIGN KEY (asset_id) REFERENCES assets (id) ON DELETE SET NULL,
            CONSTRAINT fk_log_device FOREIGN KEY (device_id) REFERENCES devices (id) ON DELETE RESTRICT
        )
    `);

    const hasColumn = async (table, column) => {
        const [rows] = await pool.execute(
            `SELECT 1 FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
             LIMIT 1`,
            [table, column]
        );
        return rows.length > 0;
    };
    const columnLength = async (table, column) => {
        const [rows] = await pool.execute(
            `SELECT CHARACTER_MAXIMUM_LENGTH AS length
             FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
             LIMIT 1`,
            [table, column]
        );
        return rows[0]?.length || null;
    };

    if (await hasColumn('asset_logs', 'validation_result') &&
        !(await hasColumn('asset_logs', 'result'))) {
        await pool.execute(
            `ALTER TABLE asset_logs
             MODIFY COLUMN validation_result
             ENUM('diizinkan', 'ditolak', 'tak_dikenal', 'tidak dikenal', 'koneksi gagal')
             NOT NULL`
        );
        await pool.execute(
            `UPDATE asset_logs SET validation_result = 'tidak dikenal'
             WHERE validation_result = 'tak_dikenal'`
        );
        await pool.execute(
            `ALTER TABLE asset_logs
             CHANGE COLUMN validation_result result VARCHAR(30) NOT NULL`
        );
    }

    if (await hasColumn('asset_logs', 'event_time') &&
        !(await hasColumn('asset_logs', 'scanned_at'))) {
        await pool.execute(
            `ALTER TABLE asset_logs
             CHANGE COLUMN event_time scanned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`
        );
    } else if (!(await hasColumn('asset_logs', 'scanned_at'))) {
        await pool.execute(
            `ALTER TABLE asset_logs
             ADD COLUMN scanned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`
        );
    }

    if (!(await hasColumn('asset_logs', 'result'))) {
        await pool.execute(
            `ALTER TABLE asset_logs ADD COLUMN result VARCHAR(30) NOT NULL DEFAULT 'tidak dikenal'`
        );
    } else if ((await columnLength('asset_logs', 'result')) < 30) {
        await pool.execute(
            `ALTER TABLE asset_logs MODIFY COLUMN result VARCHAR(30) NOT NULL`
        );
    }
    if (!(await hasColumn('asset_logs', 'reason'))) {
        await pool.execute('ALTER TABLE asset_logs ADD COLUMN reason VARCHAR(100) NULL');
    }
    if (!(await hasColumn('asset_logs', 'handled'))) {
        await pool.execute(
            'ALTER TABLE asset_logs ADD COLUMN handled BOOLEAN NOT NULL DEFAULT FALSE'
        );
    }

    if (await hasColumn('asset_permissions', 'permission_reason') &&
        !(await hasColumn('asset_permissions', 'reason'))) {
        await pool.execute(
            'ALTER TABLE asset_permissions CHANGE COLUMN permission_reason reason TEXT NULL'
        );
    } else if (!(await hasColumn('asset_permissions', 'reason'))) {
        await pool.execute('ALTER TABLE asset_permissions ADD COLUMN reason TEXT NULL');
    }
    if (!(await hasColumn('asset_permissions', 'reject_reason'))) {
        await pool.execute(
            'ALTER TABLE asset_permissions ADD COLUMN reject_reason TEXT NULL'
        );
    }

    // --- Migrasi login username (2026-12-04) ---
    // Login beralih dari email ke username. Email jadi opsional.
    if (!(await hasColumn('users', 'username'))) {
        await pool.execute(
            'ALTER TABLE users ADD COLUMN username VARCHAR(50) NULL AFTER name'
        );
    }
    // Email boleh kosong (user baru dari admin tidak wajib punya email).
    {
        const [col] = await pool.execute(
            `SELECT IS_NULLABLE AS nullable FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'
             AND COLUMN_NAME = 'email' LIMIT 1`
        );
        if (col[0] && col[0].nullable === 'NO') {
            await pool.execute(
                'ALTER TABLE users MODIFY COLUMN email VARCHAR(150) NULL'
            );
        }
    }
    // Isi username dari prefix email (admin@yahoo.com -> admin).
    // Kalau bentrok, tambah id di belakang.
    {
        const [rows] = await pool.execute(
            'SELECT id, email FROM users WHERE username IS NULL'
        );
        if (rows.length > 0) {
            const [takenRows] = await pool.execute(
                'SELECT username FROM users WHERE username IS NOT NULL'
            );
            const taken = new Set(takenRows.map((r) => r.username));
            for (const u of rows) {
                let base = (u.email || '').split('@')[0]
                    .toLowerCase().replace(/[^a-z0-9._-]/g, '');
                if (!base) base = `user${u.id}`;
                let candidate = base;
                if (taken.has(candidate)) candidate = `${base}${u.id}`;
                let n = 1;
                while (taken.has(candidate)) {
                    candidate = `${base}${u.id}_${n}`;
                    n += 1;
                }
                taken.add(candidate);
                await pool.execute(
                    'UPDATE users SET username = ? WHERE id = ?', [candidate, u.id]
                );
            }
        }
    }
    // Username jadi NOT NULL + UNIQUE.
    {
        const [col] = await pool.execute(
            `SELECT IS_NULLABLE AS nullable FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'
             AND COLUMN_NAME = 'username' LIMIT 1`
        );
        if (col[0] && col[0].nullable === 'YES') {
            await pool.execute(
                'ALTER TABLE users MODIFY COLUMN username VARCHAR(50) NOT NULL'
            );
        }
        const [idx] = await pool.execute(
            `SELECT 1 FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'
             AND COLUMN_NAME = 'username' AND NON_UNIQUE = 0 LIMIT 1`
        );
        if (idx.length === 0) {
            await pool.execute(
                'ALTER TABLE users ADD UNIQUE KEY uk_users_username (username)'
            );
        }
    }
}

module.exports = {
    pool,
    testConnection,
    initSchema
};