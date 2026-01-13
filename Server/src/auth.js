import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { query } from "./db.js";

const SECRET = process.env.JWT_SECRET || "cms-secret-change-me";
const COOKIE_NAME = "cms_token";
const SESSION_DAYS = 7;

export function getCookieName() {
  return COOKIE_NAME;
}

export function signToken(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: `${SESSION_DAYS}d` });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, SECRET);
  } catch {
    return null;
  }
}

export async function createSession(userId) {
  const id = randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await query(
    "INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)",
    [id, userId, expiresAt]
  );
  return { sessionId: id, expiresAt };
}

/** Returns true if session is valid, or true when sessionId is missing (legacy token). */
export async function validateSession(sessionId) {
  if (!sessionId) return true; 
  const [row] = await query(
    "SELECT user_id FROM sessions WHERE id = ? AND expires_at > UTC_TIMESTAMP()",
    [sessionId]
  );
  return !!row;
}

export async function destroySession(sessionId) {
  if (!sessionId) return;
  await query("DELETE FROM sessions WHERE id = ?", [sessionId]);
}

export async function authMiddleware(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME] || req.headers.authorization?.replace("Bearer ", "");
  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const decoded = verifyToken(token);
  if (!decoded?.userId) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
  const valid = await validateSession(decoded.sessionId);
  if (!valid) {
    return res.status(401).json({ message: "Session expired or invalid" });
  }
  const [user] = await query(
    "SELECT id, email, username, credits, avatar_url, COALESCE(user_type, 'customer') AS user_type, COALESCE(status, 'active') AS status, company_id FROM users WHERE id = ?",
    [decoded.userId]
  );
  if (!user) {
    return res.status(401).json({ message: "User not found" });
  }
  if (user.user_type === "customer" && user.status !== "active") {
    return res.status(403).json({ message: "Customer account is pending approval." });
  }
  const ut = user.user_type;
  req.user = { ...user, user_type: (ut === "admin" || ut === "superadmin") ? ut : "customer" };
  next();
}
