import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const config = {
  host: process.env.MYSQL_HOST || "localhost",
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER || "root",
  password: process.env.MYSQL_PASSWORD || "root@root",
  database: process.env.MYSQL_DATABASE || "cmsdb",
};

async function initDb() {
  let conn;
  try {
    conn = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      multipleStatements: true,
    });
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${config.database}\``);
    await conn.changeUser({ database: config.database });
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(36) PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        username VARCHAR(100) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        credits INT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT UTC_TIMESTAMP(),
        user_type VARCHAR(20) NOT NULL DEFAULT 'customer',
        UNIQUE KEY uq_users_email (email)
      );
    `);
    await conn.query("ALTER TABLE users DROP COLUMN name").catch(() => {});
    await conn.query("ALTER TABLE users ADD COLUMN avatar_url MEDIUMTEXT NULL").catch(() => {});
    await conn.query("ALTER TABLE users ADD COLUMN user_type VARCHAR(20) NOT NULL DEFAULT 'customer'").catch(() => {});
    await conn.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT UTC_TIMESTAMP(),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_sessions_user_id (user_id),
        INDEX idx_sessions_expires (expires_at)
      );
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS profiles (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        creator_user_id VARCHAR(36) NOT NULL,
        visibility TEXT NOT NULL DEFAULT 'all',
        company_id VARCHAR(36) NULL,
        name VARCHAR(255) NOT NULL,
        image_url TEXT DEFAULT NULL,
        model LONGBLOB NULL,
        active TINYINT(1) NOT NULL DEFAULT 1,
        charge DECIMAL(10,2) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT UTC_TIMESTAMP(),
        expires_at DATETIME NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (creator_user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_user_id (user_id),
        INDEX idx_profiles_creator_user_id (creator_user_id),
        INDEX idx_profiles_visibility (visibility),
        INDEX idx_profiles_company_id (company_id)
      );
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS servers (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        name VARCHAR(255) NOT NULL,
        serial_number VARCHAR(255) NOT NULL,
        licensed TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT UTC_TIMESTAMP(),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_servers_user_id (user_id)
      );
    `);
    await conn.query("ALTER TABLE servers ADD COLUMN license_number TEXT NULL").catch(() => {});
    await conn.query("ALTER TABLE servers MODIFY COLUMN license_number TEXT NULL").catch(() => {});
    await conn.query(`
      CREATE TABLE IF NOT EXISTS apps (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        name VARCHAR(255) NOT NULL,
        serial_number VARCHAR(255) NOT NULL DEFAULT '',
        license_number TEXT NULL,
        licensed TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT UTC_TIMESTAMP(),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_apps_user_id (user_id)
      );
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS server_apps (
        server_id VARCHAR(36) NOT NULL,
        app_id VARCHAR(36) NOT NULL,
        PRIMARY KEY (server_id, app_id),
        FOREIGN KEY (server_id) REFERENCES servers(id) ON DELETE CASCADE,
        FOREIGN KEY (app_id) REFERENCES apps(id) ON DELETE CASCADE,
        INDEX idx_server_apps_app_id (app_id),
        UNIQUE KEY uq_server_apps_app_id (app_id)
      );
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS app_profiles (
        app_id VARCHAR(36) NOT NULL,
        profile_id VARCHAR(36) NOT NULL,
        PRIMARY KEY (app_id, profile_id),
        FOREIGN KEY (app_id) REFERENCES apps(id) ON DELETE CASCADE,
        FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE,
        INDEX idx_app_profiles_profile_id (profile_id),
        UNIQUE KEY uq_app_profiles_profile_id (profile_id)
      );
    `);
    await conn.query("ALTER TABLE profiles DROP INDEX idx_profiles_app_id").catch(() => {});
    await conn.query("ALTER TABLE profiles DROP COLUMN app_id").catch(() => {});
    await conn.query("ALTER TABLE profiles DROP COLUMN server_id").catch(() => {});
    await conn.query("ALTER TABLE apps MODIFY COLUMN license_number TEXT NULL").catch(() => {});
    await conn.query("ALTER TABLE apps DROP INDEX idx_apps_server_id").catch(() => {});
    await conn.query("ALTER TABLE apps DROP COLUMN server_id").catch(() => {});
    await conn.query("ALTER TABLE profiles MODIFY COLUMN image_url MEDIUMTEXT").catch(() => {});
    await conn.query("ALTER TABLE profiles MODIFY COLUMN model LONGBLOB NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD COLUMN creator_user_id VARCHAR(36) NULL").catch(() => {});
    await conn.query("UPDATE profiles SET creator_user_id = user_id WHERE creator_user_id IS NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles MODIFY COLUMN creator_user_id VARCHAR(36) NOT NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD COLUMN visibility VARCHAR(20) NOT NULL DEFAULT 'public'").catch(() => {});
    await conn.query("UPDATE profiles SET visibility = 'public' WHERE visibility IS NULL OR TRIM(visibility) = ''").catch(() => {});
    // Visibility schema: 'all' | JSON array of user IDs
    await conn.query("ALTER TABLE profiles MODIFY COLUMN visibility TEXT NULL").catch(() => {});
    await conn.query("UPDATE profiles SET visibility = 'all' WHERE visibility = 'public' OR visibility IS NULL OR TRIM(visibility) = ''").catch(() => {});
    await conn.query("UPDATE profiles SET visibility = CONCAT('[\"', user_id, '\"]') WHERE visibility = 'private'").catch(() => {});
    await conn.query("ALTER TABLE profiles MODIFY COLUMN visibility TEXT NOT NULL DEFAULT 'all'").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD INDEX idx_profiles_creator_user_id (creator_user_id)").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD INDEX idx_profiles_visibility (visibility)").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD COLUMN company_id VARCHAR(36) NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD INDEX idx_profiles_company_id (company_id)").catch(() => {});
    await conn.query(
      `UPDATE profiles p
       JOIN users u ON u.id = p.user_id
       SET p.company_id = u.company_id
       WHERE p.company_id IS NULL`
    ).catch(() => {});

    // Columns used by app but not in CREATE above (keep in sync with migrate.js)
    await conn.query("ALTER TABLE users ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active'").catch(() => {});
    await conn.query("ALTER TABLE users ADD COLUMN company_id VARCHAR(36) NULL").catch(() => {});
    await conn.query("ALTER TABLE users ADD INDEX idx_users_company_id (company_id)").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD COLUMN expiry_notified_at DATETIME NULL").catch(() => {});

    // Tables created by migrate.js (so fresh DB has them; migrate is no-op for these)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS companies (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        admin_name VARCHAR(255) NOT NULL DEFAULT '',
        admin_email VARCHAR(255) NOT NULL DEFAULT '',
        active TINYINT(1) NOT NULL DEFAULT 0,
        invite_code VARCHAR(6) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_companies_name (name),
        INDEX idx_companies_active (active)
      );
    `).catch(() => {});
    await conn.query(`
      CREATE TABLE IF NOT EXISTS company_requests (
        id VARCHAR(36) PRIMARY KEY,
        company_name VARCHAR(255) NOT NULL,
        admin_name VARCHAR(255) DEFAULT '',
        admin_email VARCHAR(255) DEFAULT '',
        admin_password_hash VARCHAR(255) NULL,
        status VARCHAR(32) DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_company_requests_status (status)
      );
    `).catch(() => {});
    await conn.query(`
      CREATE TABLE IF NOT EXISTS admin_notifications (
        id VARCHAR(36) PRIMARY KEY,
        type VARCHAR(50) NOT NULL DEFAULT 'info',
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        \`read\` TINYINT(1) NOT NULL DEFAULT 0,
        audience VARCHAR(32) NOT NULL DEFAULT 'all',
        company_id VARCHAR(36) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        meta JSON NULL,
        INDEX idx_admin_notifications_read (\`read\`),
        INDEX idx_admin_notifications_created (created_at),
        INDEX idx_admin_notifications_audience (audience),
        INDEX idx_admin_notifications_company_id (company_id)
      );
    `).catch(() => {});
    await conn.query(`
      CREATE TABLE IF NOT EXISTS hosts (
        serial_number VARCHAR(255) PRIMARY KEY,
        status VARCHAR(20) NOT NULL DEFAULT 'online',
        last_seen DATETIME NULL,
        os VARCHAR(100) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_hosts_status (status),
        INDEX idx_hosts_last_seen (last_seen)
      );
    `).catch(() => {});
    await conn.query(`
      CREATE TABLE IF NOT EXISTS host_commands (
        id VARCHAR(36) PRIMARY KEY,
        serial_number VARCHAR(255) NOT NULL,
        type VARCHAR(100) NOT NULL,
        payload JSON NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pending',
        result JSON NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_host_commands_serial (serial_number),
        INDEX idx_host_commands_status (status)
      );
    `).catch(() => {});
    await conn.query(`
      CREATE TABLE IF NOT EXISTS host_api_keys (
        id VARCHAR(36) PRIMARY KEY,
        key_hash VARCHAR(255) NOT NULL,
        label VARCHAR(255) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        revoked_at DATETIME NULL,
        INDEX idx_host_api_keys_revoked (revoked_at)
      );
    `).catch(() => {});
    await conn.query(`
      CREATE TABLE IF NOT EXISTS nowpayments_payments (
        payment_id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        order_id VARCHAR(255) NOT NULL,
        price_amount DECIMAL(10,2) NOT NULL,
        credits_added INT NOT NULL,
        payment_status VARCHAR(32) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_nowpayments_user_id (user_id)
      );
    `).catch(() => {});

    console.log("Database tables ready.");
  } catch (err) {
    console.error("Init DB error:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.end();
  }
}

initDb();
