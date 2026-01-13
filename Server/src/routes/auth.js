import { Router } from "express";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { query } from "../db.js";
import { signToken, verifyToken, getCookieName, createSession, validateSession, destroySession } from "../auth.js";

const router = Router();
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const BASE_COOKIE_OPTIONS = { httpOnly: true, maxAge: COOKIE_MAX_AGE, path: "/" };

/** Same-origin: lax. Cross-origin (e.g. production client on different host): none + secure so browser sends cookie. */
function getCookieOptions(req) {
  const origin = req.get("origin");
  if (origin) {
    return { ...BASE_COOKIE_OPTIONS, sameSite: "none", secure: true };
  }
  return { ...BASE_COOKIE_OPTIONS, sameSite: "lax" };
}

/** Return true if the error is a DB connection/permission error (don't leak details to client). */
function isDbConnectionError(err) {
  const code = err?.code;
  return code === "EACCES" || code === "ECONNREFUSED" || code === "ECONNRESET" || code === "ETIMEDOUT" || code === "PROTOCOL_CONNECTION_LOST" || code === "ER_ACCESS_DENIED_ERROR" || code === "ER_DBACCESS_DENIED_ERROR";
}

/** GET /auth/companies - public; returns active company names for signup form selector */
router.get("/companies", async (req, res) => {
  try {
    const rows = await query("SELECT id, name FROM companies WHERE active = 1 ORDER BY name ASC");
    return res.json({
      companies: (rows || []).map((r) => ({ id: r.id, name: r.name })),
    });
  } catch (err) {
    console.error("List companies error:", err);
    res.status(500).json({ companies: [] });
  }
});

/** GET /auth/company-by-code?code=... - public; returns { exists, companyId?, companyName?, alreadyRegistered? } for client invite code */
router.get("/company-by-code", async (req, res) => {
  try {
    const code = (req.query.code ?? "").toString().trim();
    if (!code || !/^\d{6}$/.test(code)) {
      return res.json({ exists: false });
    }
    const [company] = await query("SELECT id, name, admin_email FROM companies WHERE invite_code = ?", [code]);
    if (!company) {
      return res.json({ exists: false });
    }
    const alreadyRegistered = !!(company.admin_email && String(company.admin_email).trim());
    return res.json({
      exists: true,
      companyId: company.id,
      companyName: company.name ?? null,
      alreadyRegistered,
    });
  } catch (err) {
    console.error("Company by code error:", err);
    res.status(500).json({ exists: false });
  }
});

/** GET /auth/check-company?name=... - public; returns { exists, active } for signup form */
router.get("/check-company", async (req, res) => {
  try {
    const name = (req.query.name ?? "").toString().trim();
    if (!name) {
      return res.json({ exists: false, active: false });
    }
    const [company] = await query("SELECT id, active FROM companies WHERE LOWER(TRIM(name)) = LOWER(?)", [name]);
    if (!company) {
      return res.json({ exists: false, active: false });
    }
    const active = company.active === 1 || company.active === true;
    return res.json({ exists: true, active });
  } catch (err) {
    console.error("Check company error:", err);
    res.status(500).json({ exists: false, active: false });
  }
});

