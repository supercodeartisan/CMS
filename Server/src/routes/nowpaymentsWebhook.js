import crypto from "crypto";
import { getConnection } from "../db.js";

const DEBUG = process.env.NOWPAYMENTS_DEBUG === "1" || process.env.NOWPAYMENTS_DEBUG === "true";

function debug(...args) {
  if (DEBUG) console.log("[NOWPayments DEBUG]", ...args);
}

// Map price_amount (USD) from NOWPayments to credits we grant (must match CREDIT_PACKS in client)
const PRICE_TO_CREDITS = {
  4.99: 50,
  9.99: 100,
  19.99: 200,
  49.99: 500,
  99.99: 1000,
};

function getCreditsForPrice(priceAmount) {
  const n = Number(priceAmount);
  if (Number.isNaN(n) || n <= 0) return null;
  // Match by rounding to 2 decimals
  const key = Math.round(n * 100) / 100;
  return PRICE_TO_CREDITS[key] ?? null;
}

/** Recursive sort by keys (per NOWPayments docs) for HMAC signature verification. */
function sortObject(obj) {
  if (obj === null || typeof obj !== "object") return obj;
  return Object.keys(obj)
    .sort()
    .reduce((result, key) => {
      const val = obj[key];
      result[key] = val && typeof val === "object" && !Array.isArray(val) ? sortObject(val) : val;
      return result;
    }, {});
}

/**
 * NOWPayments IPN callback handler. Must be mounted with express.raw() so req.body is Buffer.
 *
 * Used with your existing payment links (iid=...&order_id=user_X). For webhooks to be sent you must:
 * 1. Set IPN Callback URL in SANDBOX dashboard: https://account-sandbox.nowpayments.io/ → Store Settings → IPN
 * 2. Set the URL to your webhook (e.g. https://YOUR_NGROK_URL/api/nowpayments-webhook)
 * 3. Generate and save an IPN Secret in the same dashboard (required; use it in NOWPAYMENTS_IPN_SECRET)
 */
export function handleNowPaymentsWebhook(req, res) {
  const rawBody = req.body;
  const isBuffer = rawBody && Buffer.isBuffer(rawBody);
  if (!isBuffer) {
    console.warn("[NOWPayments] Bad request: body is not Buffer");
    return res.status(400).send("Bad request");
  }

  const bodyStr = rawBody.toString("utf8");
  let payload;
  try {
    payload = JSON.parse(bodyStr);
  } catch (e) {
    console.warn("[NOWPayments] Invalid JSON:", e.message);
    return res.status(400).send("Invalid JSON");
  }

  const { payment_id, payment_status, order_id, price_amount, actually_paid } = payload;
  console.log("[NOWPayments] Payment", { payment_id, payment_status, order_id, price_amount, actually_paid });

  const signature = req.headers["x-nowpayments-sig"];
  const ipnSecret = process.env.NOWPAYMENTS_IPN_SECRET;

  if (ipnSecret) {
    const sortedPayload = sortObject(payload);
    const sortedJson = JSON.stringify(sortedPayload);
    const hmac = crypto.createHmac("sha512", ipnSecret.trim());
    hmac.update(sortedJson);
    const expectedSig = hmac.digest("hex");
    if (signature !== expectedSig) {
      console.warn("[NOWPayments] IPN signature mismatch");
      return res.status(401).send("Invalid signature");
    }
  } else {
    console.warn("[NOWPayments] NOWPAYMENTS_IPN_SECRET not set; skipping IPN verification");
  }

  if (!payment_id || !order_id) {
    console.warn("[NOWPayments] Missing payment_id or order_id");
    return res.status(400).send("Missing payment_id or order_id");
  }

  const status = String(payment_status).toLowerCase();
  if (status !== "finished" && status !== "confirmed") {
    console.log("[NOWPayments] Result: skipped (status)", status);
    return res.status(200).send("OK");
  }

  // Credit on finished/confirmed; we use price_amount from the invoice (sandbox may send actually_paid: 0).
  const match = String(order_id).match(/^user_(.+)$/);
  if (!match) {
    console.warn("[NOWPayments] order_id format not user_<id>:", order_id);
    return res.status(200).send("OK");
  }
  const userId = match[1];

  const creditsAmount = getCreditsForPrice(price_amount);
  if (creditsAmount == null) {
    console.warn("[NOWPayments] Unknown price_amount for credits:", price_amount);
    return res.status(200).send("OK");
  }
  const creditsToAdd = Math.round(Number(creditsAmount));

  // Respond 200 immediately so ngrok/NOWPayments don't timeout; process in background
  res.status(200).send("OK");

  (async () => {
    const conn = await getConnection();
    try {
      const [existing] = await conn.query(
        "SELECT payment_id FROM nowpayments_payments WHERE payment_id = ?",
        [String(payment_id)]
      );
      if (existing && existing.length > 0) {
        console.log("[NOWPayments] Result: already processed", { payment_id });
        return;
      }

      await conn.query(
        "INSERT INTO nowpayments_payments (payment_id, user_id, order_id, price_amount, credits_added, payment_status) VALUES (?, ?, ?, ?, ?, ?)",
        [String(payment_id), userId, String(order_id), Number(price_amount), creditsToAdd, status]
      );

      const [result] = await conn.query(
        "UPDATE users SET credits = credits + ? WHERE id = ?",
        [creditsToAdd, userId]
      );
      if (result.affectedRows === 0) {
        console.warn("[NOWPayments] Result: user not found", { userId, payment_id });
      } else {
        console.log("[NOWPayments] Result: credited", { credits: creditsToAdd, userId, payment_id });
      }
    } finally {
      conn.release();
    }
  })().catch((err) => {
    console.error("[NOWPayments] Webhook error:", err);
  });
}
