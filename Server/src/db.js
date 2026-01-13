import mysql from "mysql2/promise";

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || "localhost",
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER || "root",
  password: process.env.MYSQL_PASSWORD || "root@root",
  database: process.env.MYSQL_DATABASE || "cmsdb",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  connectTimeout: 10000,
});

async function queryWithRetry(sql, params, retries = 1) {
  try {
    const [rows] = await pool.execute(sql, params);
    return rows;
  } catch (err) {
    if (err?.code === "EACCES" || err?.code === "ER_ACCESS_DENIED_ERROR" || err?.code === "ER_DBACCESS_DENIED_ERROR") {
      console.error("[db] Access denied:", err.code, err.message || err);
      console.error("[db] Check MYSQL_USER, MYSQL_PASSWORD and MySQL user permissions (e.g. GRANT on this host).");
    }
    const isConnectionError = err?.code === "ECONNRESET" || err?.code === "PROTOCOL_CONNECTION_LOST" || err?.code === "ETIMEDOUT";
    if (isConnectionError && retries > 0) {
      return queryWithRetry(sql, params, retries - 1);
    }
    throw err;
  }
}

export async function query(sql, params) {
  const rows = await queryWithRetry(sql, params);
  return rows;
}

export async function getConnection() {
  return pool.getConnection();
}

export default pool;