/** POST /auth/register-company - public; request a new company (inserts into company_requests; superadmin approves later) */
router.post("/register-company", async (req, res) => {
  try {
    await query(
      `CREATE TABLE IF NOT EXISTS company_requests (
        id VARCHAR(36) PRIMARY KEY,
        company_name VARCHAR(255) NOT NULL,
        admin_name VARCHAR(255) DEFAULT '',
        admin_email VARCHAR(255) DEFAULT '',
        admin_password_hash VARCHAR(255) NULL,
        status VARCHAR(32) DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`
    );
    await query("ALTER TABLE company_requests ADD COLUMN admin_password_hash VARCHAR(255) NULL").catch(() => {});
    const { companyName: companyNameRaw, adminName: adminNameRaw, adminEmail: adminEmailRaw, password: passwordRaw } = req.body || {};
    const companyNameTrim = (companyNameRaw != null ? String(companyNameRaw).trim() : "");
    if (!companyNameTrim) {
      return res.status(400).json({ message: "Company name is required." });
    }
    const password = typeof passwordRaw === "string" ? passwordRaw : "";
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }
    const [existingCompany] = await query("SELECT id FROM companies WHERE LOWER(TRIM(name)) = LOWER(?)", [companyNameTrim]);
    if (existingCompany) {
      return res.status(400).json({ message: "A company with this name already exists." });
    }
    const [existingPending] = await query(
      "SELECT id FROM company_requests WHERE LOWER(TRIM(company_name)) = LOWER(?) AND status = 'pending'",
      [companyNameTrim]
    );
    if (existingPending) {
      return res.status(400).json({ message: "A pending request for this company name already exists." });
    }
    const requestId = randomUUID();
    const adminName = (adminNameRaw != null ? String(adminNameRaw).trim() : "") || "";
    const adminEmail = (adminEmailRaw != null ? String(adminEmailRaw).trim() : "") || "";
    const adminPasswordHash = await bcrypt.hash(password, 10);
    await query(
      "INSERT INTO company_requests (id, company_name, admin_name, admin_email, admin_password_hash, status) VALUES (?, ?, ?, ?, ?, 'pending')",
      [requestId, companyNameTrim, adminName, adminEmail, adminPasswordHash]
    );
    const notifId = randomUUID();
    await query(
      "INSERT INTO admin_notifications (id, type, title, message, `read`, audience, company_id, meta) VALUES (?, 'info', ?, ?, 0, 'superadmin', NULL, ?)",
      [
        notifId,
        "New company request",
        `"${companyNameTrim}" requested by ${adminName || "—"} (${adminEmail || "—"}). Approve or reject in Companies.`,
        JSON.stringify({ companyRequestId: requestId, companyName: companyNameTrim, adminName, adminEmail }),
      ]
    );
    res.status(201).json({ message: "Company request submitted. Once a superadmin approves, your company and admin account will be created and you can log in.", requestId });
  } catch (err) {
    console.error("Register company error:", err);
    res.status(500).json({ message: "Request failed." });
  }
});

router.post("/signup", async (req, res) => {
  try {
    const { email, username: usernameRaw, password, companyName: companyNameRaw, inviteCode: inviteCodeRaw, userType: userTypeRaw } = req.body || {};
    const emailTrim = (email || "").trim().toLowerCase();
    const usernameTrim = (usernameRaw != null ? String(usernameRaw).trim() : "");
    let companyNameTrim = (companyNameRaw != null ? String(companyNameRaw).trim() : "");
    const inviteCodeTrim = (inviteCodeRaw != null ? String(inviteCodeRaw).trim() : "").replace(/\s/g, "");
    const userType = userTypeRaw === "admin" ? "admin" : "customer";
    if (!emailTrim || !usernameTrim || !password) {
      return res.status(400).json({ message: "Email, username and password are required." });
    }
    if (!companyNameTrim && !inviteCodeTrim) {
      return res.status(400).json({ message: "Company name or invite code is required." });
    }
    if (inviteCodeTrim && /^\d{6}$/.test(inviteCodeTrim)) {
      const [companyByCode] = await query("SELECT id, name FROM companies WHERE invite_code = ?", [inviteCodeTrim]);
      if (companyByCode) {
        companyNameTrim = companyByCode.name ?? "";
      }
    }
    if (!companyNameTrim) {
      return res.status(400).json({ message: "Invalid invite code or company name." });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      return res.status(400).json({ message: "Invalid email address." });
    }
    const [company] = await query("SELECT id, name, active, admin_name, admin_email FROM companies WHERE LOWER(TRIM(name)) = LOWER(?)", [companyNameTrim]);
    if (!company) {
      return res.status(400).json({ message: "The company is not registered." });
    }
    if (!company.active) {
      return res.status(400).json({ message: "The company is not registered." });
    }
    if (userType === "admin" && company.admin_email && String(company.admin_email).trim()) {
      return res.status(400).json({ message: "This company is already registered." });
    }
    // Admin signup: company already exists (created by superadmin). We create the admin and fill company admin info from signup.
    const companyId = company.id;
    const [existingByEmail] = await query("SELECT id FROM users WHERE email = ?", [emailTrim]);
    if (existingByEmail) {
      return res.status(400).json({ message: "Email already registered." });
    }
    const [existingUser] = await query("SELECT id FROM users WHERE LOWER(username) = LOWER(?)", [usernameTrim]);
    if (existingUser) {
      return res.status(400).json({ message: "Username already taken." });
    }
    const id = randomUUID();
    const password_hash = await bcrypt.hash(password, 10);
    const status = userType === "customer" ? "pending" : "active";
    await query(
      "INSERT INTO users (id, email, username, password_hash, user_type, company_id, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [id, emailTrim, usernameTrim, password_hash, userType, companyId, status]
    );
    if (userType === "admin") {
      await query("UPDATE companies SET admin_name = ?, admin_email = ? WHERE id = ?", [usernameTrim, emailTrim, companyId]);
    }
    if (userType === "customer") {
      const superadminNotifId = randomUUID();
      await query(
        "INSERT INTO admin_notifications (id, type, title, message, `read`, audience, company_id, meta) VALUES (?, 'info', ?, ?, 0, 'superadmin', ?, ?)",
        [
          superadminNotifId,
          "New customer signup",
          `${usernameTrim} (${emailTrim}) signed up in company "${company.name}" and is waiting for approval.`,
          companyId,
          JSON.stringify({ companyId, companyName: company.name, userId: id, username: usernameTrim, email: emailTrim, userType, status }),
        ]
      );
      const companyAdminNotifId = randomUUID();
      await query(
        "INSERT INTO admin_notifications (id, type, title, message, `read`, audience, company_id, meta) VALUES (?, 'info', ?, ?, 0, 'admin', ?, ?)",
        [
          companyAdminNotifId,
          "New company member",
          `${usernameTrim} (${emailTrim}) joined company "${company.name}" as customer.`,
          companyId,
          JSON.stringify({ companyId, companyName: company.name, userId: id, username: usernameTrim, email: emailTrim, userType, status }),
        ]
      );
    }
    if (userType === "customer") {
      return res.status(201).json({
        pendingApproval: true,
        message: "Registration submitted. Your admin must approve your customer account before you can log in.",
      });
    }
    const { sessionId } = await createSession(id);
    const token = signToken({ userId: id, sessionId });
    res.cookie(getCookieName(), token, getCookieOptions(req));
    res.status(201).json({
      user: {
        id,
        email: emailTrim,
        username: usernameTrim,
        credits: 0,
        avatarUrl: null,
        type: "admin",
        companyName: company.name ?? null,
        companyAdminName: usernameTrim,
        companyAdminEmail: emailTrim,
      },
    });
  } catch (err) {
    console.error("Signup error:", err);
    res.status(500).json({ message: "Registration failed." });
  }
});

