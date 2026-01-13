import { Router } from "express";
import { authMiddleware } from "../auth.js";

const router = Router();
router.use(authMiddleware);

// Sandbox: https://api-sandbox.nowpayments.io/v1  Production: https://api.nowpayments.io/v1
const API_BASE = process.env.NOWPAYMENTS_API_BASE || "https://api-sandbox.nowpayments.io/v1";
const API_KEY = process.env.NOWPAYMENTS_API_KEY;
// Full URL where IPN webhooks are received (e.g. https://YOUR_NGROK_URL/api/nowpayments-webhook). Required for webhooks.
const IPN_CALLBACK_URL = process.env.NOWPAYMENTS_IPN_CALLBACK_URL;
// Optional: URL to redirect the customer after successful payment (success_url / redirect_url).
const SUCCESS_URL = process.env.NOWPAYMENTS_SUCCESS_URL || process.env.NOWPAYMENTS_REDIRECT_URL;
// Hosted payment page: ?iid= is invoice id from API response (invoice_id / iid). Optional override.
const PAYMENT_PAGE_BASE = process.env.NOWPAYMENTS_PAYMENT_PAGE_BASE || (
  API_BASE.includes("sandbox") ? "https://sandbox.nowpayments.io/payment" : "https://nowpayments.io/payment"
);

/**
 * POST /api/payments/nowpayments-create
 * Body: { price_amount: number, price_currency?: string }
 * Creates a payment via NOWPayments API with ipn_callback_url so webhooks are sent.
 * Returns { paymentUrl } for the client to redirect the user.
 */
router.post("/nowpayments-create", async (req, res) => {
  if (!API_KEY || !IPN_CALLBACK_URL) {
    return res.status(503).json({
      message: "NOWPayments not configured (NOWPAYMENTS_API_KEY, NOWPAYMENTS_IPN_CALLBACK_URL)",
    });
  }

  const priceAmount = Number(req.body?.price_amount);
  if (!Number.isFinite(priceAmount) || priceAmount <= 0) {
    return res.status(400).json({ message: "Invalid price_amount" });
  }

  const orderId = `user_${req.user.id}`;
  const priceCurrency = (req.body?.price_currency || "usd").toLowerCase();
  const payCurrency = (req.body?.pay_currency || process.env.NOWPAYMENTS_PAY_CURRENCY || "btc").toLowerCase();

  const body = {
    price_amount: priceAmount,
    price_currency: priceCurrency,
    pay_currency: payCurrency,
    order_id: orderId,
    ipn_callback_url: IPN_CALLBACK_URL,
  };
  if (SUCCESS_URL) {
    body.success_url = SUCCESS_URL;
    body.redirect_url = SUCCESS_URL;
  }

  // Optional: in sandbox, set body.case = "success" to simulate instant payment (for testing webhook only).
  // Leave disabled so credits are only added after the customer actually pays on the payment page.

  try {
    const r = await fetch(`${API_BASE}/payment`, {
      method: "POST",
      headers: {
        "x-api-key": API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await r.json().catch(() => ({}));

    if (!r.ok) {
      console.warn("[NOWPayments] create payment failed:", r.status, data);
      return res.status(r.status >= 500 ? 502 : 400).json({
        message: data.message || data.err || "Payment creation failed",
      });
    }

    // Prefer URL from NOWPayments API (official redirect). Check all known response fields.
    const apiUrlFields = [
      "invoice_url",
      "pay_url",
      "payment_url",
      "invoice_link",
      "hosted_url",
      "link",
      "url",
      "redirect_url",
    ];
    let paymentUrl = null;
    for (const key of apiUrlFields) {
      const val = data[key];
      if (typeof val === "string" && val.startsWith("http") && /nowpayments\.io|payment|invoice/i.test(val)) {
        paymentUrl = val;
        break;
      }
    }

    // If no URL from API, build redirect from invoice id when present: /payment?iid=...&order_id=...
    if (!paymentUrl) {
      const invoiceId = data.invoice_id ?? data.iid ?? data.invoiceId;
      if (invoiceId != null && String(invoiceId).trim() !== "") {
        const sep = PAYMENT_PAGE_BASE.includes("?") ? "&" : "?";
        paymentUrl = `${PAYMENT_PAGE_BASE}${sep}iid=${encodeURIComponent(String(invoiceId).trim())}&order_id=${encodeURIComponent(orderId)}`;
      }
    }

    // Ensure redirect URL always includes order_id so NOWPayments shows it (avoids blank Order ID in dashboard).
    if (paymentUrl && !paymentUrl.includes("order_id=")) {
      paymentUrl += (paymentUrl.includes("?") ? "&" : "?") + "order_id=" + encodeURIComponent(orderId);
    }

    const paymentDetails = {
      payment_id: data.payment_id,
      pay_address: data.pay_address,
      pay_amount: data.pay_amount,
      pay_currency: (data.pay_currency || payCurrency).toLowerCase(),
      price_amount: data.price_amount ?? priceAmount,
      price_currency: data.price_currency ?? priceCurrency,
      order_id: data.order_id ?? orderId,
    };

    if (!paymentDetails.pay_address || paymentDetails.pay_amount == null) {
      console.warn("[NOWPayments] create payment response missing pay_address or pay_amount. Keys:", Object.keys(data));
      return res.status(502).json({ message: "Payment created but missing payment details" });
    }

    return res.json({ paymentUrl: paymentUrl || null, paymentDetails });
  } catch (err) {
    console.error("[NOWPayments] create payment error:", err.message);
    return res.status(502).json({ message: "Payment service error" });
  }
});

export default router;
