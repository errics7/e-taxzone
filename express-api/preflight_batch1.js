// Batch 1 preflight. READ-ONLY: hanya SELECT / SHOW. Tidak mengubah data atau skema.
// Jalankan dari root project: node preflight_batch1.js > preflight_result.txt
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mysql = require(path.join(process.cwd(), "node_modules/mysql2/promise"));

const Q = {
  "01 versi server": "SELECT VERSION() v",
  "02 sql_mode": "SELECT @@sql_mode m, @@foreign_key_checks fk",
  "03 engine dan collation": "SELECT TABLE_NAME, ENGINE, TABLE_COLLATION, TABLE_ROWS FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND (TABLE_NAME IN ('users','taxpayer','companies','users_detail','djp_authorization','spt_tahunan','student_profiles','company_memberships','SequelizeMeta') OR TABLE_NAME LIKE 'spt\\_%') ORDER BY 1",
  "04 kolom": "SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, COLUMN_KEY, COLLATION_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('users','taxpayer','companies') ORDER BY TABLE_NAME, ORDINAL_POSITION",
  "05 index": "SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('users','taxpayer','companies','SequelizeMeta') ORDER BY 1,2,4",
  "06 foreign key": "SELECT TABLE_NAME, CONSTRAINT_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY 1,2",
  "10 duplikat taxpayer (user_id,type)": "SELECT user_id, taxpayer_type, COUNT(*) n, GROUP_CONCAT(id) ids FROM taxpayer GROUP BY user_id, taxpayer_type HAVING n>1",
  "11 taxpayer user_id/type NULL atau kosong": "SELECT id, user_id, taxpayer_type, registration_type, status_delete FROM taxpayer WHERE user_id IS NULL OR taxpayer_type IS NULL OR taxpayer_type=''",
  "12 taxpayer orphan": "SELECT t.id, t.user_id FROM taxpayer t LEFT JOIN users u ON u.id=t.user_id WHERE t.user_id IS NOT NULL AND u.id IS NULL",
  "13 registration_type": "SELECT registration_type, taxpayer_type, COUNT(*) n FROM taxpayer GROUP BY 1,2",
  "14 companies PIC invalid": "SELECT c.id, c.pic_user_id, c.created_by, c.registration_status FROM companies c LEFT JOIN users u ON u.id=c.pic_user_id WHERE u.id IS NULL",
  "15 companies per PIC": "SELECT pic_user_id, COUNT(*) n, GROUP_CONCAT(id) company_ids FROM companies GROUP BY pic_user_id HAVING n>1",
  "16 taxpayer company dan kandidat mapping": "SELECT t.id taxpayer_id, t.user_id, t.status_delete, COUNT(c.id) candidate_count, GROUP_CONCAT(c.id) company_ids FROM taxpayer t LEFT JOIN companies c ON c.pic_user_id=t.user_id WHERE t.taxpayer_type='company' GROUP BY t.id, t.user_id, t.status_delete",
  "17 companies tanpa taxpayer company": "SELECT c.id, c.pic_user_id FROM companies c LEFT JOIN taxpayer t ON t.user_id=c.pic_user_id AND t.taxpayer_type='company' WHERE t.id IS NULL",
  "18 user PIC dengan identitas notaris": "SELECT c.id company_id, u.id user_id, u.status_active, u.status_delete FROM companies c JOIN users u ON u.id=c.pic_user_id WHERE u.nim=c.notary_nik",
  "19 NIM bentrok setelah normalisasi": "SELECT REPLACE(REPLACE(nim,' ',''),'-','') nim_norm, COUNT(*) n, GROUP_CONCAT(id) ids FROM users WHERE nim IS NOT NULL AND nim<>'' GROUP BY nim_norm HAVING n>1",
  "20 NIM mengandung spasi/strip (jumlah)": "SELECT role, status_delete, COUNT(*) n FROM users WHERE nim LIKE '% %' OR nim LIKE '%-%' GROUP BY 1,2",
  "21 users per role": "SELECT role, status_delete, COUNT(*) n, SUM(nim IS NULL OR nim='') tanpa_nim FROM users GROUP BY 1,2",
  "22 role_permission": "SELECT DISTINCT role_id, role_name FROM role_permission",
  "23 nilai kelas": "SELECT kelas, COUNT(*) n FROM users WHERE role=1 AND status_delete=0 GROUP BY kelas ORDER BY n DESC LIMIT 100",
  "24 spt_header tanpa company": "SELECT h.id, h.company_id FROM spt_header h LEFT JOIN companies c ON c.id=h.company_id WHERE c.id IS NULL",
  "30 SequelizeMeta": "SELECT name, COUNT(*) n FROM SequelizeMeta GROUP BY name ORDER BY name",
};

(async () => {
  const opts = {
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  };
  const ca = path.join(process.cwd(), "../database/isrgrootx1.pem");
  if (process.env.DB_SSL !== "false" && fs.existsSync(ca)) {
    opts.ssl = { ca: fs.readFileSync(ca), rejectUnauthorized: true };
  }
  const db = await mysql.createConnection(opts);
  console.log("database:", process.env.DB_NAME, "| waktu:", new Date().toISOString());
  for (const [label, sql] of Object.entries(Q)) {
    console.log("\n=== " + label + " ===");
    try {
      const [rows] = await db.query(sql);
      console.log(rows.length ? rows.map((r) => JSON.stringify(r)).join("\n") : "(kosong)");
    } catch (e) {
      console.log("ERROR:", e.code, e.message);
    }
  }
  await db.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