router.post("/login", async (req, res) => {
  console.log("[auth] POST /login start");
  try {
    const { username, password } = req.body || {};
    const loginTrim = (username || "").trim();
    if (!loginTrim || !password) {
      return res.status(400).json({ message: "E-mail or username and password are required." });
    }
    const isEmail = loginTrim.includes("@");
    let user;
    try {
      const rows = await query(
        "SELECT u.id, u.email, u.username, u.password_hash, u.credits, u.avatar_url, COALESCE(u.user_type, 'customer') AS user_type, COALESCE(u.status, 'active') AS status, t.name AS company_name, t.admin_name AS company_admin_name, t.admin_email AS company_admin_email FROM users u LEFT JOIN companies t ON t.id = u.company_id WHERE " +
          (isEmail ? "u.email = ?" : "LOWER(u.username) = LOWER(?)"),
        [isEmail ? loginTrim.toLowerCase() : loginTrim]
      );
      user = rows?.[0];
    } catch (dbErr) {
      console.error("Login error:", dbErr?.code || "DB_ERROR", dbErr?.message || dbErr);
      if (isDbConnectionError(dbErr)) {
        return res.status(503).json({ message: "Service temporarily unavailable. Please try again later." });
      }
      throw dbErr;
    }
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: "Invalid credentials." });
    }
    if (user.user_type === "customer" && user.status !== "active") {
      return res.status(403).json({ message: "Your account is pending approval. Please contact your admin." });
    }
    const { sessionId } = await createSession(user.id);
    const token = signToken({ userId: user.id, sessionId });
    res.cookie(getCookieName(), token, getCookieOptions(req));
    const avatarUrl = user.avatar_url ? `${req.baseUrl}/me/avatar` : null;
    const userType = user.user_type === "admin" ? "admin" : user.user_type === "superadmin" ? "superadmin" : "customer";
    console.log("[auth] POST /login success userId=", user.id);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        credits: user.credits ?? 0,
        avatarUrl,
        type: userType,
        companyName: user.company_name ?? null,
        companyAdminName: user.company_admin_name ?? null,
        companyAdminEmail: user.company_admin_email ?? null,
      },
    });
  } catch (err) {
    console.error("[auth] POST /login error:", err?.message || err, err?.stack);
    res.status(500).json({ message: "Login failed." });
  }
});

