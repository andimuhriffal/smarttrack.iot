require('dotenv').config();
const { pool } = require('./src/config/database');
(async () => {
  const [before] = await pool.execute("SELECT id, asset_code, rfid_uid FROM assets WHERE rfid_uid LIKE '% %'");
  console.log('SEBELUM: ' + JSON.stringify(before));
  const [res] = await pool.execute("UPDATE assets SET rfid_uid = REPLACE(UPPER(rfid_uid), ' ', '') WHERE rfid_uid LIKE '% %'");
  console.log('UPDATED: ' + res.affectedRows);
  const [after] = await pool.execute('SELECT id, asset_code, rfid_uid FROM assets');
  console.log('SESUDAH: ' + JSON.stringify(after));
  await pool.end();
})().catch((e) => { console.error('ERR ' + e.message); process.exit(1); });
