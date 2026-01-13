import pool from "./db.js";

/**
 * Run schema migrations so the app works without a separate initDb run.
 * Deploy: migrations run automatically on server start (index.js).
 * To run standalone: npm run migrate (or node src/runMigrate.js).
 * All steps are idempotent (CREATE IF NOT EXISTS / ALTER ... .catch(() => {})).
 */
export async function migrate() {
  const conn = await pool.getConnection();
  try {
    async function hasColumn(table, column) {
      const [rows] = await conn.query("SHOW COLUMNS FROM ?? LIKE ?", [table, column]).catch(() => [[]]);
      return Array.isArray(rows) && rows.length > 0;
    }

    await conn.query("ALTER TABLE users DROP COLUMN name").catch(() => {});
    await conn.query("ALTER TABLE users ADD COLUMN avatar_url MEDIUMTEXT NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles MODIFY COLUMN image_url MEDIUMTEXT").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD COLUMN expires_at DATETIME NULL").catch(() => {});
    await conn.query("UPDATE profiles SET expires_at = DATE_ADD(created_at, INTERVAL 1 MONTH) WHERE expires_at IS NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD COLUMN creator_user_id VARCHAR(36) NULL").catch(() => {});
    await conn.query("UPDATE profiles SET creator_user_id = user_id WHERE creator_user_id IS NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles MODIFY COLUMN creator_user_id VARCHAR(36) NOT NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD COLUMN visibility VARCHAR(20) NOT NULL DEFAULT 'public'").catch(() => {});
    await conn.query("UPDATE profiles SET visibility = 'public' WHERE visibility IS NULL OR TRIM(visibility) = ''").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD INDEX idx_profiles_creator_user_id (creator_user_id)").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD INDEX idx_profiles_visibility (visibility)").catch(() => {});
    // Visibility: 'all' | JSON array of user IDs
    await conn.query("ALTER TABLE profiles MODIFY COLUMN visibility TEXT NULL").catch(() => {});
    await conn.query("UPDATE profiles SET visibility = 'all' WHERE visibility = 'public' OR visibility IS NULL OR TRIM(visibility) = ''").catch(() => {});
    await conn.query("UPDATE profiles SET visibility = CONCAT('[\"', user_id, '\"]') WHERE visibility = 'private'").catch(() => {});
    await conn.query("ALTER TABLE profiles MODIFY COLUMN visibility TEXT NOT NULL DEFAULT 'all'").catch(() => {});
    await conn.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_sessions_user_id (user_id),
        INDEX idx_sessions_expires (expires_at)
      );
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS servers (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        name VARCHAR(255) NOT NULL,
        serial_number VARCHAR(255) NOT NULL,
        licensed TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_servers_user_id (user_id)
      );
    `).catch(() => {});
    await conn.query("ALTER TABLE servers ADD COLUMN license_number TEXT NULL").catch(() => {});
    await conn.query("ALTER TABLE servers MODIFY COLUMN license_number TEXT NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD COLUMN model LONGBLOB NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles MODIFY COLUMN model LONGBLOB NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles DROP COLUMN model_path").catch(() => {});
    await conn.query("ALTER TABLE users ADD COLUMN user_type VARCHAR(20) NOT NULL DEFAULT 'customer'").catch(() => {});
    await conn.query("ALTER TABLE users ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active'").catch(() => {});
    await conn.query("UPDATE users SET status = 'active' WHERE status IS NULL OR TRIM(status) = ''").catch(() => {});

    // Global unique email: one email cannot be used as both customer and admin
    const [emailIndexRows] = await conn.query("SHOW INDEX FROM users WHERE Column_name = 'email' AND Non_unique = 0").catch(() => [[]]);
    const emailUniqueKey = Array.isArray(emailIndexRows) && emailIndexRows[0] ? emailIndexRows[0].Key_name : null;
    if (emailUniqueKey) {
      await conn.query("ALTER TABLE users DROP INDEX ??", [emailUniqueKey]).catch(() => {});
    }
    await conn.query("ALTER TABLE users ADD UNIQUE KEY uq_users_email (email)").catch(() => {});

    await conn.query(`
      CREATE TABLE IF NOT EXISTS apps (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        name VARCHAR(255) NOT NULL,
        serial_number VARCHAR(255) NOT NULL DEFAULT '',
        license_number TEXT NULL,
        licensed TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_apps_user_id (user_id)
      );
    `).catch(() => {});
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
    `).catch(() => {});
    await conn.query("ALTER TABLE server_apps ADD UNIQUE KEY uq_server_apps_app_id (app_id)").catch(() => {});
    await conn.query("ALTER TABLE apps MODIFY COLUMN license_number TEXT NULL").catch(() => {});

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
    `).catch(() => {});
    await conn.query("ALTER TABLE app_profiles ADD UNIQUE KEY uq_app_profiles_profile_id (profile_id)").catch(() => {});

    const appsHasServerId = await hasColumn("apps", "server_id");
    if (appsHasServerId) {
      await conn.query(
        `INSERT IGNORE INTO server_apps (server_id, app_id)
         SELECT a.server_id, a.id
         FROM apps a
         JOIN servers s ON s.id = a.server_id
         WHERE a.server_id IS NOT NULL AND TRIM(a.server_id) != ''`
      ).catch(() => {});
    }

    const profilesHasAppId = await hasColumn("profiles", "app_id");
    if (profilesHasAppId) {
      await conn.query(
        `INSERT IGNORE INTO app_profiles (app_id, profile_id)
         SELECT p.app_id, p.id
         FROM profiles p
         JOIN apps a ON a.id = p.app_id
         WHERE p.app_id IS NOT NULL AND TRIM(p.app_id) != ''`
      ).catch(() => {});
    }

    const profilesHasServerId = await hasColumn("profiles", "server_id");
    if (profilesHasServerId) {
      await conn.query(
        `INSERT IGNORE INTO app_profiles (app_id, profile_id)
         SELECT sa.app_id, p.id
         FROM profiles p
         JOIN server_apps sa ON sa.server_id = p.server_id
         LEFT JOIN app_profiles ap ON ap.profile_id = p.id
         WHERE p.server_id IS NOT NULL AND TRIM(p.server_id) != '' AND ap.profile_id IS NULL`
      ).catch(() => {});
    }

    await conn.query(
      `DELETE ap1 FROM app_profiles ap1
       JOIN app_profiles ap2 ON ap1.profile_id = ap2.profile_id AND ap1.app_id > ap2.app_id`
    ).catch(() => {});
    await conn.query(
      `DELETE sa1 FROM server_apps sa1
       JOIN server_apps sa2 ON sa1.app_id = sa2.app_id AND sa1.server_id > sa2.server_id`
    ).catch(() => {});
    await conn.query("ALTER TABLE server_apps ADD UNIQUE KEY uq_server_apps_app_id (app_id)").catch(() => {});
    await conn.query("ALTER TABLE app_profiles ADD UNIQUE KEY uq_app_profiles_profile_id (profile_id)").catch(() => {});

    await conn.query("ALTER TABLE profiles DROP INDEX idx_profiles_app_id").catch(() => {});
    await conn.query("ALTER TABLE profiles DROP COLUMN app_id").catch(() => {});
    await conn.query("ALTER TABLE profiles DROP COLUMN server_id").catch(() => {});
    await conn.query("ALTER TABLE apps DROP INDEX idx_apps_server_id").catch(() => {});
    await conn.query("ALTER TABLE apps DROP COLUMN server_id").catch(() => {});

    // Host agent (socket) tables: hosts keyed by serial_number only; host_commands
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
    await conn.query("ALTER TABLE hosts ADD COLUMN serial_number VARCHAR(255) NULL").catch(() => {});
    await conn.query("ALTER TABLE hosts DROP COLUMN version").catch(() => {});
    const [hostIdCol] = await conn.query("SHOW COLUMNS FROM hosts WHERE Field = 'host_id'").catch(() => [[]]);
    if (hostIdCol.length > 0) {
      await conn.query("UPDATE hosts SET serial_number = host_id WHERE serial_number IS NULL").catch(() => {});
      await conn.query("ALTER TABLE hosts DROP PRIMARY KEY").catch(() => {});
      await conn.query("ALTER TABLE hosts DROP COLUMN host_id").catch(() => {});
      await conn.query("ALTER TABLE hosts MODIFY serial_number VARCHAR(255) NOT NULL").catch(() => {});
      await conn.query("ALTER TABLE hosts ADD PRIMARY KEY (serial_number)").catch(() => {});
    }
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
    await conn.query("ALTER TABLE host_commands ADD COLUMN serial_number VARCHAR(255) NULL").catch(() => {});
    const [hcHostIdCol] = await conn.query("SHOW COLUMNS FROM host_commands WHERE Field = 'host_id'").catch(() => [[]]);
    if (hcHostIdCol.length > 0) {
      await conn.query("UPDATE host_commands SET serial_number = host_id WHERE serial_number IS NULL").catch(() => {});
      await conn.query("ALTER TABLE host_commands DROP COLUMN host_id").catch(() => {});
      await conn.query("ALTER TABLE host_commands MODIFY serial_number VARCHAR(255) NOT NULL").catch(() => {});
    }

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

    // NOWPayments IPN: record processed payments so we credit only once per payment_id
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

    // Companies: name, admin info, active (only superadmin can activate; when active, users can sign up with this company).
    // Migrate old team tables/columns to company if they exist
    const [teamsTable] = await conn.query("SHOW TABLES LIKE 'teams'").catch(() => [[]]);
    if (Array.isArray(teamsTable) && teamsTable.length > 0) {
      await conn.query("RENAME TABLE teams TO companies").catch(() => {});
    }
    const [teamRequestsTable] = await conn.query("SHOW TABLES LIKE 'team_requests'").catch(() => [[]]);
    if (Array.isArray(teamRequestsTable) && teamRequestsTable.length > 0) {
      await conn.query("RENAME TABLE team_requests TO company_requests").catch(() => {});
    }
    const usersHasTeamId = await hasColumn("users", "team_id");
    if (usersHasTeamId) {
      await conn.query("ALTER TABLE users CHANGE COLUMN team_id company_id VARCHAR(36) NULL").catch(() => {});
      await conn.query("ALTER TABLE users RENAME INDEX idx_users_team_id TO idx_users_company_id").catch(() => {});
    }
    const profilesHasTeamId = await hasColumn("profiles", "team_id");
    if (profilesHasTeamId) {
      await conn.query("ALTER TABLE profiles CHANGE COLUMN team_id company_id VARCHAR(36) NULL").catch(() => {});
      await conn.query("ALTER TABLE profiles RENAME INDEX idx_profiles_team_id TO idx_profiles_company_id").catch(() => {});
    }
    const anHasTeamId = await hasColumn("admin_notifications", "team_id");
    if (anHasTeamId) {
      await conn.query("ALTER TABLE admin_notifications CHANGE COLUMN team_id company_id VARCHAR(36) NULL").catch(() => {});
      await conn.query("ALTER TABLE admin_notifications RENAME INDEX idx_admin_notifications_team_id TO idx_admin_notifications_company_id").catch(() => {});
    }
    const crHasTeamName = await hasColumn("company_requests", "team_name");
    if (crHasTeamName) {
      await conn.query("ALTER TABLE company_requests CHANGE COLUMN team_name company_name VARCHAR(255) NOT NULL").catch(() => {});
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS companies (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        admin_name VARCHAR(255) NOT NULL DEFAULT '',
        admin_email VARCHAR(255) NOT NULL DEFAULT '',
        active TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_companies_name (name),
        INDEX idx_companies_active (active)
      );
    `).catch(() => {});
    await conn.query("ALTER TABLE companies ADD COLUMN active TINYINT(1) NOT NULL DEFAULT 0").catch(() => {});
    await conn.query("ALTER TABLE companies ADD COLUMN invite_code VARCHAR(6) NULL").catch(() => {});
    // Backfill invite_code for existing companies (random 6-digit)
    const [companyRows] = await conn.query("SELECT id FROM companies WHERE invite_code IS NULL OR invite_code = ''").catch(() => [[]]);
    for (const row of companyRows || []) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      await conn.query("UPDATE companies SET invite_code = ? WHERE id = ?", [code, row.id]).catch(() => {});
    }
    await conn.query("ALTER TABLE users ADD COLUMN company_id VARCHAR(36) NULL").catch(() => {});
    await conn.query("ALTER TABLE users ADD INDEX idx_users_company_id (company_id)").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD COLUMN company_id VARCHAR(36) NULL").catch(() => {});
    await conn.query("ALTER TABLE profiles ADD INDEX idx_profiles_company_id (company_id)").catch(() => {});
    await conn.query(
      `UPDATE profiles p
       JOIN users u ON u.id = p.user_id
       SET p.company_id = u.company_id
       WHERE p.company_id IS NULL`
    ).catch(() => {});

    await conn.query("ALTER TABLE profiles ADD COLUMN expiry_notified_at DATETIME NULL").catch(() => {});

    // Admin notifications (e.g. new company member joined) - shown in admin notification bell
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
    await conn.query("ALTER TABLE admin_notifications ADD COLUMN audience VARCHAR(32) NOT NULL DEFAULT 'all'").catch(() => {});
    await conn.query("ALTER TABLE admin_notifications ADD COLUMN company_id VARCHAR(36) NULL").catch(() => {});
    await conn.query("ALTER TABLE admin_notifications ADD INDEX idx_admin_notifications_audience (audience)").catch(() => {});
    await conn.query("ALTER TABLE admin_notifications ADD INDEX idx_admin_notifications_company_id (company_id)").catch(() => {});

    // Company requests (from register-company page; superadmin approves to create company)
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
    await conn.query("ALTER TABLE company_requests ADD COLUMN admin_password_hash VARCHAR(255) NULL").catch(() => {});
  } finally {
    conn.release();
  }
}