router.get("/me", async (req, res) => {
  console.log("[auth] GET /me start");
  try {
    const token = req.cookies?.[getCookieName()] || req.headers.authorization?.replace("Bearer ", "");
    if (!token) {
      console.log("[auth] GET /me no token");
      return res.status(401).json({ message: "Unauthorized" });
    }
    const decoded = verifyToken(token);
    if (!decoded?.userId) {
      console.log("[auth] GET /me invalid/expired token");
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    const valid = await validateSession(decoded.sessionId);
    if (valid === false) {
      console.log("[auth] GET /me session invalid");
      return res.status(401).json({ message: "Session expired or invalid" });
    }
    const [user] = await query(
      "SELECT u.id, u.email, u.username, u.credits, u.avatar_url, COALESCE(u.user_type, 'customer') AS user_type, COALESCE(u.status, 'active') AS status, t.name AS company_name, t.admin_name AS company_admin_name, t.admin_email AS company_admin_email FROM users u LEFT JOIN companies t ON t.id = u.company_id WHERE u.id = ?",
      [decoded.userId]
    );
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    if (user.user_type === "customer" && user.status !== "active") {
      return res.status(403).json({ message: "Your account is pending approval." });
    }
    const avatarUrl = user.avatar_url ? `${req.baseUrl}/me/avatar` : null;
    const userType = user.user_type === "admin" ? "admin" : user.user_type === "superadmin" ? "superadmin" : "customer";
    console.log("[auth] GET /me success userId=", user.id);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        credits: user.credits ?? 0,
        avatarUrl,
        type: userType,
        companyName: user.company_name ?? null,
        companyAdminName: user.company_admin_name ?? null,
        companyAdminEmail: user.company_admin_email ?? null,
      },
    });
  } catch (err) {
    console.error("[auth] GET /me error:", err?.message || err, err?.stack);
    res.status(500).json({ message: "Internal error." });
  }
});

/** GET /auth/company-members - returns current user's company members (including company admin) for owner selector */
router.get("/company-members", async (req, res) => {
  const token = req.cookies?.[getCookieName()] || req.headers.authorization?.replace("Bearer ", "");
  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const decoded = verifyToken(token);
  if (!decoded?.userId) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
  const valid = await validateSession(decoded.sessionId);
  if (valid === false) {
    return res.status(401).json({ message: "Session expired or invalid" });
  }
  try {
    const [me] = await query("SELECT company_id FROM users WHERE id = ?", [decoded.userId]);
    if (!me?.company_id) {
      return res.json({ members: [] });
    }
    const rows = await query(
      `SELECT id, email, username, COALESCE(user_type, 'customer') AS user_type
       FROM users
       WHERE company_id = ? AND COALESCE(status, 'active') = 'active'
       ORDER BY user_type DESC, username ASC`,
      [me.company_id]
    );
    res.json({
      members: (rows || []).map((r) => ({
        id: r.id,
        email: r.email ?? "",
        username: r.username ?? "",
        isAdmin: r.user_type === "admin",
      })),
    });
  } catch (err) {
    console.error("Company members error:", err);
    res.status(500).json({ members: [] });
  }
});

