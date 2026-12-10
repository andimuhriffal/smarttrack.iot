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
            room VARCHAR(100) NULL,
            description TEXT NULL,
            rfid_uid VARCHAR(50) NULL UNIQUE,
            \`condition\` VARCHAR(50) NULL,
            status ENUM('tersedia', 'dipinjam', 'menunggu_verifikasi', 'rusak', 'perbaiki') NOT NULL DEFAULT 'tersedia',
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `);
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS rooms (
            id INT AUTO_INCREMENT PRIMARY KEY,
            asset_code VARCHAR(50) NULL UNIQUE,
            room_name VARCHAR(100) NOT NULL UNIQUE,
            location VARCHAR(255) NULL,
            capacity INT NOT NULL DEFAULT 0,
            facilities TEXT NULL,
            status ENUM('tersedia', 'terpakai') NOT NULL DEFAULT 'tersedia',
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `);
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            migration_key VARCHAR(100) PRIMARY KEY,
            applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS room_requests (
            id INT AUTO_INCREMENT PRIMARY KEY,
            room_id INT NOT NULL,
            requested_by INT NOT NULL,
            event_name VARCHAR(150) NOT NULL,
            purpose TEXT NOT NULL,
            valid_from DATETIME NOT NULL,
            valid_until DATETIME NOT NULL,
            status ENUM('pending', 'approved', 'rejected', 'completed') NOT NULL DEFAULT 'pending',
            approved_by INT NULL,
            reject_reason TEXT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            CONSTRAINT fk_room_request_room FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE RESTRICT,
            CONSTRAINT fk_room_request_user FOREIGN KEY (requested_by) REFERENCES users (id) ON DELETE RESTRICT,
            CONSTRAINT fk_room_request_approver FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL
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
    if (!(await hasColumn('rooms', 'asset_code'))) {
        await pool.execute(
            'ALTER TABLE rooms ADD COLUMN asset_code VARCHAR(50) NULL AFTER id'
        );
    }
    // Tabel rooms versi lama memakai kolom name/description;
    // sesuaikan ke skema room_name + detail ruangan.
    if ((await hasColumn('rooms', 'name')) && !(await hasColumn('rooms', 'room_name'))) {
        await pool.execute(
            'ALTER TABLE rooms CHANGE COLUMN name room_name VARCHAR(100) NOT NULL'
        );
    }
    const roomColumns = {
        location: 'VARCHAR(255) NULL',
        capacity: 'INT NOT NULL DEFAULT 0',
        facilities: 'TEXT NULL',
        status: "ENUM('tersedia', 'terpakai') NOT NULL DEFAULT 'tersedia'"
    };
    for (const [column, definition] of Object.entries(roomColumns)) {
        if (!(await hasColumn('rooms', column))) {
            await pool.execute(
                `ALTER TABLE rooms ADD COLUMN ${column} ${definition}`
            );
        }
    }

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

    // --- Migrasi status aset realtime (2026-12-07) ---
    // Status: tersedia, dipinjam, menunggu_verifikasi, rusak, Perbaikan.
    // Nilai lama 'keluar' dimigrasi ke 'dipinjam'. Data lama tidak dihapus.
    {
        const [col] = await pool.execute(
            `SELECT COLUMN_TYPE AS type FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assets'
             AND COLUMN_NAME = 'status' LIMIT 1`
        );
        const type = col[0]?.type || '';
        if (!type.includes('dipinjam')) {
            await pool.execute(
                `ALTER TABLE assets MODIFY COLUMN status
                 ENUM('tersedia','keluar','dipinjam','menunggu_verifikasi','rusak','perbaiki')
                 NOT NULL DEFAULT 'tersedia'`
            );
            await pool.execute(
                "UPDATE assets SET status = 'dipinjam' WHERE status = 'keluar'"
            );
            await pool.execute(
                `ALTER TABLE assets MODIFY COLUMN status
                 ENUM('tersedia','dipinjam','menunggu_verifikasi','rusak','perbaiki')
                 NOT NULL DEFAULT 'tersedia'`
            );
        }
    }
    // Kolom siklus pinjam-kembali pada asset_permissions.
    {
        const permissionColumns = {
            borrowed_at: 'DATETIME NULL',
            condition_before: 'VARCHAR(50) NULL',
            returned_at: 'DATETIME NULL',
            return_condition: 'VARCHAR(20) NULL',
            damage_description: 'TEXT NULL',
            verified_by: 'INT NULL',
            verified_at: 'DATETIME NULL',
            verification_note: 'TEXT NULL'
        };
        for (const [column, definition] of Object.entries(permissionColumns)) {
            if (!(await hasColumn('asset_permissions', column))) {
                await pool.execute(
                    `ALTER TABLE asset_permissions ADD COLUMN ${column} ${definition}`
                );
            }
        }
    }
    // Ruangan kantor tempat aset berada.
    if (!(await hasColumn('assets', 'room'))) {
        await pool.execute(
            'ALTER TABLE assets ADD COLUMN room VARCHAR(100) NULL AFTER category'
        );
    }
    const [roomSeedMigration] = await pool.execute(
        'SELECT migration_key FROM schema_migrations WHERE migration_key = ? LIMIT 1',
        ['seed_default_rooms_v1']
    );
    if (roomSeedMigration.length === 0) {
        const defaultRooms = [
            'Ruang Direksi',
            'Ruang Manajer',
            'Ruang Kerja Staff',
            'Ruang IT',
            'Ruang Server',
            'Ruang Rapat',
            'Ruang HRD',
            'Ruang Keuangan',
            'Ruang Administrasi',
            'Ruang Tamu',
            'Ruang Arsip',
            'Ruang Pelatihan',
            'Gudang'
        ];
        for (const roomName of defaultRooms) {
            await pool.execute(
                'INSERT IGNORE INTO rooms (room_name) VALUES (?)',
                [roomName]
            );
        }
        await pool.execute(
            'INSERT INTO schema_migrations (migration_key) VALUES (?)',
            ['seed_default_rooms_v1']
        );
    }
    await pool.execute(`
        INSERT IGNORE INTO rooms (room_name)
        SELECT DISTINCT TRIM(room)
        FROM assets
        WHERE room IS NOT NULL AND TRIM(room) <> ''
    `);
    {
        const [roomsWithoutCode] = await pool.execute(
            "SELECT id FROM rooms WHERE asset_code IS NULL OR asset_code = ''"
        );
        for (const room of roomsWithoutCode) {
            const assetCode = `AST-RNG-${String(room.id).padStart(4, '0')}`;
            await pool.execute(
                'UPDATE rooms SET asset_code = ? WHERE id = ?',
                [assetCode, room.id]
            );
        }
        const [assetCodeIndex] = await pool.execute(
            `SELECT 1 FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rooms'
             AND COLUMN_NAME = 'asset_code' AND NON_UNIQUE = 0 LIMIT 1`
        );
        if (assetCodeIndex.length === 0) {
            await pool.execute(
                'ALTER TABLE rooms ADD UNIQUE KEY uk_rooms_asset_code (asset_code)'
            );
        }
    }
    // Modul Manajemen Ruangan: kategori, izin pinjam, gedung/lantai,
    // status lima nilai, dan relasi aset -> ruangan.
    const roomExtraColumns = {
        room_code: 'VARCHAR(50) NULL',
        building: 'VARCHAR(100) NULL',
        floor: 'VARCHAR(50) NULL',
        room_type: "ENUM('operasional', 'bersama', 'fleksibel') NOT NULL DEFAULT 'bersama'",
        description: 'TEXT NULL',
        is_bookable: 'TINYINT(1) NOT NULL DEFAULT 1'
    };
    for (const [column, definition] of Object.entries(roomExtraColumns)) {
        if (!(await hasColumn('rooms', column))) {
            await pool.execute(`ALTER TABLE rooms ADD COLUMN ${column} ${definition}`);
        }
    }
    await pool.execute(
        'UPDATE rooms SET room_code = asset_code WHERE room_code IS NULL OR room_code = \'\''
    );
    // Status ruangan: tersedia/terpakai -> available/occupied/reserved/
    // maintenance/restricted. Perluas ENUM, konversi, lalu persempit.
    await pool.execute(
        `ALTER TABLE rooms MODIFY COLUMN status
         ENUM('tersedia','terpakai','available','occupied','reserved','maintenance','restricted')
         NOT NULL DEFAULT 'available'`
    );
    await pool.execute("UPDATE rooms SET status = 'available' WHERE status = 'tersedia'");
    await pool.execute("UPDATE rooms SET status = 'occupied' WHERE status = 'terpakai'");
    await pool.execute(
        `ALTER TABLE rooms MODIFY COLUMN status
         ENUM('available','occupied','reserved','maintenance','restricted')
         NOT NULL DEFAULT 'available'`
    );
    const [classifyMigration] = await pool.execute(
        'SELECT migration_key FROM schema_migrations WHERE migration_key = ? LIMIT 1',
        ['classify_rooms_v1']
    );
    if (classifyMigration.length === 0) {
        // Ruangan operasional tetap: tidak dapat dipinjam (restricted).
        await pool.execute(
            `UPDATE rooms
             SET room_type = 'operasional', is_bookable = 0,
                 status = IF(status = 'occupied', 'occupied', 'restricted')
             WHERE room_name IN ('Ruang Direksi','Ruang Manajer','Ruang Kerja Staff',
                 'Ruang IT','Ruang Server','Ruang HRD','Ruang Keuangan',
                 'Ruang Administrasi','Gudang')`
        );
        await pool.execute(
            "INSERT INTO schema_migrations (migration_key) VALUES ('classify_rooms_v1')"
        );
    }
    if (!(await hasColumn('assets', 'room_id'))) {
        await pool.execute('ALTER TABLE assets ADD COLUMN room_id INT NULL');
    }
    await pool.execute(
        `UPDATE assets a JOIN rooms r ON r.room_name = a.room
         SET a.room_id = r.id WHERE a.room_id IS NULL AND a.room IS NOT NULL`
    );
    const [roomFk] = await pool.execute(
        `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assets'
           AND CONSTRAINT_NAME = 'fk_assets_room' LIMIT 1`
    );
    if (roomFk.length === 0) {
        await pool.execute(
            `ALTER TABLE assets ADD CONSTRAINT fk_assets_room
             FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE SET NULL`
        );
    }
    // UID lama bisa tersimpan berformat "FB:94:03:54" (isian Scan
    // Kartu) sedangkan firmware mengirim "FB940354"; rapikan supaya
    // scan dikenali. Idempoten, aman dijalankan tiap startup.
    await pool.execute(
        `UPDATE assets
         SET rfid_uid = REPLACE(REPLACE(rfid_uid, ':', ''), ' ', '')
         WHERE rfid_uid LIKE '%:%' OR rfid_uid LIKE '% %'`
    );
    // Jalur USB Bridge: event menunggu sinkronisasi + idempotensi event_id.
    if (!(await hasColumn('devices', 'sync_pending'))) {
        await pool.execute(
            'ALTER TABLE devices ADD COLUMN sync_pending INT NOT NULL DEFAULT 0'
        );
    }
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS device_events (
            id INT AUTO_INCREMENT PRIMARY KEY,
            event_id VARCHAR(64) NOT NULL UNIQUE,
            device_id INT NOT NULL,
            rfid_uid VARCHAR(64) NOT NULL,
            result VARCHAR(30) NOT NULL,
            action_led VARCHAR(10) NOT NULL DEFAULT 'off',
            action_buzzer VARCHAR(10) NOT NULL DEFAULT 'off',
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_device_event_device FOREIGN KEY (device_id) REFERENCES devices (id) ON DELETE CASCADE
        )
    `);
    // Riwayat kerusakan: mencatat peminjam terkait, tanggung jawab dari
    // hasil pemeriksaan admin (bukan otomatis dari peminjam terakhir).
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS asset_damages (
            id INT AUTO_INCREMENT PRIMARY KEY,
            asset_id INT NOT NULL,
            permission_id INT NULL,
            reported_by INT NULL,
            condition_before VARCHAR(50) NULL,
            condition_after VARCHAR(50) NULL,
            damage_description TEXT NULL,
            reported_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            inspection_result TEXT NULL,
            inspected_by INT NULL,
            inspected_at DATETIME NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'dilaporkan',
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            CONSTRAINT fk_damage_asset FOREIGN KEY (asset_id) REFERENCES assets (id) ON DELETE CASCADE,
            CONSTRAINT fk_damage_permission FOREIGN KEY (permission_id) REFERENCES asset_permissions (id) ON DELETE SET NULL,
            CONSTRAINT fk_damage_reported_by FOREIGN KEY (reported_by) REFERENCES users (id) ON DELETE SET NULL,
            CONSTRAINT fk_damage_inspected_by FOREIGN KEY (inspected_by) REFERENCES users (id) ON DELETE SET NULL
        )
    `);
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS asset_maintenances (
            id INT AUTO_INCREMENT PRIMARY KEY,
            asset_id INT NOT NULL,
            damage_id INT NULL,
            technician VARCHAR(100) NULL,
            action_description TEXT NULL,
            started_at DATETIME NULL,
            finished_at DATETIME NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'berlangsung',
            approved_by INT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            CONSTRAINT fk_maint_asset FOREIGN KEY (asset_id) REFERENCES assets (id) ON DELETE CASCADE,
            CONSTRAINT fk_maint_damage FOREIGN KEY (damage_id) REFERENCES asset_damages (id) ON DELETE SET NULL,
            CONSTRAINT fk_maint_approved_by FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL
        )
    `);
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS asset_status_history (
            id INT AUTO_INCREMENT PRIMARY KEY,
            asset_id INT NOT NULL,
            from_status VARCHAR(30) NULL,
            to_status VARCHAR(30) NOT NULL,
            changed_by INT NULL,
            reason VARCHAR(255) NULL,
            reference_type VARCHAR(30) NULL,
            reference_id INT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_history_asset FOREIGN KEY (asset_id) REFERENCES assets (id) ON DELETE CASCADE,
            CONSTRAINT fk_history_changed_by FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE SET NULL
        )
    `);
}

module.exports = {
    pool,
    testConnection,
    initSchema
};