router.patch("/me", async (req, res) => {
  const token = req.cookies?.[getCookieName()] || req.headers.authorization?.replace("Bearer ", "");
  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const decoded = verifyToken(token);
  if (!decoded?.userId) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
  const valid = await validateSession(decoded.sessionId);
  if (valid === false) {
    return res.status(401).json({ message: "Session expired or invalid" });
  }
  try {
    const userId = decoded.userId;
    const { username: usernameRaw, email: emailRaw, currentPassword, newPassword, avatar: avatarDataUrl } = req.body || {};
    const [user] = await query("SELECT id, email, username, password_hash, credits, avatar_url FROM users WHERE id = ?", [userId]);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "avatar")) {
      if (avatarDataUrl == null) {
        await query("UPDATE users SET avatar_url = NULL WHERE id = ?", [userId]);
      } else {
        if (typeof avatarDataUrl !== "string" || !avatarDataUrl.startsWith("data:image/")) {
          return res.status(400).json({ message: "Avatar must be an image data URL." });
        }
        if (avatarDataUrl.length > 4 * 1024 * 1024) {
          return res.status(400).json({ message: "Avatar image is too large." });
        }
        await query("UPDATE users SET avatar_url = ? WHERE id = ?", [avatarDataUrl, userId]);
      }
    }
    let usernameTrim = user.username;
    if (usernameRaw !== undefined) {
      const u = (usernameRaw != null ? String(usernameRaw).trim() : "").trim();
      if (!u) {
        return res.status(400).json({ message: "Username cannot be empty." });
      }
      const [existing] = await query("SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?", [u, userId]);
      if (existing) {
        return res.status(400).json({ message: "Username already in use." });
      }
      usernameTrim = u;
    }
    let emailTrim = user.email;
    if (emailRaw !== undefined) {
      const e = (emailRaw || "").trim().toLowerCase();
      if (!e) {
        return res.status(400).json({ message: "Email cannot be empty." });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
        return res.status(400).json({ message: "Invalid email address." });
      }
      const [existing] = await query("SELECT id FROM users WHERE email = ? AND id != ?", [e, userId]);
      if (existing) {
        return res.status(400).json({ message: "Email already in use." });
      }
      emailTrim = e;
    }
    if (newPassword != null && String(newPassword).trim() !== "") {
      const newPwd = String(newPassword).trim();
      if (newPwd.length < 6) {
        return res.status(400).json({ message: "New password must be at least 6 characters." });
      }
      if (!currentPassword) {
        return res.status(400).json({ message: "Current password is required to change password." });
      }
      if (!(await bcrypt.compare(currentPassword, user.password_hash))) {
        return res.status(401).json({ message: "Current password is incorrect." });
      }
      const password_hash = await bcrypt.hash(newPwd, 10);
      await query("UPDATE users SET username = ?, email = ?, password_hash = ? WHERE id = ?", [usernameTrim, emailTrim, password_hash, userId]);
    } else {
      await query("UPDATE users SET username = ?, email = ? WHERE id = ?", [usernameTrim, emailTrim, userId]);
    }
    const [updated] = await query(
      "SELECT u.id, u.email, u.username, u.credits, u.avatar_url, COALESCE(u.user_type, 'customer') AS user_type, t.name AS company_name, t.admin_name AS company_admin_name, t.admin_email AS company_admin_email FROM users u LEFT JOIN companies t ON t.id = u.company_id WHERE u.id = ?",
      [userId]
    );
    const avatarUrl = updated.avatar_url ? `${req.baseUrl}/me/avatar` : null;
    const userType = updated.user_type === "admin" ? "admin" : updated.user_type === "superadmin" ? "superadmin" : "customer";
    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        username: updated.username,
        credits: updated.credits ?? 0,
        avatarUrl,
        type: userType,
        companyName: updated.company_name ?? null,
        companyAdminName: updated.company_admin_name ?? null,
        companyAdminEmail: updated.company_admin_email ?? null,
      },
    });
  } catch (err) {
    console.error("Update me error:", err);
    res.status(500).json({ message: "Update failed." });
  }
});

router.get("/me/avatar", async (req, res) => {
  console.log("[auth] GET /me/avatar start");
  try {
    const token = req.cookies?.[getCookieName()] || req.headers.authorization?.replace("Bearer ", "");
    if (!token) {
      console.log("[auth] GET /me/avatar no token");
      return res.status(401).json({ message: "Unauthorized" });
    }
    const decoded = verifyToken(token);
    if (!decoded?.userId) {
      console.log("[auth] GET /me/avatar invalid token");
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    const valid = await validateSession(decoded.sessionId);
    if (valid === false) {
      console.log("[auth] GET /me/avatar session invalid");
      return res.status(401).json({ message: "Session expired or invalid" });
    }
    const [user] = await query("SELECT avatar_url FROM users WHERE id = ?", [decoded.userId]);
    if (!user || !user.avatar_url) {
      console.log("[auth] GET /me/avatar no avatar");
      return res.status(404).send();
    }
    const dataUrl = user.avatar_url;
    const match = dataUrl.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
    if (!match) {
      console.error("[auth] GET /me/avatar invalid avatar data format");
      return res.status(500).json({ message: "Invalid avatar data." });
    }
    const mime = match[1];
    const base64 = match[2];
    const buf = Buffer.from(base64, "base64");
    res.setHeader("Content-Type", mime);
    res.setHeader("Cache-Control", "private, max-age=3600");
    console.log("[auth] GET /me/avatar success");
    res.send(buf);
  } catch (err) {
    console.error("[auth] GET /me/avatar error:", err?.message || err, err?.stack);
    if (!res.headersSent) res.status(500).json({ message: "Internal error." });
  }
});

router.post("/logout", async (req, res) => {
  const token = req.cookies?.[getCookieName()] || req.headers.authorization?.replace("Bearer ", "");
  if (token) {
    const decoded = verifyToken(token);
    if (decoded?.sessionId) {
      await destroySession(decoded.sessionId);
    }
  }
  const opts = getCookieOptions(req);
  const { maxAge, ...clearOpts } = opts;
  res.clearCookie(getCookieName(), clearOpts);
  res.json({ ok: true });
});

export default router;
